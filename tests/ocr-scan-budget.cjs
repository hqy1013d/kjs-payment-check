const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let pixelsRead=0;
const document={createElement:()=>{const canvas={width:1,height:1};canvas.getContext=()=>({drawImage(){},getImageData(){pixelsRead+=canvas.width*canvas.height;return {data:new Uint8ClampedArray(canvas.width*canvas.height*4).fill(255)};}});return canvas;}};
const ctx=vm.createContext({document});vm.runInContext(fs.readFileSync('browser-ocr.js','utf8'),ctx);
const image={width:4000,height:4000,getContext(){throw new Error('Must not read full-size pixels on the main thread');}};
const started=performance.now();assert.equal(ctx.prepareShopNameLine(image),null);assert.ok(pixelsRead<=600000);console.log('PASS 4000×4000 scan capped at',pixelsRead,'pixels; test duration',(performance.now()-started).toFixed(1),'ms');
