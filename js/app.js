// Workshop Toolkit – home screen + router. Sections register themselves in js/views/*.js.
(function () {
  'use strict';
  const GROUPS = [
    { name: 'Cooking', ids: ['cooking'] },
    { name: 'Threads & fasteners', ids: ['taps', 'drillcheck', 'fasteners'] },
    { name: 'Workshop', ids: ['welding', 'metal'] },
    { name: 'Measure & calculate', ids: ['elec', 'trig', 'area', 'convert', 'markers'] },
    { name: 'Automotive', ids: ['auto', 'autoelec', 'fuel', 'solar', 'tyres'] },
    { name: 'Practical skills', ids: ['knots', 'firstaid'] },
    { name: 'IT', ids: ['network', 'netrun', 'netguide', 'netsetup', 'netcalc', 'netfault', 'netref', 'linux', 'llm'] },
    { name: 'Radio', ids: ['radio', 'morse', 'antennas', 'myradios'] },
    { name: 'Residential', ids: ['reselec', 'span'] },
  ];
  // shorter tile text for the compact view (falls back to the full description)
  const SHORT = {
    taps: 'M3–M12 and all series', drillcheck: 'Material → tap drill', fasteners: 'Torque, strength, grades',
    welding: 'MIG, stick, TIG, faults', metal: 'Metal weight, drill RPM', elec: 'Ohm’s law, voltage drop',
    trig: 'Triangles, slope, PCD', area: 'Shapes, concrete bags', convert: 'Drill chart, units', markers: 'AprilTag and ArUco sheets',
    auto: 'Torque specs, plugs', autoelec: 'Size, amps, fuses, lugs', fuel: 'Injector and pump size', solar: 'Panel yield and losses', tyres: 'Size, speedo, load',
    knots: 'Everyday, lashing, rescue', network: 'T568A and T568B', netrun: 'Maximum per category', netcalc: 'Subnet, split, PoE',
    netfault: 'Steps and symptoms', netguide: 'Basics and intermediate', netsetup: 'Home and small office', netref: 'IP, ports, PoE, Wi-Fi', cooking: 'Recipes, converters, pizza dough', radio: 'CB, amateur, airband', morse: 'Send, chart, phonetics', antennas: 'Types and lengths', myradios: 'Guides for your radios', firstaid: 'DRAFT: quick cards', llm: 'DRAFT: language models', linux: 'Commands by task', reselec: 'TPS, circuits, conduit', span: 'DRAFT: lintels, beams',
  };
  let openGroup = null; // compact view: the one group that is open (kept so Back returns to it)
  // extra search words per section (tabs and common terms)
  const KW = {
    cooking: 'cook cooking tiramisu eggplant parmigiana parmigiana play dough dessert nonna italian pizza poolish honey 00 dough yeast hydration ferment kitchen recipe scale scaler cup cups tablespoon teaspoon tbsp tsp gram grams flour sugar butter oven temperature fan forced gas mark fahrenheit ml litre ounce pound serves',
    taps: 'tap drill thread metric fine unc unf bsw bsf bsp pipe clearance hole common m3 m4 m5 m6 m8 m10 m12 spanner allen forming',
    drillcheck: 'thread percent engagement drill check material',
    fasteners: 'bolt torque grade 8.8 10.9 12.9 stainless a2 a4 strength kg shear pull imperial sae nut',
    welding: 'mig tig stick razor unimig wire speed volts gas tungsten fault porosity',
    convert: 'drill chart number letter fraction inch mm distance mile nautical area hectare acre weight kg lb ounce cooking cup tablespoon oven gas mark torque pressure psi bar kpa temperature',
    metal: 'steel aluminium weight kg per metre shs rhs chs angle flat bar sheet plate drill speed rpm feed',
    elec: 'ohm law virp voltage current resistance power watts voltage drop series parallel capacitor led resistor battery runtime amp hour colour code bands',
    trig: 'triangle right angle sine cosine pythagoras equilateral isosceles slope fall gradient degrees percent bolt circle pcd',
    area: 'area volume rectangle circle triangle trapezoid ring washer sector oval box slab cylinder post hole cone sphere concrete bags litres',
    auto: 'torque specs wheel nuts spark plugs landcruiser lc200 hilux rav4 celica mr2',
    autoelec: 'auto cable b&s awg amps fuse lug terminal derate',
    fuel: 'preset celica mr2 rav4 86 supra wrx evo skyline commodore falcon fuel injector pump size cc min lb hr lph bsfc e85 e98 methanol petrol turbo supercharger duty cycle boost pressure horsepower kw',
    solar: 'solar panel mppt sun hours yield caravan 12v',
    tyres: 'tyre tire size speedo load index speed rating fitment stud pattern pcd centre bore offset',
    radio: 'radio uhf cb channel 40 18 10 29 emergency 5 35 repeater duplex 27mhz hf fm am station frequency callsign abc triple j amateur ham foundation band 2m 70cm 40m repeater allocation spectrum wifi gps marine airband dab faq band plan calling frequency 146.500 439.000 wicen emergency avoid beacon satellite 123.45 126.7 121.5 sydney tower atis air traffic control licence level grey repeater list vk2 tone offset ctcss dmr hf guide propagation ft8 sota using the bands',
    morse: 'morse code cw text to morse phonetic alphabet nato alpha bravo farnsworth wordsworth wpm wav chart',
    antennas: 'antenna antennas dipole yagi vertical collinear j-pole discone swr coax length calculator velocity factor',
    myradios: 'stuck locked cant transmit no sound silent quiet keylock my radios radio guide manual icom id-5100a d-star gme xrs-390c xrs-660 ic-41pro handheld xrs connect handpiece speaker mic buttons ptt squelch priority selcall scan bluetooth reset',
    linux: 'linux terminal command line bash shell cd ls pwd rm kill vim nano less man ssh ctrl stuck frozen exit quit stop back up folder directory sudo pid',
    llm: 'ai artificial intelligence language model llm chatbot chatgpt claude gemini gpt token tokens context window memory training weights attention temperature prompt lesson learn how it works',
    knots: 'knot knots bowline hitch lashing rope climbing rescue prusik munter figure eight clove sheet bend whipping',
    network: 'network networking ethernet rj45 rj 45 termination terminate crimp diagram pinout wiring colour code t568a t568b 568a 568b 568 crossover straight through patch lead krone 110 punch down keystone jack wall socket cat5e cat6 cable lan',
    netrun: 'network cable run runs length distance how far maximum metres cat5 cat5e cat6 cat6a cat8 ethernet speed 100 m',
    netguide: 'network guide basics beginner intermediate router switch access point modem nbn ip address subnet mask gateway dns dhcp vlan firewall nat vpn poe wifi',
    netsetup: 'network setup set up checklist home small office router password dhcp static reservation vlan guest',
    netcalc: 'network subnet calculator cidr prefix mask hosts broadcast split vlsm poe budget watts switch',
    netfault: 'network fault finding troubleshoot no internet no link 169.254 ping dns slow drops',
    netref: 'network reference ip cidr private range mask ports port number ssh rdp rtsp https poe 802.3af 802.3at 802.3bt wifi channels 2.4 5 6 ghz dfs',
    markers: 'fiducial marker aruco apriltag april tag charuco checkerboard scale bar photogrammetry drone photo neo 2 s25 ultra gsd ground sample distance altitude size print a3 qr code perspective homography rectify top down car diagram trace stick gauge metashape realitycapture opencv',
    span: 'lintel opening door window roof span table timber joist bearer beam deck balcony floor pine mgp10 mgp12 lvl 90x45 140x45 190x45 240x45 residential construction handyman',
    firstaid: 'first aid trauma march wound packing emergency 000 cpr resuscitation defibrillator aed choking bleeding tourniquet burn snake spider bite anaphylaxis epipen allergy asthma heart attack chest pain stroke fast seizure fit drsabcd',
    reselec: 'house mains 230 tps twin earth cable rating breaker circuit conduit fill',
  };

  function home() {
    WT.setHeader('Workshop Toolkit', false);
    const favs = () => WT.store.get('favs', []);
    const tile = (t, short) => `<div class="tile-w"><a class="tile" href="#${t.id}"><span class="tile-name">${t.name}</span><span class="tile-desc">${(short && SHORT[t.id]) || t.desc}</span></a>
      <button class="fav${favs().includes(t.id) ? ' on' : ''}" data-fav="${t.id}" aria-pressed="${favs().includes(t.id)}" aria-label="Favourite ${t.name}">${favs().includes(t.id) ? '★' : '☆'}</button></div>`;
    const chev = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
    const byId = (ids) => ids.map((id) => WT.tiles.find((t) => t.id === id)).filter(Boolean);
    const compactGroup = (g) => {
      const list = byId(g.ids);
      if (!list.length) return '';
      if (list.length === 1) return `<a class="grow" href="#${list[0].id}"><span class="gname">${g.name}</span>${chev('M9 6l6 6-6 6')}</a>`;
      if (openGroup !== g.name) return `<button class="grow" data-group="${g.name}" aria-expanded="false"><span class="gname">${g.name} <small>(${list.length} tools)</small></span>${chev('M6 9l6 6 6-6')}</button>`;
      return `<button class="ghead" data-group="${g.name}" aria-expanded="true"><span class="gname">${g.name}</span>${chev('M6 15l6-6 6 6')}</button><div class="tiles">${list.map((t) => tile(t, true)).join('')}</div>`;
    };
    WT.$view.innerHTML = `<input id="hs" class="search" type="search" placeholder="Search tools – e.g. fuse, M8, concrete, cup" autocomplete="off"><div id="hb"></div>`;
    const $b = WT.$view.querySelector('#hb'), $s = WT.$view.querySelector('#hs');
    function render() {
      const q = $s.value.trim().toLowerCase();
      if (q) {
        const words = q.split(/\s+/);
        const hits = WT.tiles.filter((t) => { const hay = `${t.name} ${t.desc} ${KW[t.id] || ''}`.toLowerCase(); return words.every((w) => hay.includes(w)); });
        $b.innerHTML = hits.length ? `<h2 class="group">Results</h2><div class="tiles">${hits.map((h) => tile(h)).join('')}</div>` : '<p class="empty">Nothing matches – try a shorter word.</p>';
        return;
      }
      const fv = byId(favs());
      const view = WT.store.get('homeview', 'compact');
      const seg = `<div class="seg" role="group" aria-label="Home layout">${[['compact', 'Compact'], ['expanded', 'Expanded']].map(([v, n]) => `<button data-view="${v}" aria-pressed="${view === v}">${n}</button>`).join('')}</div>`;
      const body = view === 'compact'
        ? `<div class="groups">${GROUPS.map(compactGroup).join('')}</div>`
        : GROUPS.map((g) => `<h2 class="group">${g.name}</h2><div class="tiles">${byId(g.ids).map((t) => tile(t)).join('')}</div>`).join('');
      $b.innerHTML = seg + (fv.length ? `<h2 class="group">Favourites</h2><div class="tiles">${fv.map((t) => tile(t, view === 'compact')).join('')}</div>` : '') + body + `
        <p class="foot">${view === 'compact' ? 'Switch to Expanded to see everything.' : ''} Tap ☆ to pin a tool to Favourites. Offline reference – verify critical work.</p>`;
    }
    $b.addEventListener('click', (e) => {
      const v = e.target.closest('[data-view]');
      if (v) { WT.store.set('homeview', v.dataset.view); openGroup = null; render(); return; }
      const g = e.target.closest('[data-group]');
      if (g) {
        openGroup = openGroup === g.dataset.group ? null : g.dataset.group; render();
        const el = $b.querySelector(`[data-group="${openGroup || g.dataset.group}"]`);
        if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); }
        return;
      }
      const f = e.target.closest('[data-fav]'); if (!f) return;
      e.preventDefault();
      const id = f.dataset.fav, L = favs(); const i = L.indexOf(id);
      if (i >= 0) L.splice(i, 1); else L.push(id);
      WT.store.set('favs', L); render();
    });
    $s.addEventListener('input', render);
    render();
  }

  async function route() {
    const key = location.hash.replace(/^#/, '');
    const fn = WT.routes[key] || WT.routes[key.split('/')[0]] || home;
    try { await fn(); } catch (err) {
      WT.$view.innerHTML = `<p class="empty">Couldn't load this section. ${WT.esc(err.message)}</p>`;
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // When a new release takes over an open app, reload once so the screen matches it.
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
