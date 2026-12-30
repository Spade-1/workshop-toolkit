// Radio: UHF / 27 MHz CB, FM/AM station lists for the capitals, amateur bands (licence-level greying), band plan, airband, spectrum allocations, FAQ.
(function () {
  'use strict';
  const { esc, row } = WT;
  const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
  const badge = (c) => (c && c !== 'high' ? ` <span class="conf conf-${esc(c)}">${c === 'low' ? 'to check' : esc(c)}</span>` : '');
  const expandable = ($el) => $el.addEventListener('click', (e) => {
    const h = e.target.closest('.item-head'); if (!h) return;
    const b = h.nextElementSibling; b.hidden = !b.hidden; h.setAttribute('aria-expanded', !b.hidden);
  });


  // ---- Licence level (shared by the Amateur and Band plan tabs). 'all' greys nothing.
  const LIC = [{ key: 'all', label: 'All' }, { key: 'F', label: 'Foundation' }, { key: 'S', label: 'Standard' }, { key: 'A', label: 'Advanced' }];
  const LICN = { F: 'Foundation', S: 'Standard', A: 'Advanced' };
  const getLic = () => { const v = WT.store.get('radio.lic', 'all'); return LIC.some((l) => l.key === v) ? v : 'all'; };
  const allowed = (who, lic) => lic === 'all' || who.includes(lic);
  const lowest = (who) => ['F', 'S', 'A'].find((k) => who.includes(k));
  const needs = (who, lic) => (allowed(who, lic) ? '' : ` <span class="need">Needs ${LICN[lowest(who)]}</span>`);
  function licBar(A, lic) {
    const c = A.classes.find((x) => x.k === lic);
    return `<label class="clab">My licence level</label>${WT.chips(LIC, lic).replace('class="chips"', 'class="chips small" id="lic"')}
      <p class="intro lic-note">${c ? `<b>${esc(c.name)}:</b> max power ${esc(c.power)}. Bands you can't use at this level are greyed and say what they need. Tap one to still read about it.` : 'Showing every band. Pick your level to grey out the bands you are not licensed for.'}</p>`;
  }
  function licWire($el, onChange) {
    $el.querySelector('#lic').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; WT.store.set('radio.lic', b.dataset.k); onChange(); });
  }

  // ---- CB
  // UHF: ch 1–40 at 25 kHz from 476.425; ch 41–80 sit 12.5 kHz above ch 1–40. 61–63 not in the licence.
  const uhfMHz = (n) => (n <= 40 ? 476.425 + (n - 1) * 0.025 : 476.4375 + (n - 41) * 0.025);
  // HF 27 MHz: per class licence Schedule 1 (note 23/24/25 out of order).
  const HF = [26.965, 26.975, 26.985, 27.005, 27.015, 27.025, 27.035, 27.055, 27.065, 27.075, 27.085, 27.105, 27.115, 27.125, 27.135, 27.155, 27.165, 27.175, 27.185, 27.205,
    27.215, 27.225, 27.255, 27.235, 27.245, 27.265, 27.275, 27.285, 27.295, 27.305, 27.315, 27.325, 27.335, 27.345, 27.355, 27.365, 27.375, 27.385, 27.395, 27.405];
  const f4 = (x) => x.toFixed(4).replace(/0$/, '');

  function uhfUse(n, U) {
    if (U.law[n]) return { t: U.law[n][0], d: U.law[n][1], cls: n === 5 || n === 35 ? 'bad' : n === 22 || n === 23 || n > 60 && n < 64 ? 'amb' : 'ok', law: true };
    const rep = (n >= 1 && n <= 8) || (n >= 41 && n <= 48), inp = (n >= 31 && n <= 38) || (n >= 71 && n <= 78);
    if (rep) return { t: `Repeater output (input ch ${n + 30})`, d: 'Duplex on. Simplex only if no repeater nearby.', cls: 'amb' };
    if (inp) return { t: `Repeater input (output ch ${n - 30})`, d: 'Don\'t talk simplex here near a repeater.', cls: 'amb' };
    if (U.custom[n]) return { t: U.custom[n], d: 'By custom, not law.', cls: 'ok', custom: true };
    return { t: 'General chat', d: '', cls: '' };
  }

  function cb($el, R) {
    const C = R.cb, U = C.uhf, H = C.hf;
    let sub = WT.store.get('radio.cb', 'uhf');
    $el.innerHTML = `${WT.chips([{ key: 'uhf', label: 'UHF CB (80 ch)' }, { key: 'hf', label: '27 MHz CB (40 ch)' }], sub).replace('class="chips"', 'class="chips small"')}<div id="cbp"></div>`;
    const $p = $el.querySelector('#cbp');
    function render() {
      $el.querySelectorAll('.chips.small .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === sub));
      if (sub === 'uhf') {
        const chans = []; for (let n = 1; n <= 80; n++) chans.push(n);
        $p.innerHTML = `<div class="card"><h2>Key channels</h2>
          ${row('Emergency', '<span class="bad">5 (duplex) / 35</span>', 'hl')}${row('Call channel', '11')}${row('Data only – no voice', '22, 23')}
          ${row('Road / trucks', '40 <span class="conf conf-medium">custom</span>')}${row('Pacific Hwy NSW', '29 <span class="conf conf-medium">custom</span>')}
          ${row('Caravans', '18 <span class="conf conf-medium">custom</span>')}${row('4WD / national parks', '10 <span class="conf conf-medium">custom</span>')}
          ${row('Repeater outputs', '1–8, 41–48')}${row('Repeater inputs', '31–38, 71–78')}${row('Max power', esc(U.power))}${row('Band', esc(U.range))}</div>
          <p class="intro">${esc(U.repeater)}</p>
          <label class="clab" for="cq">Find a channel or frequency</label><input id="cq" class="search" inputmode="decimal" placeholder="e.g. 40 or 477.4" autocomplete="off">
          <table class="tbl wrapl"><thead><tr><th>Ch</th><th>MHz</th><th>Use</th></tr></thead><tbody id="ct"></tbody></table>
          <p class="foot">${esc(U.spacing)} Channel uses marked "custom" are common practice, not law – signs at worksites, parks and events override them.
            Law: ${link(C.src, C.src_name)}. Custom: ${U.custom_src.map((u, i) => link(u, 'src ' + (i + 1))).join(' · ')}.</p>
          <h2 class="group">Rules in plain words</h2><ul class="fixes">${C.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`;
        const $t = $p.querySelector('#ct'), $q = $p.querySelector('#cq');
        const draw = () => {
          const q = $q.value.trim();
          const list = !q ? chans : chans.filter((n) => String(n) === q || (q.includes('.') && f4(uhfMHz(n)).startsWith(q)) || (!q.includes('.') && q.length > 2 && f4(uhfMHz(n)).includes(q)));
          $t.innerHTML = list.map((n) => {
            const u = uhfUse(n, U), mhz = n >= 61 && n <= 63 ? '–' : f4(uhfMHz(n));
            return `<tr${u.law ? ' class="near"' : ''}><td><b>${n}</b></td><td>${mhz}</td><td><span class="${u.cls}">${esc(u.t)}</span>${u.custom ? ' <span class="conf conf-medium">custom</span>' : ''}${u.d ? `<br><small>${esc(u.d)}</small>` : ''}</td></tr>`;
          }).join('') || '<tr><td colspan="3">No match</td></tr>';
        };
        $q.addEventListener('input', draw); draw();
      } else {
        $p.innerHTML = `<div class="card"><h2>27 MHz CB</h2>${row('Emergency', '<span class="bad">9</span>', 'hl')}${row('AM/FM calling', '11')}${row('SSB calling (LSB)', '16')}
          ${row('Max power', esc(H.power))}${row('Band', esc(H.range))}</div>
          <p class="intro">${esc(H.notes)}</p>
          <table class="tbl wrapl"><thead><tr><th>Ch</th><th>MHz</th><th>Use</th></tr></thead><tbody>
          ${HF.map((f, i) => { const n = i + 1, L = H.law[n]; return `<tr${L ? ' class="near"' : ''}><td><b>${n}</b></td><td>${f.toFixed(3)}</td><td>${L ? `<span class="${n === 9 ? 'bad' : 'ok'}">${esc(L[0])}</span><br><small>${esc(L[1])}</small>` : 'AM, FM or SSB'}</td></tr>`; }).join('')}</tbody></table>
          <p class="foot">${link(C.src, C.src_name)}, Schedule 1 Part 1.</p>`;
      }
    }
    $el.querySelector('.chips.small').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; sub = b.dataset.k; WT.store.set('radio.cb', sub); render(); });
    render();
  }

  // ---- Stations
  function stations($el, S) {
    const cities = Object.keys(S.cities);
    let city = WT.store.get('radio.city', 'Sydney'), band = WT.store.get('radio.band', 'all');
    if (!cities.includes(city)) city = cities[0];
    $el.innerHTML = `<label class="clab">City</label>${WT.chips(cities.map((c) => ({ key: c, label: c })), city).replace('class="chips"', 'class="chips small" id="cc"')}
      <label class="clab">Band</label>${WT.chips([{ key: 'all', label: 'All' }, { key: 'FM', label: 'FM (MHz)' }, { key: 'AM', label: 'AM (kHz)' }], band).replace('class="chips"', 'class="chips small" id="bb"')}
      <div id="st"></div>
      <p class="foot">Main metro transmitters only – small community and low-power narrowcast stations left out. Callsigns and frequencies from ACMA licence data; names and formats from station sites and secondary lists. Formats and names change – list as of <b>${esc(S.as_of)}</b>.
      FM band 87.5–108 MHz (0.1 MHz steps); AM 531–1701 kHz (9 kHz steps).</p>`;
    const $s = $el.querySelector('#st');
    function render() {
      $el.querySelectorAll('#cc .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === city));
      $el.querySelectorAll('#bb .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === band));
      const L = S.cities[city].filter((s) => band === 'all' || s.band === band);
      $s.innerHTML = `<table class="tbl wrapl"><thead><tr><th>Freq</th><th>Station</th><th>Format</th></tr></thead><tbody>
        ${L.map((s) => `<tr><td><b>${s.freq}</b> <small>${s.band === 'FM' ? 'FM' : 'AM'}</small></td><td>${esc(s.name)}${s.call ? `<br><small>${esc(s.call)}</small>` : ''}</td>
          <td>${esc(s.format)}${badge(s.conf)}${s.note && s.conf === 'low' ? `<br><small>${esc(s.note)}</small>` : ''}</td></tr>`).join('')}</tbody></table>`;
    }
    $el.querySelector('#cc').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; city = b.dataset.k; WT.store.set('radio.city', city); render(); });
    $el.querySelector('#bb').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; band = b.dataset.k; WT.store.set('radio.band', band); render(); });
    render();
  }

  // ---- Amateur
  function amateur($el, R) {
    const A = R.amateur, lic = getLic(), who = (w) => ['F', 'S', 'A'].filter((k) => w.includes(k)).map((k) => LICN[k]).join(', ');
    $el.innerHTML = `<p class="intro">Amateur ("ham") radio is a hobby service for experimenting and talking worldwide. You need a qualification; the class licence then covers you. Bands and power below are the law; calling frequencies are the WIA band plan (voluntary, not law).</p>
      ${licBar(A, lic)}
      <h2 class="group">Licence levels</h2>
      <table class="tbl wrapl"><thead><tr><th>Level</th><th>Max power</th><th>Bands</th></tr></thead><tbody>
      ${A.classes.map((c) => `<tr${c.k === lic ? ' class="near"' : ''}><td><b>${esc(c.name)}</b></td><td>${esc(c.power)}</td><td>${esc(c.bands)}<br><small>${esc(c.how)}</small></td></tr>`).join('')}</tbody></table>
      <p class="intro"><b>Getting qualified:</b> ${esc(A.getting)} <span class="conf conf-medium">fees from Aug 2025</span></p>
      <p class="intro"><b>Callsigns:</b> ${esc(A.callsigns)}</p>
      <h2 class="group">Bands – tap for details</h2>
      <ul class="list wrap" id="ab">${A.bands.map((b) => `<li class="item${allowed(b.who, lic) ? '' : ' dim'}"><button class="item-head" aria-expanded="false"><span class="item-label"><span class="bn">${esc(b.b)}</span>${needs(b.who, lic)}</span><span class="item-sum">${esc(b.r.split(' (')[0])}</span></button>
        <div class="item-body" hidden>${row('Range', esc(b.r), 'hl')}${row('Who', who(b.who))}${row('What it\'s like', esc(b.use))}${b.call ? row('Key frequencies (MHz)', esc(b.call)) : ''}</div></li>`).join('')}</ul>
      <h2 class="group">Repeaters</h2><ul class="fixes">${A.repeaters.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <p class="foot">Ranges and "what it's like" are typical – HF changes with time of day, season and the 11-year sunspot cycle.
        Law: ${link(A.src, A.src_name)}. Band plan: ${link(A.plan_src, A.plan_name)}. Fees: ${link(A.fees_src, 'ACMA')}.</p>`;
    expandable($el.querySelector('#ab'));
    licWire($el, () => amateur($el, R));
  }

  // ---- Band plan (frequencies only: facts from the WIA plan, reworded, with the source linked)
  function bandplan($el, R, BP) {
    const A = R.amateur, lic = getLic();
    const tbl = (rows) => `<table class="tbl wrapl"><tbody>${rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}${badge(r[2])}</td></tr>`).join('')}</tbody></table>`;
    $el.innerHTML = `<p class="intro">${esc(BP.intro)}</p>${licBar(A, lic)}
      <h2 class="group">Bands – calling and activity frequencies (MHz)</h2>
      <ul class="list wrap" id="bp">${BP.bands.map((b) => `<li class="item${allowed(b.who, lic) ? '' : ' dim'}"><button class="item-head" aria-expanded="false"><span class="item-label"><span class="bn">${esc(b.b)}</span>${needs(b.who, lic)}${b.b === '2 m' || b.b === '70 cm' ? '' : ' ' + badge('low')}</span><span class="item-sum">${esc(b.r.split(' (')[0])}</span></button>
        <div class="item-body" hidden>${b.b === '2 m' || b.b === '70 cm' ? '' : '<p class="intro amb">HF and 6 m activity spots are not fully verified against the plan. Confirm before relying on one.</p>'}${tbl(b.centres)}
        ${b.clear.length ? `<p class="intro"><b>Keep clear / take care:</b></p><ul class="fixes">${b.clear.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}</div></li>`).join('')}</ul>
      <h2 class="group">Emergency and WICEN channels</h2>
      <p class="intro">${esc(BP.emergency_note)}</p>${tbl(BP.emergency)}
      <h2 class="group">Repeater offsets and tones</h2><ul class="fixes">${BP.repeater.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <p class="foot">Frequencies and notes are taken from ${link(BP.src, BP.src_name)} (© WIA, CC BY-NC-ND 4.0), reworded; they are not a copy of the plan. HF and 6 m spots were read from a summary and are on the To-check list: confirm against the plan before relying on one.
        Repeater listing: ${link(BP.repeater_src, 'WIA repeater data')}. Access tones: ${link(BP.tones_src, 'WIA 2 m background plan, 2015')}.</p>`;
    expandable($el.querySelector('#bp'));
    licWire($el, () => bandplan($el, R, BP));
  }

  // ---- Airband (listen only): state > region > airfield, with search and a service filter
  const AB_SVC = [['all', 'All'], ['atis', 'ATIS / AWIS'], ['del', 'Delivery'], ['gnd', 'Ground'], ['twr', 'Tower'], ['app', 'Approach'], ['dep', 'Departures'], ['area', 'Area'], ['ctaf', 'CTAF'], ['gld', 'Gliders']];
  const AB_TEST = {
    atis: (s) => /ATIS|AWIS/.test(s), del: (s) => /Delivery/.test(s), gnd: (s) => /^Ground/.test(s), twr: (s) => /^Tower/.test(s),
    app: (s) => /^(Approach|Director|Terminal|PRM)/.test(s), dep: (s) => /^Departures/.test(s), area: (s) => /^Area|Centre/.test(s),
    ctaf: (s, n) => s === 'CTAF' || /CTAF/.test(n), gld: (s) => s === 'Gliders'
  };
  let abSvc = 'all', abQ = '';
  function airband($el, AB) {
    const tbl = (head, rows) => `<table class="tbl wrapl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
    const freqT = (rows) => tbl(['Service', 'MHz', 'Notes'], rows.map((r) => `<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b>${badge(r[3])}</td><td>${esc(r[2])}</td></tr>`));
    const genT = (rows) => tbl(['Frequency', 'Used for'], rows.map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td></tr>`));
    const fold = (cls, name, body) => `<details class="fold ${cls}"><summary>${esc(name)}</summary>${body}</details>`;
    const card = (c) => {
      const [code, ...more] = c.sub.split(' · '), info = more.join(' · ');
      return `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(c.n)}</span><span class="item-sum">${esc(code)}</span></button>
        <div class="item-body" hidden>${info ? `<p class="intro">${esc(info[0].toUpperCase() + info.slice(1))}</p>` : ''}${freqT(c.rows)}${c.src ? `<p class="foot">${link(c.src, 'ERSA entry (PDF)')}</p>` : ''}</div></li>`;
    };
    const tree = () => AB.states.map((st) => fold('state', st.n, st.regions.map((g) => fold('region', g.n, `<ul class="list wrap">${g.cards.map(card).join('')}</ul>`)).join(''))).join('')
      + fold('state', 'General frequencies (Australia-wide)', `<p class="intro amb">${esc(AB.general_note)}</p>` + AB.general.map((g) => fold('region', g.n, genT(g.rows))).join(''));
    function results() {
      const words = abQ.toLowerCase().split(/\s+/).filter(Boolean);
      const hit = (text) => words.every((w) => text.toLowerCase().includes(w));
      let out = '';
      AB.states.forEach((st) => st.regions.forEach((g) => {
        const rows = [];
        g.cards.forEach((c) => c.rows.forEach((r) => {
          if (abSvc !== 'all' && !AB_TEST[abSvc](r[0], r[2])) return;
          if (!hit([st.n, g.n, c.n, c.sub, r[0], r[1], r[2]].join(' '))) return;
          rows.push(`<tr><td><b>${esc(c.n)}</b></td><td><b>${esc(r[1])}</b>${badge(r[3])}</td><td>${esc(r[0])}${r[2] ? `<br><small>${esc(r[2])}</small>` : ''}</td></tr>`);
        }));
        if (rows.length) out += `<h2 class="group">${esc(g.n)}</h2>${tbl(['Airfield', 'MHz', 'Service'], rows).replace('class="tbl wrapl"', 'class="tbl wrapl abf"')}`;
      }));
      if (abSvc === 'all') {
        const rows = [];
        AB.general.forEach((g) => g.rows.forEach((r) => { if (hit([g.n, r[0], r[1]].join(' '))) rows.push(r); }));
        if (rows.length) out += `<h2 class="group">General frequencies</h2>${genT(rows)}`;
      }
      return out || '<p class="intro">Nothing matches.</p>';
    }
    $el.innerHTML = `<p class="intro">${esc(AB.intro)}</p><p class="intro amb">${esc(AB.draft)}</p>
      <form class="calc" onsubmit="return false"><label>Search airfield, code, region or frequency<input id="abq" type="search" autocomplete="off" value="${esc(abQ)}"></label></form>
      ${WT.chips(AB_SVC.map(([key, label]) => ({ key, label })), abSvc).replace('class="chips"', 'class="chips small" id="abs"')}
      <div id="abr"></div>
      ${fold('state', 'Frequencies that matter everywhere', tbl(['MHz', 'Used for'], AB.universal.map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}${badge(r[2])}</td></tr>`)))}
      ${fold('state', 'Listening with the ID-5100A', `<ul class="fixes">${AB.radio_notes.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`)}
      <p class="foot">ERSA entry links are for the 26 NOV 2026 edition and will go stale. Current edition: ${link(AB.more_src, AB.more_name)}.</p>`;
    const $r = $el.querySelector('#abr');
    const draw = () => { $r.innerHTML = abSvc === 'all' && !abQ.trim() ? tree() : results(); };
    expandable($r);
    $el.querySelector('#abq').addEventListener('input', (e) => { abQ = e.target.value; draw(); });
    $el.querySelector('#abs').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return; abSvc = b.dataset.k;
      $el.querySelectorAll('#abs .chip').forEach((c) => c.setAttribute('aria-selected', c === b));
      draw();
    });
    draw();
  }

  // ---- Antennas (beginner basics, own words)
  function antennas($el, AN) {
    $el.innerHTML = `<p class="intro">${esc(AN.intro)}</p>
      <h2 class="group">The basics</h2>
      <ul class="list wrap" id="anb">${AN.basics.map((b) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(b[0])}</span></button><div class="item-body" hidden>${WT.radioFigs.basicFig(b[0])}<p class="intro">${esc(b[1])}</p></div></li>`).join('')}</ul>
      <h2 class="group">Antenna types – tap for details</h2>
      <ul class="list wrap" id="ant">${AN.types.map((t) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(t.n)}</span><span class="item-sum">${esc(t.sum)}</span></button>
        <div class="item-body" hidden>${WT.radioFigs.typeFig(t.n)}${row('Pattern', esc(t.pat))}${row('Gain (typical)', esc(t.gain))}${row('How it works', esc(t.how))}${row('Used for', esc(t.use))}</div></li>`).join('')}</ul>
      <h2 class="group">Practical tips</h2><ul class="fixes">${AN.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <p class="foot">General theory in plain words: gains, sizes and costs are typical figures, not specifications. Further reading: ${AN.srcs.map((x) => link(x[1], x[0])).join('; ')}.</p>`;
    expandable($el.querySelector('#anb')); expandable($el.querySelector('#ant'));
  }

  // ---- Antenna length calculator (free-space wavelength, end-effect factor, coax velocity factor)
  const lenFmt = (m) => (m >= 1 ? `${+m.toFixed(3)} m` : `${+(m * 100).toFixed(1)} cm`);
  function antcalc($el) {
    const st = WT.store.get('radio.ac', { f: '146.5', k: '0.95', vf: '0.66' });
    const picks = [['3.6', '80 m'], ['7.1', '40 m'], ['14.2', '20 m'], ['27.185', 'CB'], ['146.5', '2 m'], ['439', '70 cm'], ['477', 'UHF CB']];
    $el.innerHTML = `<p class="intro">Starting lengths for simple antennas from the frequency. Cut long and trim while watching SWR: the real length depends on wire or tube thickness, height and nearby metal.</p>
      <label class="clab">Frequency</label>${WT.chips(picks.map(([f, l]) => ({ key: f, label: `${l} · ${f}` })), '').replace('class="chips"', 'class="chips small" id="acp"')}
      <form class="calc" onsubmit="return false"><label>Frequency (MHz)<input id="acf" inputmode="decimal" value="${esc(st.f)}"></label>
      <label>End-effect factor for wire or tube (typically 0.95)<input id="ack" inputmode="decimal" value="${esc(st.k)}"></label>
      <label>Coax velocity factor (solid PE 0.66, foam PE about 0.80–0.85; check the cable data)<input id="acv" inputmode="decimal" value="${esc(st.vf)}"></label></form><div id="aco"></div>
      <p class="foot">Wavelength = 299.79 ÷ frequency in MHz. Wire and tube elements are electrically longer than their physical length, so the end-effect factor shortens them. A full-wave loop is about 1.022 wavelengths. Radials for a quarter-wave or 5/8 vertical should each be at least the quarter-wave length. Not a substitute for an antenna analyser.</p>`;
    const $ = (id) => $el.querySelector('#' + id);
    function calc() {
      const f = parseFloat($('acf').value), k = parseFloat($('ack').value), vf = parseFloat($('acv').value);
      WT.store.set('radio.ac', { f: $('acf').value, k: $('ack').value, vf: $('acv').value });
      if (!(f > 0)) { $('aco').innerHTML = ''; return; }
      const L = 299.792458 / f, kk = k > 0 && k <= 1 ? k : 0.95, v = vf > 0 && vf <= 1 ? vf : 0.66;
      $('aco').innerHTML = `<div class="out">${row('Wavelength', `<b class="acc">${lenFmt(L)}</b>`, 'hl')}
        ${row('Half-wave dipole, total wire', lenFmt(kk * L / 2))}${row('Each dipole leg', lenFmt(kk * L / 4))}
        ${row('Quarter-wave vertical (radiator)', lenFmt(kk * L / 4))}${row('Each radial (at least)', lenFmt(kk * L / 4))}
        ${row('5/8-wave vertical (radiator)', lenFmt(kk * L * 0.625))}${row('Full-wave loop, total wire', lenFmt(L * 1.022))}
        ${row('Quarter-wave of coax (stub or match)', lenFmt(v * L / 4))}${row('Half-wave of coax (1:1 repeat)', lenFmt(v * L / 2))}</div>
        ${`<div class="work"><p>λ = 299.79 ÷ ${f} = ${lenFmt(L)}</p><p>Dipole = ${kk} × λ ÷ 2 = ${lenFmt(kk * L / 2)}</p><p>Coax ¼λ = ${v} × λ ÷ 4 = ${lenFmt(v * L / 4)}</p></div>`}`;
    }
    ['acf', 'ack', 'acv'].forEach((id) => $(id).addEventListener('input', calc));
    $('acp').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; $('acf').value = b.dataset.k; calc(); });
    calc();
  }

  // ---- CHIRP CSV export (generic CHIRP format; imported into a download from the ID-5100A).
  // Power must not be blank: CHIRP 20240224 rejects every row if it is. The radio's memories do not store it.
  function chirpCsv(list) {
    const q = (x) => { const t = String(x == null ? '' : x); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const head = 'Location,Name,Frequency,Duplex,Offset,Tone,rToneFreq,cToneFreq,DtcsCode,DtcsPolarity,RxDtcsCode,CrossMode,Mode,TStep,Skip,Power,Comment,URCALL,RPT1CALL,RPT2CALL,DVCODE';
    const lines = list.map((r, i) => {
      const note = [r[4] ? '' : 'TONE NOT LISTED - check before use', r[9] === 'low' ? 'to check' : '', r[6]].filter(Boolean).join('; ');
      return [i, r[0], r[2].toFixed(6), r[3] < 0 ? '-' : '+', Math.abs(r[3]).toFixed(6), r[4] ? 'Tone' : '', r[4] || '88.5', '88.5', '023', 'NN', '023', 'Tone->Tone', 'FM', '5.00', '', '5.0W', note, '', '', '', ''].map(q).join(',');
    });
    return [head, ...lines].join('\r\n') + '\r\n';
  }
  function exportBox(rows) {
    const dig = (r) => /D-STAR|DMR|DV|C4FM|Fusion/i.test(r[5] || '');
    const usable = rows.filter((r) => r[3] !== null && !dig(r));
    const skipped = rows.length - usable.length;
    const noTone = usable.filter((r) => !r[4]).length;
    return { usable, html: `<h2 class="group">Export to your radio</h2><div class="card"><p class="intro">Download these ${usable.length} analogue repeaters as a CHIRP CSV. It follows the filters above, so pick an area and band first. To load them into the ID-5100A you need a computer with CHIRP and a programming cable:</p>
      <ol class="fixes"><li>In CHIRP: Radio > Download from radio (Icom, ID-5100). Save that file as a backup.</li><li>With it still open: File > Import from file, and pick the CSV.</li><li>Radio > Upload to radio.</li></ol>
      <p class="intro">They go into memory channels from 0 up and replace what is there. CHIRP's ID-5100 support was tested on the radio's version 3 firmware and is marked experimental, so keep the backup. Not yet tried on this radio.</p>
      ${row('To export', String(usable.length))}${skipped ? row('Left out', `${skipped} (D-STAR/DMR, or offset not listed)`) : ''}${noTone ? row('No tone listed', `${noTone} – noted in the CSV only; check before use`) : ''}
      <button class="btn" id="chirp"${usable.length ? '' : ' disabled'}>Download CHIRP CSV</button></div>` };
  }

  // ---- Phonetic alphabet and Morse code (data/radio/codes.json)
  const sound = (pat) => pat.split('').map((c, i, a) => (c === '.' ? (i === a.length - 1 ? 'dit' : 'di') : 'dah')).join('-');
  const pat = (p) => `<span class="mc" aria-label="${esc(p)}">${p.split('').map((c) => (c === '.' ? '●' : '▬')).join('')}</span>`;
  function phonetic($el, C) {
    const P = C.phonetic;
    const map = {}; P.letters.forEach(([l, w]) => { map[l] = w; }); P.digits.forEach(([d, w]) => { map[d] = w.split(' ')[0]; });
    const st = WT.store.get('radio.ph', P.example);
    $el.innerHTML = `<p class="intro">${esc(P.intro)}</p>
      <h2 class="group">Spell it out</h2>
      <form class="calc" onsubmit="return false"><label>Type a callsign, name or place<input id="phi" autocomplete="off" autocapitalize="characters" value="${esc(st)}"></label></form><div id="pho"></div>
      <h2 class="group">Letters</h2>
      <table class="tbl"><thead><tr><th>Letter</th><th>Say</th><th>Sounds like</th></tr></thead><tbody>${P.letters.map(([l, w, s2]) => `<tr><td><b>${l}</b></td><td>${esc(w)}</td><td>${esc(s2)}</td></tr>`).join('')}</tbody></table>
      <h2 class="group">Numbers</h2>
      <table class="tbl"><thead><tr><th>Digit</th><th>Say</th></tr></thead><tbody>${P.digits.map(([d, w]) => `<tr><td><b>${d}</b></td><td>${esc(w)}</td></tr>`).join('')}</tbody></table>
      <h2 class="group">Using it</h2><ul class="list wrap" id="pht">${P.tips.map(([h, b]) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(h)}</span></button><div class="item-body" hidden><p class="intro">${esc(b)}</p></div></li>`).join('')}</ul>
      <p class="foot">${esc(P.src)}</p>`;
    expandable($el.querySelector('#pht'));
    const go = () => {
      const t = $el.querySelector('#phi').value; WT.store.set('radio.ph', t);
      const words = t.toUpperCase().split('').map((c) => (c === ' ' ? '/' : map[c] || '')).filter(Boolean);
      $el.querySelector('#pho').innerHTML = words.length ? `<div class="out"><p class="phs">${words.map((w) => (w === '/' ? '<br>' : `<b>${esc(w)}</b>`)).join(' ')}</p></div>` : '';
    };
    $el.querySelector('#phi').addEventListener('input', go); go();
  }
  function morse($el, C) {
    const view = WT.store.get('radio.mo.view', 'send') === 'chart' ? 'chart' : 'send';
    $el.innerHTML = `${WT.chips([{ key: 'send', label: 'Send' }, { key: 'chart', label: 'Chart' }], view).replace('class="chips"', 'class="chips small" id="mov"')}<div id="mop"></div>`;
    $el.querySelector('#mov').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; WT.morse.stop(); WT.store.set('radio.mo.view', b.dataset.k); morse($el, C); });
    const $m = $el.querySelector('#mop');
    if (view === 'send') WT.morse.send($m, C.morse); else morseChart($m, C.morse);
  }
  function morseChart($el, M) {
    const tbl = (head, rows) => `<table class="tbl wrapl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
    const crow = ([c, p]) => `<tr><td><b>${esc(c)}</b></td><td>${pat(p)}</td><td>${sound(p)}</td></tr>`;
    $el.innerHTML = `<p class="intro">${esc(M.intro)}</p>
      <p class="intro"><b>Tap a letter, number, mark or prosign to hear it.</b></p>
      <h2 class="group">Timing</h2>${M.timing.map(([a, b]) => row(esc(a), esc(b))).join('')}
      <h2 class="group">Letters</h2>${tbl(['Letter', 'Pattern', 'Sounds like'], M.letters.map(crow))}
      <h2 class="group">Numbers</h2>${tbl(['Digit', 'Pattern', 'Sounds like'], M.digits.map(crow))}
      <h2 class="group">Punctuation</h2>${tbl(['Mark', 'Pattern', 'Sounds like'], M.punct.map(crow))}
      <h2 class="group">Prosigns</h2><p class="intro">Sent as one run-together signal with no gap between the letters.</p>${tbl(['Sign', 'Pattern', 'Meaning'], M.prosigns.map(([n, p, m]) => `<tr><td><b>${esc(n)}</b></td><td>${pat(p)}</td><td>${esc(m)}</td></tr>`))}
      <h2 class="group">Common abbreviations</h2>${tbl(['Sent', 'Meaning'], M.abbr.map(([a, b]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`))}
      <h2 class="group">Learning it</h2><ul class="list wrap" id="mol">${M.learn.map(([h, b]) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(h)}</span></button><div class="item-body" hidden><p class="intro">${esc(b)}</p></div></li>`).join('')}</ul>
      <p class="foot">${esc(M.src)} ● is a dit and ▬ is a dah.</p>`;
    expandable($el.querySelector('#mol'));
    $el.querySelectorAll('tr').forEach((tr) => { const m = tr.querySelector('.mc'); if (m) tr.addEventListener('click', () => WT.morse.hear(m.getAttribute('aria-label'))); });
  }

  // ---- Repeaters (NSW/ACT, 2 m and 70 cm)
  const fq = (v) => String(+v.toFixed(4)).replace(/^(\d+)$/, '$1.000').replace(/^(\d+\.\d)$/, '$1' + '00').replace(/^(\d+\.\d\d)$/, '$1' + '0');
  function repeaters($el, RP) {
    const area = WT.store.get('radio.rp.area', 'S'), band = WT.store.get('radio.rp.band', 'all'), sure = WT.store.get('radio.rp.sure', 'all');
    const areaTabs = [{ key: 'all', label: 'All NSW/ACT' }].concat(RP.area_order.map((k) => ({ key: k, label: RP.areas[k] })));
    const bandTabs = [{ key: 'all', label: 'Both' }, { key: '2', label: '2 m' }, { key: '70', label: '70 cm' }];
    const sureTabs = [{ key: 'all', label: 'Everything' }, { key: 'ok', label: 'Better checked' }];
    const rows = RP.rows.filter((r) => (area === 'all' || r[7] === area) && (band === 'all' || String(r[1]) === band) && (sure === 'all' || r[9] !== 'low')).sort((a, b) => a[1] - b[1] || a[2] - b[2]);
    const mk = (id, tabs, cur) => WT.chips(tabs, cur).replace('class="chips"', `class="chips small" id="${id}"`);
    const EXP = exportBox(rows);
    const head = (r) => `${r[3] === null ? 'offset not listed' : (r[3] < 0 ? '−' : '+') + Math.abs(r[3]) + ' MHz'} · ${r[4] ? r[4] + ' Hz' : 'tone not listed'}${r[5] ? ' · ' + esc(r[5]) : ''}`;
    $el.innerHTML = `<p class="intro">Repeaters on 2 m and 70 cm across NSW and the ACT. Output is what you listen on; set the offset and tone, and the radio finds the input. Foundation can use all of them (10 W).</p>
      <label class="clab">Area</label>${mk('rpa', areaTabs, area)}<label class="clab">Band</label>${mk('rpb', bandTabs, band)}<label class="clab">Show</label>${mk('rps', sureTabs, sure)}
      ${EXP.html}
      <h2 class="group">${rows.length} repeater${rows.length === 1 ? '' : 's'} – tap for details</h2>
      <ul class="list wrap" id="rpl">${rows.map((r) => {
        const inp = r[3] === null ? null : r[2] + r[3];
        return `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(r[0])} <small>${esc(r[6])}</small><br><small>${head(r)}</small>${r[9] === 'low' ? ' ' + badge('low') : ''}</span><span class="item-sum">${fq(r[2])}</span></button>
        <div class="item-body" hidden>${row('Output (you listen)', fq(r[2]) + ' MHz', 'hl')}${row('Input (you transmit)', inp === null ? 'not listed' : fq(inp) + ' MHz')}${row('Offset', r[3] === null ? 'not listed' : (r[3] < 0 ? 'DUP− ' : 'DUP+ ') + Math.abs(r[3]) + ' MHz')}${row('Tone', r[4] ? r[4] + ' Hz' : 'none listed – check before programming')}${row('Mode', r[5] ? esc(r[5]) : 'not confirmed (assume FM)')}${row('Area', esc(RP.areas[r[7]]))}${row('Status', esc((r[8] || '–') + ': ' + (RP.status[r[8]] || '')))}${r[10] ? `<p class="intro">${esc(r[10])}</p>` : ''}</div></li>`;
      }).join('') || '<li class="item"><p class="intro">None match these filters.</p></li>'}</ul>
      <p class="foot">Source: ${esc(RP.asof)}. A subset, not every repeater: the WIA file has no mode column, and some rows were checked against RepeaterBook and club pages. Rows badged "to check" came from the WIA file alone, or sources disagree. A blank tone means the directory lists none, which is not proof there isn't one. 70 cm offsets are −5, −5.4 or −7 MHz and vary by repeater. D-STAR and DMR need the right radio set-up.
        ${link('https://www.wia.org.au/members/repeaters/data', 'WIA repeater data')} · ${link('https://www.repeaterbook.com/row_repeaters/Display_SS.php?state_id=AU', 'RepeaterBook')} · ${link('https://arnsw.org.au/dural-facilities', 'ARNSW Dural')}.</p>`;
    expandable($el.querySelector('#rpl'));
    $el.querySelector('#chirp').addEventListener('click', () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([chirpCsv(EXP.usable)], { type: 'text/csv' })); a.download = 'repeaters-chirp.csv';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    const wire = (id, key) => $el.querySelector('#' + id).addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; WT.store.set(key, b.dataset.k); repeaters($el, RP); });
    wire('rpa', 'radio.rp.area'); wire('rpb', 'radio.rp.band'); wire('rps', 'radio.rp.sure');
  }

  // ---- Generic expandable guide (Using the bands, HF guide)
  function guide($el, G) {
    const sec = (S, i) => `<h2 class="group">${esc(S.h)}</h2><ul class="list wrap" id="gl${i}">${S.items.map((it) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(it[0])}${it[2] === 'low' ? ' ' + badge('low') : ''}</span></button><div class="item-body" hidden><p class="intro">${esc(it[1])}</p></div></li>`).join('')}</ul>`;
    const tb = G.table ? `<table class="tbl wrapl"><thead><tr>${G.table.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${G.table.rows.map((r) => `<tr>${r.map((c, i) => `<td>${i ? '' : '<b>'}${esc(c)}${i ? '' : '</b>'}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="intro">${esc(G.table.note)}</p>` : '';
    $el.innerHTML = `<p class="intro">${esc(G.intro)}</p>${tb}${G.sections.map(sec).join('')}<p class="foot">Sources: ${G.srcs.map((x) => link(x[1], x[0])).join('; ')}. Items badged "to check" are general practice or from a single source.</p>`;
    G.sections.forEach((_, i) => expandable($el.querySelector('#gl' + i)));
  }

  // ---- Allocations
  const DIV = [['LF', '30–300 kHz', 'Long wave'], ['MF', '300 kHz–3 MHz', 'Medium wave (AM radio)'], ['HF', '3–30 MHz', 'Shortwave – bounces off the ionosphere'],
    ['VHF', '30–300 MHz', 'FM radio, airband, marine, 2 m'], ['UHF', '300 MHz–3 GHz', 'CB, TV, mobiles, Wi-Fi, GPS'], ['SHF', '3–30 GHz', 'Microwave: 5G, Wi-Fi, satellite'], ['EHF', '30–300 GHz', 'Millimetre wave: radar, links']];
  function alloc($el, AL) {
    const cats = ['All', ...[...new Set(AL.rows.map((r) => r.cat))]];
    let cat = WT.store.get('radio.acat', 'All'); if (!cats.includes(cat)) cat = 'All';
    $el.innerHTML = `<p class="intro">Who uses what, low frequency to high. Simplified – the full ACMA spectrum plan has far more detail and sharing rules.</p>
      <table class="tbl wrapl"><thead><tr><th>Name</th><th>Range</th><th>Typical</th></tr></thead><tbody>
      ${DIV.map(([a, b, c]) => `<tr><td><b>${a}</b></td><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table>
      <label class="clab">Show</label>${WT.chips(cats.map((c) => ({ key: c, label: c })), cat).replace('class="chips"', 'class="chips small" id="ac"')}
      <div id="at"></div>
      <p class="foot">As of ${esc(AL.as_of)}. ${link('https://www.acma.gov.au/australian-radiofrequency-spectrum-plan', 'ACMA Australian Radiofrequency Spectrum Plan')}${AL.sources ? ' · ' + AL.sources.slice(0, 6).map((u, i) => link(u, 'src ' + (i + 1))).join(' · ') : ''}.</p>`;
    const $t = $el.querySelector('#at');
    function render() {
      $el.querySelectorAll('#ac .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === cat));
      const L = AL.rows.filter((r) => cat === 'All' || r.cat === cat);
      $t.innerHTML = `<table class="tbl wrapl wrapf"><thead><tr><th>Frequency</th><th>Used for</th></tr></thead><tbody>
        ${L.map((r) => `<tr><td><b>${esc(r.range).replace(/ \/ /g, ' /<br>')}</b></td><td>${esc(r.what)}${badge(r.conf)}<br><small>${esc(r.cat)}</small></td></tr>`).join('')}</tbody></table>`;
    }
    $el.querySelector('#ac').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.k; WT.store.set('radio.acat', cat); render(); });
    render();
  }

  // ---- FAQ
  function faq($el, R) {
    const SRC = { cb: link(R.cb.src, 'ACMA CB licence'), amateur: link(R.amateur.src, 'ACMA amateur licence'), custom: 'common practice', typ: 'typical figures' };
    $el.innerHTML = `<ul class="list wrap" id="fq">${R.faq.map((f) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(f.q)}</span><span class="item-sum">+</span></button>
      <div class="item-body" hidden><p class="intro">${esc(f.a)}</p><p class="foot">Basis: ${SRC[f.src] || ''}</p></div></li>`).join('')}</ul>
      <p class="foot">In a life-threatening emergency call 000 (112 from a mobile with no coverage on your own network).</p>`;
    expandable($el.querySelector('#fq'));
  }

  // ---- My Radios: one guide per radio he owns, built from that radio's own manual ----
  const MY = ['id5100', 'xrs390c', 'xrs660', 'ic41pro'];
  const table = (head, rows) => `<table class="tbl wrapl wrapf"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td>${i ? c : `<b>${c}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const fold = (items) => `<ul class="list wrap">${items.map(([t, steps]) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(t)}</span></button><div class="item-body" hidden><ol class="fixes">${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div></li>`).join('')}</ul>`;
  // The maker's manual is copyright, so it is never part of the app. The owner can add their own PDF; it stays on this device.
  const filesDb = () => new Promise((ok, no) => { const q = indexedDB.open('wt-files', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const filesDo = async (mode, fn) => { const db = await filesDb(); return new Promise((ok, no) => { const tx = db.transaction('f', mode); const q = fn(tx.objectStore('f')); tx.oncomplete = () => { db.close(); ok(q.result); }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error); }; }); };
  // A copy on the owner's own server can be linked too. The address is typed in the app and kept on this device, never in the code.
  function serverManual($el, key) {
    const show = (note) => {
      const u = WT.store.get(key, '');
      $el.innerHTML = (u ? `<p><a class="chip" href="${esc(u)}" target="_blank" rel="noopener">Open from my server</a></p><p class="intro">Works when this device can reach the server, for example with Tailscale on.</p>` : '<p class="intro">Or link a copy on your own server. The address stays on this device.</p>')
        + `<form class="srv"><input type="url" inputmode="url" aria-label="Address of the manual on my server" placeholder="https://…/manual.pdf" value="${esc(u)}"><button class="chip">Save address</button></form>${note ? `<p class="intro">${esc(note)}</p>` : ''}`;
    };
    $el.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $el.querySelector('input').value.trim();
      if (v && !/^https?:\/\/[^\s]+$/i.test(v)) return show('The address needs to start with http:// or https://');
      WT.store.set(key, v); show();
    });
    show();
  }
  async function ownManual($el, key) {
    let url = null;
    const show = async (note) => {
      let f = null;
      try { f = await filesDo('readonly', (s) => s.get(key)); } catch (e) { $el.innerHTML = '<p class="intro">This browser can\'t store the file.</p>'; return; }
      if (url) URL.revokeObjectURL(url);
      url = f ? URL.createObjectURL(f.blob) : null;
      $el.innerHTML = (f ? `<p><a class="chip" href="${url}" target="_blank" rel="noopener">Open my copy</a> <button class="chip" data-a="del">Remove</button></p><p class="intro">${esc(f.name)}, ${(f.blob.size / 1048576).toFixed(1)} MB. Saved on this device.</p>`
        : '<p class="intro">Add your own PDF of the Icom manual and it opens from here, offline. It stays on this device and is not uploaded.</p>')
        + `<p><label class="chip">${f ? 'Replace' : 'Add my copy (PDF)'}<input type="file" accept="application/pdf" hidden></label></p>${note ? `<p class="intro">${esc(note)}</p>` : ''}`;
    };
    $el.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      try {
        await filesDo('readwrite', (s) => s.put({ name: file.name, blob: new Blob([file], { type: 'application/pdf' }) }, key));
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
        show();
      } catch (err) { show('Could not save it. The phone may be short of space.'); }
    });
    $el.addEventListener('click', async (e) => { if (e.target.closest('[data-a="del"]')) { await filesDo('readwrite', (s) => s.delete(key)); show(); } });
    show();
  }
  function guideFor($el, X) {
    const kv = (rows) => rows.map((r) => row(esc(r[0]), esc(r[1]) + badge(r[2]))).join('');
    const rows = (a) => a.map((r) => r.map((c) => esc(c) || '–'));
    const parts = [];
    const add = (key, label, title, html) => parts.push({ key, label, html: `<h2 class="group" id="g-${key}">${title}</h2>${html}` });
    parts.push({ key: 'stuck', label: 'Stuck?', html: `<div class="card stuck" id="g-stuck"><h2>Stuck? Get back to talking</h2><p class="intro">${esc(X.drill_note)}</p><ol class="drill">${X.drill.map(([a, b]) => `<li><b>${esc(a)}</b><br>${esc(b)}</li>`).join('')}</ol></div><h2 class="group">What is it doing?</h2>${fold(X.stuck)}` });
    if (X.tour) add('tour', 'Pictures', 'The radio in pictures', X.tour.map(([t, fig, parts2]) => `<h3>${esc(t)}</h3>${WT.id5100Fig(fig)}<dl class="legend">${parts2.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`).join(''));
    if (X.walk) add('walk', 'Walkthrough', 'Walkthrough', X.walk.map(([g, items]) => `<h3>${esc(g)}</h3><ul class="list wrap">${items.map(([t, steps]) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(t)}</span></button><div class="item-body" hidden><ol class="fixes">${steps.map(([x, fig]) => `<li>${esc(x)}${fig ? WT.id5100Fig(fig) : ''}</li>`).join('')}</ol></div></li>`).join('')}</ul>`).join(''));
    add('keys', 'Controls', 'Controls', table(['Control', 'Press', 'Hold'], rows(X.buttons)) + (X.buttons2 ? `<h3>${esc(X.buttons2_title)}</h3>${table(['Then', 'Press', 'Hold'], rows(X.buttons2))}` : ''));
    add('quirks', 'Quirks', 'What catches you out', X.quirks.map(([t, d]) => `<div class="card"><p><b>${esc(t)}.</b> ${esc(d)}</p></div>`).join(''));
    if (X.first) add('au', 'Australia', 'First set-up in Australia', kv(X.first));
    if (X.tasks.length) add('howto', 'How to', 'How to', X.tasks.map(([g, items]) => `<h3>${esc(g)}</h3>${fold(items)}`).join(''));
    if (X.screen) add('screen', 'Screen', 'Screen and beeps', table(['You see or hear', 'It means'], rows(X.screen)));
    if (X.dstar) add('dstar', 'D-STAR', `D-STAR in short ${badge(X.dstar_badge)}`, `<ol class="fixes">${X.dstar.map((d) => `<li>${esc(d)}</li>`).join('')}</ol><p class="intro">${esc(X.dstar_note)}</p><p class="intro">${esc(X.menus)}</p>`);
    add('set', 'Settings', X.first ? 'Settings worth knowing' : 'Factory settings', table(X.first ? ['Setting', 'Menu', 'What it does'] : ['Setting', 'From factory', 'Range or note'], rows(X.settings)));
    if (X.trouble) add('fix', 'Fixes', 'If it misbehaves', table(['Problem', 'Check'], rows(X.trouble)));
    add('specs', 'Specs', 'Specs', kv(X.specs));
    if (X.dstar_note && !X.dstar) add('dsreg', 'D-STAR', 'D-STAR registration', `<p class="intro">${esc(X.dstar_note)}</p>`);
    if (X.manual) add('manual', 'Manual', 'Original manual', '<div id="srv"></div><div id="own"></div>');
    $el.innerHTML = `<p class="intro">${esc(X.intro)}</p>
      <div class="chips small" id="jump">${parts.map((p) => `<button class="chip" data-k="${p.key}">${p.label}</button>`).join('')}</div>
      ${X.image ? `<a href="${esc(X.image)}" target="_blank" rel="noopener"><img class="radio-photo" src="${esc(X.image)}" alt="${esc(X.alt)}"></a><p class="intro">${esc(X.photo_note)}</p>` : ''}
      ${parts.map((p) => p.html).join('')}
      <h2 class="group">Links</h2><ul class="fixes">${X.links.map((l) => `<li>${link(l[1], l[0])}</li>`).join('')}</ul>
      <p class="foot">${esc(X.foot)}</p>`;
    $el.querySelector('#jump').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) $el.querySelector(`#g-${b.dataset.k}`).scrollIntoView(); });
    $el.querySelectorAll('ul.list').forEach(expandable);
    if (X.manual) { serverManual($el.querySelector('#srv'), 'manual-url-id5100'); ownManual($el.querySelector('#own'), 'manual-id5100'); }
  }
  async function myRadios() {
    const key = location.hash.split('/')[1];
    const L = await Promise.all(MY.map((n) => WT.load(`data/radio/${n}.json`)));
    const i = MY.indexOf(key);
    if (i >= 0) {
      WT.setHeader(L[i].name, true);
      WT.$view.innerHTML = '<p><a href="#myradios">‹ All my radios</a></p><div id="pane"></div>';
      guideFor(WT.$view.querySelector('#pane'), L[i]);
      return;
    }
    WT.setHeader('My Radios', true);
    WT.$view.innerHTML = `<div class="radio-list">${L.map((x, n) => `<a class="radio-card" href="#myradios/${MY[n]}">${x.image ? `<img src="${esc(x.image)}" alt="">` : '<span class="radio-noimg">2 m<br>70 cm</span>'}<span><b>${esc(x.name)}</b><small>${esc(x.kind)}</small></span></a>`).join('')}</div>`;
  }

  // ---- tabbed sections ----
  async function tabbed(title, tabs, storeKey, intro, files, views) {
    WT.setHeader(title, true);
    const data = await Promise.all(files.map((f) => WT.load(`data/radio/${f}.json`)));
    const D = Object.fromEntries(files.map((f, i) => [f, data[i]]));
    let tab = WT.store.get(storeKey, tabs[0].key);
    if (!tabs.some((t) => t.key === tab)) tab = tabs[0].key;
    WT.$view.innerHTML = `${intro}${WT.chips(tabs, tab)}<div id="pane"></div>`;
    const $p = WT.$view.querySelector('#pane');
    function render() {
      WT.$view.querySelectorAll(':scope > .chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
      views[tab]($p, D);
    }
    WT.$view.querySelector(':scope > .chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set(storeKey, tab); WT.morse.stop(); render(); });
    render();
  }
  const tabs = (o) => Object.entries(o).map(([key, label]) => ({ key, label }));

  WT.section('radio', { name: 'Radio', desc: 'Frequencies: CB, stations, amateur, repeaters, airband' }, () => tabbed('Radio',
    tabs({ cb: 'CB', st: 'FM/AM stations', am: 'Amateur', bp: 'Band plan', rp: 'Repeaters', us: 'Using the bands', hf: 'HF guide', ab: 'Airband', al: 'Frequency allocations', faq: 'FAQ' }),
    'radio.tab', '<p class="intro">Aaron\'s callsign: <b>VK2FACZ</b></p>',
    ['radio', 'stations', 'alloc', 'bandplan', 'airband', 'repeaters', 'using', 'hf'],
    { cb: ($p, D) => cb($p, D.radio), st: ($p, D) => stations($p, D.stations), am: ($p, D) => amateur($p, D.radio), bp: ($p, D) => bandplan($p, D.radio, D.bandplan), rp: ($p, D) => repeaters($p, D.repeaters), us: ($p, D) => guide($p, D.using), hf: ($p, D) => guide($p, D.hf), ab: ($p, D) => airband($p, D.airband), al: ($p, D) => alloc($p, D.alloc), faq: ($p, D) => faq($p, D.radio) }));
  WT.section('morse', { name: 'Morse & Phonetics', desc: 'Morse code sender and chart, phonetic alphabet' }, () => tabbed('Morse & Phonetics',
    tabs({ mo: 'Morse code', ph: 'Phonetic alphabet' }), 'radio.morsetab', '', ['codes'],
    { mo: ($p, D) => morse($p, D.codes), ph: ($p, D) => phonetic($p, D.codes) }));
  WT.section('antennas', { name: 'Antennas', desc: 'Antenna types and length calculator' }, () => tabbed('Antennas',
    tabs({ an: 'Antennas', ac: 'Antenna calc' }), 'radio.anttab', '', ['antennas'],
    { an: ($p, D) => antennas($p, D.antennas), ac: ($p) => antcalc($p) }));
  WT.section('myradios', { name: 'My Radios', desc: 'Guides for ID-5100A, XRS-390C, XRS-660, IC-41PRO' }, myRadios);
})();
