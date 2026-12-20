/* CROSTEP service worker: precache del núcleo (13/PWA). `scripts/postbuild.mjs` sustituye __PRECACHE__ y __VERSION__ en dist/sw.js.
   Solo atiende peticiones del mismo origen: Etsy y demás tiendas nunca pasan por la caché. */
const VERSION = '__VERSION__';
const PRECACHE = /*__PRECACHE__*/ [];
const CACHE = `crostep-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
  // No se llama a skipWaiting: la app avisa «Nueva versión disponible» y el usuario decide cuándo.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('crostep-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html').then((i) => i || fetch(req));
      return fetch(req);
    }),
  );
});
