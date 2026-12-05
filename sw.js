/* Service Worker – macht die App offline nutzbar.
   Mit Internet werden immer die neuesten Dateien geladen (am Browser-Zwischenspeicher vorbei); ohne Internet die gespeicherten.
   Bei einer neuen Version den CACHE-Namen erhöhen, damit alte Speicherstände aufgeräumt werden.
   Die Liste FILES wird von tools/pruefen.py automatisch aktualisiert. */
const CACHE = 'tla-0.3.0';
const FILES = [
  /* FILES-START */
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/icon.svg',
  'content/module.json',
  'content/quellen.json',
  'content/glossar.json',
  'content/fallbeispiel-lena.json',
  'content/karteikarten/modul-01.json',
  'content/modul-01/lektion-01.json',
  'content/modul-01/lektion-02.json',
  'content/modul-01/lektion-03.json',
  'content/modul-01/lektion-04.json',
  'content/modul-01/lektion-05.json',
  'content/modul-01/lektion-06.json',
  'content/modul-01/lektion-07.json',
  'content/modul-01/lektion-08.json',
  'content/modul-01/lektion-09.json',
  'content/modul-01/lektion-10.json',
  'content/modul-01/lektion-11.json',
  'content/modul-01/lektion-12.json',
  'content/modul-01/lektion-13.json',
  'content/modul-01/lektion-14.json',
  'content/modul-01/lektion-15.json',
  'content/modul-01/lektion-16.json',
  'content/modul-01/lektion-17.json',
  'content/modul-01/modul.json',
  'content/modul-01/modultest.json',
  /* FILES-END */
];

// Jede Datei einzeln speichern: Fehlt online eine Datei, scheitert nicht die ganze neue Version.
// cache: 'no-cache' = beim Server nachfragen statt eine alte Kopie aus dem Browser-Zwischenspeicher zu nehmen.
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) =>
    fetch(f, { cache: 'no-cache' }).then((res) => { if (res.ok) return c.put(f, res); }).catch(() => {})
  ))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Erst Netz (immer aktuell), bei fehlendem Internet aus dem Speicher (offline)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    // Seitenaufrufe (navigate) lassen sich nicht umbauen, deshalb über die Adresse neu anfragen
    (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req, { cache: 'no-cache' })).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then((hit) => hit || caches.match('./index.html')))
  );
});
