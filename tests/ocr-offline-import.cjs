// Usage: node tests/ocr-offline-import.cjs /path/to/ocr-offline-20261202.9.kjsocr
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const path = require('node:path');
const { File } = require('node:buffer');
const entries = new Map();
let writes = 0, recognized = false;
const hint = {textContent:''};
const ctx = vm.createContext({ URL, Blob, Response, TextDecoder, Uint8Array, DataView, AbortController, setTimeout, clearTimeout,
  crypto:webcrypto, location:{href:'https://hqy1013d.github.io/kjs-payment-check/index.html?v=20261202.9'},
  caches:{open:async name=>{assert.equal(name,'kjs-ocr-import-v1');return {
    put:async(url,response)=>{writes++;entries.set(url,response.clone());},
    match:async url=>entries.get(url)?.clone()
  }}},
  document:{getElementById:id=>id==='offlineOCRFile'?null:hint,createElement:()=>({getContext:()=>({fillRect(){},drawImage(){}})})},
  createImageBitmap:async()=>({width:100,height:50,close(){}}),
  fetch:async()=>{throw new Error('Unexpected network download despite imported models');},
  Tesseract:{createWorker:async langs=>{
    assert.equal(langs.length,2);
    for(const lang of langs)assert.deepEqual(Buffer.from(lang.data),fs.readFileSync(`vendor/languages/${lang.code}.traineddata.gz`));
    return {recognize:async()=>{recognized=true;return {data:{text:'100单升级300单1个月30元'}};},terminate:async()=>{}};
  }}
});
vm.runInContext(fs.readFileSync('offline-ocr.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('browser-ocr.js','utf8'),ctx);
(async()=>{
  const bytes=fs.readFileSync(process.argv[2]);
  const valid=new File([bytes],'offline.kjsocr');
  await assert.rejects(ctx.importOCRPackage(new File(['not a package'],'bad.zip')),/格式/);
  await assert.rejects(ctx.importOCRPackage(valid.slice(0,valid.size-1)),/不完整/);
  const corrupt=Buffer.from(bytes);corrupt[corrupt.length-1]^=1;
  await assert.rejects(ctx.importOCRPackage(new File([corrupt],'corrupt.kjsocr')),/损坏/);
  assert.equal(writes,0,'Validation failures must not write partial components');
  assert.equal(await ctx.importOCRPackage(valid),8);
  assert.equal(writes,8);
  assert.equal(entries.size,8);
  assert.ok([...entries.keys()].some(url=>url.endsWith('worker.min.js?v=20261202.9')));
  // Re-open the module with the same browser storage: imported models persist.
  const language=await ctx.readImportedOCRModel('chi_sim');
  assert.ok(language.data.length>19000000);
  assert.match(await ctx.recognizeLocally({}),/30元/);
  assert.ok(recognized);
  ctx.cancelOCR();
  console.log('PASS package validation, corrupt/truncated rejection, all 8 assets cached, imported-model OCR path with zero network downloads');
})().catch(error=>{console.error(error);process.exitCode=1;});
