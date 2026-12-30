// Residential span estimator: single-span pine and LVL lintels, beams, joists and bearers. Maths in js/calc/beam.js.
(function () {
  'use strict';
  const { esc, row } = WT;
  const BOUNCE = 'bounce';
  const LABEL = { bend: 'Bending strength', shear: 'Shear strength', sag: 'Sag', bounce: 'Bounce' };
  const WARN = '<p class="warn"><b>Rough guide only. Verify before you build.</b> DRAFT, still being checked; not for design or certification. Single span, even load, one load type at a time. No wind, wall or point loads (roof struts, girder trusses, posts), cantilevers, bearing, studs or fixings. A new or wider opening in a load-bearing wall may need approval, and an engineer. Check against the maker’s span table.</p>';
  const LINKS = [
    ['Hyne pine floor joist spans', 'https://cdn.prod.website-files.com/630d8e3d270550dd26295c06/64817bcc6de998b2e904a7c7_Hyne-FloorJoist-Span-Table-V1.pdf'],
    ['Hyne pine deck bearer spans', 'https://cdn.prod.website-files.com/630d8e3d270550dd26295c06/68be6f2ecb8a01c73c4b61fe_Deck%20Bearer%20Span%20Table_NEW_V3.pdf'],
    ['Wesbeam LVL design values', 'https://www.wesbeam.com/media/33rnculd/wesb0676_design-criteria-e-beam.pdf'],
  ];
  const DEF = { mode: 'find', role: 'bearer', use: 'roof', mat: 'mgp10', size: '140x45', n: '2', span: '1.8', sp: '450', flw: '1.0', dead: '0.4', roof: '40', roofw: '7.0', eave: '450', wall: '90' };

  function view() {
    WT.setHeader('Span calculator (draft)', true);
    const $root = WT.$view;
    $root.innerHTML = "<div></div>";
    const $el = $root.firstChild; // own node, so handlers go when the section closes
    const B = WT.beam;
    const s = Object.assign({}, DEF, WT.store.get('span', {}));
    if (s.use !== 'roof' && !B.USES[s.use]) s.use = 'deck'; // balcony was merged with high deck
    const opts = (list, v) => list.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
    const sizes = (m) => B.MAT[m].d.flatMap((d) => B.MAT[m].t.map((b) => [`${d}x${b}`, `${d} × ${b}`]));
    function draw() {
      if (!sizes(s.mat).some((x) => x[0] === s.size)) s.size = s.mat === 'lvl' ? '200x45' : '90x45';
      const roof = s.use === 'roof', j = !roof && s.role === 'joist', calc = s.mode === 'calc', find = s.mode === 'find';
      $el.innerHTML = `${WT.chips([{ key: 'find', label: 'What do I need?' }, { key: 'calc', label: 'Check a size' }, { key: 'table', label: 'Quick table' }], s.mode)}${WARN}
        <form class="calc" onsubmit="return false">
        <label>What’s it holding up?<select data-f="use">${opts([['roof', 'Roof (lintel over an opening, or roof beam)']].concat(Object.entries(B.USES).map(([k, u]) => [k, u.name])), s.use)}</select></label>
        ${roof ? '<p class="intro">For a top or only storey with a trussed roof. Not for a wall with a floor above it.</p>' : `<p class="intro"><b>Floor</b>: inside the house. <b>Low deck</b>: outside, under 1 m off the ground. <b>High deck or balcony</b>: 1 m or more up, including an upstairs balcony; designed for about a third more spread load (2.0 against 1.5 kPa).</p>`}
        ${roof || find ? '' : `<label>What is it?<select data-f="role">${opts([['bearer', 'Beam or bearer (holds up the joists)'], ['joist', 'Joist (sits on the beams)']], s.role)}</select></label>`}
        ${find ? '' : `<label>Timber<select data-f="mat">${opts(Object.entries(B.MAT).map(([k, m]) => [k, m.name]), s.mat)}</select></label>`}
        ${calc ? `<label>Size, depth × thickness (mm)<select data-f="size">${opts(sizes(s.mat), s.size)}</select></label>` : ''}
        ${find ? '' : `<label>Pieces nailed or bolted together<select data-f="n">${opts([[1, '1'], [2, '2'], [3, '3']], s.n)}</select></label>`}
        ${calc || find ? `<label>${roof ? 'Opening width, or span between supports (m)' : 'Clear span between supports (m)'}<input data-f="span" inputmode="decimal" value="${esc(s.span)}"></label>` : ''}
        ${find && roof ? `<label>Wall thickness (stud depth)<select data-f="wall">${opts([[90, '90 mm'], [70, '70 mm'], [0, 'No limit (not in a wall)']], s.wall)}</select></label>` : ''}
        ${roof ? `<label>Roof covering<select data-f="roof">${opts([[40, 'Metal sheet, plasterboard ceiling'], [90, 'Tiles, plasterboard ceiling']], s.roof)}</select></label>
          ${s.mode === 'table' ? '' : `<label>Truss span, outside wall to outside wall (m)<input data-f="roofw" inputmode="decimal" value="${esc(s.roofw)}"></label>
          <label>Eave overhang (mm)<input data-f="eave" inputmode="numeric" value="${esc(s.eave)}"></label>`}` : ''}
        ${roof ? '' : j ? `<label>Joist spacing, centre to centre (mm)<input data-f="sp" inputmode="numeric" value="${esc(s.sp)}"></label>`
          : `${calc || find ? `<label>Floor width the beam carries (m)<input data-f="flw" inputmode="decimal" value="${esc(s.flw)}"></label><p class="intro">How much floor rests on this beam. Edge beam: half the joist length. Middle beam: half the joists on one side plus half on the other. Beams 1 m apart: a middle beam carries 1 m.</p>` : ''}`}
        ${roof ? '' : `<label>Weight of the floor or deck itself (kg/m²)<input data-f="dead" inputmode="numeric" value="${Math.round(s.dead * 100)}"></label>`}
        </form><div id="out"></div>
        <p class="foot">Method: AS 1720.1 limit state, seasoned timber kept dry. ${roof ? 'Roof load 0.25 kPa or 1.4 kN at one point, plus the roof’s own weight. Compared with Hyne and hySPAN lintel tables (single pieces): set so it is not longer than those.' : `Loads ${B.USES[s.use].q} kPa spread or 1.8 kN at one point. Compared with Hyne, TABMA and Wesbeam tables in 60 cases: never longer, about 6% shorter on average. Outdoor timber needs the right treatment level.`}</p>
        <p class="foot">${LINKS.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(' · ')}</p>`;
      out();
    }
    function out() {
      const $o = $el.querySelector('#out');
      const roof = s.use === 'roof', find = s.mode === 'find';
      const j = !roof && !find && s.role === 'joist';
      const rlw = parseFloat(s.roofw) / 2 + (parseFloat(s.eave) || 0) / 1000;
      const width = roof ? rlw : j ? parseFloat(s.sp) / 1000 : parseFloat(s.flw);
      const base = roof ? { mat: s.mat, n: +s.n, roof: +s.roof, width } : { mat: s.mat, n: +s.n, use: s.use, dead: +s.dead, role: j ? 'joist' : 'bearer', width };
      const widthOk = width > 0 && width <= (roof ? 7.5 : j ? 0.9 : 6);
      const ask = `<p class="empty">Enter a span up to 12 m and ${roof ? 'a truss span and eave that give a roof load width up to 7.5 m' : j ? 'a spacing up to 900 mm' : 'a floor width up to 6 m'}.</p>`;
      const loadRow = roof && s.mode !== 'table' && widthOk ? row('Roof load width on it (half the truss span + eave)', `${width.toFixed(1)} m`) : '';
      if (!roof && !(+s.dead >= 0)) { $o.innerHTML = ''; return; }
      if (s.mode === 'table') {
        const cols = roof ? [1.8, 3.0, 4.2, 5.4] : j ? [0.3, 0.45, 0.6] : [1.0, 1.8, 2.4, 3.6];
        $o.innerHTML = `<p class="intro">Longest single span in metres, ${s.n} piece${s.n > 1 ? 's' : ''}. Columns: ${roof ? 'roof load width (m), which is half the truss span plus the eave' : j ? 'joist spacing (mm)' : 'floor width carried (m)'}.</p>
          <table class="tbl"><thead><tr><th>Size</th>${cols.map((c) => `<th>${j ? c * 1000 : c}</th>`).join('')}</tr></thead><tbody>${sizes(s.mat).map(([k, t]) => {
            const [d, b] = k.split('x').map(Number);
            return `<tr><td><b>${t}</b></td>${cols.map((c) => { const m = B.maxSpan(Object.assign({}, base, { d, b, width: c })); return `<td>${m ? m.toFixed(1) : '–'}</td>`; }).join('')}</tr>`;
          }).join('')}</tbody></table>`;
        return;
      }
      const span = parseFloat(s.span), [d, b] = s.size.split('x').map(Number);
      if (!(span > 0 && span <= 12 && widthOk)) { $o.innerHTML = ask; return; }
      if (find) {
        const list = B.options(Object.assign({ span }, base), roof ? +s.wall : 0);
        $o.innerHTML = loadRow + (roof ? '<p class="warn">If a roof strut or girder truss lands over this opening, these sizes don’t apply.</p>' : '') + (list.length ? `<p class="intro">Sizes that work over ${span} m, smallest depth first. Each row is the smallest depth for that timber and number of pieces. Check the yard stocks it.</p>
          <table class="tbl"><thead><tr><th>Size (mm)</th><th>Timber</th><th>Good to</th></tr></thead><tbody>${list.map((o) => `<tr><td><b>${o.n > 1 ? o.n + ' / ' : ''}${o.d} × ${o.b}</b></td><td>${o.mat === 'lvl' ? 'LVL' : o.mat.toUpperCase()}</td><td>${o.max.toFixed(1)} m</td></tr>`).join('')}</tbody></table>
          <p class="intro">“2 / 140 × 45” means two pieces of 140 × 45 fixed together.</p>`
          : '<p class="bad">Nothing listed works. Add a support to shorten the span, or get an engineer (steel or a larger beam).</p>');
        return;
      }
      const jm = !roof && s.role === 'bearer' ? B.maxSpan({ mat: 'mgp10', d: 90, b: 45, n: 1, width: 0.6, use: s.use, dead: +s.dead, role: 'joist' }) : 0;
      const spec = Object.assign({ d, b, span }, base), r = B.check(spec), m = B.maxSpan(spec);
      const checks = Object.entries(LABEL).filter(([k]) => r[k] !== undefined);
      const worst = checks.reduce((a, [k]) => (r[k] > r[a] ? k : a), checks[0][0]);
      const alt = r.ok ? null : sizes(s.mat).map(([k]) => k.split('x').map(Number)).filter(([dd, bb]) => B.check(Object.assign({}, spec, { d: dd, b: bb })).ok)
        .sort((x, y) => x[0] * x[1] - y[0] * y[1])[0];
      $o.innerHTML = `${loadRow}<p class="${r.ok ? 'ok' : 'bad'}" style="font-size:20px;font-weight:700">${r.ok ? 'PASS' : 'FAIL'} – ${s.n > 1 ? s.n + ' × ' : ''}${d} × ${b} over ${span} m</p>
        ${row('Longest span for this size', m ? `${m.toFixed(1)} m` : 'none', 'hl')}
        ${r.ok ? '' : row('Smallest size that passes', alt ? `${alt[0]} × ${alt[1]}` : 'none listed – add a piece or a support', 'hl')}
        ${row('Limited by', LABEL[worst].toLowerCase())}
        ${jm ? `<p class="intro">Joists on top: 90 × 45 (4×2) MGP10 at 600 centres only span about <b>${jm.toFixed(1)} m</b>, so beams can be no further apart than that. Also check your floor or decking boards suit 600 centres.</p>` : ''}
        <table class="tbl"><thead><tr><th>Check</th><th>Used of limit</th></tr></thead><tbody>${checks.map(([k, t]) => `<tr><td>${t}</td><td class="${r[k] <= 1 ? 'ok' : 'bad'}">${Math.round(r[k] * 100)}%</td></tr>`).join('')}</tbody></table>`;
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
  WT.section('span', { name: 'Span calculator (draft)', desc: 'DRAFT – lintels, beams, bearers, joists' }, view);
})();
