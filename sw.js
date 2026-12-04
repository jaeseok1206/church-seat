// 앱 셸 캐시: 네트워크 우선 + 오프라인일 때만 캐시 (room-escape 와 같은 방식).
// 예매 데이터(Firebase)는 다른 도메인이라 여기서 다루지 않는다. 배포 시 CACHE 버전을 올릴 것.
const CACHE = 'church-seat-v1';
const ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'seats.js', 'panzoom.js', 'db.js', 'firebase-config.js',
  'data/churches.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
