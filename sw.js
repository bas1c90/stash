// Stash – Service Worker: macht die App offline nutzbar.
// Bei jeder neuen Version CACHE hochzählen, damit Handys die neuen Dateien holen.
const CACHE = 'stash-v4';
const ASSETS = [
  './', './index.html', './css/styles.css', './js/app.js', './js/parser.js', './js/store.js', './js/config.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/icon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// App-Dateien: sofort aus dem Speicher laden (schnell & offline),
// gleichzeitig im Hintergrund die neueste Version holen – die gilt dann beim nächsten Start.
// Datenbank-Anfragen (anderer Server) laufen ganz normal am Service Worker vorbei.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = isPage
      ? (await cache.match('./index.html')) || (await cache.match('./'))
      : await cache.match(req, { ignoreSearch: true });
    const update = fetch(req).then((res) => {
      if (res && res.ok) cache.put(isPage ? './index.html' : req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(update); return cached; }
    return (await update) || (isPage ? Response.error() : new Response('', { status: 504 }));
  })());
});
