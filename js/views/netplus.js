// Networking: guide, setup checklist, calculators (subnet, split, PoE budget), fault finding, reference.
(function () {
  'use strict';
  const { esc, row } = WT;
  const load = () => WT.load('data/network/guide.json');

  // ---- IPv4 maths
  const toInt = (s) => {
    const m = String(s).trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m || m.slice(1).some((o) => +o > 255)) return null;
    return m.slice(1).reduce((n, o) => n * 256 + +o, 0);
  };
  const toIp = (n) => [24, 16, 8, 0].map((b) => Math.floor(n / 2 ** b) % 256).join('.');
  const maskInt = (p) => 2 ** 32 - 2 ** (32 - p);
  const toPrefix = (s) => {
    const t = String(s).trim().replace(/^\//, '');
    if (/^\d{1,2}$/.test(t)) return +t <= 32 ? +t : null;
    const m = toInt(t); if (m == null) return null;
    for (let p = 0; p <= 32; p++) if (maskInt(p) === m) return p;
    return null;
  };
  function subnet(ip, p) {
    const size = 2 ** (32 - p), net = Math.floor(ip / size) * size, last = net + size - 1;
    const small = p >= 31;
    return { size, net, last, first: small ? net : net + 1, top: small ? last : last - 1, usable: small ? size : size - 2 };
  }
  const kind = (ip) => {
    const inR = (c, p) => Math.floor(ip / 2 ** (32 - p)) === Math.floor(toInt(c) / 2 ** (32 - p));
    if (inR('10.0.0.0', 8) || inR('172.16.0.0', 12) || inR('192.168.0.0', 16)) return 'Private';
    if (inR('169.254.0.0', 16)) return 'Link-local (no DHCP)';
    if (inR('127.0.0.0', 8)) return 'Loopback';
    if (inR('100.64.0.0', 10)) return 'Carrier-grade NAT';
    if (ip >= toInt('224.0.0.0')) return 'Multicast or reserved';
    return 'Public';
  };
  WT.ipv4 = { toInt, toIp, toPrefix, maskInt, subnet, kind };
  const num = (n) => n.toLocaleString('en-AU');
  const bin = (n) => [24, 16, 8, 0].map((b) => (Math.floor(n / 2 ** b) % 256).toString(2).padStart(8, '0')).join('.');
  const field = (id, label, value, ph, mode) => `<label class="clab" for="${id}">${label}</label><input id="${id}" class="search" value="${esc(value)}" placeholder="${ph}" inputmode="${mode || 'decimal'}" autocomplete="off">`;

  // page with tab chips
  function tabbed(title, key, tabs) {
    WT.setHeader(title, true);
    let tab = WT.store.get(key, tabs[0].key);
    if (!tabs.some((t) => t.key === tab)) tab = tabs[0].key;
    WT.$view.innerHTML = `${WT.chips(tabs, tab)}<div id="pane"></div>`;
    const $p = WT.$view.querySelector('#pane');
    const render = () => {
      WT.$view.querySelectorAll(':scope > .chips .chip').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === tab));
      const $d = document.createElement('div'); $p.innerHTML = ''; $p.appendChild($d);
      tabs.find((t) => t.key === tab).draw($d);
    };
    WT.$view.querySelector(':scope > .chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; tab = b.dataset.k; WT.store.set(key, tab); render(); });
    render();
  }
  const cards = (list, numbered) => `<ul class="list wrap">${list.map((t, i) => `<li class="item"><div class="net-tip"><b>${numbered ? `${i + 1}. ` : ''}${esc(t[0])}</b><br>${esc(t[1])}</div></li>`).join('')}</ul>`;

  // ---- Guide
  async function guide() {
    const D = await load();
    tabbed('Network guide', 'net.guide', [
      { key: 'basics', label: 'Basics', draw: ($) => { $.innerHTML = cards(D.basics); } },
      { key: 'inter', label: 'Intermediate', draw: ($) => { $.innerHTML = cards(D.intermediate); } },
    ]);
  }

  // ---- Setup checklist
  function checklist($, D, k) {
    const done = new Set(WT.store.get('net.chk.' + k, []));
    const L = D.setup[k];
    $.innerHTML = `<p class="intro" id="cnt"></p><ul class="list wrap">${L.map((t, i) => `<li class="item"><label class="net-chk"><input type="checkbox" data-i="${i}"${done.has(i) ? ' checked' : ''}><span>${esc(t)}</span></label></li>`).join('')}</ul>
      <button class="chip" id="clr">Clear ticks</button><p class="foot">Ticks are saved on this phone only. Menu names differ between routers.</p>`;
    const count = () => { $.querySelector('#cnt').textContent = `${done.size} of ${L.length} done`; };
    $.addEventListener('change', (e) => { const i = +e.target.dataset.i; if (e.target.checked) done.add(i); else done.delete(i); WT.store.set('net.chk.' + k, [...done]); count(); });
    $.querySelector('#clr').addEventListener('click', () => { done.clear(); WT.store.set('net.chk.' + k, []); $.querySelectorAll('input').forEach((c) => { c.checked = false; }); count(); });
    count();
  }
  async function setup() {
    const D = await load();
    tabbed('Setup checklist', 'net.setup', [
      { key: 'home', label: 'Home', draw: ($) => checklist($, D, 'home') },
      { key: 'office', label: 'Small office', draw: ($) => checklist($, D, 'office') },
    ]);
  }

  // ---- Calculators
  function subnetCalc($) {
    $.innerHTML = `${field('ip', 'IP address', WT.store.get('net.ip', '192.168.1.20'), 'e.g. 192.168.1.20')}
      ${field('px', 'Prefix or subnet mask', WT.store.get('net.px', '24'), '24 or 255.255.255.0', 'text')}<div id="out"></div>`;
    const $ip = $.querySelector('#ip'), $px = $.querySelector('#px'), $o = $.querySelector('#out');
    function draw() {
      WT.store.set('net.ip', $ip.value); WT.store.set('net.px', $px.value);
      const ip = toInt($ip.value), p = toPrefix($px.value);
      if (ip == null || p == null) { $o.innerHTML = `<p class="empty">${ip == null ? 'Enter an address as four numbers, 0 to 255.' : 'Enter a prefix from 0 to 32, or a mask such as 255.255.255.0.'}</p>`; return; }
      const s = subnet(ip, p), host = 32 - p;
      $o.innerHTML = `<div class="card">${row('Network', `${toIp(s.net)}/${p}`)}${row('Subnet mask', toIp(maskInt(p)))}${row('Wildcard mask', toIp(2 ** 32 - 1 - maskInt(p)))}
        ${row('First host', toIp(s.first))}${row('Last host', toIp(s.top))}${p >= 31 ? '' : row('Broadcast', toIp(s.last))}${row('Usable addresses', num(s.usable))}${row('Type', kind(ip))}</div>
        <div class="card"><h2>Working</h2><p class="intro">32 bits − ${p} network bits = <b>${host} host bits</b>.<br>2 to the power of ${host} = <b>${num(s.size)}</b> addresses${p >= 31 ? ' (/31 and /32 are special cases with no broadcast)' : `, less network and broadcast = <b>${num(s.usable)}</b>`}.</p>
        <p class="net-bin">${bin(ip)}<br><small>address</small></p><p class="net-bin">${bin(maskInt(p))}<br><small>mask (1 = network part)</small></p><p class="net-bin">${bin(s.net)}<br><small>network</small></p></div>`;
    }
    $ip.addEventListener('input', draw); $px.addEventListener('input', draw); draw();
  }
  function splitCalc($) {
    $.innerHTML = `${field('ip', 'Network to split', WT.store.get('net.sip', '192.168.1.0'), 'e.g. 192.168.1.0')}
      ${field('px', 'Its prefix or mask', WT.store.get('net.spx', '24'), '24', 'text')}
      ${field('n', 'How many networks do you need?', WT.store.get('net.sn', '4'), 'e.g. 4', 'numeric')}<div id="out"></div>`;
    const $ip = $.querySelector('#ip'), $px = $.querySelector('#px'), $n = $.querySelector('#n'), $o = $.querySelector('#out');
    function draw() {
      WT.store.set('net.sip', $ip.value); WT.store.set('net.spx', $px.value); WT.store.set('net.sn', $n.value);
      const ip = toInt($ip.value), p = toPrefix($px.value), want = /^\d+$/.test($n.value.trim()) ? +$n.value : 0;
      if (ip == null || p == null || want < 1) { $o.innerHTML = '<p class="empty">Enter a network, a prefix and a number of networks.</p>'; return; }
      let bits = 0; while (2 ** bits < want) bits++;
      const np = p + bits;
      if (np > 30) { $o.innerHTML = `<p class="empty">A /${p} is too small for ${num(want)} networks.</p>`; return; }
      const made = 2 ** bits, base = subnet(ip, p).net, step = 2 ** (32 - np), show = Math.min(made, 64);
      let rows = '';
      for (let i = 0; i < show; i++) { const s = subnet(base + i * step, np); rows += `<tr><td>${toIp(s.net)}</td><td>${toIp(s.first)}<br>to ${toIp(s.top)}</td><td>${toIp(s.last)}</td></tr>`; }
      $o.innerHTML = `<div class="card">${row('New prefix', `/${np} (${toIp(maskInt(np))})`)}${row('Networks made', num(made))}${row('Usable in each', num(step - 2))}</div>
        <table class="tbl net-split"><thead><tr><th>Network</th><th>Hosts</th><th>Broadcast</th></tr></thead><tbody>${rows}</tbody></table>
        ${made > show ? `<p class="foot">First ${show} of ${num(made)} shown.</p>` : ''}`;
    }
    [$ip, $px, $n].forEach((i) => i.addEventListener('input', draw)); draw();
  }
  const POE = [['PoE (802.3af)', 15.4], ['PoE+ (802.3at)', 30], ['PoE++ type 3', 60], ['PoE++ type 4', 90]];
  function budgetCalc($) {
    const qty = WT.store.get('net.poeq', [0, 0, 0, 0]);
    $.innerHTML = `${field('bud', 'Switch total PoE budget (W)', WT.store.get('net.poeb', ''), 'from the switch spec sheet')}
      <p class="intro">Enter how many devices of each type.</p>
      ${POE.map((r, i) => field('q' + i, `${r[0]} · ${r[1]} W each`, qty[i] || '', '0', 'numeric')).join('')}<div id="out"></div>`;
    const $o = $.querySelector('#out');
    function draw() {
      const q = POE.map((r, i) => Math.max(0, parseInt($.querySelector('#q' + i).value, 10) || 0));
      const b = parseFloat($.querySelector('#bud').value.replace(',', '.'));
      WT.store.set('net.poeq', q); WT.store.set('net.poeb', $.querySelector('#bud').value);
      const used = q.reduce((t, n, i) => t + n * POE[i][1], 0);
      $o.innerHTML = `<div class="card">${row('Worst-case draw', `${WT.fmt(used, 1)} W`)}${row('Ports used', q.reduce((a, c) => a + c, 0))}
        ${b > 0 ? row(used <= b ? 'Spare' : 'Over budget by', `${WT.fmt(Math.abs(b - used), 1)} W`) : ''}</div>
        ${b > 0 ? `<div class="net-v ${used <= b ? 'ok' : 'amb'}">${used <= b ? 'Within the switch budget.' : 'Over the budget. Check the devices\' actual draw, or use a bigger switch or injectors.'}</div>` : ''}
        <p class="foot">Uses the most a port can supply for each type. Many devices draw less.</p>`;
    }
    $.addEventListener('input', draw); draw();
  }
  function calc() {
    tabbed('Network calculators', 'net.calc', [
      { key: 'sub', label: 'Subnet', draw: subnetCalc },
      { key: 'split', label: 'Split a network', draw: splitCalc },
      { key: 'poe', label: 'PoE budget', draw: budgetCalc },
    ]);
  }

  // ---- Fault finding
  async function fault() {
    const D = await load();
    tabbed('Fault finding', 'net.fault', [
      { key: 'steps', label: 'Step by step', draw: ($) => { $.innerHTML = `<p class="intro">Work down the list and stop at the first step that fails.</p>${cards(D.steps, true)}`; } },
      { key: 'sym', label: 'Symptoms', draw: ($) => { $.innerHTML = cards(D.symptoms); } },
    ]);
  }

  // ---- Reference
  async function ref() {
    const D = await load();
    const table = (head, rows) => `<table class="tbl wrapl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    tabbed('Network reference', 'net.ref', [
      { key: 'ip', label: 'IP & CIDR', draw: ($) => {
        const rows = [8, 16, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30].map((p) => [`/${p}`, toIp(maskInt(p)), num(2 ** (32 - p) - 2)]);
        $.innerHTML = `${table(['Prefix', 'Mask', 'Usable'], rows)}<p class="foot">${esc(D.cidr_note)}</p><h2 class="group">Special ranges</h2>${table(['Range', 'Use'], D.ranges)}`;
      } },
      { key: 'ports', label: 'Ports', draw: ($) => { $.innerHTML = table(['Port', 'Type', 'Used for'], D.ports); } },
      { key: 'poe', label: 'PoE', draw: ($) => { WT.netPoe($); } },
      { key: 'wifi', label: 'Wi-Fi channels', draw: ($) => {
        $.innerHTML = `${table(['Band', 'Channels', 'Notes'], D.wifi)}<p class="intro">Australia. DFS: the access point moves off the channel if it detects radar. <span class="conf conf-low">to check</span> Channel numbers are worked out from the licensed frequency ranges.</p>
          <p class="foot">${D.wifi_src.map((s) => `<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`).join(' · ')}</p>`;
      } },
    ]);
  }

  WT.section('netguide', { name: 'Network guide', desc: 'Basics and intermediate' }, guide);
  WT.section('netsetup', { name: 'Setup checklist', desc: 'Home and small office' }, setup);
  WT.section('netcalc', { name: 'Network calculators', desc: 'Subnet, split, PoE budget' }, calc);
  WT.section('netfault', { name: 'Fault finding', desc: 'Step by step and symptoms' }, fault);
  WT.section('netref', { name: 'Network reference', desc: 'IP, ports, PoE, Wi-Fi' }, ref);
})();
