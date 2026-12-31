// Change the version whenever any app file changes
const V = 'daybook-v1';
const FILES = ['./','index.html','styles.css','db.js','app.js','manifest.webmanifest','icons/logo.svg','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('daybook-') && n !== V).map(n => caches.delete(n))))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
