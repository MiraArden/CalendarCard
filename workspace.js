'use strict';
// One local draft per browser origin, plus bounded in-memory edit history.
const DRAFT_DB='calendarcard-workspace', DRAFT_STORE='drafts', DRAFT_KEY='current';
const HISTORY_LIMIT=30, PHOTO_HISTORY_LIMIT=64*1024*1024;
function openDraftDB(){
 return new Promise((resolve,reject)=>{
   const req=indexedDB.open(DRAFT_DB,1);
   req.onupgradeneeded=()=>req.result.createObjectStore(DRAFT_STORE);
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
   req.onblocked=()=>reject(Error('草稿数据库被其他页面占用'));
 });
}
function draftTransaction(db,mode,action){
 return new Promise((resolve,reject)=>{
   const tx=db.transaction(DRAFT_STORE,mode),req=action(tx.objectStore(DRAFT_STORE));
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=tx.onerror=()=>reject(tx.error||req.error);
 });
}
function setupWorkspace(){
 const controls=[...document.querySelectorAll('.sidebar input[id],.sidebar select[id],.sidebar textarea[id]')]
   .filter(e=>!['file-input','preset-name'].includes(e.id));
 const stateKeys=['mode','galleryKey','useUpload','uploadedImg','align','yearPos','ovImgPos'];
 const checked=e=>['checkbox','radio'].includes(e.type);
 function capture(){
   const fields=Object.fromEntries(controls.map(e=>[e.id,checked(e)?e.checked:e.value]));
   const state=Object.fromEntries(stateKeys.map(k=>[k,S[k]]));
   if(!state.useUpload)state.uploadedImg=null;
   return {version:1,fields,state,lastMonthSize,yearCardSize};
 }
 function same(a,b){
   if(!a||!b||a.state.uploadedImg!==b.state.uploadedImg)return false;
   const signature=s=>JSON.stringify({...s,state:{...s.state,uploadedImg:null}});
   return signature(a)===signature(b);
 }
 function valid(d){
   return d?.version===1&&d.fields&&d.state&&['top','left','year'].includes(d.state.mode)
     &&Object.hasOwn(GALLERY_PRESETS,d.state.galleryKey)
     &&['left','center','right'].includes(d.state.align)
     &&(Object.hasOwn(POS_STYLE,d.state.yearPos)||['cal-l','cal-c','cal-r'].includes(d.state.yearPos))
     &&Object.hasOwn(POS_STYLE,d.state.ovImgPos)
     &&(!d.state.useUpload||(typeof d.state.uploadedImg==='string'&&/^data:image\/[\w.+-]+;base64,[a-z0-9+/=]+$/i.test(d.state.uploadedImg)));
 }
 let history=[capture()],cursor=0,timer,restoring=false,db,ready=false,operation=0,changed=false;
 let pending=false,storageStatus='读取本机草稿…';
 const status=message=>{storageStatus=message;if(!pending)$('draft-status').textContent=message;};
 function buttons(){
   $('undo-btn').disabled=cursor===0;
   $('redo-btn').disabled=cursor===history.length-1;
   $('clear-draft').disabled=!ready||!db;
 }
 function save(snapshot){
   const seq=++operation;
   if(!ready){changed=true;return;}
   if(!db){status('草稿不可用');return;}
   status('保存中…');
   draftTransaction(db,'readwrite',store=>store.put(snapshot,DRAFT_KEY))
      .then(()=>{if(seq===operation)status('草稿已保存');})
      .catch(()=>{if(seq===operation)status('草稿保存失败');});
 }
 function prune(){
   const photoCost=()=>[...new Set(history.map(x=>x.state.uploadedImg).filter(Boolean))].reduce((n,img)=>n+img.length*2,0);
   while(history.length>1&&(history.length>HISTORY_LIMIT||photoCost()>PHOTO_HISTORY_LIMIT)){history.shift();cursor--;}
 }
 function commit(){
   clearTimeout(timer);
   if(restoring)return;
   pending=false;
   const snapshot=capture();
   if(same(snapshot,history[cursor])){status(storageStatus);return;}
   history=history.slice(0,cursor+1);
   history.push(snapshot);cursor=history.length-1;prune();buttons();save(snapshot);
 }
 function schedule(){
   if(restoring)return;
   clearTimeout(timer);
   if(!same(capture(),history[cursor])){pending=true;$('draft-status').textContent='待保存…';}
   timer=setTimeout(commit,250);
 }
 function restore(d){
   if(!valid(d))return false;
   restoring=true;
   try{
     setMode(d.state.mode);
     for(const el of controls){
       const value=d.fields[el.id];
       if(checked(el)){if(typeof value==='boolean')el.checked=value;}
       else if(typeof value==='string'){
         if(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===value))el.value=value;
       }
     }
     // Guarantee a selected radio even if an older/incomplete draft lacks one.
     for(const name of new Set(controls.filter(e=>e.type==='radio').map(e=>e.name))){
       const group=controls.filter(e=>e.name===name);
       if(!group.some(e=>e.checked))group[0].checked=true;
     }
     for(const k of stateKeys)S[k]=d.state[k];
     lastMonthSize=Object.hasOwn(PRINT_SIZES,d.lastMonthSize)?d.lastMonthSize:'4x6';
     yearCardSize=Object.hasOwn(PRINT_SIZES,d.yearCardSize)?d.yearCardSize:'land-a4';
     for(const k of ['br','ct','st','zm','ix','iy']){
       S[k]=Number($('r-'+k).value);$('v-'+k).textContent=S[k]+'%';
     }
     S.ovOn=$('ov-on').checked;
     $('ov-sub').classList.toggle('on',S.ovOn);
     $('ov-imgpos-wrap').style.display=$('ova-img').checked?'':'none';
     document.querySelectorAll('.abtn').forEach(b=>b.classList.toggle('on',b.id==='al-'+S.align));
     document.querySelectorAll('.yr-pos-btn').forEach(b=>b.classList.toggle('on',b.dataset.pos===S.yearPos));
     document.querySelectorAll('#ov-pos-grid .pbtn').forEach(b=>b.classList.toggle('on',b.dataset.pos===S.ovImgPos));
     document.querySelectorAll('.gitem').forEach((b,i)=>b.classList.toggle('on',!S.useUpload&&Object.keys(GALLERY_PRESETS)[i]===S.galleryKey));
     render();return true;
   } finally{restoring=false;}
 }
 function navigate(step){
   commit();
   const next=cursor+step;
   if(next<0||next>=history.length)return;
   if(restore(history[next])){cursor=next;buttons();save(history[cursor]);}
 }
 $('undo-btn').onclick=()=>navigate(-1);
 $('redo-btn').onclick=()=>navigate(1);
 $('clear-draft').onclick=async()=>{
   if(!confirm('删除本浏览器保存的草稿？当前画布保留，后续编辑会重新保存。'))return;
   commit();const seq=++operation;
   try{await draftTransaction(db,'readwrite',store=>store.delete(DRAFT_KEY));if(seq===operation)status('草稿已清除');}
   catch{if(seq===operation)status('清除失败');}
 };
 const baseRender=render,baseFilter=applyImgFilter;
 render=function(){baseRender();schedule();};
 applyImgFilter=function(){baseFilter();schedule();};
 document.addEventListener('change',e=>{if(controls.includes(e.target))commit();});
 document.addEventListener('click',e=>{if(e.target.closest('.sidebar button'))commit();});
 $('card').addEventListener('pointerup',commit);
 document.addEventListener('keydown',e=>{
   if(!(e.ctrlKey||e.metaKey)||e.altKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
   const key=e.key.toLowerCase();
   if(key==='z'||key==='y'){e.preventDefault();navigate(key==='y'||e.shiftKey?1:-1);}
 });
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')commit();});
 window.addEventListener('pagehide',commit);
 buttons();
 (async()=>{
   try{
     db=await openDraftDB();
     const draft=await draftTransaction(db,'readonly',store=>store.get(DRAFT_KEY));
     // Never overwrite edits made while the asynchronous draft was loading.
     commit();ready=true;
     if(changed){save(history[cursor]);}
     else if(draft&&restore(draft)){history=[capture()];cursor=0;status('已恢复本机草稿');}
     else status(draft?'草稿格式不兼容':'编辑后自动保存');
   }catch{ready=true;db=undefined;status('草稿不可用');}
   buttons();
 })();
}
