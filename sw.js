const CACHE_NAME = "mini-emr-pwa-v33";
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./config.js",
  "./manifest.json",
  "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS_TO_CACHE.map((asset) => {
          if (!asset.startsWith("./")) {
            return cache.add(asset).catch((err) => {
              console.warn("Optional external asset cache failed:", asset, err);
            });
          }
          return fetch(new Request(asset, { cache: "reload" })).then((res) => {
            if (!res || !res.ok) throw new Error("Failed to fetch " + asset);
            return cache.put(asset, res);
          });
        })
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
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
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req, { ignoreSearch: true })
        || (req.mode === "navigate" ? await cache.match("./index.html") : null);
      const networkPromise = fetch(req).then((res) => {
        if (res && res.ok) {
          cache.put(req, res.clone()).catch(() => {});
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
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(new Request(req.url, { mode: "cors" }))
          .then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone()).catch(() => {});
              return res;
            }
            return fetch(req);
          })
          .catch(() => fetch(req));
      })
    )
  );
});
