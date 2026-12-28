const CACHE_NAME = "santi-world-v6";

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
  "./shared/music/bgm_adventure.mp3",
  "./shared/music/bgm_wonder.mp3",
  "./games/kart/index.html",
  "./games/kart/js/kart_3d.bundle.js",
  "./games/kart/assets/sky_sun.webp",
  "./games/kart/assets/sky_beach.webp",
  "./games/kart/assets/sky_space.webp",
  "./games/numberblocks/index.html",
  "./games/numberblocks/js/nb_3d.bundle.js",
  "./games/numberblocks/assets/sky_meadow.webp",
  "./games/numberblocks/assets/sky_sunset.webp",
  "./games/numberblocks/assets/sky_space.webp",
  "./games/drawing/index.html",
  "./games/drawing/templates.js"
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
  const url = e.request.url;
  const isStaticMedia = /\.(mp3|woff2|webp|png|jpg)(\?|$)/i.test(url);

  if (isStaticMedia) {
    // Cache-first for heavy static media (audio, fonts, images)
    e.respondWith(
      caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      }).catch(() => hit))
    );
  } else {
    // Network-first for HTML/JS/CSS so updates appear immediately, falling back to cache offline!
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match(e.request))
    );
  }
});
