const CACHE_NAME = "bazar-pos-v1";
const ASSETS_ESTATICOS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./LOGO.png",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_ESTATICOS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // No interceptar peticiones a Firebase / Google / CDNs externos
  if (url.origin !== self.location.origin) return;

  // Para HTML y scripts/estilos propios: red primero con respaldo en caché
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copia = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copia));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});
