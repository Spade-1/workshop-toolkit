// Electrical calculators: VIRP (Ohm's law + power), voltage drop, series/parallel, LED resistor, battery runtime.
(function () {
  'use strict';
  const { esc, row } = WT;

  // ---------- number helpers
  const sig = (n, p = 4) => (n == null || !isFinite(n) ? '–' : String(+(+n).toPrecision(p)));
  const PRE = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  function si(n, unit, p = 4) { // 4700, 'Ω' -> '4.7 kΩ'
    if (n == null || !isFinite(n)) return '–';
    if (n === 0) return `0 ${unit}`;
    const a = Math.abs(n);
    const [k, s] = PRE.find(([k]) => a >= k * 0.99999) || PRE[PRE.length - 1];
    return `${sig(n / k, p)} ${s}${unit}`;
  }
  function parseSI(t) { // '4.7k', '4k7', '100n', '2.2u', '1M', '330'
    t = String(t).trim().replace(/\s*(ohms?|Ω|F)$/i, '').replace('µ', 'u');
    let m = t.match(/^(\d+)([pnumkKMG])(\d+)$/);
    if (m) t = `${m[1]}.${m[3]}${m[2]}`;
    m = t.match(/^([\d.]+(?:e-?\d+)?)\s*([pnumkKMG]?)$/);
    if (!m) return null;
    const mult = { p: 1e-12, n: 1e-9, u: 1e-6, m: 1e-3, '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9 }[m[2]];
    const v = parseFloat(m[1]) * mult;
    return isFinite(v) && v > 0 ? v : null;
  }
  const num = (el) => { const v = parseFloat(el.value); return isFinite(v) ? v : null; };
  const work = (lines) => `<div class="work">${lines.map((l) => `<p>${l}</p>`).join('')}</div>`;

  // ---------- VIRP
  const Q = {
    V: { name: 'Voltage', word: 'volts (V)', unit: 'V', u: [['mV', 1e-3], ['V', 1], ['kV', 1e3]], d: 1 },
    I: { name: 'Current', word: 'amps (A)', unit: 'A', u: [['mA', 1e-3], ['A', 1]], d: 1 },
    R: { name: 'Resistance', word: 'ohms (Ω)', unit: 'Ω', u: [['Ω', 1], ['kΩ', 1e3], ['MΩ', 1e6]], d: 0 },
    P: { name: 'Power', word: 'watts (W)', unit: 'W', u: [['mW', 1e-3], ['W', 1], ['kW', 1e3]], d: 1 },
  };
  const K = ['V', 'I', 'R', 'P'];

  function tri(top, bl, br, solve, title) {
    const cell = ([l, v], x, y) => {
      const s = l.replace('²', '') === solve;
      return `<text x="${x}" y="${y}" text-anchor="middle" class="tl${s ? ' s' : ''}">${l}</text>
        <text x="${x}" y="${y + 20}" text-anchor="middle" class="tv${s ? ' s' : ''}">${esc(v)}</text>`;
    };
    return `<svg class="tri" viewBox="0 0 220 134" role="img"><title>${esc(title)}</title>
      <polygon points="110,6 6,128 214,128" class="tri-o"/>
      <line x1="58" y1="67" x2="162" y2="67" class="tri-l"/><line x1="110" y1="67" x2="110" y2="128" class="tri-l"/>
      ${cell(top, 110, 40)}${cell(bl, 70, 95)}${cell(br, 150, 95)}</svg>`;
  }

  function virp($el) {
    const units = WT.store.get('elec.virp.u', { V: 1, I: 1, R: 0, P: 1 });
    $el.innerHTML = `<p class="intro">Fill any two. The other two are solved, with the triangle and working for each.</p>
      <form class="calc virp" onsubmit="return false">${K.map((k) => `
        <div class="vf" id="f${k}"><div class="vl"><b>${k}</b><span>${Q[k].name}</span><small>${Q[k].word}</small></div>
          <input id="v${k}" inputmode="decimal" autocomplete="off">
          <select id="u${k}">${Q[k].u.map(([n], i) => `<option value="${i}"${i === units[k] ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`).join('')}
        <div class="vbar"><span id="vhint">Fill any two</span><button type="button" class="btn" id="vclr">Clear</button></div>
      </form><div id="vout"></div>`;
    const $ = (id) => $el.querySelector('#' + id);
    const auto = new Set();
    const mult = (k) => Q[k].u[+$('u' + k).value][1];
    const show = (k, base) => si(base, Q[k].unit);

    function go(e) {
      if (e && e.target.tagName === 'INPUT') auto.delete(e.target.id.slice(1));
      K.forEach((k) => { if (auto.has(k)) $('v' + k).value = ''; $('f' + k).classList.remove('solved'); });
      auto.clear();
      const g = {};
      K.forEach((k) => { const v = num($('v' + k)); if (v != null && v > 0) g[k] = v * mult(k); });
      const have = Object.keys(g).sort().join('');
      if (have.length !== 2) {
        $('vout').innerHTML = '';
        $('vhint').textContent = have.length > 2 ? 'Only two needed – clear one' : 'Fill any two';
        return;
      }
      let { V, I, R, P } = g;
      const S = [];
      const add = (k, val, f, nums, t) => S.push({ k, val, f, nums, t });
      const s = (k) => show(k, g[k]);
      const OHM = "Ohm's law", PL = 'Power law', PIR = 'Power from I and R', PVR = 'Power from V and R';
      if (have === 'IV') {
        R = V / I; P = V * I;
        add('R', R, 'R = V ÷ I', `${s('V')} ÷ ${s('I')}`, [['V', s('V')], ['I', s('I')], ['R', '?'], OHM]);
        add('P', P, 'P = V × I', `${s('V')} × ${s('I')}`, [['P', '?'], ['I', s('I')], ['V', s('V')], PL]);
      } else if (have === 'RV') {
        I = V / R; P = (V * V) / R;
        add('I', I, 'I = V ÷ R', `${s('V')} ÷ ${s('R')}`, [['V', s('V')], ['I', '?'], ['R', s('R')], OHM]);
        add('P', P, 'P = V² ÷ R', `(${s('V')})² ÷ ${s('R')}`, [['V²', `(${s('V')})²`], ['P', '?'], ['R', s('R')], PVR]);
      } else if (have === 'IR') {
        V = I * R; P = I * I * R;
        add('V', V, 'V = I × R', `${s('I')} × ${s('R')}`, [['V', '?'], ['I', s('I')], ['R', s('R')], OHM]);
        add('P', P, 'P = I² × R', `(${s('I')})² × ${s('R')}`, [['P', '?'], ['I²', `(${s('I')})²`], ['R', s('R')], PIR]);
      } else if (have === 'PV') {
        I = P / V; R = (V * V) / P;
        add('I', I, 'I = P ÷ V', `${s('P')} ÷ ${s('V')}`, [['P', s('P')], ['I', '?'], ['V', s('V')], PL]);
        add('R', R, 'R = V² ÷ P', `(${s('V')})² ÷ ${s('P')}`, [['V²', `(${s('V')})²`], ['P', s('P')], ['R', '?'], PVR]);
      } else if (have === 'IP') {
        V = P / I; R = P / (I * I);
        add('V', V, 'V = P ÷ I', `${s('P')} ÷ ${s('I')}`, [['P', s('P')], ['I', s('I')], ['V', '?'], PL]);
        add('R', R, 'R = P ÷ I²', `${s('P')} ÷ (${s('I')})²`, [['P', s('P')], ['I²', `(${s('I')})²`], ['R', '?'], PIR]);
      } else if (have === 'PR') {
        I = Math.sqrt(P / R); V = Math.sqrt(P * R);
        add('I', I, 'I = √(P ÷ R)', `√(${s('P')} ÷ ${s('R')})`, [['P', s('P')], ['I²', '?'], ['R', s('R')], PIR]);
        add('V', V, 'V = √(P × R)', `√(${s('P')} × ${s('R')})`, [['V²', '?'], ['P', s('P')], ['R', s('R')], PVR]);
      }
      $('vout').innerHTML = S.map((x) => {
        $('v' + x.k).value = sig(x.val / mult(x.k));
        auto.add(x.k); $('f' + x.k).classList.add('solved');
        const [top, bl, br, name] = x.t;
        return `<div class="card solve"><div class="solve-h"><b>${x.k}</b> ${Q[x.k].name} = <strong>${show(x.k, x.val)}</strong><small>${name}</small></div>
          ${tri(top, bl, br, x.k, name)}
          ${work([x.f, `= ${x.nums}`, `= <strong>${show(x.k, x.val)}</strong>`])}</div>`;
      }).join('');
      $('vhint').textContent = 'Solved';
    }
    K.forEach((k) => {
      $('v' + k).addEventListener('input', go);
      $('u' + k).addEventListener('change', () => {
        units[k] = +$('u' + k).value; WT.store.set('elec.virp.u', units);
        if (auto.has(k)) auto.delete(k), ($('v' + k).value = '');
        go();
      });
    });
    $('vclr').addEventListener('click', () => { K.forEach((k) => ($('v' + k).value = '')); auto.clear(); go(); });
  }

  // ---------- Voltage drop
  const RHO = 0.0172; // Ω·mm²/m, copper at 20 °C
  const AUTO_INST = [
    ['air30', 'Free air or cabin, up to 30 °C', 1.0, 'The rated condition (Tycab, 30 °C ambient). Full rating.'],
    ['cab40', 'Warm cabin, tray or canopy, 40 °C', 0.9, 'Warmer air leaves less headroom before the insulation reaches its limit.'],
    ['bay50', 'Engine bay, away from heat, 50 °C', 0.76, 'Under-bonnet air is hot even away from the engine.'],
    ['bay60', 'Engine bay, typical, 60 °C', 0.6, 'Typical engine bay. Cable carries a bit over half its rating.'],
    ['bay70', 'Engine bay near exhaust or turbo, 70 °C', 0.45, 'Close to heat sources. Under half the rating – reroute or upsize.'],
  ];
  const BUNDLE = [['1', 'Single cable, or spaced apart', 1], ['2', '2 loaded cables together', 0.8], ['3', '3 together', 0.7], ['4', '4–6 together', 0.6], ['7', '7–24 together', 0.5], ['25', '25 or more', 0.4]];
  const VPRE = [['12', '12 V'], ['13.8', '13.8 V (idling, charging)'], ['14.4', '14.4 V (charging)'], ['24', '24 V'], ['28.8', '28.8 V (24 V charging)'], ['48', '48 V'], ['230', '230 V AC'], ['', 'Custom']];
  function autoName(r) {
    const s = r.au_sold_as || '';
    if (/auto/.test(s)) return `${s.replace(' auto', '').replace('mm', ' mm')} · ${r.bs} B&S`;
    if (/"8mm"/.test(s)) return `8 mm · ${r.bs} B&S`;
    return `${r.bs} B&S`;
  }
  async function vdrop($el) {
    const C = await WT.load('data/auto/cable.json');
    const M = await WT.load('data/elec/mains_cable.json');
    const dc = C.rows.filter((r) => r.au_mm2).map((r) => ({ id: r.bs, name: autoName(r), a: r.au_mm2, rating: parseFloat(r.cont_a) })).sort((a, b) => a.a - b.a);
    const st = WT.store.get('elec.vd2', { v: '12', type: 'auto', i: '', l: '', tgt: '3', inst: 'air30', minst: 'touching', sel: '', bun: '1' });
    $el.innerHTML = `<form class="calc" onsubmit="return false">
      <div class="row2"><label>System voltage (V)<input id="v" inputmode="decimal"></label><label>Preset<select id="vp">${VPRE.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label></div>
      <label>Cable type<select id="type"><option value="auto">Auto / marine single-core (DC)</option><option value="tps">Building TPS twin and earth (230 V)</option></select></label>
      <div class="row2"><label>Current draw (A)<input id="i" inputmode="decimal"></label><label>Run length, one way (m)<input id="l" inputmode="decimal"></label></div>
      <label>Where it's installed<select id="inst"></select></label>
      <p class="intro" id="instn"></p>
      <label id="bunw">Cables bundled together (loom, split tube, conduit)<select id="bun">${BUNDLE.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label>Allowed drop<select id="tgt"></select></label>
      </form><div id="vdo"></div><p class="foot" id="vdn"></p>`;
    const $ = (id) => $el.querySelector('#' + id);
    $('v').value = st.v; $('type').value = st.type; $('bun').value = st.bun || '1'; $('i').value = st.i; $('l').value = st.l;
    let sel = st.sel;
    const vpSync = () => { $('vp').value = VPRE.some(([v]) => v === $('v').value) ? $('v').value : ''; };
    function fill() {
      const tps = $('type').value === 'tps';
      $('inst').innerHTML = (tps ? M.methods.map(([k, t]) => [k, t]) : AUTO_INST.map(([k, t]) => [k, t])).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('');
      $('inst').value = tps ? st.minst : st.inst;
      if (!$('inst').value) $('inst').selectedIndex = 0;
      $('tgt').innerHTML = (tps ? [['5', '5% (AS/NZS 3000, whole installation)'], ['3', '3%'], ['2.5', '2.5% (final-circuit rule of thumb)']]
        : [['3', '3% – critical: fridge, lights, charging'], ['5', '5%'], ['10', '10% – non-critical']]).map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
      if ([...$('tgt').options].some((o) => o.value === st.tgt)) $('tgt').value = st.tgt;
      $('vdn').innerHTML = tps ? `${esc(M.note)} Source: <a href="${esc(M.source_url)}" target="_blank" rel="noopener">${esc(M.source)}</a> (${esc(M.confidence)} confidence).`
        : 'Drop uses round-trip copper resistance at 20 °C (ρ = 0.0172 Ω·mm²/m) and the copper area AU auto cable is actually sold with – auto cable sizes are smaller than their B&S equivalent. Earth-return circuits: count the positive run only. Ratings: Tycab continuous at 30 °C, derated for the location you pick. Bundling factors: IEC 60364-5-52 (2 cables ×0.8) and Ancor/ABYC marine (3 ×0.7, 4–6 ×0.6, 7–24 ×0.5, 25+ ×0.4) – medium confidence; count only cables carrying load at the same time.';
    }
    function go() {
      const tps = $('type').value === 'tps', V = num($('v')), I = num($('i')), L = num($('l')), tgt = +$('tgt').value, inst = $('inst').value;
      Object.assign(st, { v: $('v').value, type: $('type').value, i: $('i').value, l: $('l').value, tgt: $('tgt').value, sel });
      if (tps) st.minst = inst; else st.inst = inst;
      st.bun = $('bun').value; $('bunw').hidden = tps;
      const bf = tps ? 1 : BUNDLE.find((x) => x[0] === st.bun)[2];
      WT.store.set('elec.vd2', st);
      const m = tps ? M.methods.find((x) => x[0] === inst) : AUTO_INST.find((x) => x[0] === inst);
      const k = tps ? null : +(m[2] * (BUNDLE.find((x) => x[0] === $('bun').value) || [0, 0, 1])[2]).toFixed(3);
      const kb = tps ? 1 : (BUNDLE.find((x) => x[0] === $('bun').value) || [0, 0, 1])[2];
      $('instn').innerHTML = tps ? esc(m[2]) : `Location <b>×${m[2]}</b>${kb < 1 ? ` × bundling <b>×${kb}</b> = <b>×${k}</b>` : ''} of the 30 °C rating. ${esc(m[3])}`;
      if (!V || !I || !L) { $('vdo').innerHTML = `<div class="out">${row('Enter', 'voltage, current and length')}</div>`; return; }
      const allow = (V * tgt) / 100;
      const list = (tps ? M.rows.map((r) => ({ id: String(r.mm2), name: `${r.mm2} mm² TPS`, a: r.mm2, rating: r[inst], vd: (r.mv * I * L) / 1000, mv: r.mv }))
        : dc.map((r) => ({ ...r, rating: r.rating * k, base: r.rating, vd: (I * RHO * 2 * L) / r.a })))
        .map((r) => ({ ...r, pct: (r.vd / V) * 100, okV: r.vd <= allow, okA: r.rating >= I }));
      const best = list.find((r) => r.okV && r.okA);
      const cur = list.find((r) => r.id === sel) || best || list[list.length - 1];
      let w;
      if (tps) w = [`Vd = mV/A·m × I × L ÷ 1000`, `= ${cur.mv} × ${sig(I)} × ${sig(L)} ÷ 1000`, `= <strong>${sig(cur.vd, 3)} V</strong> (${sig(cur.pct, 3)}% of ${sig(V)} V)`];
      else w = [`R = ρ × 2L ÷ A = 0.0172 × 2 × ${sig(L)} ÷ ${cur.a}`, `= ${sig((RHO * 2 * L) / cur.a, 3)} Ω`, `Vd = I × R = <strong>${sig(cur.vd, 3)} V</strong> (${sig(cur.pct, 3)}% of ${sig(V)} V)`,
        `Rating = ${cur.base} A × ${k} = ${sig(cur.rating, 3)} A`];
      void bf;
      const maxRun = tps ? (allow * 1000) / (cur.mv * I) : (allow * cur.a) / (RHO * 2 * I);
      $('vdo').innerHTML = `<div class="card solve"><div class="solve-h"><b>${esc(cur.name)}</b>${cur === best ? ' <span class="ok">· smallest that passes</span>' : ''}</div>
        <div class="out" style="padding:0;background:none">${row('Drop', `<span class="${cur.okV ? 'ok' : 'bad'}">${sig(cur.vd, 3)} V · ${sig(cur.pct, 3)}%</span>`, 'hl')}
        ${row('At the load', `${sig(V - cur.vd, 4)} V`)}${row('Rating here', `<span class="${cur.okA ? 'ok' : 'bad'}">${sig(cur.rating, 3)} A${cur.okA ? '' : ' · too small for ' + sig(I) + ' A'}</span>`)}
        ${row(`Max run at ${tgt}%`, `${sig(maxRun, 3)} m one way`)}
        ${tps ? '' : (() => { const fz = WT.fuseFor(I, cur.rating); return row('Fuse', fz.f == null ? '—' : fz.ok ? `<b class="acc">${fz.f} A</b> <small>${WT.fuseType(fz.f)} · 1.25 × load, ≤ cable</small>` : `<span class="bad">${fz.f} A needed – over this cable's ${sig(cur.rating, 3)} A, go bigger</span>`); })()}</div>${work(w)}</div>
        <table class="tbl vdt"><thead><tr><th>Cable</th><th>mm²</th><th>Rated A</th><th>Drop V</th><th>%</th></tr></thead><tbody>
        ${list.map((r) => `<tr data-id="${esc(r.id)}" class="${r === cur ? 'near' : ''}"><td>${esc(r.name)}${r === best ? ' ★' : ''}</td><td>${r.a}</td>
          <td class="${r.okA ? '' : 'bad'}">${sig(r.rating, 3)}</td><td class="${r.okV ? 'ok' : 'bad'}">${sig(r.vd, 2)}</td><td class="${r.okV ? 'ok' : 'bad'}">${sig(r.pct, 2)}</td></tr>`).join('')}</tbody></table>
        <p class="foot">Tap a row to see its working. ★ = smallest cable that passes both drop and rating. Red = fails.</p>`;
      $el.querySelectorAll('.vdt tbody tr').forEach((tr) => tr.addEventListener('click', () => { sel = tr.dataset.id; go(); }));
    }
    fill(); vpSync();
    $('vp').addEventListener('change', () => {
      if ($('vp').value) { $('v').value = $('vp').value; const t = $('vp').value === '230' ? 'tps' : 'auto'; if (t !== $('type').value) { $('type').value = t; sel = ''; fill(); } }
      else $('v').focus();
      go();
    });
    $('v').addEventListener('input', () => { vpSync(); go(); });
    $('type').addEventListener('change', () => { sel = ''; fill(); go(); });
    ['i', 'l'].forEach((x) => $(x).addEventListener('input', go));
    ['inst', 'tgt', 'bun'].forEach((x) => $(x).addEventListener('change', go));
    go();
  }

  // ---------- Series / parallel
  function combo($el) {
    let mode = WT.store.get('elec.sp.mode', 'R');
    $el.innerHTML = `${WT.chips([{ key: 'R', label: 'Resistors' }, { key: 'C', label: 'Capacitors' }], mode).replace('class="chips"', 'class="chips small"')}
      <form class="calc" onsubmit="return false"><label>Values, separated by commas or spaces<input id="sv" autocomplete="off" placeholder="e.g. 4.7k, 10k, 2k2"></label></form>
      <div id="so"></div><p class="foot">Suffixes: p n u (µ) m k M. 4k7 = 4.7k.</p>`;
    const $v = $el.querySelector('#sv'), $o = $el.querySelector('#so');
    $v.value = WT.store.get('elec.sp.v.' + mode, '');
    function go() {
      WT.store.set('elec.sp.v.' + mode, $v.value);
      const parts = $v.value.split(/[\s,;]+/).filter(Boolean);
      const vals = parts.map(parseSI);
      if (!parts.length) { $o.innerHTML = ''; return; }
      if (vals.some((v) => v == null)) { $o.innerHTML = `<div class="out">${row("Can't read", esc(parts[vals.indexOf(null)]))}</div>`; return; }
      const u = mode === 'R' ? 'Ω' : 'F';
      const sum = vals.reduce((a, b) => a + b, 0), recip = 1 / vals.reduce((a, b) => a + 1 / b, 0);
      const list = vals.map((v) => si(v, u)).join(' + ');
      const rlist = vals.map((v) => `1/${si(v, u)}`).join(' + ');
      const add = mode === 'R' ? 'Series' : 'Parallel', rec = mode === 'R' ? 'Parallel' : 'Series';
      $o.innerHTML = `<div class="card solve"><div class="solve-h"><b>${add}</b> = <strong>${si(sum, u)}</strong></div>${work([`${mode}t = ${list}`, `= <strong>${si(sum, u)}</strong>`])}</div>
        <div class="card solve"><div class="solve-h"><b>${rec}</b> = <strong>${si(recip, u)}</strong></div>${work([`1/${mode}t = ${rlist}`, `${mode}t = <strong>${si(recip, u)}</strong>`])}
        ${vals.length === 2 ? work([`Two only: (A × B) ÷ (A + B) = ${si(vals[0] * vals[1] / (vals[0] + vals[1]), u)}`]) : ''}</div>
        ${mode === 'C' ? '<p class="foot">Capacitors add in parallel and combine as reciprocals in series – the opposite of resistors. Series caps: check each voltage rating.</p>' : ''}`;
    }
    $el.querySelector('.chips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      mode = b.dataset.k; WT.store.set('elec.sp.mode', mode);
      $el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-selected', c.dataset.k === mode));
      $v.value = WT.store.get('elec.sp.v.' + mode, ''); go();
    });
    $v.addEventListener('input', go); go();
  }

  // ---------- LED resistor
  const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
  const up = (r, S) => { const d = 10 ** Math.floor(Math.log10(r)); const m = S.find((x) => x * d >= r * 0.9999); return m ? m * d : 10 * d; };
  const WATT = [0.125, 0.25, 0.5, 1, 2, 3, 5, 10];
  const VF = [['2.0', 'Red / yellow ~2.0 V'], ['2.2', 'Orange / amber ~2.2 V'], ['3.1', 'White / blue / green ~3.1 V'], ['', 'Custom']];
  function led($el) {
    const st = WT.store.get('elec.led', { vs: '14.4', vf: '3.1', i: '20', n: '1' });
    $el.innerHTML = `<form class="calc" onsubmit="return false">
      <div class="row2"><label>Supply (V)<input id="vs" inputmode="decimal"></label><label>LEDs in series<input id="n" inputmode="numeric"></label></div>
      <label>LED colour / forward voltage<select id="vfs">${VF.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <div class="row2"><label>Forward voltage (V)<input id="vf" inputmode="decimal"></label><label>Current (mA)<input id="i" inputmode="decimal"></label></div>
      </form><div id="lo"></div>
      <p class="foot">Car: use 14.4 V (charging), not 12 V. Check the LED datasheet for forward voltage and current; 20 mA is typical for 5 mm LEDs.</p>`;
    const $ = (id) => $el.querySelector('#' + id);
    $('vs').value = st.vs; $('vf').value = st.vf; $('i').value = st.i; $('n').value = st.n;
    $('vfs').value = VF.some(([v]) => v === st.vf) ? st.vf : '';
    function go() {
      WT.store.set('elec.led', { vs: $('vs').value, vf: $('vf').value, i: $('i').value, n: $('n').value });
      const Vs = num($('vs')), Vf = num($('vf')), mA = num($('i')), n = Math.max(1, Math.round(num($('n')) || 1));
      if (!Vs || !Vf || !mA) { $('lo').innerHTML = ''; return; }
      const I = mA / 1000, Vr = Vs - n * Vf;
      if (Vr <= 0) { $('lo').innerHTML = `<div class="out">${row('Not enough supply', `${n} × ${Vf} V = ${sig(n * Vf)} V ≥ ${Vs} V – use fewer LEDs in series`)}</div>`; return; }
      const R = Vr / I, r12 = up(R, E12), r24 = up(R, E24);
      const Ia = Vr / r12, Pr = Ia * Ia * r12, Wr = WATT.find((w) => w >= Pr * 2) || '>10';
      $('lo').innerHTML = `<div class="card solve"><div class="solve-h"><b>R</b> = <strong>${si(R, 'Ω', 3)}</strong><small>exact</small></div>
        ${work([`R = (Vs − n × Vf) ÷ I`, `= (${sig(Vs)} − ${n} × ${sig(Vf)}) ÷ ${sig(I)}`, `= ${sig(Vr, 3)} ÷ ${sig(I)} = <strong>${si(R, 'Ω', 3)}</strong>`])}</div>
        <div class="out">${row('Use (E12)', `<b class="acc">${si(r12, 'Ω', 3)}</b>`, 'hl')}${row('Or (E24)', si(r24, 'Ω', 3))}
        ${row('Actual current', `${sig(Ia * 1000, 3)} mA`)}${row('Resistor heat', `${sig(Pr, 2)} W`)}${row('Resistor rating', `${Wr === '>10' ? '>10' : Wr >= 1 ? Wr : '1/' + 1 / Wr} W <small>(2× margin)</small>`)}</div>`;
    }
    $('vfs').addEventListener('change', () => { if ($('vfs').value) $('vf').value = $('vfs').value; go(); });
    $('vf').addEventListener('input', () => { $('vfs').value = VF.some(([v]) => v === $('vf').value) ? $('vf').value : ''; go(); });
    ['vs', 'i', 'n'].forEach((k) => $(k).addEventListener('input', go));
    go();
  }

  // ---------- Battery runtime (multiple loads, each with its own on-time)
  const CHEM = [['0.5', 'AGM / flooded lead-acid – 50% usable'], ['0.8', 'Lead-acid, deep cycle pushed – 80%'], ['0.9', 'Lithium LiFePO4 – 90% usable'], ['1', 'Full capacity – 100%']];
  const CAPU = [['ah', 'Ah'], ['mah', 'mAh'], ['wh', 'Wh'], ['kwh', 'kWh']];
  const LOADU = [['w', 'W'], ['kw', 'kW'], ['a', 'A'], ['ma', 'mA']];
  const DUTY = [['on', 'On all the time'], ['mph', 'Minutes on per hour'], ['hpd', 'Hours on per day'], ['pct', '% of the time']];
  const newLoad = () => ({ name: '', val: '', u: 'w', sup: 'dc', duty: 'on', dv: '' });
  function battery($el) {
    const st = WT.store.get('elec.bat3', { cap: '100', cu: 'ah', v: '12', dod: '0.5', eff: '85', hrs: '', sol: '', loads: [newLoad()] });
    if (st.sol == null) st.sol = '';
    $el.innerHTML = `<form class="calc" onsubmit="return false">
      <div class="row2"><label>Battery capacity<input id="cap" inputmode="decimal"></label><label>Unit<select id="cu">${CAPU.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label></div>
      <div class="row2"><label>Battery voltage (V)<select id="v">${['3.7', '7.4', '12', '24', '48'].map((x) => `<option>${x}</option>`).join('')}</select></label><label>Inverter efficiency (%)<input id="eff" inputmode="decimal"></label></div>
      <label>Type / usable capacity<select id="dod">${CHEM.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <h3 class="sub">Loads – what's drawing power</h3><div id="loads"></div>
      <button type="button" class="btn" id="addl">+ Add load</button>
      </form><div id="bo"></div>
      <h3 class="sub">Solar coming in</h3>
      <form class="calc" onsubmit="return false"><label>Solar per day (Wh, optional)<input id="sol" inputmode="decimal"></label>
      <button type="button" class="btn" id="solb" hidden></button></form><div id="bs"></div>
      <h3 class="sub">Battery needed</h3>
      <form class="calc" onsubmit="return false"><label>Run time wanted (hours)<input id="hrs" inputmode="decimal"></label></form><div id="bn"></div>
      <p class="foot">Each load's average = its draw × the share of time it's on. A fridge cycling 20 min every hour is on 33% of the time. Lead-acid gives less than rated Ah at high draw (Peukert) and in the cold. AC loads run through the inverter; AC amps are converted at 230 V.</p>`;
    const $ = (id) => $el.querySelector('#' + id);
    ['cap', 'cu', 'v', 'dod', 'eff', 'hrs', 'sol'].forEach((k) => ($(k).value = st[k]));
    const last = WT.store.get('solar.last', null);
    if (last) { $('solb').hidden = false; $('solb').textContent = `Use Solar tab: ${last.wh} Wh/day (${last.label})`; $('solb').addEventListener('click', () => { $('sol').value = last.wh; go(); }); }
    const $L = $('loads');
    function drawLoads() {
      $L.innerHTML = st.loads.map((l, i) => `<div class="load" data-i="${i}">
        <div class="row2"><input data-f="name" placeholder="Load ${i + 1} name (fridge, lights…)" value="${esc(l.name)}"><button type="button" class="btn x" data-del="${i}" aria-label="Remove load">✕</button></div>
        <div class="row2"><label>Draw<input data-f="val" inputmode="decimal" value="${esc(l.val)}"></label><label>Unit<select data-f="u">${LOADU.map(([v, t]) => `<option value="${v}"${v === l.u ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <label>Runs on<select data-f="sup"><option value="dc"${l.sup === 'dc' ? ' selected' : ''}>DC</option><option value="ac"${l.sup === 'ac' ? ' selected' : ''}>230 V AC</option></select></label></div>
        <div class="row2"><label>How often<select data-f="duty">${DUTY.map(([v, t]) => `<option value="${v}"${v === l.duty ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <label${l.duty === 'on' ? ' hidden' : ''}>${{ mph: 'Min / hour', hpd: 'Hours / day', pct: '%' }[l.duty] || '&nbsp;'}<input data-f="dv" inputmode="decimal" value="${esc(l.dv)}"></label></div></div>`).join('');
    }
    function go() {
      ['cap', 'cu', 'v', 'dod', 'eff', 'hrs', 'sol'].forEach((k) => (st[k] = $(k).value));
      WT.store.set('elec.bat3', st);
      const V = +st.v, dod = +st.dod, cap = num($('cap')), eff = (num($('eff')) || 85) / 100, H = num($('hrs'));
      const rows = [], lw = [];
      let tot = 0, peak = 0;
      st.loads.forEach((l, i) => {
        const val = parseFloat(l.val); if (!(val > 0)) return;
        const lv = l.sup === 'ac' ? 230 : V;
        const Wdev = { w: val, kw: val * 1000, a: val * lv, ma: (val / 1000) * lv }[l.u];
        const Wdc = l.sup === 'ac' ? Wdev / eff : Wdev;
        const dv = parseFloat(l.dv);
        const frac = l.duty === 'on' ? 1 : !(dv > 0) ? 0 : Math.min(1, { mph: dv / 60, hpd: dv / 24, pct: dv / 100 }[l.duty]);
        const avg = Wdc * frac; tot += avg; peak += Wdc;
        const nm = l.name || `Load ${i + 1}`;
        rows.push([nm, `${sig(Wdc, 3)} W × ${sig(frac * 100, 3)}% = <b>${sig(avg, 3)} W</b>`]);
        lw.push(`${esc(nm)}: ${l.u === 'a' || l.u === 'ma' ? `${sig(l.u === 'ma' ? val / 1000 : val)} A × ${lv} V = ` : ''}${sig(Wdev, 4)} W${l.sup === 'ac' ? ` ÷ ${sig(eff)} = ${sig(Wdc, 4)} W` : ''} × ${sig(frac * 100, 3)}% on = ${sig(avg, 4)} W avg`);
      });
      if (!tot) { $('bo').innerHTML = ''; $('bn').innerHTML = ''; $('bs').innerHTML = ''; return; }
      const sol = num($('sol')), day = tot * 24;
      if (sol) {
        const net = sol - day;
        let txt;
        if (net >= 0) txt = `<span class="ok">Solar covers it: +${sig(net, 4)} Wh/day spare</span>`;
        else if (cap) { const Wh0 = { ah: cap * V, mah: (cap / 1000) * V, wh: cap, kwh: cap * 1000 }[st.cu] * dod; txt = `<span class="bad">Short ${sig(-net, 4)} Wh/day</span> → about <b class="acc">${sig(Wh0 / -net, 3)} days</b> from full to flat`; }
        else txt = `<span class="bad">Short ${sig(-net, 4)} Wh/day</span>`;
        $('bs').innerHTML = `<div class="out">${row('Use per day', `${sig(day, 4)} Wh`)}${row('Solar per day', `${sig(sol, 4)} Wh`)}${row('Balance', txt, 'hl')}</div>`;
      } else $('bs').innerHTML = '';
      const sum = `<div class="out">${rows.map(([a, b]) => row(esc(a), b)).join('')}${row('Average total', `<b class="acc">${sig(tot, 4)} W</b> · ${sig(tot / V, 3)} A`, 'hl')}
        ${row('Per day', `${sig(tot * 24, 4)} Wh · ${sig((tot * 24) / V, 4)} Ah`)}${row('Peak (all on at once)', `${sig(peak, 4)} W · ${sig(peak / V, 3)} A`)}</div>`;
      if (cap) {
        const Wh = { ah: cap * V, mah: (cap / 1000) * V, wh: cap, kwh: cap * 1000 }[st.cu];
        const use = Wh * dod, h = use / tot;
        const t = h >= 48 ? `${sig(h / 24, 3)} days` : h < 1 ? `${sig(h * 60, 3)} min` : `${sig(h, 3)} h`;
        $('bo').innerHTML = `${sum}<div class="card solve"><div class="solve-h"><b>Runtime</b> = <strong>${t}</strong><small>${sig(Wh, 4)} Wh total · ${sig(use, 4)} Wh usable</small></div>
          ${work([...lw, `Usable = ${sig(Wh, 4)} Wh × ${dod * 100}% = ${sig(use, 4)} Wh`, `Time = ${sig(use, 4)} ÷ ${sig(tot, 4)} W = <strong>${sig(h, 3)} h</strong>`])}</div>`;
      } else $('bo').innerHTML = sum;
      if (H) {
        const WhNeed = (tot * H) / dod, ah = WhNeed / V;
        $('bn').innerHTML = `<div class="card solve"><div class="solve-h"><b>Need</b> = <strong>${sig(ah, 3)} Ah</strong><small>${sig(WhNeed, 4)} Wh at ${V} V</small></div>
          ${work([`Wh = avg W × h ÷ usable = ${sig(tot, 4)} × ${sig(H)} ÷ ${dod}`, `= ${sig(WhNeed, 4)} Wh`, `Ah = ${sig(WhNeed, 4)} ÷ ${V} = <strong>${sig(ah, 3)} Ah</strong>`])}</div>`;
      } else $('bn').innerHTML = '';
    }
    $L.addEventListener('input', (e) => { const f = e.target.dataset.f; if (!f) return; const i = +e.target.closest('.load').dataset.i; st.loads[i][f] = e.target.value; if (f === 'duty') drawLoads(); go(); });
    $L.addEventListener('change', (e) => { const f = e.target.dataset.f; if (!f || e.target.tagName !== 'SELECT') return; const i = +e.target.closest('.load').dataset.i; st.loads[i][f] = e.target.value; if (f === 'duty') drawLoads(); go(); });
    $L.addEventListener('click', (e) => { const d = e.target.closest('[data-del]'); if (!d) return; st.loads.splice(+d.dataset.del, 1); if (!st.loads.length) st.loads.push(newLoad()); drawLoads(); go(); });
    $('addl').addEventListener('click', () => { st.loads.push(newLoad()); drawLoads(); go(); });
    ['cap', 'eff', 'hrs', 'sol'].forEach((k) => $(k).addEventListener('input', go));
    ['cu', 'v', 'dod'].forEach((k) => $(k).addEventListener('change', go));
    drawLoads(); go();
  }

  // ---------- Resistor colour code (4, 5 and 6 band)
  const RC = [['black', '#111', 0], ['brown', '#7a4a1e', 1], ['red', '#d22', 2], ['orange', '#f08a12', 3], ['yellow', '#f2d30c', 4], ['green', '#1f9e3a', 5], ['blue', '#1f5fd1', 6], ['violet', '#8a3fc7', 7], ['grey', '#8b8b8b', 8], ['white', '#f4f4f4', 9]];
  const MULT = [...RC.map(([n, c, d]) => [n, c, 10 ** d]), ['gold', '#c9a227', 0.1], ['silver', '#c0c0c0', 0.01]];
  const TOL = [['brown', '#7a4a1e', '±1%'], ['red', '#d22', '±2%'], ['green', '#1f9e3a', '±0.5%'], ['blue', '#1f5fd1', '±0.25%'], ['violet', '#8a3fc7', '±0.1%'], ['grey', '#8b8b8b', '±0.05%'], ['gold', '#c9a227', '±5%'], ['silver', '#c0c0c0', '±10%']];
  // 6th band, ppm per kelvin. Values vary slightly between makers; these are the common IEC 60062 set.
  const TC = [['black', '#111', 250], ['brown', '#7a4a1e', 100], ['red', '#d22', 50], ['orange', '#f08a12', 15], ['yellow', '#f2d30c', 25], ['green', '#1f9e3a', 20], ['blue', '#1f5fd1', 10], ['violet', '#8a3fc7', 5], ['grey', '#8b8b8b', 1]];
  const RDEF = { 4: ['yellow', 'violet', 'red', 'gold'], 5: ['yellow', 'violet', 'black', 'brown', 'brown'], 6: ['yellow', 'violet', 'black', 'brown', 'brown', 'brown'] };
  function rcc($el) {
    let st = WT.store.get('elec.rcc2', { n: 4, b: RDEF[4] });
    if (!RDEF[st.n] || !Array.isArray(st.b) || st.b.length !== st.n) st = { n: 4, b: RDEF[4] };
    $el.innerHTML = `<p class="intro">Tap a band colour, or type a value to get the bands. Read with the tolerance band (gold/silver, often spaced apart) on the right. 6-band parts add a temperature coefficient band.</p>
      <div id="rs"></div>${WT.chips([{ key: '4', label: '4 band' }, { key: '5', label: '5 band' }, { key: '6', label: '6 band (temp. coeff.)' }], String(st.n)).replace('class="chips"', 'class="chips small"')}
      <form class="calc" onsubmit="return false"><div id="bands"></div>
      <label>Or type a value (e.g. 4k7, 220, 1M)<input id="rv" autocomplete="off"></label></form><div id="ro"></div>`;
    const $ = (id) => $el.querySelector('#' + id);
    const dg = () => (st.n === 4 ? 2 : 3);
    const opts = (L, sel) => L.map(([n]) => `<option value="${n}"${n === sel ? ' selected' : ''}>${n}</option>`).join('');
    function lists() { const L = [...Array(dg()).fill(RC), MULT, TOL]; if (st.n === 6) L.push(TC); return L; }
    function names() { const N = st.n === 4 ? ['1st digit', '2nd digit'] : ['1st digit', '2nd digit', '3rd digit']; N.push('Multiplier', 'Tolerance'); if (st.n === 6) N.push('Temp. coeff.'); return N; }
    function draw() {
      const L = lists();
      const cols = st.b.map((n, i) => (L[i].find((x) => x[0] === n) || L[i][0])[1]);
      const xs = { 4: [95, 125, 155, 205], 5: [90, 115, 140, 165, 210], 6: [85, 105, 125, 145, 185, 207] }[st.n];
      $('rs').innerHTML = `<svg class="geo" viewBox="0 0 300 80" role="img"><title>Resistor</title><line x1="10" y1="40" x2="290" y2="40" stroke="var(--muted)" stroke-width="3"/>
        <rect x="70" y="18" width="160" height="44" rx="18" fill="#d9c49a"/>${cols.map((c, i) => `<rect x="${xs[i]}" y="18" width="${st.n === 6 ? 10 : 12}" height="44" fill="${c}" stroke="#0004"/>`).join('')}</svg>`;
    }
    function bandsUI() {
      const L = lists(), N = names(); draw();
      $('bands').innerHTML = `<div class="gform">${L.map((list, i) => `<div class="gf"><label>${N[i]}</label><select data-i="${i}">${opts(list, st.b[i])}</select></div>`).join('')}</div>`;
    }
    function read() {
      draw();
      const d = dg();
      const digits = st.b.slice(0, d).map((n) => RC.find((x) => x[0] === n)[2]).join('');
      const mult = MULT.find((x) => x[0] === st.b[d])[2], tol = TOL.find((x) => x[0] === st.b[d + 1]);
      const R = +digits * mult;
      const tc = st.n === 6 ? TC.find((x) => x[0] === st.b[d + 2]) : null;
      const lines = [`${st.b.slice(0, d).join(' – ')} = ${digits}`, `× ${st.b[d]} (${mult}) = ${si(R, 'Ω', 4)}`];
      if (tol) lines.push(`Tolerance ${st.b[d + 1]} = ${tol[2]}, so ${si(R * (1 - parseFloat(tol[2].slice(1)) / 100), 'Ω', 4)} to ${si(R * (1 + parseFloat(tol[2].slice(1)) / 100), 'Ω', 4)}`);
      if (tc) lines.push(`Temp. coeff. ${st.b[d + 2]} = ${tc[2]} ppm/K (about ${sig(R * tc[2] * 1e-6 * 50, 3)} Ω change over 50 K)`);
      $('ro').innerHTML = `<div class="out">${row('Value', `<b class="acc">${si(R, 'Ω', 4)}</b> ${tol ? tol[2] : ''}`, 'hl')}${tc ? row('Temp. coeff.', `${tc[2]} ppm/K`) : ''}</div>${work(lines)}`;
    }
    function fromValue() {
      const v = parseSI($('rv').value); if (!v) return;
      const d = dg();
      let e = Math.floor(Math.log10(v)) - (d - 1); let m = Math.round(v / 10 ** e);
      if (m >= 10 ** d) { m /= 10; e += 1; }
      if (e < -2 || e > 9) { $('ro').innerHTML = `<div class="out">${row('Out of range', 'use 0.1 Ω to 999 MΩ')}</div>`; return; }
      const ds = String(m).padStart(d, '0').split('').map((c) => RC[+c][0]);
      const mn = e >= 0 ? RC[e][0] : e === -1 ? 'gold' : 'silver';
      const keep = st.b.slice(d + 1);
      st.b = [...ds, mn, ...keep];
      bandsUI(); read();
      if (Math.abs(m * 10 ** e - v) / v > 1e-6) $('ro').insertAdjacentHTML('beforeend', `<p class="foot">Rounded to ${d} significant figures – nearest E-series part may differ.</p>`);
    }
    const save = () => WT.store.set('elec.rcc2', st);
    $('bands').addEventListener('change', (e) => { st.b[+e.target.dataset.i] = e.target.value; save(); read(); });
    $el.querySelector('.chips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return; st.n = +b.dataset.k;
      $el.querySelectorAll('.chips .chip').forEach((c) => c.setAttribute('aria-selected', c.dataset.k === b.dataset.k));
      st.b = RDEF[st.n].slice(); save(); bandsUI(); read();
    });
    $('rv').addEventListener('input', () => { fromValue(); save(); });
    bandsUI(); read();
  }

  // ---------- SMD resistor codes (3-digit, 4-digit, R notation, EIA-96)
  const E96 = [100, 102, 105, 107, 110, 113, 115, 118, 121, 124, 127, 130, 133, 137, 140, 143, 147, 150, 154, 158, 162, 165, 169, 174, 178, 182, 187, 191, 196, 200, 205, 210, 215, 221, 226, 232, 237, 243, 249, 255, 261, 267, 274, 280, 287, 294, 301, 309, 316, 324, 332, 340, 348, 357, 365, 374, 383, 392, 402, 412, 422, 432, 442, 453, 464, 475, 487, 499, 511, 523, 536, 549, 562, 576, 590, 604, 619, 634, 649, 665, 681, 698, 715, 732, 750, 768, 787, 806, 825, 845, 866, 887, 909, 931, 953, 976];
  const E96M = { Z: 0.001, Y: 0.01, R: 0.01, X: 0.1, S: 0.1, A: 1, B: 10, H: 10, C: 100, D: 1000, E: 10000, F: 100000 };
  const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b), 1e-12);
  function decodeSMD(raw) {
    const t = raw.trim().toUpperCase().replace(/\s+/g, '');
    let m;
    if (/^0+$/.test(t) && t.length >= 1) return { R: 0, how: 'zero-ohm link', tol: '' };
    if ((m = t.match(/^(\d\d)([ZYRXSABHCDEF])$/)) && +m[1] >= 1 && +m[1] <= 96) { const base = E96[+m[1] - 1]; return { R: base * E96M[m[2]], how: `EIA-96: code ${m[1]} = ${base}, letter ${m[2]} = × ${E96M[m[2]]}`, tol: '±1%' }; }
    if ((m = t.match(/^(\d*)R(\d*)$/)) && (m[1] || m[2])) return { R: parseFloat(`${m[1] || 0}.${m[2] || 0}`), how: `R marks the decimal point: ${m[1] || 0}.${m[2] || 0} Ω`, tol: m[1] + m[2] ? (`${m[1]}${m[2]}`.length >= 3 ? '±1% (4-char)' : '±5% (3-char)') : '' };
    if ((m = t.match(/^(\d{2})(\d)$/))) return { R: +m[1] * 10 ** +m[2], how: `3 digits: ${m[1]} × 10^${m[2]}`, tol: '±5% (usually)' };
    if ((m = t.match(/^(\d{3})(\d)$/))) return { R: +m[1] * 10 ** +m[2], how: `4 digits: ${m[1]} × 10^${m[2]}`, tol: '±1% (usually)' };
    return null;
  }
  function encodeSMD(v) {
    const out = [];
    for (let e = 0; e <= 9; e++) { const m = v / 10 ** e; if (Number.isInteger(+m.toPrecision(12)) && m >= 10 && m <= 99) { out.push(['3-digit', `${Math.round(m)}${e}`]); break; } }
    for (let e = 0; e <= 9; e++) { const m = v / 10 ** e; if (Number.isInteger(+m.toPrecision(12)) && m >= 100 && m <= 999) { out.push(['4-digit', `${Math.round(m)}${e}`]); break; } }
    if (v < 100 && !Number.isInteger(+v.toPrecision(12))) { const s = String(+v.toPrecision(3)); out.push(['R notation', s.replace('0.', 'R').replace('.', 'R')]); }
    else if (v < 10) out.push(['R notation', `${Math.round(v)}R0`]);
    for (const L of ['Z', 'Y', 'X', 'A', 'B', 'C', 'D', 'E', 'F']) { const base = v / E96M[L]; const i = E96.findIndex((x) => close(x, base)); if (i >= 0) { out.push(['EIA-96 (1%)', `${String(i + 1).padStart(2, '0')}${L}`]); break; } }
    return out;
  }
  function smd($el) {
    const st = WT.store.get('elec.smd', '');
    $el.innerHTML = `<p class="intro">Type the code printed on a surface-mount resistor to get its value, or type a value to get the code. Examples: 103, 4R7, 1002, 01C.</p>
      <form class="calc" onsubmit="return false"><label>Code or value<input id="sv" autocomplete="off" value="${esc(st)}"></label></form><div id="so"></div>
      <p class="foot">3 digits = two digits then a power of ten (±5% parts). 4 digits = three digits then a power of ten (±1% parts). R is the decimal point. Two digits plus a letter is EIA-96 (±1%): the number picks a value from the E96 list and the letter is the multiplier. Tolerance is the usual one for that style, not printed on the part.</p>`;
    const go = () => {
      const t = $el.querySelector('#sv').value.trim(); WT.store.set('elec.smd', t);
      const $o = $el.querySelector('#so'); if (!t) { $o.innerHTML = ''; return; }
      const val = parseSI(t);
      const looksCode = /^\d{3,4}$/.test(t) || /^\d*R\d*$/i.test(t) || /^\d\d[A-Za-z]$/.test(t) || /^0+$/.test(t);
      if (looksCode) {
        const d = decodeSMD(t);
        if (d) { $o.innerHTML = `<div class="out">${row('Value', `<b class="acc">${d.R < 1 && d.R > 0 ? sig(d.R, 3) + ' Ω' : si(d.R, 'Ω', 4)}</b>`, 'hl')}${d.tol ? row('Usual tolerance', esc(d.tol)) : ''}</div>${work([esc(d.how)])}${/^\d+$/.test(t) && val ? `<p class="foot">Read as a code. If ${esc(t)} is a value in ohms, its code is ${encodeSMD(val).map(([k, c]) => `${esc(c)} (${esc(k)})`).join(', ') || 'not a standard one'}.</p>` : ''}`; return; }
      }
      if (val) {
        const codes = encodeSMD(val);
        $o.innerHTML = `<div class="out">${row('Value', `<b class="acc">${val < 1 ? sig(val, 3) + ' Ω' : si(val, 'Ω', 4)}</b>`, 'hl')}${codes.length ? codes.map(([k, c]) => row(k, `<b>${esc(c)}</b>`)).join('') : row('Code', 'no standard 3, 4 or EIA-96 code for this value')}</div>`; return;
      }
      $o.innerHTML = `<div class="out">${row('Not recognised', 'try 103, 4R7, 1002, 01C or 4.7k')}</div>`;
    };
    $el.querySelector('#sv').addEventListener('input', go); go();
  }
  const TABS = [{ key: 'virp', label: 'V I R P' }, { key: 'vdrop', label: 'Voltage drop' }, { key: 'combo', label: 'Series / parallel' }, { key: 'led', label: 'LED resistor' }, { key: 'bat', label: 'Battery' }, { key: 'rcc', label: 'Resistor colours' }, { key: 'smd', label: 'SMD codes' }];
  async function elec() {
    WT.setHeader('Electrical calculators', true);
    let tab = WT.store.get('elec.tab', 'virp');
    WT.$view.innerHTML = `${WT.chips(TABS, tab)}<div id="pane"></div>`;
    const $p = WT.$view.querySelector('#pane');
    async function render() {
      WT.$view.querySelectorAll(':scope > .chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
      await ({ virp, vdrop, combo, led, bat: battery, rcc, smd })[tab]($p);
    }
    WT.$view.querySelector('.chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set('elec.tab', tab); render(); });
    await render();
  }
  WT.section('elec', { name: 'Electrical', desc: 'V I R P, voltage drop, battery, resistors' }, elec);
  WT.parseSI = parseSI; WT.si = si;
})();
