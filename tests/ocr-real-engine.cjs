// Usage: TESSERACT_TEST_MODULE=/path/to/tesseract.js node tests/ocr-real-engine.cjs image.png expectedDigits
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const library = process.env.TESSERACT_TEST_MODULE && fs.realpathSync(process.env.TESSERACT_TEST_MODULE);
if (!library) throw new Error('Set TESSERACT_TEST_MODULE to an installed tesseract.js@6.0.1 directory');
const root = path.resolve(__dirname, '..');
const { createWorker } = require(library);
const bundle = fs.readFileSync(path.join(root, 'vendor/tesseract/worker.min.js'), 'utf8');
const expression = bundle.match(/f=("string"==typeof a\?a:a\.map\(\(function\(t\)\{return"string"==typeof t\?t:t\.[a-z]+\}\)\)\.join\("\+"\)),c="initializing api"/)[1];
const names = new Function('a', `return ${expression}`);
assert.equal(names([{code:'chi_sim',data:new Uint8Array([1,2])},{code:'eng',data:new Uint8Array([3,4])}]), 'chi_sim+eng');
assert.equal(names(['chi_sim','eng']), 'chi_sim+eng');
const deadline = setTimeout(() => { console.error('Real engine timeout'); process.exit(1); }, 60000);
let worker;
(async () => {
  let fail;
  const failure = new Promise((_, reject) => { fail = reject; });
  failure.catch(() => {});
  const langs = ['chi_sim','eng'].map(code => ({code,data:new Uint8Array(fs.readFileSync(path.join(root, `vendor/languages/${code}.traineddata.gz`)))}));
  worker = await Promise.race([createWorker(langs, 1, {
    workerPath:path.join(__dirname,'ocr-real-worker.cjs'),
    corePath:path.join(root,'vendor/core/tesseract-core-simd-lstm.wasm.js'),
    cacheMethod:'none', errorHandler:error=>fail(new Error(String(error)))
  }), failure]);
  console.log('PASS real WASM engine initializes both preloaded language models');
  if (process.argv[2]) {
    const { data } = await Promise.race([worker.recognize(fs.readFileSync(process.argv[2])), failure]);
    assert.ok(data.text.trim(), 'No recognized text');
    if (process.argv[3]) assert.ok(data.text.includes(process.argv[3]), 'Expected amount not recognized');
    console.log('PASS real screenshot recognition' + (process.argv[3] ? ', amount '+process.argv[3] : ''));
  }
})().catch(error => { console.error(error); process.exitCode=1; }).finally(async () => {
  if (worker) await worker.terminate();
  clearTimeout(deadline);
});
