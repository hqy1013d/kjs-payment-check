const VERSION = 'kjs-payment-v33';
const OCR_ASSET_CACHE = 'kjs-ocr-assets-tess6-model4-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest?v=20261204.2', './icons/icon-192.png', './icons/icon-512.png', './offline-assets.json'];
self.addEventListener('install', event => event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(VERSION).then(async cache => {
    if (event.request.mode === 'navigate') {
      const cached = await cache.match(event.request) || await cache.match('./index.html');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      const network = (async () => {
        try {
          const response = await fetch(event.request, {cache:'no-cache',signal:controller.signal});
          if (!response.ok) throw new Error('Page fetch failed');
          const html = await response.clone().text();
          await cache.put(event.request,response.clone());
          const home=new URL(self.registration.scope),target=new URL(event.request.url);
          if(target.pathname===home.pathname||target.pathname===home.pathname+'index.html')await cache.put('./index.html',response.clone());
          const version = html.match(/id="webVersion"[^>]*>([^<]+)</)?.[1];
          if (version && self.clients.matchAll) for (const client of await self.clients.matchAll({type:'window'})) client.postMessage({type:'PAGE_UPDATED',version});
          return response;
        } finally { clearTimeout(timeout); }
      })();
      event.waitUntil(network.then(()=>{},()=>{}));
      if (!cached) return network;
      let timer;
      try {
        return await Promise.race([network.catch(()=>cached),new Promise(resolve=>{timer=setTimeout(()=>resolve(cached),800);})]);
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
