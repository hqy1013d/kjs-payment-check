const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const base = 'https://hqy1013d.github.io/kjs-payment-check/';
const handlers = {};
const entries = new Map();
const importedEntries = new Map();
let installed = [], offline = false, requests = 0, cacheName;
const key = request => new URL(typeof request === 'string' ? request : request.url, base).href;
const cache = {
  addAll: async list => { installed = list; },
  match: async request => entries.get(key(request))?.clone(),
  put: async (request, response) => entries.set(key(request), response.clone())
};
const ctx = vm.createContext({ URL, AbortController, setTimeout, clearTimeout,
  Request: class { constructor(url, options) { this.url=key(url); this.cache=options?.cache; } },
  caches: {open:async name=>{cacheName=name;return name==='kjs-ocr-import-v1'?{match:async request=>importedEntries.get(key(request))?.clone()}:cache;}},
  fetch:async () => { requests++;if(offline)throw new Error('offline');return new Response('current release'); },
  self:{location:{origin:new URL(base).origin},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}}
});
vm.runInContext(fs.readFileSync('sw.js','utf8'), ctx);
async function request(path, mode='navigate') {
  let response;
  handlers.fetch({request:{method:'GET',url:key(path),mode},respondWith:value=>{response=value;}});
  return (await response).text();
}
(async()=>{
  let installation;
  handlers.install({waitUntil:value=>{installation=value;}});await installation;
  assert.equal(cacheName,'kjs-payment-v10');
  assert.ok(installed.every(request=>request.cache==='reload'));
  assert.ok(installed.some(request=>request.url.endsWith('worker.min.js?v=20261202.9')));
  entries.set(key('./'),new Response('stale release'));
  assert.equal(await request('./'),'current release'); // HTML must bypass stale cache.
  offline=true;
  entries.set(key('./index.html'),new Response('offline release'));
  assert.equal(await request('./?v=new-entry'),'offline release');
  offline=false;
  entries.set(key('./vendor/tesseract/worker.min.js'),new Response('old buggy worker'));
  assert.equal(await request('./vendor/tesseract/worker.min.js?v=20261202.9','cors'),'current release');
  const count=requests;
  assert.equal(await request('./vendor/tesseract/worker.min.js?v=20261202.9','cors'),'current release');
  assert.equal(requests,count); // Fixed worker remains available from the cache.
  importedEntries.set(key('./vendor/core/tesseract-core-lstm.wasm'),new Response('imported engine'));
  offline=true;
  assert.equal(await request('./vendor/core/tesseract-core-lstm.wasm','cors'),'imported engine');
  assert.equal(requests,count); // Offline imported engine must not start a download.
  const assets=JSON.parse(fs.readFileSync('offline-assets.json','utf8'));
  const html=fs.readFileSync('index.html','utf8');
  for(const [,src] of html.matchAll(/<script src="([^"]+)"/g)){
    assert.match(src,/\?v=20261202\.9$/);
    assert.ok(assets.includes('./'+src));
  }
  for(const asset of assets)assert.ok(fs.existsSync(asset.split('?')[0]),asset);
  console.log('PASS versioned scripts, fixed worker cache isolation, fresh HTML, offline fallback and install cache bypass');
})().catch(error=>{console.error(error);process.exitCode=1;});
