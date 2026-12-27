// Lets the app open without a connection, and at once while the server wakes up.
// The build fills in the version and the files.
const CACHE = "pqu-__VERSION__";
const FILES = [/* __FILES__ */];

self.addEventListener("install", (event) => {
  const files = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(files)));
});

// A new version waits until no page uses the old one, or someone presses Reload.
self.addEventListener("message", (event) => {
  if (event.data === "update") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const clean = async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  };
  event.waitUntil(clean());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // Every page is the same file.
  const wanted = request.mode === "navigate" ? "/" : url.pathname;
  const answer = async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(wanted)) ?? fetch(request);
  };
  event.respondWith(answer());
});
