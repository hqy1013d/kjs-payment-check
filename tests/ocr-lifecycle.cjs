const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('browser-ocr.js','utf8');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function setup(mode='ok'){
 let hint={textContent:''},created=0,terminated=0,options,seenLangs;
 const state={mode,urls:[]};
 const worker={recognize:async()=> state.mode==='recognize-hang'?new Promise(()=>{}):({data:{text:'100单升级300单1个月30元'}}),terminate:async()=>{terminated++}};
 const c=vm.createContext({URL,Uint8Array,AbortController,Error,Promise,location:{href:'https://hqy1013d.github.io/kjs-payment-check/'},
 setTimeout:(f,ms)=>setTimeout(f,ms===45000?20:ms===120000?100:ms===90000?40:ms===480000?250:ms===15000?30:ms),clearTimeout,
 document:{getElementById:()=>hint,createElement:()=>({getContext:()=>({fillRect(){},drawImage(){}})})},
 createImageBitmap:async()=>({width:100,height:50,close(){}}),
 fetch:async(url,{signal})=>{
  state.urls.push(String(url));
  if(state.mode==='fallback' && String(url).includes('github.io'))throw new Error('primary network failure');
  if(state.mode==='download-hang') return new Promise((_,reject)=>signal.addEventListener('abort',()=>{const e=new Error('aborted');e.name='AbortError';reject(e)}));
  return {ok:state.mode!=='http-error',status:503,headers:{get:()=>4},body:{getReader(){let read=false;return {read:async()=>read?({done:true}):(read=true,{value:new Uint8Array([31,139,1,2]),done:false})}}}};
 },Tesseract:{createWorker:async(langs,oem,opts)=>{
  created++;options=opts;seenLangs=langs;
  if(state.mode==='init-hang')return new Promise(()=>{});
  if(state.mode==='late') {await delay(65);return worker;}
  if(state.mode==='worker-error'){queueMicrotask(()=>opts.errorHandler('test worker failure'));return new Promise(()=>{})}
  return worker;
 }}});
 vm.runInContext(source,c);
 return {run:()=>c.recognizeLocally({}),cancel:()=>c.cancelOCR(),cancelActive:()=>c.cancelActiveOCR(),state,hint,get created(){return created},get terminated(){return terminated},get options(){return options},get langs(){return seenLangs}};
}
(async()=>{
 let t=setup();assert.match(await t.run(),/30元/);assert.equal(t.options.workerBlobURL,false);assert.equal(t.options.cacheMethod,'none');assert.equal(t.langs[0].code,'chi_sim');assert.equal(t.langs[1].code,'eng');assert.ok(t.langs[0].data instanceof Uint8Array);assert.match(t.options.workerPath,/kjs-payment-check\/vendor/);t.cancelActive();assert.equal(t.terminated,0);await t.run();assert.equal(t.created,1);t.cancel();
 for(const [mode,pattern] of [['http-error',/503/],['download-hang',/下载中断或超时/],['init-hang',/90秒/],['worker-error',/test worker failure/],['recognize-hang',/90秒/]]){
  t=setup(mode);await assert.rejects(t.run(),pattern);t.state.mode='ok';assert.match(await t.run(),/30元/);t.cancel();console.log('PASS failure and retry:',mode);
 }
 t=setup('late');const pending=assert.rejects(t.run(),/90秒/);await pending;await delay(40);assert.equal(t.terminated,1);t.state.mode='ok';await t.run();t.cancel();console.log('PASS late worker cleanup');
 t=setup('init-hang');const first=assert.rejects(t.run(),/取消/);await delay(2);t.state.mode='ok';await t.run();await first;t.cancel();console.log('PASS replacing stuck screenshot');
 t=setup('init-hang');const cancelled=assert.rejects(t.run(),/取消/);t.cancel();await cancelled;t.state.mode='ok';await t.run();t.cancel();console.log('PASS clear and retry');
 t=setup('fallback');await t.run();assert.equal(t.state.urls.length,4);assert.ok(t.state.urls.some(url=>url.startsWith('https://tessdata.projectnaptha.com/')));t.cancel();console.log('PASS automatic fallback for both languages');
 console.log('All OCR lifecycle tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
