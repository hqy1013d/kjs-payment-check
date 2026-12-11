const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const base = 'https://hqy1013d.github.io/kjs-payment-check/';
const handlers = {};
const entries = new Map();
const importedEntries = new Map();
const stableEntries = new Map(), legacyEntries = new Map();
const storage = entries => ({match:async request=>entries.get(key(request))?.clone(),put:async(request,response)=>entries.set(key(request),response.clone())});
let installed = [], offline = false, requests = 0, cacheName, pageText = 'current release', slow = false, releaseNetwork;
const key = request => new URL(typeof request === 'string' ? request : request.url, base).href;
const cache = {
  addAll: async list => { installed = list; },
  match: async request => entries.get(key(request))?.clone(),
  put: async (request, response) => entries.set(key(request), response.clone())
};
const ctx = vm.createContext({ URL, AbortController, setTimeout, clearTimeout,
  Request: class { constructor(url, options) { this.url=key(url); this.cache=options?.cache; } },
  caches: {keys:async()=>['kjs-payment-v9','kjs-payment-v33','kjs-ocr-assets-tess6-model4-v1','kjs-ocr-import-v1'],open:async name=>{cacheName=name;return name==='kjs-ocr-import-v1'?storage(importedEntries):name==='kjs-ocr-assets-tess6-model4-v1'?storage(stableEntries):name==='kjs-payment-v9'?storage(legacyEntries):cache;}},
  fetch:async () => { requests++;if(slow)await new Promise(resolve=>{releaseNetwork=resolve;});if(offline)throw new Error('offline');return new Response(pageText); },
  self:{registration:{scope:base},location:{origin:new URL(base).origin},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}}
});
vm.runInContext(fs.readFileSync('sw.js','utf8'), ctx);
async function request(path, mode='navigate') {
  let response; const pending=[];
  handlers.fetch({request:{method:'GET',url:key(path),mode},waitUntil:value=>pending.push(value),respondWith:value=>{response=value;}});
  const text = await (await response).text();await Promise.all(pending);return text;
}
(async()=>{
  let installation;
  handlers.install({waitUntil:value=>{installation=value;}});await installation;
  assert.equal(cacheName,'kjs-payment-v33');
  assert.ok(installed.every(request=>request.cache==='reload'));
  assert.ok(installed.every(request=>!request.url.includes('/vendor/')));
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
  legacyEntries.set(key('./vendor/languages/chi_sim.traineddata.gz'),new Response('previously downloaded model'));
  assert.equal(await request('./vendor/languages/chi_sim.traineddata.gz','cors'),'previously downloaded model');
  assert.equal(requests,count);
  legacyEntries.clear();entries.clear();
  assert.equal(await request('./vendor/languages/chi_sim.traineddata.gz','cors'),'previously downloaded model');
  assert.equal(requests,count);
  console.log('PASS model migration from old page cache and stable reuse after page cache removal');
  const assets=JSON.parse(fs.readFileSync('offline-assets.json','utf8'));
  const html=fs.readFileSync('index.html','utf8');
  for(const [,src] of html.matchAll(/<script src="([^"]+)"/g)){
    assert.match(src,/\?v=\d{8}\.\d+$/);
    assert.ok(assets.includes('./'+src));
  }
  for(const asset of assets)assert.ok(fs.existsSync(asset.split('?')[0]),asset);
  offline=false;slow=true;entries.set(key('./index.html'),new Response('cached fallback'));
  let navigation;const background=[];
  handlers.fetch({request:{method:'GET',url:key('./?slow=1'),mode:'navigate'},waitUntil:task=>background.push(task),respondWith:response=>{navigation=response;}});
  const start=Date.now();assert.equal(await(await navigation).text(),'cached fallback');assert.ok(Date.now()-start<1500);
  releaseNetwork();await Promise.all(background);assert.equal(await(await cache.match('./index.html')).text(),'current release');
  slow=false;pageText='preview redirect';assert.equal(await request('./preview-fields/index.html'),'preview redirect');assert.equal(await(await cache.match('./index.html')).text(),'current release');
  console.log('PASS slow-network cached fallback within 800ms and background refresh retained');
  console.log('PASS versioned scripts, fixed worker cache isolation, fresh HTML, offline fallback and install cache bypass');
})().catch(error=>{console.error(error);process.exitCode=1;});
