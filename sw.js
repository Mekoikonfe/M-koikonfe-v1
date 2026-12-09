/* Venivi — fonctionnement hors connexion.
   Pages et code : servis depuis le cache, mis à jour en arrière-plan.
   Agenda (data/) : réseau d'abord, cache si pas de réseau. Rien d'autre n'est intercepté (sites extérieurs). */
const CACHE = 'venivi-v25';
const SHELL = ['/', '/index.html', '/venivi.css?v=25', '/app.js?v=25', '/data/catalog.js?v=25', '/coup-de-coeur.js?v=25', '/migration.js?v=25', '/intro.js?v=25', '/icon.svg', '/icon-192.png', '/manifest.webmanifest'];
self.addEventListener('install', ev => { ev.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', ev => { ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', ev => {
  const req = ev.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    ev.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put('/', cp)); return r; }).catch(() => caches.match('/').then(r => r || caches.match('/index.html'))));
    return;
  }
  if (url.pathname.startsWith('/data/')) {
    ev.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  ev.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
