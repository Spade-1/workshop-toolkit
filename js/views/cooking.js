// Cooking: kitchen converter (by ingredient, volume, weight, oven temps) recipe scaler and pizza dough.
// Shared cooking data lives here (WT.cookData) and is also used by the Conversions > Cooking tab.
(function () {
  'use strict';
  const { fmt, esc } = WT;
  const lin = (k, d = 2) => ({ toBase: (v) => v * k, fromBase: (b) => b / k, d });

  // grams per 1 / ½ / ⅓ / ¼ Australian metric cup (250 mL). Source: kitchentotable.com.au chart (AU cookery, rounded).
  const ING = [['Water / milk', 250, 125, 85, 60], ['Flour, plain / self-raising', 150, 75, 50, 40], ['Sugar, white', 225, 110, 80, 60], ['Sugar, caster', 220, 115, 80, 60],
    ['Sugar, brown (firmly packed)', 200, 100, 70, 55], ['Sugar, icing', 150, 80, 60, 45], ['Butter', 250, 125, 80, 60], ['Rice, uncooked', 200, 100, 70, 50],
    ['Cheese, grated', 80, 40, 35, 25], ['Coconut, desiccated', 85, 45, 35, 20], ['Breadcrumbs, dry', 90, 45, 30, 25], ['Choc bits', 190, 95, 70, 55],
    ['Sour cream', 235, 125, 85, 65], ['Yoghurt', 260, 130, 90, 70], ['Sultanas', 170, 90, 65, 45]];
  // conventional °C, fan-forced °C (−20), °F (usual recipe rounding), gas mark (standard UK scale)
  const OVEN = [[120, 100, 250, '½', 'Very slow'], [140, 120, 275, '1', 'Very slow'], [150, 130, 300, '2', 'Slow'], [170, 150, 325, '3', 'Moderately slow'], [180, 160, 350, '4', 'Moderate'],
    [190, 170, 375, '5', 'Moderately hot'], [200, 180, 400, '6', 'Hot'], [220, 200, 425, '7', 'Hot'], [230, 210, 450, '8', 'Very hot'], [240, 220, 475, '9', 'Very hot']];
  const COOK = [
    { id: 'ml', label: 'Millilitres (mL)', ...lin(1, 4) }, { id: 'l', label: 'Litres (L)', ...lin(1000, 4) },
    { id: 'tsp', label: 'Teaspoons (5 mL)', ...lin(5, 3) }, { id: 'tbsp', label: 'Tablespoons – Australian (20 mL)', ...lin(20, 3) },
    { id: 'tbspus', label: 'Tablespoons – US / UK (15 mL)', ...lin(14.787, 3) }, { id: 'cup', label: 'Cups – Australian metric (250 mL)', ...lin(250, 3) },
    { id: 'cupus', label: 'Cups – US (237 mL)', ...lin(236.588, 3) }, { id: 'flozus', label: 'Fluid ounces – US', ...lin(29.5735, 3) },
    { id: 'flozuk', label: 'Fluid ounces – UK', ...lin(28.4131, 3) }, { id: 'pt', label: 'Pints – UK / AU (568 mL)', ...lin(568.261, 3) },
  ];
  const WEIGHT = [
    { id: 'g', label: 'Grams (g)', ...lin(1, 2) }, { id: 'kg', label: 'Kilograms (kg)', ...lin(1000, 4) },
    { id: 'oz', label: 'Ounces (oz)', ...lin(28.349523, 2) }, { id: 'lb', label: 'Pounds (lb)', ...lin(453.59237, 3) },
  ];
  // base = conventional °C. Fan-forced ovens run about 20 °C lower for the same recipe.
  const OVENT = [
    { id: 'c', label: '°C – conventional oven (recipe says)', toBase: (v) => v, fromBase: (b) => b, d: 0 },
    { id: 'fan', label: '°C – fan-forced oven (set it to)', toBase: (v) => v + 20, fromBase: (b) => b - 20, d: 0 },
    { id: 'f', label: '°F', toBase: (v) => (v - 32) / 1.8, fromBase: (b) => b * 1.8 + 32, d: 0 },
  ];
  WT.cookData = { ING, OVEN, COOK, lin };

  // ---- quantities: parse "1 1/2", "1/2", "0.5"; show cup/spoon amounts as kitchen fractions
  function parseQty(s) {
    s = String(s).trim(); if (!s) return null;
    let m = s.match(/^(\d+)[\s-]+(\d+)\/(\d+)$/); if (m) return +m[1] + m[2] / m[3];
    m = s.match(/^(\d+)\/(\d+)$/); if (m) return m[1] / m[2];
    const v = parseFloat(s); return isNaN(v) ? null : v;
  }
  const FR = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];
  function kitchenFrac(v) {
    if (v == null || isNaN(v)) return '–';
    let w = Math.floor(v); const f = v - w;
    const best = FR.reduce((a, b) => (Math.abs(b[0] - f) < Math.abs(a[0] - f) ? b : a));
    if (best[0] === 1) w += 1;
    const part = best[0] === 1 ? '' : best[1];
    if (!w && !part) return v > 0 ? '<⅛' : '0';
    return `${w || ''}${part}`;
  }
  const amt = (v) => (v >= 100 ? fmt(v, 0) : v >= 10 ? fmt(v, 1) : fmt(v, 2));

  // ---- converter tab: by ingredient
  function byIngredient($el) {
    const st = WT.store.get('cook.ing', { i: 1, k: 'cup', v: '1' });
    $el.innerHTML = `<form class="calc" onsubmit="return false">
      <label>Ingredient<select id="ci">${ING.map((r, i) => `<option value="${i}">${esc(r[0])}</option>`).join('')}</select></label>
      <label>Grams (g)<input data-k="g" inputmode="decimal"></label>
      <label>Millilitres (mL)<input data-k="ml" inputmode="decimal"></label>
      <label>Cups – Australian (250 mL)<input data-k="cup" inputmode="decimal"></label>
      <label>Tablespoons – Australian (20 mL)<input data-k="tbsp" inputmode="decimal"></label>
      <label>Teaspoons (5 mL)<input data-k="tsp" inputmode="decimal"></label></form>`;
    const $i = $el.querySelector('#ci'), ins = [...$el.querySelectorAll('input')];
    const ML = { ml: 1, cup: 250, tbsp: 20, tsp: 5 };
    $i.value = st.i;
    const gPerMl = () => ING[+$i.value][1] / 250;
    const toMl = (k, v) => (k === 'g' ? v / gPerMl() : v * ML[k]);
    const fromMl = (k, ml) => (k === 'g' ? ml * gPerMl() : ml / ML[k]);
    const D = { g: 0, ml: 0, cup: 2, tbsp: 2, tsp: 1 };
    function update(src) {
      const v = parseQty(src.value), ml = v == null ? null : toMl(src.dataset.k, v);
      WT.store.set('cook.ing', { i: +$i.value, k: src.dataset.k, v: src.value });
      ins.forEach((x) => { if (x !== src) x.value = ml == null ? '' : fmt(fromMl(x.dataset.k, ml), D[x.dataset.k]); });
    }
    ins.forEach((x) => x.addEventListener('input', () => update(x)));
    const last = ins.find((x) => x.dataset.k === st.k) || ins[2];
    $i.addEventListener('change', () => update(last.value ? last : ins.find((x) => x.dataset.k === 'cup')));
    last.value = st.v; update(last);
    $el.insertAdjacentHTML('beforeend', '<p class="foot">Grams come from the grams-per-cup table below (rounded cookery figures; packing changes the weight). Type fractions like 1/2 or 1 1/2 if you like.</p>');
  }

  function converter($el) {
    $el.innerHTML = `<h3 class="sub">By ingredient – cups, spoons ↔ grams</h3><div id="c-ing"></div>
      <h3 class="sub">Volume</h3><div id="c-vol"></div>
      <h3 class="sub">Weight</h3><div id="c-wt"></div>
      <h3 class="sub">Oven temperature</h3><div id="c-tmp"></div>
      <table class="tbl"><thead><tr><th>°C</th><th>Fan °C</th><th>°F</th><th>Gas</th><th></th></tr></thead><tbody>
      ${OVEN.map((o) => `<tr><td><b>${o[0]}</b></td><td>${o[1]}</td><td>${o[2]}</td><td>${o[3]}</td><td><small>${o[4]}</small></td></tr>`).join('')}</tbody></table>
      <h3 class="sub">Grams per cup <small>(Australian 250 mL cup)</small></h3>
      <table class="tbl"><thead><tr><th>Ingredient</th><th>1</th><th>½</th><th>⅓</th><th>¼</th></tr></thead><tbody>
      ${ING.map((r) => `<tr><td>${esc(r[0])}</td><td><b>${r[1]}</b></td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join('')}</tbody></table>
      <p class="foot">Australian recipes use a 20 mL tablespoon (4 tsp) and 250 mL cup; US and UK use 15 mL and about 237 mL. Teaspoon is 5 mL everywhere. Fan-forced ovens run about 20 °C lower. °F and gas marks are the usual recipe roundings (180 °C ≈ 350 °F, gas 4). Grams per cup: kitchentotable.com.au chart (rounded cookery figures).</p>`;
    byIngredient($el.querySelector('#c-ing'));
    WT.unitConverter($el.querySelector('#c-vol'), COOK, 'ckvol');
    WT.unitConverter($el.querySelector('#c-wt'), WEIGHT, 'ckwt');
    WT.unitConverter($el.querySelector('#c-tmp'), OVENT, 'cktmp');
  }

  // ---- recipe scaler
  const SU = [['g', 'g'], ['kg', 'kg'], ['ml', 'mL'], ['l', 'L'], ['tsp', 'tsp'], ['tbsp', 'tbsp'], ['cup', 'cup'], ['oz', 'oz'], ['lb', 'lb'], ['ea', 'each']];
  function showAmt(v, u) {
    if (u === 'cup' || u === 'tsp' || u === 'tbsp') return `${kitchenFrac(v)} ${u === 'cup' ? (v > 1.0625 ? 'cups' : 'cup') : u}`;
    if (u === 'ea') return fmt(v, 2);
    return `${amt(v)} ${u === 'ml' ? 'mL' : u === 'l' ? 'L' : u}`;
  }
  function equiv(v, u) { // metric equivalent, where there is one
    if (u === 'cup') return `${fmt(v * 250, 0)} mL`;
    if (u === 'tbsp') return `${fmt(v * 20, 0)} mL`;
    if (u === 'tsp') return `${fmt(v * 5, 1)} mL`;
    if (u === 'oz') return `${fmt(v * 28.35, 0)} g`;
    if (u === 'lb') return `${fmt(v * 453.6, 0)} g`;
    if (u === 'g' && v >= 1000) return `${fmt(v / 1000, 2)} kg`;
    if (u === 'kg' && v < 1) return `${fmt(v * 1000, 0)} g`;
    if (u === 'ml' && v >= 1000) return `${fmt(v / 1000, 2)} L`;
    if (u === 'l' && v < 1) return `${fmt(v * 1000, 0)} mL`;
    return '';
  }
  function scaler($el) {
    const st = WT.store.get('cook.scale', { from: '4', to: '6', rows: [{ n: 'Plain flour', q: '1 1/2', u: 'cup' }, { n: 'Butter', q: '125', u: 'g' }, { n: 'Eggs', q: '2', u: 'ea' }] });
    $el.innerHTML = `<form class="calc" onsubmit="return false">
      <div class="row2"><label>Recipe makes (serves)<input id="sf" inputmode="decimal"></label><label>I want (serves)<input id="st" inputmode="decimal"></label></div>
      <h3 class="sub">Ingredients <small>(as written in the recipe)</small></h3><div id="srows"></div>
      <button class="btn" id="sadd" type="button">+ Add ingredient</button></form><div id="sout" style="margin-top:14px"></div>`;
    const $f = $el.querySelector('#sf'), $t = $el.querySelector('#st'), $r = $el.querySelector('#srows'), $o = $el.querySelector('#sout');
    $f.value = st.from; $t.value = st.to;
    const rowHtml = (r) => `<div class="row2 srow"><input class="sn" placeholder="Ingredient" value="${esc(r.n)}"><input class="sq" inputmode="decimal" placeholder="Qty" value="${esc(r.q)}">
      <select class="su">${SU.map((u) => `<option value="${u[0]}"${u[0] === r.u ? ' selected' : ''}>${u[1]}</option>`).join('')}</select><button class="btn sx" type="button" aria-label="Remove ingredient">✕</button></div>`;
    $r.innerHTML = st.rows.map(rowHtml).join('');
    function read() {
      return { from: $f.value, to: $t.value, rows: [...$r.querySelectorAll('.srow')].map((d) => ({ n: d.querySelector('.sn').value, q: d.querySelector('.sq').value, u: d.querySelector('.su').value })) };
    }
    function out() {
      const s = read(); WT.store.set('cook.scale', s);
      const a = parseQty(s.from), b = parseQty(s.to);
      if (!a || !b || a <= 0 || b <= 0) { $o.innerHTML = '<p class="empty">Enter how many it serves now and how many you want.</p>'; return; }
      const k = b / a, rows = s.rows.filter((r) => parseQty(r.q) != null);
      $o.innerHTML = `<div class="out"><div class="kv hl"><span>Scale factor</span><b>× ${fmt(k, 3)}</b></div></div>
        <table class="tbl wrapf"><thead><tr><th>Ingredient</th><th>Original</th><th>Scaled</th></tr></thead><tbody>
        ${rows.map((r) => { const q = parseQty(r.q), v = q * k, e = equiv(v, r.u); return `<tr><td>${esc(r.n || '–')}</td><td>${esc(showAmt(q, r.u))}</td><td><b>${esc(showAmt(v, r.u))}</b>${e ? `<br><small>≈ ${esc(e)}</small>` : ''}</td></tr>`; }).join('')}</tbody></table>
        <p class="foot">Quantities scale in a straight line. Baking time, tin size, salt, spices and raising agents often need judgement when you change the batch size a lot. Cups are Australian 250 mL, tablespoons 20 mL, teaspoons 5 mL. Cup and spoon amounts are rounded to the nearest ⅛.</p>`;
    }
    $el.addEventListener('input', out);
    $el.addEventListener('change', out);
    $el.querySelector('#sadd').addEventListener('click', () => { $r.insertAdjacentHTML('beforeend', rowHtml({ n: '', q: '', u: 'g' })); out(); $r.lastElementChild.querySelector('.sn').focus(); });
    $r.addEventListener('click', (e) => { const x = e.target.closest('.sx'); if (!x) return; x.closest('.srow').remove(); out(); });
    out();
  }

  // ---- pizza dough (recipe as supplied to Aaron; baker's % are fixed, weights scale with size, count and thickness)
  const PZ_BASE = 1509.797685 * (480 / 425), PZ_BALL = 2550 / 1509.797685;
  const PZ_THICK = [{ key: '1.8', label: 'Thin' }, { key: '2.11', label: 'Regular' }, { key: '2.75', label: 'Thick' }];
  const PZ_ING = [['Bread flour', '12–14 % protein', 1], ['Water', 'Cold, under 15.6 °C', 0.62], ['Yeast', 'Active dry', 0.004], ['Salt', '', 0.025], ['Sugar', '', 0.02], ['Olive oil', '', 0.033]];
  const PZ_STEPS = ['Cool water to under 15.6 °C', 'Mix water + active dry yeast', 'Add flour + olive oil, mix 2 min', 'Add sugar and salt on low', 'Mix 10 more minutes', 'Cover, rest 1–3 hours', 'Shape into balls, seal seam', 'Cold ferment in the fridge (3 °C) 2–4 days, 3 ideal', 'Bring to room temperature before using'];
  function pizza($el) {
    const st = WT.store.get('cook.pizza', { cm: 40, n: 6, t: '2.11' });
    $el.innerHTML = `<form class="calc" onsubmit="return false">
      <label><span>Pizza diameter: <b id="pcmv"></b></span><input id="pcm" type="range" min="25" max="51" step="1"></label>
      <label><span>Number of pizzas: <b id="pnv"></b></span><input id="pn" type="range" min="1" max="10" step="1"></label></form>
      <h3 class="sub">Crust thickness</h3><div id="pt"></div><div id="pout" style="margin-top:14px"></div>`;
    const $c = $el.querySelector('#pcm'), $n = $el.querySelector('#pn'), $t = $el.querySelector('#pt'), $o = $el.querySelector('#pout');
    $c.value = st.cm; $n.value = st.n;
    let t = st.t, text = '';
    function out() {
      const cm = +$c.value, n = +$n.value, size = `${cm} cm (${fmt(cm / 2.54, 1)} in)`;
      const flour = PZ_BASE * Math.pow(cm / 2.54 / 16, 2) * (n / 6) * (+t / 2.11), ball = Math.round(flour * PZ_BALL / n);
      const rows = PZ_ING.map(([name, note, k]) => ({ name, note, a: `${name === 'Yeast' ? (flour * k).toFixed(1) : Math.round(flour * k)} g`, pc: `${fmt(k * 100, 1)} %` }));
      const thick = PZ_THICK.find((x) => x.key === t).label;
      WT.store.set('cook.pizza', { cm, n, t });
      $el.querySelector('#pcmv').textContent = size; $el.querySelector('#pnv').textContent = n;
      $t.innerHTML = WT.chips(PZ_THICK, t);
      $o.innerHTML = `<div class="out">${WT.row('Dough ball', `${ball} g × ${n}`, 'hl')}${WT.row('Cold ferment', '2–4 days (3 ideal)')}</div>
        <table class="tbl wrapf"><thead><tr><th>Ingredient</th><th>Amount</th><th>Baker's %</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>${r.name}${r.note ? `<br><small>${r.note}</small>` : ''}</td><td><b>${r.a}</b></td><td>${r.pc}</td></tr>`).join('')}</tbody></table>
        <h3 class="sub">Method</h3><table class="tbl wrapl"><thead><tr><th>Step</th><th>Do this</th></tr></thead><tbody>
        ${PZ_STEPS.map((x, i) => `<tr><td>${i + 1}</td><td style="text-align:left">${x}</td></tr>`).join('')}</tbody></table>
        <button class="btn" id="pcopy" type="button">Copy recipe</button>`;
      text = `PIZZA DOUGH\n${n} × ${size}, ${thick.toLowerCase()}. Dough balls ${ball} g\n\n${rows.map((r) => `${r.name}: ${r.a} (${r.pc})`).join('\n')}\n\n${PZ_STEPS.map((x, i) => `${i + 1}. ${x}`).join('\n')}`;
    }
    // listeners sit on this tab's own elements so they go away when the tab changes
    $c.addEventListener('input', out); $n.addEventListener('input', out);
    $t.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; t = b.dataset.k; out(); });
    $o.addEventListener('click', async (e) => { const b = e.target.closest('#pcopy'); if (!b) return; try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch (_) { b.textContent = 'Copy unavailable'; } });
    out();
  }

  // ---- poolish pizza dough: MASTER = family recipe sheet PDF (2 pages), wording kept close to it; baker's % on 1000 g total flour
  const PL = [
    { h: 'Day 1 – Poolish <small>(first ferment)</small>', ing: [['300 mL water, room temperature (21–23 °C)', '30 %'], ['5 g honey', '0.5 %'], ['5 g dry yeast', '0.5 %'], ['300 g “00” flour', '30 %']],
      steps: ['Mix the water with the honey and yeast until all melted together, in a large plastic bowl with a spoon.', 'Then mix in all the flour for about 5 minutes with the spoon.', 'Cover with the lid and leave for 1 hour at room temperature to activate the yeast, then put it in the fridge for 16 to 24 hours.'] },
    { h: 'Day 2 – Pizza dough <small>(second ferment)</small>', ing: [['400 mL water, room temperature', '40 %'], ['700 g “00” flour', '70 %'], ['25 g fine sea salt', '2.5 %'], ['10 g olive oil', '1 %']],
      steps: ['Remove the poolish from the fridge and let it rest for approximately 1 hour, until room temperature.', 'Mix the poolish prior to mixing the other ingredients.', 'Place the mix into the dough mixer.', 'Add the 400 mL of room temperature water and mix.', 'Add the 10 g olive oil and mix.', 'Add the 25 g of sea salt and mix.',
        'Add the 700 g of “00” flour bit by bit and mix.', 'Mix in the mixer on speed 1. Do not let the dough go past 26 °C.', 'Once mixed, increase to speed 2, then 3.', 'Place the dough on the counter and mix. If sticky, add olive oil to your hands.',
        'Once smooth, make it into a dough ball.', 'Cover the dough ball for 20 minutes on the counter top.', 'Uncover, put some olive oil in your hands and make the dough ball smooth.', 'Place in a larger plastic container with olive oil and cover with the lid.', 'Place the container in the fridge for 16 to 24 hours.'] },
    { h: 'Day 3 – Making dough balls', ing: [],
      steps: ['Let rest for approximately 1–2 hours to room temperature.', 'Remove the dough from the bowl onto the counter top with a small amount of flour.', 'Divide the dough into small dough balls of 280 grams each.', 'Reclose the dough balls prior to placing them into the dough box.', 'Rest the dough balls for 2–4 hours before use.'] },
  ];
  function poolish($el) {
    $el.innerHTML = `<h3 class="sub">Pizza dough with poolish, double fermented</h3>
      ${PL.map((x) => `<h3 class="sub">${x.h}</h3>
      ${x.ing.length ? `<table class="tbl wrapf"><thead><tr><th>Ingredient</th><th>Baker's %</th></tr></thead><tbody>${x.ing.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table>` : ''}
      <table class="tbl wrapl"><thead><tr><th>Step</th><th>Method</th></tr></thead><tbody>${x.steps.map((t, i) => `<tr><td>${i + 1}</td><td style="text-align:left">${t}</td></tr>`).join('')}</tbody></table>`).join('')}
      <p class="foot">Baker's % is each weight against the total flour of 1000 g (poolish plus dough), taking 1 mL of water as 1 g. Water 70 % overall. Total about 1745 g, which is 6 balls of 280 g with about 65 g left over.</p>`;
  }

  // ---- Uncle P beef (slow-cooked brisket; cleaned-up wording)
  const BEEF = {
    sum: 'Slow-cooked brisket. Oven 90–100 °C, 12–18 h.',
    ing: [['Beef brisket', '1.5–2 kg (Woolworths or Coles)'], ['Carrots', '3'], ['Celery', '3 sticks'], ['Garlic', '3 cloves'], ['Brown onion', '½'],
      ['Olive oil', '1–1.5 tbsp for the pot, plus a light coating on the beef'], ['Cracked pepper and salt', 'to coat the beef'], ['Water', '200 mL'], ['Casserole dish with a lid', '']],
    steps: ['Preheat the oven to 90–100 °C.', 'Rub the beef all over with olive oil, then coat with cracked pepper and salt.', 'Grate or dice the vegetables. Keep the garlic and onion separate from the carrot and celery.',
      'Heat 1–1.5 tbsp olive oil in the casserole on the hotplate.', 'Add the garlic and onion. Cook 2–4 min until the onion is translucent.', 'Add the carrot and celery and mix through. Take the dish off the heat.',
      'Add the beef and 200 mL water.', 'Put the lid on and place the dish in the oven.', 'Cook for at least 10 h.', 'If the lid seal is loose, check at about 6 h and top up the water if it has evaporated.',
      'After 12–18 h the beef should fall apart under a knife and fork.', 'Serve with the liquid and vegetables as a jus.'],
  };
  function beef($el) {
    $el.innerHTML = `<h3 class="sub">Uncle P beef</h3><p>${BEEF.sum}</p>
      <table class="tbl wrapf"><thead><tr><th>Ingredient</th><th>Amount</th></tr></thead><tbody>${BEEF.ing.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table>
      <h3 class="sub">Method</h3><table class="tbl wrapl"><thead><tr><th>Step</th><th>Do this</th></tr></thead><tbody>${BEEF.steps.map((t, i) => `<tr><td>${i + 1}</td><td style="text-align:left">${t}</td></tr>`).join('')}</tbody></table>`;
  }

  // ---- Recipe cards (data/recipes/*.json, layout v1): list comes from data/recipes/index.json
  function amount(it) {
    if (it.qty == null) return '–';
    if (it.unit === 'cup' && it.mL != null) return `${fmt(it.mL, 0)} mL`;
    if (it.unit === 'each') return fmt(it.qty, 2);
    return `${fmt(it.qty, 2)} ${it.unit}`;
  }
  // ---- Recipe page (card, layout v1)
  const scaleAmt = (it, f) => {
    if (it.qty == null) return '–';
    if (f === 1) return amount(it);
    const q = it.qty * f;
    if (it.unit === 'cup' && it.mL != null) return `${fmt(it.mL * f, 0)} mL`;
    if (it.unit === 'each') return `${it.approx ? 'about ' : ''}${fmt(q, 1)}`;
    return `${fmt(q, 2)} ${it.unit}`;
  };
  function ingText(c, f) {
    return c.ingredients.map((g) => `${g.group ? g.group + '\n' : ''}${g.items.map((it) => `${scaleAmt(it, f)} ${it.item}${it.prep ? ', ' + it.prep : ''}`.replace(/^– /, '')).join('\n')}`).join('\n\n');
  }
  let wake = null;
  const wakeOff = () => { try { if (wake) wake.release(); } catch (e) { /* ignore */ } wake = null; };
  window.addEventListener('hashchange', () => { if (!/^#cooking\/r\//.test(location.hash)) wakeOff(); });
  function cardPage($el, c) {
    const key = 'cook.favs', isFav = () => WT.store.get(key, []).includes(c.id);
    const un = (c.serves && c.serves.unit && c.serves.unit !== 'none') ? c.serves.unit : 'serves';
    const base = c.serves && c.serves.value != null ? c.serves.value : null;
    let f = 1;
    const badge = c.status !== 'confirmed' ? `<span class="badge">${c.status === 'reviewed' ? 'REVIEWED' : 'DRAFT'}</span>` : '';
    const meta = [c.time && c.time.totalMin != null ? `${c.time.totalMin} min` : '', base != null ? `${base} ${un}${c.serves.basis === 'estimated' ? ' (est.)' : ''}` : '', (c.source && (c.source.person || c.source.type)) || ''].filter(Boolean).map(esc).join(' · ');
    $el.innerHTML = `<a class="back" href="#cooking">‹ Recipes</a>
      <div class="rhead"><h3 class="sub">${esc(c.title)}</h3><button class="star" id="star" aria-label="Favourite">${isFav() ? '★' : '☆'}</button></div>
      <p class="rmeta">${meta} ${badge}</p><p>${esc(c.summary)}</p>
      ${c.status !== 'confirmed' ? `<p class="unc-banner">Copied from the source, not yet confirmed.${c.kind === 'non-food' ? ' Not food.' : ''}</p>` : ''}
      <div class="jump"><button data-j="ing">Ingredients</button><button data-j="met">Method</button>${c.notes.length || c.openItems.length ? '<button data-j="not">Notes</button>' : ''}<button data-j="org">Original</button></div>
      ${base != null ? `<div class="scalebar">Scale <button class="btn" data-s="-1">–</button> <b id="sv">${fmt(base, 2)}</b> ${esc(un)} <button class="btn" data-s="1">+</button></div>` : ''}
      <div id="ing"></div>
      <p><button class="btn" id="cp">Copy ingredients</button> <button class="btn" id="wk">Keep screen on</button></p>
      <div id="met"><h3 class="sub">Method</h3>${methodHtml(c)}</div>
      ${c.equipment.length ? `<h3 class="sub">Equipment</h3><ul class="notes">${c.equipment.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      <div id="not">${c.notes.length ? `<h3 class="sub">Notes</h3><ul class="notes">${c.notes.map((x) => `<li><small>${esc(x.type)}</small> ${esc(x.text)}${x.by ? ` <small>– ${esc(x.by)}</small>` : ''}</li>`).join('')}</ul>` : ''}
      ${c.openItems.length ? `<h3 class="sub">To check</h3><ul class="notes">${c.openItems.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
      ${nutHtml(c.nutrition)}
      <div id="org"><h3 class="sub">Original</h3><pre class="orig">${esc(c.original.text)}</pre></div>
      <p class="foot">Amounts are metric (Australian cup 250 mL, tablespoon 20 mL). The small line under an amount is how the source wrote it.</p>`;
    const $i = $el.querySelector('#ing');
    function ings() {
      $i.innerHTML = `<h3 class="sub">Ingredients</h3>` + c.ingredients.map((g) => `${g.group ? `<h4 class="sub2">${esc(g.group)}</h4>` : ''}
      <table class="tbl wrapf"><tbody>${g.items.map((it) => { const a = scaleAmt(it, f), orig = f === 1 && it.asWritten && it.asWritten.toLowerCase().replace(/\s/g, '') !== a.toLowerCase().replace(/\s/g, '');
        return `<tr><td>${esc(it.item)}${it.prep ? ', ' + esc(it.prep) : ''}${it.note ? `<br><small>${esc(it.note)}</small>` : ''}</td><td>${esc(a)}${orig ? `<br><small>${esc(it.asWritten)}</small>` : ''}</td></tr>`; }).join('')}</tbody></table>`).join('');
    }
    ings();
    $el.addEventListener('click', async (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'star') { const L = WT.store.get(key, []), i = L.indexOf(c.id); if (i >= 0) L.splice(i, 1); else L.push(c.id); WT.store.set(key, L); t.textContent = isFav() ? '★' : '☆'; }
      else if (t.dataset.j) { const n = $el.querySelector('#' + t.dataset.j); if (n) window.scrollTo({ top: n.getBoundingClientRect().top + window.scrollY - 96, behavior: 'smooth' }); }
      else if (t.dataset.s) {
        const step = base >= 10 ? 1 : (base >= 2 ? 1 : 0.5); const cur = base * f; const nv = Math.max(step, cur + (+t.dataset.s) * step);
        f = nv / base; $el.querySelector('#sv').textContent = fmt(nv, 2); ings();
      } else if (t.id === 'cp') { const ok = await WT.copy(ingText(c, f)); t.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => { t.textContent = 'Copy ingredients'; }, 1500); }
      else if (t.id === 'wk') {
        if (wake) { wakeOff(); t.textContent = 'Keep screen on'; return; }
        try { wake = await navigator.wakeLock.request('screen'); t.textContent = 'Screen on (tap to stop)'; wake.addEventListener('release', () => { wake = null; t.textContent = 'Keep screen on'; }); }
        catch (err) { t.textContent = 'Not supported here'; }
      }
    });
  }
  function methodHtml(c) {
    let last = null, out = '<ol class="steps">';
    c.steps.forEach((st, i) => { if (st.group && st.group !== last) out += `</ol><h4 class="sub2">${esc(st.group)}</h4><ol class="steps" start="${i + 1}">`; last = st.group; out += `<li>${st.label ? `<b>${esc(st.label)}</b> ` : ''}${esc(st.text)}</li>`; });
    return out + '</ol>';
  }
  function nutHtml(n) {
    return n ? `<h3 class="sub">Per serving (as printed)</h3>${WT.row('Energy', `${esc(n.energyKJ)} kJ (${esc(n.energyCal)} cal)`)}${WT.row('Fat', `${esc(n.fatG)} g (${esc(n.saturatedFatG)} g saturated)`)}${WT.row('Carbohydrate', `${esc(n.carbohydrateG)} g`)}${WT.row('Protein', `${esc(n.proteinG)} g`)}${WT.row('Fibre', `${esc(n.fibreG)} g`)}` : '';
  }
  function cardView($el, id) {
    $el.innerHTML = '<p class="intro">Loading…</p>';
    WT.load(`data/recipes/${id}.json`).then((c) => { if ($el.isConnected) cardPage($el, c); })
      .catch(() => { if ($el.isConnected) $el.innerHTML = '<a class="back" href="#cooking">‹ Recipes</a><p class="warn">Could not load this recipe. Open it once while online to save it for offline use.</p>'; });
  }

  // ---- Recipes list: search + filters + favourites + recent. Old hard-coded recipes appear as legacy rows until converted (stage 2).
  const LEGACY = [
    { id: 'poolish-pizza', title: 'Poolish pizza dough', kind: 'food', course: 'base', mainIngredient: 'other', totalMin: null, serves: null, sourceType: 'family', sourcePerson: '', status: 'confirmed', tags: ['pizza', 'dough'], legacy: true },
    { id: 'uncle-p-beef', title: 'Uncle P beef', kind: 'food', course: 'main', mainIngredient: 'beef', totalMin: null, serves: null, sourceType: 'family', sourcePerson: 'Uncle P', status: 'confirmed', tags: ['brisket', 'slow-cook'], legacy: true },
  ];
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  async function recipesList($el) {
    let X = []; try { X = (await WT.load('data/recipes/index.json')).recipes; } catch (e) { /* offline, nothing cached */ }
    const all = [...LEGACY.filter((l) => !X.some((r) => r.id === l.id)), ...X];
    const S = { q: '', fav: false, recent: false, other: false, course: '', main: '', sort: WT.store.get('cook.sort', 'az') };
    const uniq = (k) => [...new Set(all.filter((r) => r.kind === 'food').map((r) => r[k]).filter(Boolean))].sort();
    const courses = uniq('course'), mains = uniq('mainIngredient');
    $el.innerHTML = `<input class="search" id="q" type="search" placeholder="Search recipes" aria-label="Search recipes">
      <div class="chips small" id="f1"></div><div class="chips small" id="f2"></div><div class="chips small" id="f3"></div>
      <p class="foot" id="cnt"></p><div id="rows"></div>
      <p><button class="btn" id="off">Save all recipes for offline</button> <small id="offs"></small></p>`;
    const chip = (k, label, on) => `<button class="chip" data-k="${k}" aria-selected="${on}">${label}</button>`;
    function draw() {
      const fav = WT.store.get('cook.favs', []), rec = WT.store.get('cook.recent', []);
      $el.querySelector('#f1').innerHTML = chip('all', 'All', !S.fav && !S.recent && !S.other) + chip('fav', '★ Favourites', S.fav) + chip('recent', 'Recent', S.recent) + (all.some((r) => r.kind !== 'food') ? chip('other', 'Not food', S.other) : '');
      $el.querySelector('#f2').innerHTML = courses.map((x) => chip('c:' + x, cap(x), S.course === x)).join('');
      $el.querySelector('#f3').innerHTML = mains.map((x) => chip('m:' + x, cap(x), S.main === x)).join('') + chip('s:az', 'A–Z', S.sort === 'az') + chip('s:fast', 'Quickest', S.sort === 'fast');
      const q = S.q.trim().toLowerCase();
      let L = all.filter((r) => (S.other ? r.kind !== 'food' : r.kind === 'food') && (!S.fav || fav.includes(r.id)) && (!S.recent || rec.includes(r.id)) &&
        (!S.course || r.course === S.course) && (!S.main || r.mainIngredient === S.main) &&
        (!q || [r.title, r.course, r.mainIngredient, r.sourcePerson, ...(r.tags || [])].join(' ').toLowerCase().includes(q)));
      if (S.recent) L.sort((a, b) => rec.indexOf(a.id) - rec.indexOf(b.id));
      else if (S.sort === 'fast') L.sort((a, b) => (a.totalMin ?? 1e9) - (b.totalMin ?? 1e9) || a.title.localeCompare(b.title));
      else L.sort((a, b) => a.title.localeCompare(b.title));
      $el.querySelector('#cnt').textContent = `${L.length} of ${all.length} recipes`;
      $el.querySelector('#rows').innerHTML = L.map((r) => {
        const m = [cap(r.course), r.totalMin != null ? r.totalMin + ' min' : '', r.serves != null && r.serves !== '' ? (typeof r.serves === 'object' ? r.serves.value : r.serves) + ' serves' : '', r.sourcePerson || r.sourceType].filter(Boolean).map(esc).join(' · ');
        return `<a class="rrow" href="#cooking/r/${esc(r.id)}"><span><b>${esc(r.title)}</b>${r.status && r.status !== 'confirmed' ? ' <span class="badge">DRAFT</span>' : ''}<br><small>${m}</small></span><span class="star" data-fav="${esc(r.id)}">${fav.includes(r.id) ? '★' : '☆'}</span></a>`;
      }).join('') || '<p class="empty">No recipes match.</p>';
    }
    $el.addEventListener('input', (e) => { if (e.target.id === 'q') { S.q = e.target.value; draw(); } });
    $el.addEventListener('click', async (e) => {
      const f = e.target.closest('[data-fav]');
      if (f) { e.preventDefault(); const L = WT.store.get('cook.favs', []), i = L.indexOf(f.dataset.fav); if (i >= 0) L.splice(i, 1); else L.push(f.dataset.fav); WT.store.set('cook.favs', L); draw(); return; }
      const c = e.target.closest('.chip');
      if (c) {
        const [t, v] = c.dataset.k.split(':');
        if (t === 'all') { S.fav = S.recent = S.other = false; S.course = S.main = ''; }
        else if (t === 'fav') { S.fav = !S.fav; S.recent = S.other = false; }
        else if (t === 'recent') { S.recent = !S.recent; S.fav = S.other = false; }
        else if (t === 'other') { S.other = !S.other; S.fav = S.recent = false; }
        else if (t === 'c') S.course = S.course === v ? '' : v;
        else if (t === 'm') S.main = S.main === v ? '' : v;
        else if (t === 's') { S.sort = v; WT.store.set('cook.sort', v); }
        draw(); return;
      }
      if (e.target.id === 'off') {
        const s = $el.querySelector('#offs'); let n = 0;
        for (const r of X) { try { await fetch(`data/recipes/${r.id}.json`); n++; s.textContent = `${n} of ${X.length}`; } catch (err) { s.textContent = 'Offline, try again with signal'; return; } }
        s.textContent = `Saved ${n} for offline`;
      }
    });
    draw();
  }

  // Cooking > Recipes (list / recipe page) and Cooking > Calculators
  const TOP = [{ key: 'rec', label: 'Recipes' }, { key: 'calc', label: 'Calculators' }];
  const CALC = [{ key: 'conv', label: 'Converter' }, { key: 'scale', label: 'Recipe scaler' }, { key: 'pizza', label: 'Pizza calculator' }];
  const pick = (list, k) => (list.some((t) => t.key === k) ? k : list[0].key);
  function cooking() {
    const m = location.hash.match(/^#cooking\/r\/(.+)$/);
    WT.setHeader('Cooking', true);
    if (m) {
      const id = decodeURIComponent(m[1]);
      const R = WT.store.get('cook.recent', []).filter((x) => x !== id); R.unshift(id); WT.store.set('cook.recent', R.slice(0, 10));
      WT.$view.innerHTML = '<div id="pane"></div>';
      const $c = WT.$view.querySelector('#pane');
      if (id === 'poolish-pizza') { $c.innerHTML = '<a class="back" href="#cooking">‹ Recipes</a><div id="lg"></div>'; poolish($c.querySelector('#lg')); }
      else if (id === 'uncle-p-beef') { $c.innerHTML = '<a class="back" href="#cooking">‹ Recipes</a><div id="lg"></div>'; beef($c.querySelector('#lg')); }
      else cardView($c, id);
      return;
    }
    let top = pick(TOP, WT.store.get('cook.top', 'rec'));
    let calc = pick(CALC, WT.store.get('cook.calc', 'conv'));
    WT.$view.innerHTML = `${WT.chips(TOP, top)}<div id="sub"></div><div id="pane"></div>`;
    const $s = WT.$view.querySelector('#sub'), $p = WT.$view.querySelector('#pane');
    function render() {
      WT.$view.querySelectorAll(':scope > .chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === top));
      $s.innerHTML = top === 'calc' ? WT.chips(CALC, calc).replace('class="chips"', 'class="chips small"') : '';
      const $c = document.createElement('div'); $p.replaceChildren($c);
      if (top === 'rec') recipesList($c);
      else if (calc === 'scale') scaler($c); else if (calc === 'pizza') pizza($c); else converter($c);
    }
    WT.$view.querySelector(':scope > .chips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return; top = b.dataset.k; WT.store.set('cook.top', top); render();
    });
    $s.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return; calc = b.dataset.k; WT.store.set('cook.calc', calc); render();
    });
    render();
  }

  WT.section('cooking', { name: 'Cooking', desc: 'Recipes, cups, spoons, grams, oven temps, recipe scaler, pizza dough', group: 'Cooking' }, cooking);
})();
