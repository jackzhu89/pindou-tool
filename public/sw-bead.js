/* 拼豆图纸生成器离线缓存 Service Worker（配合 /bead.html 单文件页面） */
const CACHE = 'pindou-bead-v1';
const SHELL = [
  '/bead.html',
  '/manifest-bead.webmanifest',
  '/icon-192x192.png',
  '/icon-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // 卡密接口永远走网络，不缓存
  if (url.pathname.startsWith('/api/')) return;

  // 页面导航：网络优先，失败回退缓存
  if (req.mode === 'navigate' || url.pathname === '/bead.html' || url.pathname === '/') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('/bead.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/bead.html'))
    );
    return;
  }

  // 其他静态资源：缓存优先
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req))
  );
});
