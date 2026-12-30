const CACHE_NAME = 'gymforfree-v4';
const PRECACHE_URLS = [
  './',
  't.webp',
  't-anatomy.webp',
  'data/form-lab-catalog.json',
  'f/n.woff2',
  'f/nb.woff2',
  'icon.svg',
  'icon-192.png',
  'app.webmanifest',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const cacheKey = req.mode === 'navigate' ? './' : req;
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(cacheKey, { ignoreSearch: true }).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) cache.put(cacheKey, res.clone());
            return res;
          })
      )
    )
  );
});
