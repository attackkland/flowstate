/* Keeps the app usable without a connection. Network first, so a new version shows up at once; the copy is only a fallback. */
const C = 'flowstate-9.0', CORE = ['./', 'app.css', 'manifest.webmanifest', 'privacy.html', 'sound/stream.mp3', 'room/city.jpg', 'room/walls.jpg', 'room/floor.jpg', 'img/cloth.jpg', ...['skel', 'body', 'room', 'music', 'figure', 'poses', 'words', 'engine', 'store', 'stage', 'config', 'people', 'silk', 'humor', 'brain', 'dial', 'account', 'library', 'calendar', 'sound', 'guide', 'player', 'coach', 'app'].map(f => 'js/' + f + '.js'), 'silk/flow.png', ...Array.from({ length: 40 }, (_, i) => 'silk/' + String(i).padStart(2, '0') + '.webp')];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !(u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  if (/\.mp3$/.test(u.pathname)) { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(r => { if (r.status === 200) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }))); return; }
  e.respondWith((u.origin === location.origin ? fetch(u.href, { cache: 'no-cache' }) : fetch(e.request)).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
