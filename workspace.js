'use strict';
// One local draft per browser origin, plus bounded in-memory edit history.
const DRAFT_DB='calendarcard-workspace', DRAFT_STORE='drafts', DRAFT_KEY='current';
const PROJECT_LIMIT=40*1024*1024;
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
let workspaceAPI;
function setupWorkspace(){
 const controls=[...document.querySelectorAll('.sidebar input[id],.sidebar select[id],.sidebar textarea[id]')]
   .filter(e=>!['file-input','preset-name'].includes(e.id)&&!e.hasAttribute('data-workspace-ignore'));
 const stateKeys=['mode','galleryKey','useUpload','uploadedImg','align','yearPos','ovImgPos'];
 const checked=e=>['checkbox','radio'].includes(e.type);
 function capture(){
   const fields=Object.fromEntries(controls.map(e=>[e.id,checked(e)?e.checked:e.value]));
   fields['ov-sz']=String(Math.max(10,Math.min(72,Number(fields['ov-sz'])||18)));
   const state=Object.fromEntries(stateKeys.map(k=>[k,S[k]]));
   if(!state.useUpload)state.uploadedImg=null;
   return {version:1,fields,state,lastMonthSize,yearCardSize,events:S.events.map(e=>({...e}))};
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
     &&(!Object.hasOwn(d,'events')||validateEvents(d.events))
     &&typeof d.state.useUpload==='boolean'
     &&(!d.state.useUpload||(typeof d.state.uploadedImg==='string'&&/^data:image\/[\w.+-]+;base64,[a-z0-9+/=]+$/i.test(d.state.uploadedImg)));
 }
 let history=[capture()],cursor=0,timer,restoring=false,db,ready=false,operation=0,changed=false;
 let annualSink=null,transient=false;
 let pending=false,storageStatus='读取本机草稿…';
 const status=message=>{storageStatus=message;if(!pending)$('draft-status').textContent=message;};
 function buttons(){
   $('undo-btn').disabled=cursor===0;
   $('redo-btn').disabled=cursor===history.length-1;
   $('clear-draft').disabled=!ready||!db||!!annualSink;
 }
 function save(snapshot){
   const seq=++operation;
   if(annualSink){
     status('全年草稿保存中…');
     Promise.resolve(annualSink(snapshot)).then(()=>{if(seq===operation)status('全年草稿已保存');})
       .catch(()=>{if(seq===operation)status('全年草稿保存失败');});
     return;
   }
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
   if(restoring||transient)return;
   pending=false;
   const snapshot=capture();
   if(same(snapshot,history[cursor])){status(storageStatus);return;}
   history=history.slice(0,cursor+1);
   history.push(snapshot);cursor=history.length-1;prune();buttons();save(snapshot);
 }
 function schedule(){
   if(restoring||transient)return;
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
     S.events=(d.events||[]).map(e=>({date:e.date,label:e.label,repeat:e.repeat}));
     resetEventEditor();syncEventList();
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
 function validateProject(d){
   if(!valid(d)||!Object.hasOwn(PRINT_SIZES,d.lastMonthSize)||!Object.hasOwn(PRINT_SIZES,d.yearCardSize))return false;
   if(!d.state.useUpload&&d.state.uploadedImg!==null)return false;
   for(const el of controls){
     const value=d.fields[el.id];
     if(checked(el)){if(typeof value!=='boolean')return false;}
     else if(typeof value!=='string')return false;
     else if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===value))return false;
     else if(el.type==='color'&&!/^#[0-9a-f]{6}$/i.test(value))return false;
     else if(['range','number'].includes(el.type)&&(!/^\d+(?:\.\d+)?$|^-\d+(?:\.\d+)?$/.test(value)||Number(value)<Number(el.min)||Number(value)>Number(el.max)))return false;
     else if(el.type==='text'&&value.length>4096)return false;
   }
   for(const name of new Set(controls.filter(e=>e.type==='radio').map(e=>e.name))){
     if(controls.filter(e=>e.name===name&&d.fields[e.id]).length!==1)return false;
   }
   return true;
 }
 async function validateProjectPhoto(d){
   if(!d.state.useUpload)return;
   const img=new Image();
   await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('项目照片无法读取'));img.src=d.state.uploadedImg;});
   if(img.naturalWidth*img.naturalHeight>60000000)throw Error('项目照片超过 6000 万像素');
 }
 const projectStatus=message=>$('project-status').textContent=message;
 $('project-save').onclick=async()=>{
   $('project-save').disabled=true;projectStatus('正在生成项目…');
   try{
     commit();const snapshot=capture();
     if(!validateProject(snapshot))throw Error('当前设计包含无效设置，请检查后重试。');
     const json=JSON.stringify({format:'CalendarCard',version:1,project:snapshot});
     const blob=new Blob([json],{type:'application/json'});
     if(blob.size>PROJECT_LIMIT)throw Error('项目文件超过 40 MiB，请先压缩图片。');
     await validateProjectPhoto(snapshot);
     const url=URL.createObjectURL(blob),link=document.createElement('a');
     link.href=url;link.download='CalendarCard-'+dateKey(snapshot.fields['s-year'],snapshot.fields['s-month'],1).slice(0,7)+'.json';link.click();
     setTimeout(()=>URL.revokeObjectURL(url),30000);projectStatus('项目文件已生成');
   }catch(err){projectStatus(err.message);}
   finally{$('project-save').disabled=false;}
 };
 $('project-open').onclick=()=>$('project-file').click();
 $('project-file').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   const initial=capture();
   $('project-open').disabled=true;projectStatus('正在检查项目…');
   try{
     if(file.size>PROJECT_LIMIT)throw Error('项目文件超过 40 MiB');
     const payload=JSON.parse(await file.text());
     if(payload?.format!=='CalendarCard'||payload.version!==1||!validateProject(payload.project))throw Error('项目格式不兼容或数据无效');
     const d=payload.project;
     await validateProjectPhoto(d);
     if(!same(initial,capture()))throw Error('检查期间画布已修改，请重新打开项目');
     commit();
     if(!restore(d))throw Error('项目恢复失败');
     commit();projectStatus('项目已打开，可撤销此次导入');
   }catch(err){projectStatus(err instanceof SyntaxError?'无法解析 JSON 项目文件':err.message);}
   finally{$('project-open').disabled=false;}
 };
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
   if(transient||!(e.ctrlKey||e.metaKey)||e.altKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
   const key=e.key.toLowerCase();
   if(key==='z'||key==='y'){e.preventDefault();navigate(key==='y'||e.shiftKey?1:-1);}
 });
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')commit();});
 window.addEventListener('pagehide',commit);
 buttons();
 const readyPromise=(async()=>{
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
 workspaceAPI={
   ready:readyPromise,capture,commit,validateProject,validateProjectPhoto,same,
   applySnapshot(snapshot){if(!validateProject(snapshot))throw Error('样式参数无效');commit();if(!restore(snapshot))throw Error('样式无法应用');commit();},
   replace(snapshot,sink){
     clearTimeout(timer);operation++;pending=false;
     if(!restore(snapshot))throw Error('月历状态无法恢复');
     annualSink=sink;history=[capture()];cursor=0;buttons();
     status(sink?'全年项目编辑中':'单张编辑模式');
   },
   beginTemporary(){commit();transient=true;return capture();},
   showTemporary(snapshot){if(!transient||!restore(snapshot))throw Error('临时月历无法恢复');},
   endTemporary(snapshot){try{restore(snapshot);}finally{transient=false;}}
 };
}
