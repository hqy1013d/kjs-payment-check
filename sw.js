const VERSION = 'kjs-payment-v11';
const SHELL = ['./', './index.html', './parser.js?v=20261202.9', './paste.js?v=20261202.11', './browser-ocr.js?v=20261202.9', './install.js?v=20261202.9', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './offline-assets.json', './offline-ocr.js?v=20261202.9', './vendor/tesseract/tesseract.min.js?v=20261202.9', './vendor/tesseract/worker.min.js?v=20261202.9'];
self.addEventListener('install', event => event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(VERSION).then(async cache => {
    // Check the current HTML online before falling back to an offline copy.
    // The old cache-first policy could keep colleagues on an obsolete release.
    if (event.request.mode === 'navigate') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(event.request, { cache: 'no-cache', signal: controller.signal });
        if (response.ok) await cache.put(event.request, response.clone());
        return response;
      } catch (error) {
        const cached = await cache.match(event.request) || await cache.match('./index.html');
        if (cached) return cached;
        throw error;
      } finally { clearTimeout(timer); }
    }
    const cached = await cache.match(event.request);
    const imported = await caches.open('kjs-ocr-import-v1').then(local => local.match(event.request));
    if (imported) return imported;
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
