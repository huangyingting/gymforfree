const CACHE_NAME = 'gymforfree-v5';
const STATIC_ASSET_RE = /\.(?:glb|webp|woff2|svg|png|json)$/i;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Never intercept HTML navigations or Next.js hashed chunks — always let the
  // browser fetch fresh HTML/JS/CSS so deployments never serve stale chunk hashes
  // or cached 301 redirects.
  if (req.mode === 'navigate') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/_next/')) return;
  if (!STATIC_ASSET_RE.test(url.pathname)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        if (hit && !hit.redirected) return hit;
        return fetch(req).then((res) => {
          if (res.ok && !res.redirected && res.type === 'basic') {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        });
      })
    )
  );
});
