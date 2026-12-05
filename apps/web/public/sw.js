/**
 * App shell. Network first, so a conversation always prefers a live response.
 * Static brand files are kept so an installed home-screen icon still opens
 * something if the network drops. API routes are never cached.
 */
const CACHE = "biblefish-static-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  const cacheable =
    url.pathname.startsWith("/brand/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/og.png" ||
    url.pathname === "/sw.js";

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && cacheable) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match("/"))),
  );
});
