// Offline cache. Bump VERSION on every release so phones pick up changes.
const VERSION = 'wt-v80';
const ASSETS = [
  './', 'index.html', 'css/app.css', 'js/app.js', 'js/core.js', 'js/calc/threads.js', 'js/calc/beam.js', 'manifest.webmanifest', 'img/radio/xrs390c.png', 'img/radio/xrs660.png', 'img/radio/ic41pro.png', 'lessons/language-model.html',
  'icons/icon-192.png', 'icons/icon-512.png',
  // AUTO:ASSETS start
  'js/views/taps.js',
  'js/views/cooking.js',
  'js/views/geom.js',
  'js/views/area.js',
  'js/views/auto.js',
  'js/views/convert.js',
  'js/views/elec.js',
  'js/views/fasteners.js',
  'js/views/firstaid.js',
  'js/views/fuel.js',
  'js/views/id5100_figs.js',
  'js/views/knots.js',
  'js/views/linux.js',
  'js/views/llm.js',
  'js/views/markers.js',
  'js/views/metal.js',
  'js/views/morse.js',
  'js/views/netplus.js',
  'js/views/network.js',
  'js/views/qrcode.js',
  'js/views/radio.js',
  'js/views/radio_figs.js',
  'js/views/reselec.js',
  'js/views/solar.js',
  'js/views/span.js',
  'js/views/tyres.js',
  'js/views/welding.js',
  'data/auto/cable.json',
  'data/auto/fitment.json',
  'data/auto/fuel_presets.json',
  'data/auto/solar_psh.json',
  'data/auto/torque.json',
  'data/auto/tyres.json',
  'data/elec/mains_cable.json',
  'data/elec/residential.json',
  'data/fasteners/fasteners.json',
  'data/firstaid/cards.json',
  'data/knots/knots.json',
  'data/linux/delete.json',
  'data/linux/errors.json',
  'data/linux/files.json',
  'data/linux/index.json',
  'data/linux/install.json',
  'data/linux/moving.json',
  'data/linux/perms.json',
  'data/linux/procnet.json',
  'data/linux/stuck.json',
  'data/markers/dicts.json',
  'data/markers/objects.json',
  'data/markers/rectify_script.json',
  'data/metal/catalogue.json',
  'data/network/guide.json',
  'data/network/network.json',
  'data/radio/airband.json',
  'data/radio/alloc.json',
  'data/radio/antennas.json',
  'data/radio/bandplan.json',
  'data/radio/codes.json',
  'data/radio/hf.json',
  'data/radio/ic41pro.json',
  'data/radio/id5100.json',
  'data/radio/radio.json',
  'data/radio/repeaters.json',
  'data/radio/stations.json',
  'data/radio/using.json',
  'data/radio/xrs390c.json',
  'data/radio/xrs660.json',
  'data/recipes/eggplant-parmigiana.json',
  'data/recipes/index.json',
  'data/recipes/play-dough.json',
  'data/recipes/poolish-pizza.json',
  'data/recipes/tiramisu-nonna.json',
  'data/recipes/uncle-p-beef.json',
  'data/threads/common.json',
  'data/threads/drills.json',
  'data/threads/threads.json',
  'data/welding/razor205.json',
  'data/welding/tig_unimig.json',
  'data/welding/troubleshooting.json',
  // AUTO:ASSETS end
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network-first for same-origin requests (fresh when online), cache fallback offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    // no-cache = revalidate with the server, so new releases show up straight away
    fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
