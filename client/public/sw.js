// GenPrep app worker.
// It only does one thing: if the phone has no internet, show a friendly offline page instead of a browser error.
// It never saves pages, code or /api answers, so students always get the latest version of the site.
const CACHE = "genprep-offline-v1";
const OFFLINE_FILES = ["/offline.html", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(OFFLINE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Remove saved copies from older workers
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  // Only page loads. Everything else (code, images, /api) goes straight to the network as normal.
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match("/offline.html")));
});
