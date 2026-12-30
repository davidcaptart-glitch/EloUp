const CACHE = "eloup-__VERSION__";
const BASE = "__BASE__";
const FILES = __FILES__;

self.addEventListener("install", (event) => {
  // cache: "reload" skips the HTTP cache, so a new version never mixes with old files.
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((url) => new Request(url, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("eloup-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Chess.com and Lichess always go to the network.
  if (!["GET", "HEAD"].includes(request.method) || url.origin !== location.origin || !url.pathname.startsWith(`${BASE}/`)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const path = request.mode === "navigate" && !url.pathname.endsWith("/") && !url.pathname.includes(".") ? `${url.pathname}/` : url.pathname;
      const hit = await cache.match(path, { ignoreSearch: true });
      // Next checks pages with HEAD before moving between them.
      if (hit) return request.method === "HEAD" ? new Response(null, { status: 200, headers: hit.headers }) : hit;
      try {
        return await fetch(request);
      } catch (error) {
        if (request.mode === "navigate") return (await cache.match(`${BASE}/404.html`)) ?? Response.error();
        throw error;
      }
    })(),
  );
});
