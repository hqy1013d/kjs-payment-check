const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const {webcrypto} = require('node:crypto');
const namespaces = new Map();
const url = code => 'https://hqy1013d.github.io/kjs-payment-check/vendor/languages/'+code+'.traineddata.gz';
let failWrites = false;
const caches = {
  keys:async()=>[...namespaces.keys()],
  open:async name=>{
    if(!namespaces.has(name))namespaces.set(name,new Map());
    const values=namespaces.get(name);
    return {
      match:async key=>values.get(key)?.clone(),
      put:async(key,response)=>{if(failWrites)throw new Error('quota');values.set(key,response.clone());}
    };
  }
};
function openPage(){
  const ctx=vm.createContext({URL,Response,Uint8Array,crypto:webcrypto,caches,location:{href:'https://hqy1013d.github.io/kjs-payment-check/'},document:{getElementById:()=>null}});
  vm.runInContext(fs.readFileSync('offline-ocr.js','utf8'),ctx);
  return ctx;
}
(async()=>{
  const chinese=new Uint8Array(fs.readFileSync('vendor/languages/chi_sim.traineddata.gz'));
  const english=new Uint8Array(fs.readFileSync('vendor/languages/eng.traineddata.gz'));
  await(await caches.open('kjs-payment-v9')).put(url('chi_sim'),new Response(chinese));
  let page=openPage();
  assert.deepEqual(Buffer.from((await page.readImportedOCRModel('chi_sim')).data),Buffer.from(chinese));
  assert.ok(namespaces.get('kjs-ocr-assets-tess6-model4-v1').has(url('chi_sim')));
  await page.rememberOCRModel('eng',english);
  namespaces.delete('kjs-payment-v9');
  page=openPage(); // A UI update or page reload cannot clear model storage.
  for(const [code,data] of [['chi_sim',chinese],['eng',english]])assert.deepEqual(Buffer.from((await page.readImportedOCRModel(code)).data),Buffer.from(data));
  await assert.rejects(page.rememberOCRModel('eng',english.slice(0,-1)),/不完整/);
  failWrites=true;
  await page.rememberOCRModel('eng',english);
  assert.match(page.getOCRPersistenceNotice(),/未能保存模型缓存/);
  console.log('PASS old model migration, automatic-download persistence across page reloads, file validation and visible storage-failure notice');
})().catch(error=>{console.error(error);process.exitCode=1;});
