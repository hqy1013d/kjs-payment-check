const VERSION = 'kjs-payment-v27';
const OCR_ASSET_CACHE = 'kjs-ocr-assets-tess6-model4-v1';
const SHELL = ['./', './index.html', './parser.js?v=20261203.11', './paste.js?v=20261203.10', './browser-ocr.js?v=20261204.1', './install.js?v=20261202.9', './manifest.webmanifest?v=20261204.2', './icons/icon-192.png', './icons/icon-512.png', './offline-assets.json', './offline-ocr.js?v=20261202.12', './vendor/tesseract/tesseract.min.js?v=20261202.9', './vendor/tesseract/worker.min.js?v=20261202.9'];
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
    const stableAsset = /\/vendor\/(core|languages)\//.test(new URL(event.request.url).pathname);
    const assetCache = stableAsset ? await caches.open(OCR_ASSET_CACHE) : cache;
    if (stableAsset) {
      const saved = await assetCache.match(event.request);
      if (saved) return saved;
      if (!cached && typeof caches.keys === 'function') {
        const older = (await caches.keys()).filter(name => /^kjs-payment-v\d+$/.test(name) && name !== VERSION).reverse();
        for (const name of older) {
          const previous = await caches.open(name).then(old => old.match(event.request));
          if (previous) {
            event.waitUntil(assetCache.put(event.request, previous.clone()).catch(() => {}));
            return previous;
          }
        }
      }
    }
    if (cached) {
      if (stableAsset) event.waitUntil(assetCache.put(event.request, cached.clone()).catch(() => {}));
      return cached;
    }
    const response = await fetch(event.request);
    // Return the stream immediately; waiting for cache.put would hide all download
    // progress until the complete model arrives and can trigger the idle timeout.
    if (response.ok) event.waitUntil(assetCache.put(event.request, response.clone()).catch(() => {}));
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
