const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');assert.equal([...html.matchAll(/<script[^>]+src=/g)].length,0);
const body=['offline-ocr.js','browser-ocr.js','parser.js','paste.js','install.js'].map(name=>'// '+name+'\n'+fs.readFileSync(name,'utf8')).join('\n;\n');assert.ok(html.includes('<!-- WEB_APP_START -->\n<script>\n'+body+'\n</script>\n<!-- WEB_APP_END -->'));
let inserted=0,script;
const ctx=vm.createContext({URL,location:{href:'https://hqy1013d.github.io/kjs-payment-check/'},setTimeout,clearTimeout,document:{baseURI:'https://hqy1013d.github.io/kjs-payment-check/',createElement:()=>({remove(){}}),head:{append(node){inserted++;script=node;}}}});
vm.runInContext(fs.readFileSync('browser-ocr.js','utf8'),ctx);assert.equal(inserted,0);
(async()=>{
 const one=ctx.ensureOCRLibrary(),two=ctx.ensureOCRLibrary();assert.equal(inserted,1);assert.equal(one,two);assert.match(script.src,/vendor\/tesseract\/tesseract.min.js/);ctx.Tesseract={};script.onload();await one;await ctx.ensureOCRLibrary();assert.equal(inserted,1);
 delete ctx.Tesseract;vm.runInContext('ocrLibraryPromise=undefined',ctx);const fail=assert.rejects(ctx.ensureOCRLibrary(),/组件加载/);script.onerror();await fail;const retry=ctx.ensureOCRLibrary();ctx.Tesseract={};script.onload();await retry;
 console.log('PASS zero startup script requests, bundle/source consistency, OCR library lazy loading, shared load and retry');
})().catch(error=>{console.error(error);process.exitCode=1;});
