// OCR runs locally; only the application and language models are downloaded.
let ocrLibraryPromise;
function ensureOCRLibrary(){
 if(typeof Tesseract!=='undefined')return Promise.resolve();
 if(!ocrLibraryPromise)ocrLibraryPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');let timer;
  const fail=()=>{clearTimeout(timer);script.remove();reject(new Error('识别组件加载超时或失败，请重试或导入离线识别包'));};
  script.src=new URL('vendor/tesseract/tesseract.min.js?v=20261202.9',document.baseURI).href;script.async=true;
  script.onload=()=>{clearTimeout(timer);if(typeof Tesseract==='undefined')fail();else resolve();};script.onerror=fail;
  timer=setTimeout(fail,30000);document.head.append(script);
 }).catch(error=>{ocrLibraryPromise=undefined;throw error;});
 return ocrLibraryPromise;
}
let ocrSession;
function ocrHint(text) {
  document.getElementById('ocrHint').textContent = text;
  const result = document.getElementById('pasteResult');
  if (result?.dataset?.ocrPending === 'true') result.textContent = text;
}
function cancelOCR() {
  const session = ocrSession;
  if (!session) return;
  ocrSession = undefined;
  session.closed = true;
  session.controller.abort();
  session.reject(new Error('本次截图识别已取消'));
  if (session.worker) void session.worker.terminate().catch(() => {});
}
function cancelActiveOCR(){if(ocrSession?.busy)cancelOCR();}
function ocrDeadline(session, operation, ms, message) {
  let timer;
  return Promise.race([
    operation, session.failure,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })
  ]).finally(() => clearTimeout(timer));
}
async function loadOCRLanguage(session, code, label) {
  if (typeof readImportedOCRModel === 'function') {
    const imported = await readImportedOCRModel(code);
    if (session.closed) throw new Error('本次截图识别已取消');
    if (imported) { ocrHint(`已读取本机缓存的${label}模型，无需下载…`); return imported; }
  }
  const sources = [
    new URL(`vendor/languages/${code}.traineddata.gz`, location.href).href,
    `https://tessdata.projectnaptha.com/4.0.0/${code}.traineddata.gz`
  ];
  let lastError;
  for (let attempt = 0; attempt < sources.length; attempt++) {
    if (session.closed) throw new Error('本次截图识别已取消');
    try { return await downloadOCRLanguage(session, sources[attempt], code, label, attempt); }
    catch (error) { lastError = error; }
  }
  throw lastError;
}
async function downloadOCRLanguage(session, url, code, label, attempt) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  session.controller.signal.addEventListener('abort', abort, { once: true });
  if (session.controller.signal.aborted) abort();
  let idleTimer;
  const resetIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(abort, 45000);
  };
  const totalTimer = setTimeout(abort, 120000);
  resetIdle();
  try {
    if (!session.closed) ocrHint(`${attempt ? '主站下载未完成，已切换备用下载源。' : ''}正在连接${label}模型下载，请稍等…`);
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`${label}模型下载失败（HTTP ${response.status}）`);
    const total = Number(response.headers.get('content-length'));
    const chunks = [];
    let size = 0;
    const progress = () => {
      if (!session.closed) ocrHint(`${attempt ? '已切换备用下载源，' : ''}正在下载${label}识别模型：${(size / 1048576).toFixed(1)}${total ? ' / ' + (total / 1048576).toFixed(1) : ''} MB；首次使用请保持页面打开…`);
    };
    progress();
    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        chunks.push(value); size += value.length; resetIdle(); progress();
      }
    } else {
      const value = new Uint8Array(await response.arrayBuffer());
      chunks.push(value); size = value.length;
    }
    const data = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.length; }
    if (!size) throw new Error(`${label}识别模型为空`);
    if (typeof rememberOCRModel === 'function') await rememberOCRModel(code, data);
    return { code, data };
  } catch (error) {
    if (error.name === 'AbortError') throw new Error(`${label}识别模型下载中断或超时，主站和备用下载源均未能完成加载；请检查网络后重试，也可粘贴文字核对`);
    throw error;
  } finally {
    clearTimeout(idleTimer); clearTimeout(totalTimer);
    session.controller.signal.removeEventListener('abort', abort);
  }
}
function getOCRSession() {
  if (ocrSession) return ocrSession;
  const session = { controller: new AbortController(), closed: false, busy: false };
  session.failure = new Promise((_, reject) => { session.reject = reject; });
  session.failure.catch(() => {});
  ocrSession = session;
  session.ready = ocrDeadline(session, (async () => {
    ocrHint('正在加载截图识别组件…');
    await ensureOCRLibrary();
    if(session.closed)throw new Error('本次截图识别已取消');
    // Avoid IndexedDB language-cache hangs. The service worker caches downloads.
    const langs = [];
    langs.push(await loadOCRLanguage(session, 'chi_sim', '中文'));
    langs.push(await loadOCRLanguage(session, 'eng', '英文'));
    if (session.closed) throw new Error('本次截图识别已取消');
    ocrHint('模型下载完成，正在启动本机识别引擎…');
    return ocrDeadline(session, Tesseract.createWorker(langs, 1, {
      workerPath: new URL('vendor/tesseract/worker.min.js?v=20261202.9', location.href).href,
      corePath: new URL('vendor/core/', location.href).href,
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: error => session.reject(new Error(String(error))),
      logger: message => {
        if (session.closed) return;
        if (message.status === 'recognizing text') ocrHint(`正在本机识别截图 ${Math.round(message.progress * 100)}%…`);
        else if (message.status === 'initializing api') ocrHint('正在初始化中文和英文识别模型…');
      }
    }).then(worker => {
      session.worker = worker;
      if (session.closed) { void worker.terminate().catch(() => {}); throw new Error('本次截图识别已取消'); }
      return worker;
    }), 90000, '识别引擎启动超过90秒，请重新粘贴截图重试');
  })(), 480000, '识别组件加载超过8分钟，请检查网络后重新粘贴截图');
  return session;
}
async function prepareScreenshot(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(2, 4000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally { bitmap.close(); }
}
function prepareShopNameLine(image) {
 const scanScale=Math.min(1,1400/image.width,Math.sqrt(600000/(image.width*image.height)));
 let scan=image;
 if(scanScale<1){scan=document.createElement('canvas');scan.width=Math.max(1,Math.floor(image.width*scanScale));scan.height=Math.max(1,Math.floor(image.height*scanScale));scan.getContext('2d').drawImage(image,0,0,image.width,image.height,0,0,scan.width,scan.height);}
 const pixels=scan.getContext('2d').getImageData(0,0,scan.width,scan.height).data;
 let left=scan.width,top=scan.height,right=-1,bottom=-1,count=0;
 for(let y=0;y<scan.height;y++)for(let x=0;x<scan.width;x++){
  const i=(y*scan.width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
  if(b>150&&b-r>100&&g-r>35&&b-g>35){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++;}
 }
 left=Math.floor(left*image.width/scan.width);right=Math.ceil((right+1)*image.width/scan.width)-1;
 top=Math.floor(top*image.height/scan.height);bottom=Math.ceil((bottom+1)*image.height/scan.height)-1;
 const width=right-left+1,height=bottom-top+1;
 // Accept one short blue hyperlink line; ignore focus borders and multi-row images.
 if(count<12||left>image.width*.4||width>image.width*.7||height>90||height>image.height*.65||height>width*.4||width<15)return null;
 const scale=Math.min(4,64/height),padding=16;
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(width*scale)+padding*2;canvas.height=Math.ceil(height*scale)+padding*2;
 const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,left,top,width,height,padding,padding,width*scale,height*scale);
 const line=ctx.getImageData(0,0,canvas.width,canvas.height);
 for(let i=0;i<line.data.length;i+=4){const gray=255-Math.min(255,Math.max(0,(line.data[i+2]-line.data[i])*1.7));line.data[i]=line.data[i+1]=line.data[i+2]=gray;line.data[i+3]=255;}
 ctx.putImageData(line,0,0);return canvas;
}
async function repairPaymentDecimals(data,image,worker,session){
 if(typeof parseText!=='function'||!data.tsv)return data.text;
 const pairs=[...data.text.matchAll(/(?<![\d.])(\d+00)\s*[|｜]\s*(\d+00)(?![\d.])/g)];
 let text=data.text;
 for(const pair of pairs){
  if(pair[1]!==pair[2])continue;
  const records=typeof splitRecords==='function'?splitRecords(data.text):[data.text];
  if(!records.some(row=>{const p=parseText(row);return p.formula&&p.formula.amount!==null&&Number(pair[1])===Math.round(p.formula.amount*100)}))continue;
  const words=data.tsv.split(/\r?\n/).slice(1).map(line=>line.split('\t')).filter(c=>c[0]==='5'&&c.length>=12&&c[11].replace(/[|｜]/g,'').trim()===pair[1]);
  // Only use a unique pair of payment words on the same row.
  if(words.length!==2||Math.abs(+words[0][7]-+words[1][7])>Math.max(+words[0][9],+words[1][9]))continue;
  const left=Math.max(0,Math.min(...words.map(c=>+c[6]))-6),top=Math.max(0,Math.min(...words.map(c=>+c[7]))-6);
  const right=Math.min(image.width,Math.max(...words.map(c=>+c[6]+ +c[8]))+6),bottom=Math.min(image.height,Math.max(...words.map(c=>+c[7]+ +c[9]))+6);
  if(right<=left||bottom<=top)continue;
  const crop=document.createElement('canvas'),scale=Math.min(4,80/(bottom-top));crop.width=Math.ceil((right-left)*scale);crop.height=Math.ceil((bottom-top)*scale);
  const ctx=crop.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,crop.width,crop.height);ctx.drawImage(image,left,top,right-left,bottom-top,0,0,crop.width,crop.height);
  ocrHint('正在精细识别支付金额的小数点…');
  try{
   const result=await ocrDeadline(session,worker.recognize(crop,{tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789.| '}),15000,'金额精细识别超时');
   const match=result.data.text.trim().match(/^(\d+\.\d{2})\s*[|｜Il]?\s*(\d+\.\d{2})$/);
   if(match&&result.data.confidence>=70&&Math.round(Number(match[1])*100)===Number(pair[1])&&Math.round(Number(match[2])*100)===Number(pair[2]))text=text.replace(pair[0],match[1]+' | '+match[2]);
  }catch(error){if(session.closed)throw error;}
 }
 return text;
}
async function recognizeLocally(file) {
  // Replace unfinished work instead of queuing behind a stalled screenshot.
  if (ocrSession?.busy) cancelOCR();
  const session = getOCRSession();
  session.busy = true;
  try {
    const worker = await session.ready;
    ocrHint('正在处理截图，请稍等…');
    const image = await ocrDeadline(session, prepareScreenshot(file), 15000, '截图读取超时，请重新选择图片');
    const { data } = await ocrDeadline(session, worker.recognize(image,{}, {text:true,tsv:true}), 90000, '截图识别超过90秒，请裁剪截图后重试');
    data.text=await repairPaymentDecimals(data,image,worker,session);
    await new Promise(resolve=>setTimeout(resolve,0));
    const shopLine=!(typeof splitRecords==='function'&&splitRecords(data.text).length>1)&&typeof parseText==='function'&&parseText(data.text).shopName?prepareShopNameLine(image):null;
    if(shopLine){
      ocrHint('正在精细识别店铺名称…');
      try {
        const result=await ocrDeadline(session,worker.recognize(shopLine,{tessedit_pageseg_mode:'13'}),15000,'店铺名称精细识别超时');
        const name=result.data.text.normalize('NFKC').replace(/\s+/g,'').replace(/^["“”'|]+|["“”'|]+$/g,'');
        if(result.data.confidence>=80&&name.length>=2&&name.length<=80&&!/服务类型|订购|升级|[<>≤=]/.test(name))return '店铺名：'+name+'\n'+data.text;
      } catch(error) { if(session.closed)throw error; cancelOCR(); }
    }
    return data.text;
  } catch (error) {
    if (ocrSession === session) cancelOCR();
    throw error;
  } finally { session.busy = false; }
}
