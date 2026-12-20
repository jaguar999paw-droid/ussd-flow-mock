/* KDN service worker — offline cache for the static site.
   Served from the site root (python http.server on 8080, or via the
   Tailscale Funnel), so its scope is the whole origin. Cache-first for
   same-origin GETs; navigations fall back to the cached kadunda.html.
   Bump CACHE when the shell assets change incompatibly. */
const CACHE = 'kdn-v15';
const ASSETS = [
  './',
  'kadunda.html',
  'manifest.webmanifest',
  'assets/style.css',
  'assets/kadunda.css',
  'assets/kadunda_panels.css',
  'assets/main.js',
  'assets/kadunda_flow.js',
  'assets/kadunda_panels.js',
  'assets/kadunda_pwa.js',
  'assets/img/wall-sunset.jpg',
  'assets/img/wall-city.jpg',
  'assets/img/wall-lakeside.jpg',
  'assets/img/wall-rain.jpg',
  'assets/img/wall-heli.jpg',
  'assets/img/wall-guard.jpg',
  'assets/img/wall-mono.jpg',
  'assets/img/art-logo.png',
  'assets/img/art-cassette.png',
  'assets/img/poster-neon.jpg',
  'assets/img/poster-boda.jpg',
  'assets/img/poster-map.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => { /* a missing asset must not block activation */ })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('kadunda.html');
        return Response.error();
      });
    })
  );
});
