const CACHE_NAME = "santi-world-v1";

const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-512.png",
  "./shared/fonts/fonts.css",
  "./shared/theme.css",
  "./shared/curriculum.js",
  "./shared/store.js",
  "./shared/voice.js",
  "./shared/hub_bg.webp",
  "./games/kart/index.html",
  "./games/numberblocks/index.html",
  "./games/drawing/index.html"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((c) => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || e.request.headers.has("range")) return;
  e.respondWith(
    caches.match(e.request).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      }).catch(() => hit);
    })
  );
});
