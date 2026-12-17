const CACHE = 'lt-red-v2';
const FILES = ['./', 'index.html', 'app.js', 'typo.js', 'lt.aff', 'lt.dic', 'manifest.json'];
const STATIC = ['lt.aff', 'lt.dic', 'typo.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const isStatic = STATIC.some(n => u.pathname.endsWith('/' + n));
  if (isStatic) {
    // Didelius žodyno failus imame iš talpyklos
    e.respondWith(caches.match(e.request).then(c => c || fetch(e.request)));
  } else {
    // Programos failai: pirmiausia internetas, be interneto - talpykla
    e.respondWith(
      fetch(e.request)
        .then(r => {
          const copy = r.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
          return r;
        })
        .catch(() => caches.match(e.request))
    );
  }
});
