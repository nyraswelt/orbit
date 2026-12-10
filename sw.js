// Service Worker: sorgt dafür, dass Orbit auch ohne Internet startet.
//
// Strategie „erst Netz, dann Zwischenspeicher“:
// – Mit Internet wird immer die neueste Version geladen und gleich zwischengespeichert.
// – Ohne Internet kommt die zuletzt geladene Version aus dem Zwischenspeicher.
// Deine Daten liegen nicht hier, sondern in der Datenbank (core/speicher.js).

const CACHE = 'orbit-v10';

const GRUNDDATEIEN = [
  './',
  './index.html',
  './app.js',
  './css/style.css',
  './manifest.webmanifest',
  './icons/favicon.png',
  './icons/apple-touch-icon.png',
  './img/hintergrund.webp',
  './img/hintergrund-dunkel.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(GRUNDDATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(namen => Promise.all(namen.filter(n => n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    fetch(req)
      .then(antwort => {
        if (antwort.ok) {
          const kopie = antwort.clone();
          caches.open(CACHE).then(c => c.put(req, kopie));
        }
        return antwort;
      })
      .catch(() => caches.match(req).then(t => t || caches.match('./index.html')))
  );
});
