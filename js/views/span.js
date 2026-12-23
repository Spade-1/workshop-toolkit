// Residential span estimator: single-span pine and LVL joists and bearers. Maths in js/calc/beam.js.
(function () {
  'use strict';
  const { esc, row } = WT;
  const BOUNCE = 'bounce';
  const LABEL = { bend: 'Bending strength', shear: 'Shear strength', sag: 'Sag', bounce: 'Bounce' };
  const WARN = '<p class="warn"><b>DRAFT – still being checked. Estimate only, not for design or certification.</b> Single span, even floor load. No roof or wall loads, posts sitting on the beam, cantilevers, bearing or fixings. Removing a load-bearing wall needs an engineer. Check against the maker’s span table.</p>';
  const LINKS = [
    ['Hyne pine floor joist spans', 'https://cdn.prod.website-files.com/630d8e3d270550dd26295c06/64817bcc6de998b2e904a7c7_Hyne-FloorJoist-Span-Table-V1.pdf'],
    ['Hyne pine deck bearer spans', 'https://cdn.prod.website-files.com/630d8e3d270550dd26295c06/68be6f2ecb8a01c73c4b61fe_Deck%20Bearer%20Span%20Table_NEW_V3.pdf'],
    ['Wesbeam LVL design values', 'https://www.wesbeam.com/media/33rnculd/wesb0676_design-criteria-e-beam.pdf'],
  ];
  const DEF = { mode: 'calc', role: 'joist', use: 'floor', mat: 'mgp10', size: '90x45', n: '1', span: '1.5', sp: '450', flw: '1.8', dead: '0.4' };

  function view() {
    WT.setHeader('Span calculator (draft)', true);
    const $root = WT.$view;
    $root.innerHTML = "<div></div>";
    const $el = $root.firstChild; // own node, so handlers go when the section closes
    const B = WT.beam;
    const s = Object.assign({}, DEF, WT.store.get('span', {}));
    const opts = (list, v) => list.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
    const sizes = (m) => B.MAT[m].d.flatMap((d) => B.MAT[m].t.map((b) => [`${d}x${b}`, `${d} × ${b}`]));
    function draw() {
      if (!sizes(s.mat).some((x) => x[0] === s.size)) s.size = s.mat === 'lvl' ? '200x45' : '90x45';
      const j = s.role === 'joist', calc = s.mode === 'calc';
      $el.innerHTML = `${WT.chips([{ key: 'calc', label: 'Calculator' }, { key: 'table', label: 'Quick table' }], s.mode)}${WARN}
        <form class="calc" onsubmit="return false">
        <label>What is it?<select data-f="role">${opts([['joist', 'Joist (one of many, side by side)'], ['bearer', 'Bearer or beam (carries joists)']], s.role)}</select></label>
        <label>Where is it?<select data-f="use">${opts(Object.entries(B.USES).map(([k, u]) => [k, u.name]), s.use)}</select></label>
        <label>Timber<select data-f="mat">${opts(Object.entries(B.MAT).map(([k, m]) => [k, m.name]), s.mat)}</select></label>
        ${calc ? `<label>Size, depth × thickness (mm)<select data-f="size">${opts(sizes(s.mat), s.size)}</select></label>` : ''}
        <label>Pieces nailed or bolted together<select data-f="n">${opts([[1, '1'], [2, '2'], [3, '3']], s.n)}</select></label>
        ${calc ? `<label>Clear span between supports (m)<input data-f="span" inputmode="decimal" value="${esc(s.span)}"></label>` : ''}
        ${j ? `<label>Joist spacing, centre to centre (mm)<input data-f="sp" inputmode="numeric" value="${esc(s.sp)}"></label>`
          : `${calc ? `<label>Floor width the beam carries (m)<input data-f="flw" inputmode="decimal" value="${esc(s.flw)}"></label><p class="intro">Edge bearer: half the joist span. Middle bearer: half of each side added together.</p>` : ''}`}
        <label>Weight of the floor or deck itself (kg/m²)<input data-f="dead" inputmode="numeric" value="${Math.round(s.dead * 100)}"></label>
        </form><div id="out"></div>
        <p class="foot">Method: AS 1720.1 limit state, seasoned timber kept dry. Loads ${B.USES[s.use].q} kPa spread or 1.8 kN at one point. Compared with Hyne, TABMA and Wesbeam tables in 60 cases: never longer, about 6% shorter on average. Outdoor timber needs the right treatment level.</p>
        <p class="foot">${LINKS.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(' · ')}</p>`;
      out();
    }
    function out() {
      const $o = $el.querySelector('#out');
      const width = s.role === 'joist' ? parseFloat(s.sp) / 1000 : parseFloat(s.flw);
      const base = { mat: s.mat, n: +s.n, use: s.use, dead: +s.dead, role: s.role, width };
      if (!(+s.dead >= 0)) { $o.innerHTML = ''; return; }
      if (s.mode === 'table') {
        const cols = s.role === 'joist' ? [0.3, 0.45, 0.6] : [1.2, 1.8, 2.4, 3.6];
        $o.innerHTML = `<p class="intro">Longest single span in metres, ${s.n} piece${s.n > 1 ? 's' : ''}. Columns: ${s.role === 'joist' ? 'joist spacing (mm)' : 'floor width carried (m)'}.</p>
          <table class="tbl"><thead><tr><th>Size</th>${cols.map((c) => `<th>${s.role === 'joist' ? c * 1000 : c}</th>`).join('')}</tr></thead><tbody>${sizes(s.mat).map(([k, t]) => {
            const [d, b] = k.split('x').map(Number);
            return `<tr><td><b>${t}</b></td>${cols.map((c) => { const m = B.maxSpan(Object.assign({}, base, { d, b, width: c })); return `<td>${m ? m.toFixed(1) : '–'}</td>`; }).join('')}</tr>`;
          }).join('')}</tbody></table>`;
        return;
      }
      const span = parseFloat(s.span), [d, b] = s.size.split('x').map(Number);
      if (!(span > 0 && span <= 12 && width > 0 && width <= (s.role === 'joist' ? 0.9 : 6))) {
        $o.innerHTML = `<p class="empty">Enter a span up to 12 m and ${s.role === 'joist' ? 'a spacing up to 900 mm' : 'a floor width up to 6 m'}.</p>`; return;
      }
      const spec = Object.assign({ d, b, span }, base), r = B.check(spec), m = B.maxSpan(spec);
      const worst = Object.keys(LABEL).reduce((a, k) => (r[k] > r[a] ? k : a), BOUNCE);
      const alt = r.ok ? null : sizes(s.mat).map(([k]) => k.split('x').map(Number)).filter(([dd, bb]) => B.check(Object.assign({}, spec, { d: dd, b: bb })).ok)
        .sort((x, y) => x[0] * x[1] - y[0] * y[1])[0];
      $o.innerHTML = `<p class="${r.ok ? 'ok' : 'bad'}" style="font-size:20px;font-weight:700">${r.ok ? 'PASS' : 'FAIL'} – ${s.n > 1 ? s.n + ' × ' : ''}${d} × ${b} over ${span} m</p>
        ${row('Longest span for this size', m ? `${m.toFixed(1)} m` : 'none', 'hl')}
        ${r.ok ? '' : row('Smallest size that passes', alt ? `${alt[0]} × ${alt[1]}` : 'none listed – add a piece or a support', 'hl')}
        ${row('Limited by', LABEL[worst].toLowerCase())}
        <table class="tbl"><thead><tr><th>Check</th><th>Used of limit</th></tr></thead><tbody>${Object.entries(LABEL).map(([k, t]) => `<tr><td>${t}</td><td class="${r[k] <= 1 ? 'ok' : 'bad'}">${Math.round(r[k] * 100)}%</td></tr>`).join('')}</tbody></table>`;
    }
    function set(e) {
      const f = e.target.dataset.f; if (!f) return;
      s[f] = f === 'dead' ? (parseFloat(e.target.value) / 100) : e.target.value;
      WT.store.set('span', s);
      if (e.target.tagName === 'SELECT') draw(); else out();
    }
    $el.oninput = set;
    $el.onclick = (e) => { const c = e.target.closest('.chip'); if (c) { s.mode = c.dataset.k; WT.store.set('span', s); draw(); } };
    draw();
  }
  WT.section('span', { name: 'Span calculator (draft)', desc: 'DRAFT – pine and LVL joists, bearers' }, view);
})();
