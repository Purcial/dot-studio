// Prima la rete (così arrivano gli aggiornamenti), senza rete usa la copia salvata
const CACHE = 'dot-studio-v10';
const FILES = ['./', 'index.html', 'style.css', 'geometry.js', 'app.js', 'lab.js', 'gen.js', 'fx.js', 'fx/core.js', 'fx/base.js', 'fx/dither.js', 'fx/halftone.js', 'fx/color.js', 'fx/print.js', 'fx/ascii.js', 'fx/glitch.js', 'fx/distort.js', 'fx/texture.js', 'fx/x-color.js', 'fx/x-print.js', 'fx/x-shapes.js', 'fx/x-distort.js', 'fx/x-texture.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('dot-studio') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
