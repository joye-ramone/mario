const CACHE_NAME = 'mario-pwa-v16';
const ASSETS = [
  './index.html',
  './rules.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
];

function cleanResponse(res) {
  if (!res || !res.redirected) return res;
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(ASSETS.map(async (u) => {
        const res = await fetch(new Request(u, { cache: 'no-cache' }));
        if (res && res.status === 200) {
          const cleaned = cleanResponse(res.clone());
          await cache.put(u, cleaned);
          if (u === './index.html') await cache.put('./', cleanResponse(res.clone()));
        }
      }));
    }).then(() => self.skipWaiting())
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

  // Network-first using native fetch(req) so PWA redirects/navigation modes always work cleanly
  const isNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isNav) {
    event.respondWith(
      fetch(req).then((response) => {
        if (response && response.status === 200 && response.type === 'basic' && !response.redirected) {
          const copy = response.clone();
          const cleanUrl = url.origin + url.pathname;
          caches.open(CACHE_NAME).then((cache) => cache.put(cleanUrl, copy));
        }
        return response;
      }).catch(() =>
        caches.match(req, { ignoreSearch: true })
          .then((c) => c || caches.match('./index.html'))
          .then((c) => cleanResponse(c))
      )
    );
    return;
  }

  // Cache-first (ignoring query params) for static icons & assets
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((response) => {
        if (response && response.status === 200 && response.type === 'basic' && !response.redirected) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(url.origin + url.pathname, copy));
        }
        return response;
      });
    })
  );
});
