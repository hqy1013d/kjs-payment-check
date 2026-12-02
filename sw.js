const VERSION = 'kjs-payment-v5';
const SHELL = ['./', './index.html', './parser.js', './paste.js', './browser-ocr.js', './install.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './offline-assets.json', './vendor/tesseract/tesseract.min.js'];
self.addEventListener('install', event => event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(VERSION).then(async cache => {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  }));
});
self.addEventListener('message', event => {
  if (event.data?.type !== 'PREPARE_OFFLINE') return;
  const port = event.ports[0];
  event.waitUntil((async () => {
    try {
      const response = await fetch('./offline-assets.json');
      if (!response.ok) throw new Error('无法读取离线资源清单。');
      const assets = await response.json();
      const cache = await caches.open(VERSION);
      for (let i = 0; i < assets.length; i++) {
        if (!(await cache.match(assets[i]))) await cache.add(assets[i]);
        port.postMessage({ current: i + 1, total: assets.length });
      }
      port.postMessage({ done: true });
    } catch (error) { port.postMessage({ error: error.message }); }
  })());
});
