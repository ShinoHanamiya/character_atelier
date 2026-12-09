/* Character Atelier — Service Worker（オフライン起動用）
   ・アプリ本体（HTML・アイコン・manifest）だけを端末に保存します。
   ・キャラクター設定や画像は IndexedDB に保存され、ここでは一切扱いません。
   ・公開先を更新したら VERSION を上げてください（次回起動時に新しい版へ切り替わります）。 */
const VERSION = '1.5.0';
const CACHE = 'character-atelier-' + VERSION;
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL.map(u => new Request(u, {cache: 'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('character-atelier-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 保存済みの版をすぐ返し（機内モードでも即起動）、通信できるときは裏で最新を取りに行く
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isPage = req.mode === 'navigate';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = isPage
      ? (await cache.match('./index.html')) || (await cache.match('./'))
      : await cache.match(req, {ignoreSearch: true});
    const network = fetch(req).then(res => {
      if (res && res.ok && res.type === 'basic' && !res.redirected) cache.put(isPage ? './index.html' : req, res.clone());
      return res;
    }).catch(() => null);
    if (cached){ event.waitUntil(network); return cached; }
    const res = await network;
    return res || new Response('オフラインのため読み込めませんでした。', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'version' && event.ports[0]) event.ports[0].postMessage({version: VERSION, cache: CACHE});
});
