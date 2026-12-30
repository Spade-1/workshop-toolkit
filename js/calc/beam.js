// Simply supported, single-span timber beam estimate (limit state, AS 1720.1 method). Pure functions; also loadable in node.
(function (root) {
  'use strict';
  const PHI = 0.9;
  const USES = {
    floor: { name: 'Indoor floor', q: 1.5 },
    lowdeck: { name: 'Low deck (under 1 m high)', q: 1.5 },
    deck: { name: 'High deck or balcony (1 m or more)', q: 2.0 },
  };
  // MGP: depth bands [max depth, f'b, f's]; E and G per grade (MPa)
  const MAT = {
    mgp10: { name: 'MGP10 pine', E: 10000, G: 670, rho: 550, bands: [[140, 17, 2.6], [190, 16, 2.5], [240, 15, 2.4], [290, 14, 2.3]], t: [35, 45], d: [70, 90, 140, 190, 240, 290] },
    mgp12: { name: 'MGP12 pine', E: 12700, G: 850, rho: 600, bands: [[140, 28, 3.5], [190, 25, 3.3], [240, 24, 3.2], [290, 22, 3.1]], t: [35, 45], d: [70, 90, 140, 190, 240, 290] },
    lvl: { name: 'LVL (Wesbeam e-beam)', E: 13200, G: 660, rho: 660, fb: 50, fs: 5, t: [35, 45, 63], d: [90, 130, 150, 170, 200, 240, 300, 360, 400] },
  };
  function props(m, d) {
    const M = MAT[m];
    if (M.bands) { const b = M.bands.find((x) => d <= x[0]); return { fb: b[1], fs: b[2] }; }
    return { fb: M.fb * Math.min(1, Math.pow(95 / d, 0.14)), fs: M.fs };
  }
  // s = { mat, b, d, n, span (m), width (m), use, dead (kPa), role: 'joist' | 'bearer' }
  // Roof-only lintel or roof beam. width = roof load width (m); roof = kg/m2 incl. framing and ceiling. Gravity only, no wind.
  const ROOF_Q = 0.25, ROOF_P = 1.4;
  function roofCheck(s) {
    const M = MAT[s.mat], p = props(s.mat, s.d), L = s.span * 1000, b = s.b * s.n, d = s.d;
    const Z = (b * d * d) / 6, I = (b * d * d * d) / 12, A = b * d;
    const G = (s.roof * 9.81 * s.width) / 1000 + (M.rho * b * d * 9.81e-6) / 1000, Q = ROOF_Q * s.width;
    let bend = 0, shear = 0;
    for (const [w, pt, k1] of [[1.35 * G, 0, 0.57], [1.2 * G + 1.5 * Q, 0, 0.8], [1.2 * G, 1.5 * ROOF_P, 0.8]]) {
      bend = Math.max(bend, ((w * L * L) / 8 + (pt * 1000 * L) / 4) / (PHI * k1 * p.fb * Z));
      shear = Math.max(shear, ((w * L) / 2 + pt * 1000) / (PHI * k1 * p.fs * (2 / 3) * A));
    }
    const udl = (w) => (5 * w * Math.pow(L, 4)) / (384 * M.E * I) + (w * L * L * 1.2) / (8 * M.G * A);
    const sag = Math.max((2 * udl(G)) / Math.min(L / 300, 12), udl(0.7 * Q) / Math.min(L / 360, 9));
    // Margin tuned so results never exceed the maker lintel tables compared against.
    const lim = s.mat === 'lvl' ? 0.9 : 0.8;
    const r = { bend: bend / lim, shear: shear / lim, sag: sag / lim };
    r.max = Math.max(r.bend, r.shear, r.sag);
    r.ok = r.max <= 1;
    return r;
  }
  // Smallest passing depth for each timber and lay-up that fits in the wall (wall = mm, 0 for no limit).
  function options(s, wall) {
    const out = [];
    for (const mat in MAT) for (const b of MAT[mat].t) for (const n of [1, 2, 3]) {
      if (wall && b * n > wall) continue;
      const d = MAT[mat].d.find((x) => x <= 7 * b * n && check(Object.assign({}, s, { mat, b, n, d: x })).ok);
      if (d) out.push({ mat, b, n, d, max: maxSpan(Object.assign({}, s, { mat, b, n, d })) });
    }
    return out.sort((x, y) => x.d - y.d || x.b * x.n - y.b * y.n);
  }
  function check(s) {
    if (s.roof) return roofCheck(s);
    const M = MAT[s.mat], p = props(s.mat, s.d), L = s.span * 1000, b = s.b * s.n, d = s.d;
    const Z = (b * d * d) / 6, I = (b * d * d * d) / 12, A = b * d;
    const G = s.dead * s.width + (M.rho * b * d * 9.81e-6) / 1000; // kN/m, equals N/mm
    const Qa = USES[s.use].q, Q = Qa * s.width, P = 1.8;
    // strength: [G* udl, point P*, k1]
    const cases = [[1.35 * G, 0, 0.57], [1.2 * G + 1.5 * Q, 0, 0.8], [1.2 * G, 1.5 * P, 0.8]];
    let bend = 0, shear = 0;
    for (const [w, pt, k1] of cases) {
      const Mx = (w * L * L) / 8 + (pt * 1000 * L) / 4;
      const V = (w * L) / 2 + pt * 1000; // point load taken next to a support
      bend = Math.max(bend, Mx / (PHI * k1 * p.fb * Z));
      shear = Math.max(shear, V / (PHI * k1 * p.fs * (2 / 3) * A));
    }
    const udl = (w) => (5 * w * Math.pow(L, 4)) / (384 * M.E * I) + (w * L * L * 1.2) / (8 * M.G * A);
    const perm = (2 * udl(G + 0.5 * s.width)) / Math.min(L / 300, 12);
    const live = udl(0.7 * Q) / Math.min(L / 360, 9);
    // bounce: 1 kN at midspan, 2 mm limit; closely spaced joists share it through the flooring
    const share = s.role === 'joist' && s.n === 1 ? Math.min(1, Math.max(0.55, 0.55 + (s.width - 0.45))) : 1;
    const bounce = (share * ((1000 * Math.pow(L, 3)) / (48 * M.E * I) + (1000 * L * 1.2) / (4 * M.G * A))) / 2;
    const r = { bend, shear, sag: Math.max(perm, live), bounce };
    r.max = Math.max(r.bend, r.shear, r.sag, r.bounce);
    r.ok = r.max <= 1;
    return r;
  }
  function maxSpan(s) {
    let lo = 0.1, hi = 15;
    if (!check(Object.assign({}, s, { span: lo })).ok) return 0;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (check(Object.assign({}, s, { span: mid })).ok) lo = mid; else hi = mid; }
    return Math.floor(lo * 10 + 1e-6) / 10;
  }
  const api = { USES, MAT, check, maxSpan, options };
  if (typeof module !== 'undefined') module.exports = api; else root.WT.beam = api;
})(typeof window !== 'undefined' ? window : this);
