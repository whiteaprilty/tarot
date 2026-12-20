// Service worker: makes ธรรมผังตรง open offline after the first visit.
// Bump CACHE_VERSION whenever you change files, so phones pick up the new version.
const CACHE_VERSION = 'v8';
const CACHE_NAME = 'thamphang-' + CACHE_VERSION;

const CORE = [
  './',
  'index.html',
  'manifest.json',
  'assets/cards-data.js',
  'assets/icon.svg',
  'assets/icon-180.png',
  'assets/icon-512.png',
  'assets/modal-constellation.svg',
  'assets/sky-bg.svg',
  'assets/backs/back-01-orbit.webp',
  'assets/backs/back-02-mandala.webp',
  'assets/backs/back-03-eye.webp',
  'assets/backs/back-04-thai-star.webp',
  'assets/backs/back-05-tree.webp',
  'assets/backs/back-06-diamond-star.svg',
  'assets/sounds/shuffle-riffle.wav',
  'assets/sounds/shuffle-vortex.wav',
  'assets/sounds/select-tap.wav',
  'assets/sounds/flip.wav'
];

const CARDS = [
  'cards/00.webp',
  'cards/01.webp',
  'cards/02.webp',
  'cards/03.webp',
  'cards/04.webp',
  'cards/05.webp',
  'cards/06.webp',
  'cards/07.webp',
  'cards/08.webp',
  'cards/09.webp',
  'cards/10.webp',
  'cards/11.webp',
  'cards/12.webp',
  'cards/13.webp',
  'cards/14.webp',
  'cards/15.webp',
  'cards/16.webp',
  'cards/17.webp',
  'cards/18.webp',
  'cards/19.webp',
  'cards/20.webp',
  'cards/21.webp',
  'cards/22.webp',
  'cards/23.webp',
  'cards/24.webp',
  'cards/25.webp',
  'cards/26.webp',
  'cards/27.webp',
  'cards/28.webp',
  'cards/29.webp',
  'cards/30.webp',
  'cards/31.webp',
  'cards/32.webp',
  'cards/33.webp',
  'cards/34.webp',
  'cards/35.webp',
  'cards/36.webp',
  'cards/37.webp',
  'cards/38.webp',
  'cards/39.webp',
  'cards/40.webp',
  'cards/41.webp',
  'cards/42.webp',
  'cards/43.webp',
  'cards/44.webp',
  'cards/45.webp',
  'cards/46.webp',
  'cards/47.webp',
  'cards/48.webp',
  'cards/49.webp',
  'cards/50.webp',
  'cards/51.webp',
  'cards/52.webp',
  'cards/53.webp',
  'cards/54.webp',
  'cards/55.webp',
  'cards/56.webp',
  'cards/57.webp',
  'cards/58.webp',
  'cards/59.webp',
  'cards/60.webp',
  'cards/61.webp',
  'cards/62.webp',
  'cards/63.webp',
  'cards/64.webp',
  'cards/65.webp',
  'cards/66.webp',
  'cards/67.webp',
  'cards/68.webp',
  'cards/69.webp',
  'cards/70.webp',
  'cards/71.webp',
  'cards/72.webp',
  'cards/73.webp',
  'cards/74.webp',
  'cards/75.webp',
  'cards/76.webp',
  'cards/77.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE);
      // Card images: cache each one, skip any that fail so install still succeeds
      await Promise.all(CARDS.map((u) => cache.add(u).catch(() => {})));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Page itself: try network first so updates show up, fall back to cache offline.
  // Only a successful page is saved, so an error page never becomes the offline copy.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  // Card texts: network first too, so edits to the readings show up without bumping CACHE_VERSION
  if (url.pathname.endsWith('/assets/cards-data.js')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('assets/cards-data.js', copy));
          }
          return res;
        })
        .catch(() => caches.match('assets/cards-data.js'))
    );
    return;
  }

  // Safari asks for audio in byte ranges: answer from the cached file
  const range = req.headers.get('range');
  if (range) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true })
        .then(async (hit) => {
          if (!hit) return fetch(req);
          const buf = await hit.arrayBuffer();
          const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
          const start = m[1] ? parseInt(m[1], 10) : 0;
          const end = m[2] ? Math.min(parseInt(m[2], 10), buf.byteLength - 1) : buf.byteLength - 1;
          return new Response(buf.slice(start, end + 1), {
            status: 206,
            headers: {
              'Content-Type': hit.headers.get('Content-Type') || 'audio/wav',
              'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
              'Content-Length': String(end - start + 1),
              'Accept-Ranges': 'bytes'
            }
          });
        })
    );
    return;
  }

  // Images, sounds, scripts: cache first, then network (and keep a copy)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
