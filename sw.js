const CACHE_NAME = 'mario-pwa-v18';
const ASSETS = [
  './',
  './index.html',
  './rules.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
];

self.addEventListener('install', (event) => {
  // Opt out of Chrome ServiceWorkerAutoPreload (fixes Android Chrome 143+ blank/black PWA cold-start bug #466790291)
  if (typeof event.addRoutes === 'function' && typeof URLPattern === 'function') {
    try {
      Promise.resolve(
        event.addRoutes({ condition: { urlPattern: new URLPattern({}) }, source: 'fetch-event' })
      ).catch(() => {});
    } catch {}
  }
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map((u) => cache.add(new Request(u, { cache: 'no-cache' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k.startsWith('mario-pwa-')).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  // Proven cache-first PWA strategy (instant WebAPK launch + offline-safe; CACHE_NAME bump updates all assets)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        if (!cached.redirected) return cached;
        return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers: cached.headers });
      }
      return fetch(req).then((response) => {
        if (response && response.status === 200 && response.type === 'basic' && !response.redirected) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(url.origin + url.pathname, copy));
        }
        return response;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
