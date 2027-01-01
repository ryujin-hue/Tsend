const CACHE_NAME = "tsend-pwa-v4";
const LOGO_ASSETS = [
  "/brand/tsend-logo-light.svg",
  "/brand/tsend-logo-dark.svg",
  "/brand/tsend-favicon.svg",
  "/brand/tsend-app-icon.svg",
  "/brand/tsend-logo-watermark.svg",
];
const CORE_ASSETS = [
  "/",
  "/manifest.json",
  "/fonts/vara.min.js",
  "/fonts/SatisfySL.json",
  ...LOGO_ASSETS,
];
const STATIC_FILE = /\.(?:js|css|png|jpg|jpeg|webp|svg|woff2?)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.all(
          CORE_ASSETS.map(async (asset) => {
            try {
              const response = await fetch(asset, { cache: "reload" });
              if (response.ok) await cache.put(asset, response);
            } catch {
              /* Optional asset; keep installation available. */
            }
          })
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("tsend-pwa-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.hostname === "api.telegram.org" ||
    url.pathname.startsWith("/api/telegram/")
  ) {
    return;
  }

  // Network-first for HTML navigations so UI updates appear immediately.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/")) || Response.error())
    );
    return;
  }

  // Network-first for brand SVGs so logo updates are never stuck in cache.
  if (LOGO_ASSETS.includes(url.pathname) || url.pathname === "/manifest.json") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || Response.error())
    );
    return;
  }

  // Cache-first for fingerprinted static assets.
  if (STATIC_FILE.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok && response.type === "basic") {
              const copy = response.clone();
              void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
  }
});
