// Stash – Service Worker: macht die App offline nutzbar.
// Bei jeder neuen Version CACHE hochzählen, damit Handys die neuen Dateien holen.
const CACHE = 'stash-v3';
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

// App-Dateien: erst Netz (damit Updates sofort ankommen), sonst Cache.
// Datenbank-Anfragen (anderer Server) laufen ganz normal am Service Worker vorbei.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
