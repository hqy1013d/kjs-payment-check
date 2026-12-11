let installPrompt;
const installButton = document.getElementById('installApp');
const offlineButton = document.getElementById('prepareOffline');
const installStatus = document.getElementById('installStatus');
installButton.onclick = async () => {
  if (installPrompt) {
    await installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = undefined;
  } else {
    installStatus.textContent = 'Mac / Windows：请用Chrome或Edge打开，在地址栏点击安装图标；也可在浏览器菜单选择“安装此网站为应用”。安装后可从桌面或应用列表启动。';
  }
};
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; });
window.addEventListener('appinstalled', () => { installStatus.textContent = '已安装到本机。可从应用列表启动；如需断网识别截图，请点击“准备离线使用”。'; });
const workerReady = 'serviceWorker' in navigator ? navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready) : Promise.reject(new Error('当前浏览器不支持离线安装，请使用Chrome或Edge。'));
workerReady.catch(error => { installStatus.textContent = error.message; });
offlineButton.onclick = async () => {
  offlineButton.disabled = true;
  try {
    const registration = await workerReady;
    const channel = new MessageChannel();
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('离线准备超时，请在网络稳定后重试。')), 180000);
      channel.port1.onmessage = event => {
        const message = event.data;
        if (message.error) { clearTimeout(timeout); reject(new Error(message.error)); }
        else if (message.done) { clearTimeout(timeout); resolve(); }
        else installStatus.textContent = `正在下载离线识别组件 ${message.current}/${message.total}，请保持页面打开…`;
      };
      registration.active.postMessage({ type: 'PREPARE_OFFLINE' }, [channel.port2]);
    });
    installStatus.textContent = '离线组件已就绪：这台设备断网后也可核对文字和截图。浏览器清理网站数据后需重新准备。';
  } catch (error) { installStatus.textContent = '离线准备未完成：' + error.message; }
  finally { offlineButton.disabled = false; }
};

if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message',event=>{
 if(event.data?.type!=='PAGE_UPDATED')return;
 const current=document.getElementById('webVersion');
 if(!current||current.textContent.trim()===event.data.version.trim()||document.getElementById('refreshVersion'))return;
 const button=document.createElement('button');button.id='refreshVersion';button.textContent='有新版本，点击刷新';button.style.cssText='font-size:13px;padding:5px 10px;margin-left:10px';
 button.onclick=()=>location.reload();current.after(button);
});
