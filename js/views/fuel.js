// Automotive: fuel injector size, fuel pump size, fuel-related conversions. Results are estimates for planning.
(function () {
  'use strict';
  const { row, esc } = WT;
  const HP = { kW: 1.34102, HP: 1, PS: 0.98632 };           // to HP
  const BSFC = { na: 0.5, turbo: 0.6, super: 0.6 };          // petrol, lb/hp·h
  const FUEL = { petrol: ['Petrol', 1], e85: ['E85', 1.4], e98: ['E98', 1.5], meth: ['Methanol', 2.2] }; // volume vs petrol
  const CC_PER_LBH = 10.5;                                    // petrol
  const L_PER_LB = 3.785411784 / 6.1;                         // petrol, 6.1 lb/US gal
  const KPA = { kPa: 1, bar: 100, psi: 6.894757 };
  const TABS = [{ key: 'size', label: 'Sizing' }, { key: 'conv', label: 'Convert' }, { key: 'press', label: 'Flow at pressure' }];

  const num = (el) => { const v = parseFloat(el.value); return isFinite(v) && v > 0 ? v : null; };
  const sig = (n) => (n == null || !isFinite(n) ? '–' : String(+(+n).toPrecision(4)));
  const opts = (o, label) => Object.entries(o).map(([k, v]) => `<option value="${k}">${label ? label(k, v) : k}</option>`).join('');
  const inp = (id, label, ph) => `<label>${label}<input id="${id}" inputmode="decimal"${ph ? ` placeholder="${ph}"` : ''}></label>`;
  const sel = (id, label, body) => `<label>${label}<select id="${id}">${body}</select></label>`;
  // Wire a form: restore saved values, show current defaults as placeholders, recalculate on any input.
  function wire($p, key, defaults, calc) {
    const st = Object.assign({}, defaults, WT.store.get('fuel.' + key, {}));
    const $ = (id) => $p.querySelector('#' + id);
    Object.keys(st).forEach((k) => { if ($(k)) $(k).value = st[k]; });
    function go(e) {
      if (e && (e.target.id === 'ind') && $('bsfc')) $('bsfc').value = '';
      if (e && (e.target.id === 'fuel') && $('mult')) $('mult').value = '';
      Object.keys(st).forEach((k) => (st[k] = $(k).value)); WT.store.set('fuel.' + key, st);
      if ($('ind')) $('bsfc').placeholder = BSFC[st.ind];
      if ($('fuel')) $('mult').placeholder = FUEL[st.fuel][1];
      $('out').innerHTML = calc($) || '';
    }
    $p.querySelector('form').addEventListener('input', go);
    go();
  }
  const engine = ($) => {
    const p = num($('power'));
    return { hp: p && p * HP[$('pu').value], bsfc: num($('bsfc')) || BSFC[$('ind').value], mult: num($('mult')) || FUEL[$('fuel').value][1] };
  };
  const shell = (body, foot) => `<form class="calc" onsubmit="return false">${body}</form><div id="out"></div><p class="foot">${foot}</p>`;

  const panes = {
    async size($p) {
      const P = (await WT.load('data/auto/fuel_presets.json')).presets;
      if (!$p.isConnected) return;
      const groups = [...new Set(P.map((p) => p.group))];
      const presets = '<option value="">Custom</option>' + groups.map((g) => `<optgroup label="${g}">${P.filter((p) => p.group === g).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</optgroup>`).join('');
      $p.innerHTML = shell(`${sel('car', 'Stock car preset (change anything after)', presets)}<p class="foot" id="carn"></p>
        <div class="row2">${inp('power', 'Target power at the crank')}${sel('pu', 'Power unit', opts(HP))}</div>
        <div class="row2">${sel('ind', 'Induction', '<option value="turbo">Turbo</option><option value="super">Supercharged</option><option value="na">Naturally aspirated</option>')}${sel('fuel', 'Fuel', opts(FUEL, (k, v) => v[0]))}</div>
        <div class="row2">${inp('bsfc', 'BSFC, petrol basis')}${inp('mult', 'Fuel volume × petrol')}</div>
        <h3 class="sub">Injectors</h3><div class="row2">${inp('n', 'Number of injectors')}${inp('duty', 'Max duty cycle (%, max 95)', '85')}</div>
        <h3 class="sub">Pump</h3><div class="row2">${inp('head', 'Headroom (%)', '25')}${sel('sys', 'Fuel system', '<option value="ret">Return</option><option value="less">Returnless</option>')}</div>
        <div class="row2">${inp('base', 'Base fuel pressure (kPa)')}${inp('boost', 'Boost pressure (kPa)')}</div>`,
        'Injector cc/min = HP × BSFC ÷ injectors × 10.5 ÷ duty × fuel multiplier. Pump L/h = HP × BSFC × 0.62 × fuel multiplier × (1 + headroom). Pressure does not change the flow needed, but a pump delivers less as pressure rises: check its flow chart. Presets are stock crank power; confirm against your car. Estimates only.');
      const $ = (id) => $p.querySelector('#' + id);
      const note = () => {
        const p = P.find((x) => x.id === $('car').value);
        $('carn').innerHTML = p ? `Stock ${p.kw} kW (<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.source)}</a>).${p.note ? ' ' + esc(p.note) : ''}` : '';
      };
      // Registered before wire() so the fields are filled before it recalculates.
      $p.querySelector('form').addEventListener('input', (e) => {
        const id = e.target.id;
        if (id === 'car') {
          const p = P.find((x) => x.id === $('car').value);
          if (p) { $('power').value = p.kw; $('pu').value = 'kW'; $('ind').value = p.ind; $('n').value = p.n; $('bsfc').value = ''; $('sys').value = p.sys || 'ret'; $('base').value = p.base || ''; $('boost').value = ''; }
        } else if (['power', 'pu', 'ind', 'n'].includes(id)) $('car').value = '';
        note();
      });
      wire($p, 'size', { car: '', power: '', pu: 'kW', ind: 'turbo', fuel: 'petrol', bsfc: '', mult: '', n: '4', duty: '', head: '', sys: 'ret', base: '', boost: '' }, ($) => {
        const e = engine($);
        if (!e.hp) return '';
        const n = num($('n')), duty = Math.min(num($('duty')) || 85, 95);
        const cc = n && (e.hp * e.bsfc / n) * CC_PER_LBH / (duty / 100) * e.mult;
        const h = $('head').value.trim() === '' ? 25 : Math.max(0, parseFloat($('head').value) || 0);
        const lph = Math.ceil(e.hp * e.bsfc * L_PER_LB * e.mult * (1 + h / 100));
        const base = num($('base')), kpa = base && base + ($('sys').value === 'ret' ? num($('boost')) || 0 : 0);
        return `<div class="out">${cc ? row('Each injector', `<b class="acc">${Math.round(cc)} cc/min</b> <small>${Math.round(cc / CC_PER_LBH)} lb/h</small>`, 'hl') : ''}${row('Pump flow', `<b class="acc">${lph} L/h</b>`, 'hl')}${cc ? row('All injectors', `${Math.round(cc * n)} cc/min at ${duty}% duty`) : ''}${row('Pump headroom', `${h}%`)}${kpa ? row('Pump pressure', `${Math.round(kpa)} kPa · ${Math.round(kpa / KPA.psi)} psi`) : ''}</div>`;
      });
      note();
    },
    conv($p) {
      const G = {
        inj: ['Injector flow (petrol)', { 'cc/min': 1, 'lb/h': CC_PER_LBH, 'g/s': CC_PER_LBH / 0.125998 }],
        pump: ['Pump flow', { 'L/h': 1, 'L/min': 60, 'US gal/h': 3.785412, 'US gal/min': 227.1247 }],
        pres: ['Pressure', KPA],
        pow: ['Power', { kW: 1, HP: 0.7457, PS: 0.735499 }],
      };
      $p.innerHTML = shell(`${sel('type', 'Quantity', opts(G, (k, v) => v[0]))}<div class="row2">${inp('v', 'Value')}${sel('u', 'Unit', '')}</div>`,
        'g/s and lb/h conversions from cc/min assume petrol density.');
      const $ = (id) => $p.querySelector('#' + id);
      const units = () => { $('u').innerHTML = opts(G[$('type').value][1]); };
      const st = Object.assign({ type: 'inj', v: '', u: 'cc/min' }, WT.store.get('fuel.conv', {}));
      $('type').value = st.type; units(); $('u').value = st.u; $('v').value = st.v;
      function go(e) {
        if (e && e.target.id === 'type') units();
        WT.store.set('fuel.conv', { type: $('type').value, v: $('v').value, u: $('u').value });
        const u = G[$('type').value][1], v = parseFloat($('v').value);
        $('out').innerHTML = isFinite(v) ? `<div class="out">${Object.keys(u).filter((k) => k !== $('u').value).map((k) => row(k, `<b>${sig(v * u[$('u').value] / u[k])}</b>`)).join('')}</div>` : '';
      }
      $p.querySelector('form').addEventListener('input', go);
      go();
    },
    press($p) {
      $p.innerHTML = shell(`<div class="row2">${inp('f', 'Rated flow')}${sel('fu', 'Flow unit', '<option>cc/min</option><option>lb/h</option>')}</div>
        <div class="row2">${inp('p1', 'Rated at pressure')}${inp('p2', 'Your pressure')}</div>${sel('pu', 'Pressure unit', opts(KPA))}`,
        'New flow = rated flow × √(new pressure ÷ rated pressure). Use the pressure across the injector (rail minus manifold). Check the maker\'s data near the injector\'s pressure limit.');
      wire($p, 'press', { f: '', fu: 'cc/min', p1: '', p2: '', pu: 'kPa' }, ($) => {
        const f = num($('f')), a = num($('p1')), b = num($('p2'));
        if (!f || !a || !b) return '';
        const cc = f * ($('fu').value === 'lb/h' ? CC_PER_LBH : 1) * Math.sqrt(b / a);
        return `<div class="out">${row('Flow at your pressure', `<b class="acc">${Math.round(cc)} cc/min</b>`, 'hl')}${row('In lb/h', `${sig(cc / CC_PER_LBH)} lb/h`)}${row('Change', `${sig((Math.sqrt(b / a) - 1) * 100)}%`)}</div>`;
      });
    },
  };

  function fuel() {
    WT.setHeader('Fuel system', true);
    let tab = WT.store.get('fuel.tab', 'size'); if (!panes[tab]) tab = 'size';
    WT.$view.innerHTML = `${WT.chips(TABS, tab)}<div id="pane"></div>`;
    const $c = WT.$view.querySelector('.chips');
    function render() {
      $c.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
      const old = WT.$view.querySelector('#pane'), $p = old.cloneNode(false); old.replaceWith($p);
      panes[tab]($p);
    }
    $c.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set('fuel.tab', tab); render(); });
    render();
  }

  WT.section('fuel', { name: 'Fuel system', desc: 'Injector and pump size, conversions', group: 'Automotive' }, fuel);
})();
