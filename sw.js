const CACHE_NAME = "mini-emr-pwa-v20";
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./config.js",
  "./manifest.json",
  "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req, { ignoreSearch: true })
        || (req.mode === "navigate" ? await cache.match("./index.html") : null);
      const networkPromise = fetch(req).then((res) => {
        if (res && res.ok) {
          cache.put(req, res.clone());
          return res;
        }
        throw new Error("bad status");
      });
      if (!cached) {
        return networkPromise.catch(() => caches.match("./index.html"));
      }
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(cached), 2500);
        networkPromise.then(
          (res) => { clearTimeout(timer); resolve(res); },
          () => { clearTimeout(timer); resolve(cached); }
        );
      });
    })());
    return;
  }
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req))
  );
});
