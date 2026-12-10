const F = ['./', 'index.html', 'app.js', 'typo.js', 'lt_LT.aff', 'lt_LT.dic'];
self.addEventListener('install', e => e.waitUntil(caches.open('v1').then(c => c.addAll(F))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
