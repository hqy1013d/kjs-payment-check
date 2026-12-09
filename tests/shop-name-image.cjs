const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function canvas(w,h){const c={width:w,height:h};let data=new Uint8ClampedArray(w*h*4);let size=data.length;
 const ensure=()=>{if(size!==c.width*c.height*4){size=c.width*c.height*4;data=new Uint8ClampedArray(size);}};
 const ctx={fillRect(){ensure();data.fill(255);},getImageData(){ensure();return {data:new Uint8ClampedArray(data)};},putImageData(image){data=image.data;},drawImage(src,sx,sy,sw,sh,dx,dy,dw,dh){ensure();const a=src.getContext('2d').getImageData().data;for(let y=0;y<Math.ceil(dh);y++)for(let x=0;x<Math.ceil(dw);x++){const from=((sy+Math.min(sh-1,Math.floor(y*sh/dh)))*src.width+sx+Math.min(sw-1,Math.floor(x*sw/dw)))*4,to=((dy+y)*c.width+dx+x)*4;for(let n=0;n<4;n++)data[to+n]=a[from+n];}}};c.getContext=()=>ctx;c.blue=(x,y,width,height)=>{for(let j=y;j<y+height;j++)for(let i=x;i<x+width;i++)data.set([64,158,255,255],(j*w+i)*4);};ctx.fillRect();return c;}
const ctx=vm.createContext({document:{createElement:()=>canvas(1,1)}});vm.runInContext(fs.readFileSync('browser-ocr.js','utf8'),ctx);
const source=canvas(400,80);source.blue(20,22,90,14);const result=ctx.prepareShopNameLine(source);assert.ok(result);assert.equal(result.height,88);const pixels=result.getContext('2d').getImageData().data;assert.ok(pixels.some((v,i)=>i%4===0&&v<20));for(let i=0;i<pixels.length;i+=4)assert.ok(pixels[i]===pixels[i+1]&&pixels[i+1]===pixels[i+2]);
const fringe=source.getContext('2d').getImageData();for(let y=22;y<36;y++)for(let x=0;x<14;x++)fringe.data.set([100,125,190,255],(y*source.width+x)*4);source.getContext('2d').putImageData(fringe);assert.equal(ctx.prepareShopNameLine(source).width,392);
const border=canvas(400,200);border.blue(0,0,390,2);assert.equal(ctx.prepareShopNameLine(border),null);
const multi=canvas(400,240);multi.blue(20,20,90,12);multi.blue(20,170,90,12);assert.equal(ctx.prepareShopNameLine(multi),null);
assert.equal(ctx.prepareShopNameLine(canvas(400,80)),null);
console.log('PASS single blue shop-name isolation, contrast conversion, blank/focus-border/multi-row rejection');
const {parseText}=require('../parser.js');
const original='377838009 TUCANO啄木鸟酷胃专卖店 临时单量升级 ≤500 2026-12-03 211天 2026-12-03 | 2027-07-01 103.00 | 103.00 300单升级500单7个月103元';
(async()=>{
 for(const confidence of [94,40]){
 let calls=0,options;
 const runtime=vm.createContext({parseText,document:{createElement:()=>canvas(1,1),getElementById:()=>({textContent:''})},URL,location:{href:'https://hqy1013d.github.io/kjs-payment-check/'},AbortController,setTimeout,clearTimeout,fetch:async()=>({ok:true,headers:{get:()=>4},arrayBuffer:async()=>new Uint8Array([31,139,1,2]).buffer}),Tesseract:{createWorker:async()=>({terminate:async()=>{},recognize:async(image,config)=>{calls++;options=config;return calls===1?{data:{text:original}}:{data:{text:'TUCANO 啄 木 鸟 酷 胜 专 卖 店',confidence}};}})}});
 vm.runInContext(fs.readFileSync('browser-ocr.js','utf8'),runtime);runtime.prepareScreenshot=async()=>source;
 const text=await runtime.recognizeLocally({});assert.equal(calls,2);assert.equal(options.tessedit_pageseg_mode,'13');assert.equal(parseText(text).amount,103);assert.equal(parseText(text).months,7);assert.equal(parseText(text).shopName,confidence===94?'TUCANO啄木鸟酷胜专卖店':'TUCANO啄木鸟酷胃专卖店');runtime.cancelOCR();
 }
 console.log('PASS name refinement confidence threshold, original-name fallback, unchanged amount and duration');
})().catch(error=>{console.error(error);process.exitCode=1;});
