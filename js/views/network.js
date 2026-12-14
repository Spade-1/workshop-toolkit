// Networking cable pages: RJ45 wiring (pinout graphic, tips and AU rules) and Run lengths. PoE table is shared with netplus.js.
(function () {
  'use strict';
  const { esc, row } = WT;
  const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
  const srcs = (list) => list.map((s) => link(s[1], s[0])).join(' · ');
  const badge = (c) => (c && c !== 'high' ? ` <span class="conf conf-${esc(c)}">${c === 'low' ? 'to check' : esc(c)}</span>` : '');
  const expandable = ($el) => $el.addEventListener('click', (e) => {
    const h = e.target.closest('.item-head'); if (!h) return;
    const b = h.nextElementSibling; b.hidden = !b.hidden; h.setAttribute('aria-expanded', !b.hidden);
  });

  // ---- wire model
  const COL = { b: '#2f7de1', o: '#f28c28', g: '#3fae49', br: '#8a5a2b' };
  const PAIR = { 1: { n: 'Blue', c: 'b' }, 2: { n: 'Orange', c: 'o' }, 3: { n: 'Green', c: 'g' }, 4: { n: 'Brown', c: 'br' } };
  const WIRE = {
    wg: { n: 'White/Green', s: 'W-Grn', c: 'g', st: 1, p: 3 }, g: { n: 'Green', s: 'Grn', c: 'g', st: 0, p: 3 },
    wo: { n: 'White/Orange', s: 'W-Org', c: 'o', st: 1, p: 2 }, o: { n: 'Orange', s: 'Org', c: 'o', st: 0, p: 2 },
    wb: { n: 'White/Blue', s: 'W-Blu', c: 'b', st: 1, p: 1 }, b: { n: 'Blue', s: 'Blu', c: 'b', st: 0, p: 1 },
    wbr: { n: 'White/Brown', s: 'W-Brn', c: 'br', st: 1, p: 4 }, br: { n: 'Brown', s: 'Brn', c: 'br', st: 0, p: 4 },
  };
  const ORDER = { A: ['wg', 'g', 'wo', 'b', 'wb', 'o', 'wbr', 'br'], B: ['wo', 'o', 'wg', 'b', 'wb', 'g', 'wbr', 'br'] };
  const cx = (pin) => 40 + (pin - 1) * 40;
  const posOf = (std, id) => ORDER[std].indexOf(id) + 1;
  const pinsOfPair = (std, p) => ORDER[std].map((id, i) => (WIRE[id].p === p ? i + 1 : 0)).filter(Boolean);
  const mateOf = (id) => Object.keys(WIRE).find((k) => k !== id && WIRE[k].p === WIRE[id].p);
  const DIFF = [1, 2, 3, 6]; // pins whose colour changes between A and B
  const ROLE100 = { 1: 'Sends data', 2: 'Sends data', 3: 'Receives data', 6: 'Receives data' };
  const MODE_A = [1, 2, 3, 6];

  function svgPinout() {
    const pats = Object.keys(COL).map((k) => `<pattern id="st-${k}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="9" height="9" fill="#f2f2f2"/><rect width="4.5" height="9" fill="${COL[k]}"/></pattern>`).join('');
    let pins = '';
    for (let p = 1; p <= 8; p++) {
      pins += `<rect x="${cx(p) - 7}" y="14" width="14" height="28" rx="2" fill="#c9a24a"/><text x="${cx(p)}" y="58" class="pn">${p}</text>`;
      if (DIFF.includes(p)) pins += `<rect x="${cx(p) - 13}" y="10" width="26" height="36" rx="5" class="dif"/>`;
    }
    const wires = Object.keys(WIRE).map((id) => {
      const w = WIRE[id], x = cx(posOf('A', id));
      return `<g class="w" data-w="${id}"><rect class="wr" x="${x - 12}" y="72" width="24" height="150" rx="12" fill="${w.st ? `url(#st-${w.c})` : COL[w.c]}"/><text x="${x}" y="244" class="wl">${w.s}</text></g>`;
    }).join('');
    return `<svg viewBox="0 0 360 322" role="img" aria-label="RJ45 plug pinout, pins 1 to 8 from left to right"><defs>${pats}</defs>
      <rect x="10" y="6" width="340" height="62" rx="10" class="body"/>${pins}${wires}<g id="brk" class="brk"></g></svg>`;
  }

  function brackets(std, sel) {
    return [1, 2, 3, 4].map((p) => {
      const [a, b] = pinsOfPair(std, p), split = b - a > 1, y = split ? 298 : 270, col = COL[PAIR[p].c];
      const on = !sel || sel.pairs.has(p);
      return `<g opacity="${on ? 1 : 0.25}"><path d="M${cx(a)} 252 V${y} H${cx(b)} V252" fill="none" stroke="${col}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="${(cx(a) + cx(b)) / 2}" y="${y + 14}" class="pl" fill="${col}">Pair ${p}</text></g>`;
    }).join('');
  }

  // ---- Pinout tab
  function pinout($el, D) {
    let std = WT.store.get('net.std', 'A');
    let sel = null; // { wire, pairs:Set, wires:Set }
    let ends = WT.store.get('net.ends', null) || { e1: std, e2: std };
    const pick = (w, p) => {
      if (w) return { wire: w, wires: new Set([w, mateOf(w)]), pairs: new Set([WIRE[w].p]) };
      return { wire: null, wires: new Set(Object.keys(WIRE).filter((k) => WIRE[k].p === p)), pairs: new Set([p]) };
    };

    $el.innerHTML = `
      <div class="net-seg" id="ns" role="group" aria-label="Wiring standard">
        <button data-s="A"><b>T568A</b><small>Green on 1·2, orange on 3·6</small></button>
        <button data-s="B"><b>T568B</b><small>Orange on 1·2, green on 3·6</small></button>
      </div>
      <div class="net-fig">${svgPinout()}</div>
      <p class="net-hint">Contacts facing you, cable pointing down, pin 1 on the left. <span class="dif-key"></span> dashed pins change colour between A and B. W- means white with a coloured stripe.</p>
      <div class="net-pairs" id="np">${[1, 2, 3, 4].map((p) => `<button class="pchip" data-p="${p}" style="--pc:${COL[PAIR[p].c]}"><b>Pair ${p}</b><span id="pp${p}"></span></button>`).join('')}</div>
      <div class="card" id="det"></div>
      <div class="card net-make"><h2>Making a cable?</h2>
        <p class="intro">Pick the standard at each end. Same both ends is the normal cable.</p>
        <div class="net-ends"><span>Plug 1</span><div class="net-seg sm" data-e="e1"><button data-s="A">A</button><button data-s="B">B</button></div>
          <span>Plug 2</span><div class="net-seg sm" data-e="e2"><button data-s="A">A</button><button data-s="B">B</button></div></div>
        <div id="verdict"></div></div>
      <ul class="list wrap" id="pu"><li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">Wall socket or patch panel (Krone, 110)</span><span class="item-sum">+</span></button>
        <div class="item-body" hidden><ul class="fixes">${D.punch.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <p class="foot">${srcs(D.punch_src)}. Krone telephone block pair order not checked, so it is left out.</p></div></li></ul>
      <p class="foot">Pin colours: ${srcs(D.pin_src.slice(0, 2))}. In Australia, S009 Appendix C (informative) shows A as the recommended socket assignment. B is also common and fine when both ends match.
        ${badge('medium')} Send / receive roles at 10/100 are general knowledge, not looked up.</p>`;

    const $svg = $el.querySelector('svg'), $brk = $el.querySelector('#brk'), $det = $el.querySelector('#det');

    function detail() {
      if (!sel || !sel.wire) {
        $det.innerHTML = sel ? `<h2>Pair ${[...sel.pairs][0]} · ${PAIR[[...sel.pairs][0]].n}</h2>${row('Pins', pinsOfPair(std, [...sel.pairs][0]).join(' and '))}
          ${row('Use', [...sel.pairs][0] === 1 || [...sel.pairs][0] === 4 ? 'Spare at 10/100, data at gigabit' : 'Data at every speed')}`
          : '<p class="intro">Tap a wire or a pair to see its pin, pair and what it does.</p>';
        return;
      }
      const id = sel.wire, w = WIRE[id], pin = posOf(std, id), p = w.p, pp = pinsOfPair(std, p);
      $det.innerHTML = `<h2>Pin ${pin} <small>${esc(w.n)}</small></h2>
        ${row('Pair', `${p} · ${PAIR[p].n} (pins ${pp.join(' + ')})`)}
        ${row('10 / 100 Mbps', ROLE100[pin] || 'Not used (spare)')}
        ${row('Gigabit and up', 'Carries data')}
        ${row('PoE power', MODE_A.includes(pin) ? 'Mode A (data pairs)' : 'Mode B (spare pairs at 10/100)')}
        ${DIFF.includes(pin) ? row('In the other standard', `Pin ${pin} is ${WIRE[ORDER[std === 'A' ? 'B' : 'A'][pin - 1]].n}`) : ''}`;
    }

    function apply() {
      $el.querySelectorAll('#ns button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === std));
      $svg.querySelectorAll('.w').forEach((g) => {
        const id = g.dataset.w;
        g.style.transform = `translateX(${(posOf(std, id) - posOf('A', id)) * 40}px)`;
        g.style.opacity = !sel || sel.wires.has(id) ? 1 : 0.22;
        g.querySelector('.wr').classList.toggle('sel', !!sel && sel.wire === id);
      });
      $brk.innerHTML = brackets(std, sel);
      [1, 2, 3, 4].forEach((p) => { $el.querySelector('#pp' + p).textContent = `pins ${pinsOfPair(std, p).join(' · ')}`; });
      $el.querySelectorAll('.pchip').forEach((c) => c.classList.toggle('on', !!sel && !sel.wire && sel.pairs.has(+c.dataset.p)));
      detail();
    }
    function verdict() {
      ['e1', 'e2'].forEach((k) => $el.querySelectorAll(`.net-seg[data-e="${k}"] button`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === ends[k])));
      $el.querySelector('#verdict').innerHTML = ends.e1 === ends.e2
        ? `<div class="net-v ok"><b>Straight-through.</b> T568${ends.e1} at both ends. Use it for PC, switch, router, wall socket and access point.</div>`
        : `<div class="net-v amb"><b>Crossover.</b> A at one end, B at the other. It swaps the send and receive pairs. Modern ports sort this out themselves, so you rarely need one.</div>`;
    }

    $el.querySelector('#ns').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; std = b.dataset.s; WT.store.set('net.std', std); apply(); });
    $svg.addEventListener('click', (e) => { const g = e.target.closest('.w'); if (!g) { sel = null; apply(); return; } sel = sel && sel.wire === g.dataset.w ? null : pick(g.dataset.w); apply(); });
    $el.querySelector('#np').addEventListener('click', (e) => { const c = e.target.closest('.pchip'); if (!c) return; const p = +c.dataset.p; sel = sel && !sel.wire && sel.pairs.has(p) ? null : pick(null, p); apply(); });
    $el.querySelectorAll('.net-seg.sm').forEach((s) => s.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ends[s.dataset.e] = b.dataset.s; WT.store.set('net.ends', ends); verdict(); }));
    expandable($el.querySelector('#pu'));
    apply(); verdict();
  }

  // ---- Cables & length tab
  function cables($el, D) {
    let speed = WT.store.get('net.speed', '1'), run = WT.store.get('net.run', '');
    const diagram = `<svg viewBox="0 0 360 120" class="net-run" role="img" aria-label="Channel: patch lead, 90 metre cable, patch lead, 100 metres total">
      <rect x="6" y="38" width="46" height="34" rx="6" class="dev"/><text x="29" y="60" class="rt">Switch</text>
      <rect x="308" y="38" width="46" height="34" rx="6" class="dev"/><text x="331" y="60" class="rt">Device</text>
      <path d="M52 55 H84" class="cord"/><path d="M84 55 H276" class="wall"/><path d="M276 55 H308" class="cord"/>
      <text x="68" y="34" class="rl">Patch lead</text><text x="180" y="34" class="rl b">Wall cable up to 90 m</text><text x="292" y="34" class="rl">Patch lead</text>
      <path d="M6 86 V96 H354 V86" class="brc"/><text x="180" y="114" class="rl b">Whole run up to 100 m (not to scale)</text></svg>`;
    $el.innerHTML = `
      <div class="card"><h2>How far can I run it?</h2>
        <label class="clab">Speed you want</label>${WT.chips(D.speeds.map((s) => ({ key: s.k, label: s.label })), speed).replace('class="chips"', 'class="chips small" id="sp"')}
        <label class="clab" for="rl">Your run length (m)</label><input id="rl" class="search" inputmode="decimal" placeholder="e.g. 45" value="${esc(run)}" autocomplete="off">
        <div id="res"></div></div>
      <div class="card"><h2>Run limits</h2>${diagram}
        <p class="intro">Up to 90 m of cable in the wall plus up to 10 m of patch leads in total (both ends together).</p></div>
      <h2 class="group">Cable categories</h2>
      <table class="tbl wrapl"><thead><tr><th>Cable</th><th>MHz</th><th>Good for</th></tr></thead><tbody>
      ${D.cats.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${c.mhz}</td><td>${esc(c.top)}</td></tr>`).join('')}</tbody></table>
      <p class="foot">${esc(D.cats_note)}</p>
      <p class="foot">${srcs(D.cats_src)} · ${srcs(D.run_src)}</p>`;
    const $res = $el.querySelector('#res'), $rl = $el.querySelector('#rl');
    function draw() {
      $el.querySelectorAll('#sp .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === speed));
      const len = parseFloat(String($rl.value).replace(',', '.')), have = !isNaN(len) && len > 0;
      const rows = D.cats.map((c) => {
        const r = D.reach[speed][c.k];
        let cls = 'bad', txt = 'Not rated', note = '';
        if (r) {
          const max = r[0], sure = r[1], conf = r[2];
          txt = `up to ${max} m`;
          if (have) { cls = len <= (sure || max) ? 'ok' : len <= max ? 'amb' : 'bad'; txt = len <= (sure || max) ? 'OK' : len <= max ? 'Maybe' : 'Too long'; }
          else cls = 'ok';
          if (speed === '10' && c.k === '6') note = D.reach_notes['6@10'];
          else if (speed === '5' && c.k === '5e') note = D.reach_notes['5@5'];
          else if (conf === 'low') note = D.reach_notes['8@low'];
          return `<tr><td><b>${esc(c.name)}</b></td><td><span class="${cls}">${txt}</span>${have ? ` <small>(max ${max} m)</small>` : ''}${badge(conf)}${note ? `<br><small>${esc(note)}</small>` : ''}</td></tr>`;
        }
        return `<tr><td><b>${esc(c.name)}</b></td><td><span class="bad">${txt}</span></td></tr>`;
      });
      $res.innerHTML = `<table class="tbl wrapl"><thead><tr><th>Cable</th><th>${have ? `At ${esc(String(len))} m` : 'Longest run'}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    }
    $el.querySelector('#sp').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; speed = b.dataset.k; WT.store.set('net.speed', speed); draw(); });
    $rl.addEventListener('input', () => { WT.store.set('net.run', $rl.value); draw(); });
    draw();
  }

  // ---- PoE tab
  function poe($el, D) {
    $el.innerHTML = `<p class="intro">Power over Ethernet sends power down the same cable as the data. The device always gets less than the switch puts out, because the cable uses some.</p>
      <table class="tbl wrapl"><thead><tr><th>Type</th><th>Device gets</th><th>Switch gives</th></tr></thead><tbody>
      ${D.poe.map((r) => `<tr><td><b>${esc(r.n)}</b><br><small>${esc(r.std)} · ${esc(r.pairs)}</small></td><td>${esc(r.dev)}</td><td>${esc(r.src)}</td></tr>`).join('')}</tbody></table>
      <div class="card" style="margin-top:12px"><h2>Good to know</h2><ul class="fixes">
        <li>All four types run to 100 m on Cat5e or better.</li>
        <li>On a full 100 m run a 15.4 W port leaves 12.95 W at the device. That is why the figures differ.</li>
        <li>Power goes on pins 1·2·3·6 (Mode A) or 4·5·7·8 (Mode B). A good PoE device sorts that out itself.</li>
        <li>No PoE switch? A PoE injector goes between the switch and the device.</li></ul></div>
      <p class="foot">${srcs(D.poe_src)}. Mode A pin numbers are the pairs used for data at 10/100 ${badge('medium')}.</p>`;
  }

  // ---- Tips tab
  function tips($el, D) {
    $el.innerHTML = `<h2 class="group">Doing it right</h2>
      <ul class="list wrap">${D.tips.map((t) => `<li class="item"><div class="net-tip">${esc(t.t)}${badge(t.conf)}<br><small>${link(t.src[1], t.src[0])}</small></div></li>`).join('')}</ul>
      <h2 class="group">When it doesn't work</h2>
      <ul class="list wrap">${D.faults.map((f) => `<li class="item"><div class="net-tip"><b>${esc(f[0])}</b><br>${esc(f[1])}</div></li>`).join('')}</ul>
      <p class="foot">${link(D.faults_src[1], D.faults_src[0])}.</p>
      <h2 class="group">Australian rules</h2>
      <ul class="list wrap" id="au">${D.au.map((a) => `<li class="item"><button class="item-head" aria-expanded="false"><span class="item-label">${esc(a.q)}</span><span class="item-sum">+</span></button>
        <div class="item-body" hidden><p class="intro">${esc(a.a)}${badge(a.conf)}</p><p class="foot">${link(a.src[1], a.src[0])}</p></div></li>`).join('')}</ul>
      <p class="foot">General information only, not legal advice.</p>
      <h2 class="group">To check</h2><ul class="fixes">${D.to_check.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
    expandable($el.querySelector('#au'));
  }

  const CABLER = '<p class="foot">Australia: cabling that connects, or can connect, to a phone or internet network needs a registered cabler or one supervising. See RJ45 wiring > Tips &amp; rules.</p>';
  const load = () => WT.load('data/network/network.json');
  WT.netPoe = async ($el) => poe($el, await load());

  async function wiring() {
    WT.setHeader('RJ45 wiring', true);
    const D = await load();
    let tab = WT.store.get('net.tab', 'pin') === 'tip' ? 'tip' : 'pin';
    WT.$view.innerHTML = `${WT.chips([{ key: 'pin', label: 'Termination' }, { key: 'tip', label: 'Tips & rules' }], tab)}<div id="pane"></div>`;
    const $p = WT.$view.querySelector('#pane');
    function render() {
      WT.$view.querySelectorAll(':scope > .chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
      $p.innerHTML = '';
      const $d = document.createElement('div'); $p.appendChild($d);
      ({ pin: pinout, tip: tips })[tab]($d, D);
    }
    WT.$view.querySelector(':scope > .chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set('net.tab', tab); render(); });
    render();
  }

  async function runs() {
    WT.setHeader('Run lengths', true);
    const D = await load();
    WT.$view.innerHTML = '<div id="pane"></div>';
    const $p = WT.$view.querySelector('#pane');
    cables($p, D);
    $p.insertAdjacentHTML('beforeend', CABLER);
  }

  WT.section('network', { name: 'RJ45 wiring', desc: 'T568A / T568B termination diagram' }, wiring);
  WT.section('netrun', { name: 'Run lengths', desc: 'How far Cat5e / 6 / 6A / 8 can run' }, runs);
})();
