// OCR runs in this browser. Image bytes are never sent to an OCR server.
let ocrWorkerPromise;
let ocrQueue = Promise.resolve();
function getOCRWorker() {
  if (!ocrWorkerPromise) {
    ocrWorkerPromise = Tesseract.createWorker(['chi_sim', 'eng'], 1, {
      workerPath: new URL('vendor/tesseract/worker.min.js', location.href).href,
      corePath: new URL('vendor/core/', location.href).href,
      langPath: new URL('vendor/languages/', location.href).href.replace(/\/$/, ''),
      workerBlobURL: true,
      logger: message => {
        const hint = document.getElementById('ocrHint');
        if (message.status === 'recognizing text') hint.textContent = `正在本机识别截图 ${Math.round(message.progress * 100)}%…`;
        else if (message.status.includes('loading')) hint.textContent = '正在加载本机识别组件，首次使用请稍等…';
      }
    }).catch(error => { ocrWorkerPromise = undefined; throw error; });
  }
  return ocrWorkerPromise;
}
async function prepareScreenshot(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(2, 4000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}
function recognizeLocally(file) {
  const job = ocrQueue.then(async () => {
    const worker = await getOCRWorker();
    const image = await prepareScreenshot(file);
    const { data } = await worker.recognize(image);
    return data.text;
  });
  ocrQueue = job.catch(() => {});
  return job;
}
