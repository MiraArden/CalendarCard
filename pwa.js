'use strict';
function setupOffline(){
 const status=document.getElementById('offline-status');
 if(!status)return;
 if(!('serviceWorker' in navigator)||!window.isSecureContext){status.textContent='离线缓存需要 HTTPS 或 localhost。';return;}
 let ready=false,waiting=false,failed=false;
 function paint(){
   status.textContent=waiting?'新版本已准备：保存作品并关闭本站所有页面后重新打开。':failed?'离线缓存未就绪；仍可在线编辑。':ready?(!navigator.onLine?'离线模式 · 可继续编辑与导出':'离线缓存已就绪'):'正在准备离线缓存…';
 }
 window.addEventListener('online',paint);window.addEventListener('offline',paint);paint();
 navigator.serviceWorker.register('./sw.js').then(reg=>{
   function watch(worker){if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller){waiting=true;paint();}if(worker.state==='redundant'&&!ready){failed=true;paint();}});}
   if(reg.waiting)waiting=true;watch(reg.installing);
   reg.addEventListener('updatefound',()=>watch(reg.installing));
   paint();return navigator.serviceWorker.ready;
 }).then(()=>{ready=true;failed=false;paint();}).catch(()=>{failed=true;paint();});
}
setupOffline();
