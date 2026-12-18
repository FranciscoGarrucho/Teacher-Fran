// ==============================================
//  Teacher Fran · funcionamiento sin conexión
// ==============================================
// · Páginas, scripts y datos: primero la red (siempre lo último),
//   y si no hay conexión, la copia guardada.
// · Fuentes e iconos: primero la copia guardada (no cambian).
// · Nunca guarda nada de Google (progreso, logins…).
const CACHE = "teacher-fran-202612181046";
const STATIC = /\.(woff2|png|ico|svg)$/;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;

  if (STATIC.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match(new URL("index.html", self.registration.scope))))
  );
});
