// OCR runs locally; only the application and language models are downloaded.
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
    new URL(`vendor/languages/${code}.traineddata.gz`, document.baseURI).href,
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
    // Avoid IndexedDB language-cache hangs. The service worker caches downloads.
    const langs = [];
    langs.push(await loadOCRLanguage(session, 'chi_sim', '中文'));
    langs.push(await loadOCRLanguage(session, 'eng', '英文'));
    if (session.closed) throw new Error('本次截图识别已取消');
    ocrHint('模型下载完成，正在启动本机识别引擎…');
    return ocrDeadline(session, Tesseract.createWorker(langs, 1, {
      workerPath: new URL('vendor/tesseract/worker.min.js?v=20261202.9', document.baseURI).href,
      corePath: new URL('vendor/core/', document.baseURI).href,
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
async function recognizeLocally(file) {
  // Replace unfinished work instead of queuing behind a stalled screenshot.
  if (ocrSession?.busy) cancelOCR();
  const session = getOCRSession();
  session.busy = true;
  try {
    const worker = await session.ready;
    ocrHint('正在处理截图，请稍等…');
    const image = await ocrDeadline(session, prepareScreenshot(file), 15000, '截图读取超时，请重新选择图片');
    const { data } = await ocrDeadline(session, worker.recognize(image), 90000, '截图识别超过90秒，请裁剪截图后重试');
    return data.text;
  } catch (error) {
    if (ocrSession === session) cancelOCR();
    throw error;
  } finally { session.busy = false; }
}
