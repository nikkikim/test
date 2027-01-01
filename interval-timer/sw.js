// 온라인이면 최신 파일을, 연결이 없거나 느리면 저장해 둔 파일을 쓴다.
const CACHE = 'interval-timer-v1';
const FILES = [
  './', './style.css', './app.js', './timer.js', './history.js', './cues.js',
  './manifest.webmanifest', './fonts/digits.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];
const SLOW_NETWORK_MS = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 같은 github.io 주소를 쓰는 다른 페이지의 캐시는 건드리지 않는다
    const old = (await caches.keys()).filter((k) => k.startsWith('interval-timer-') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  const network = (async () => {
    // 새 HTML과 옛 JS가 섞이지 않도록 브라우저 캐시를 건너뛰고 서버에 확인한다
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
    return response;
  })();
  event.waitUntil(network.catch(() => {}));

  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(request, { ignoreSearch: true });
    if (!cached) return network;
    const slow = new Promise((resolve) => setTimeout(resolve, SLOW_NETWORK_MS, cached));
    return Promise.race([network.then((r) => (r.ok ? r : cached), () => cached), slow]);
  })());
});
