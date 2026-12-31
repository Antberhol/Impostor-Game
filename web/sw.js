// Guarda el juego en el móvil para poder jugar sin cobertura (en Nochevieja
// las redes se saturan). Siempre intenta primero la versión de internet.
const CACHE = 'impostor';
const ARCHIVOS = [
  './index.html', './css/estilo.css', './js/app.js', './js/motor.js', './js/palabras.js', './js/red.js',
  './js/vendor/qrcode.js', './fuentes/dela-gothic-one.woff2', './fuentes/onest.woff2',
  './manifest.webmanifest', './iconos/icono.svg', './iconos/icono-192.png', './iconos/icono-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Con mala cobertura, la primera petición lenta marca la red como mala y el
// resto sale directamente de la copia: así no se espera archivo por archivo.
let redMala = 0;

async function responder(peticion) {
  const cache = await caches.open(CACHE);
  const clave = peticion.mode === 'navigate' ? './index.html' : peticion;
  const guardado = await cache.match(clave);
  const red = fetch(peticion, { cache: 'no-cache' }).then((r) => {
    if (r.ok) cache.put(clave, r.clone());
    return r;
  });
  if (!guardado) return red;
  red.catch(() => {});
  if (Date.now() - redMala < 30000) return guardado;
  const espera = new Promise((_, no) => setTimeout(no, 2500));
  return Promise.race([red, espera]).then((r) => (r.ok ? r : guardado)).catch(() => { redMala = Date.now(); return guardado; });
}

self.addEventListener('fetch', (e) => {
  const propia = new URL(e.request.url).origin === self.location.origin;
  if (e.request.method === 'GET' && propia) e.respondWith(responder(e.request));
});
