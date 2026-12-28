'use strict';
const MEM_DB='calendarcard-annual-memory-v1',MEM_STORE='posters',MEM_YEAR='calendarcard-memory-last-year';
const MEM_THEMES={linen:{bg:'#faf6ed',ink:'#45372c',muted:'#786b5b',tile:'#ebe1d2',accent:'#9c7952'},green:{bg:'#f1f3eb',ink:'#283d30',muted:'#566d59',tile:'#dce5d7',accent:'#69836a'},blue:{bg:'#eef4f8',ink:'#2c445c',muted:'#536e83',tile:'#dce7ef',accent:'#6b8da6'}};
function blankMemory(year){return {version:1,year,title:year+' 年的记忆',theme:'linen',months:Array.from({length:12},()=>({note:'',blob:null}))};}
function validMemory(p){return p?.version===1&&Number.isInteger(p.year)&&p.year>=2000&&p.year<=2099&&typeof p.title==='string'&&p.title.trim().length>0&&p.title.length<=28&&Object.hasOwn(MEM_THEMES,p.theme)&&Array.isArray(p.months)&&p.months.length===12&&p.months.every(m=>m&&typeof m.note==='string'&&m.note.length<=22&&(m.blob===null||(m.blob instanceof Blob&&m.blob.type==='image/jpeg'&&m.blob.size<=2*1024*1024)));}
const MEM_BACKUP_LIMIT=34*1024*1024;
function validMemoryBackup(p){
 return p?.format==='CalendarCardMemory'&&p.version===1&&Number.isInteger(p.year)&&p.year>=2000&&p.year<=2099&&typeof p.title==='string'&&p.title.trim().length>0&&p.title.length<=28&&Object.hasOwn(MEM_THEMES,p.theme)&&Array.isArray(p.months)&&p.months.length===12&&p.months.every(m=>m&&typeof m.note==='string'&&m.note.length<=22&&(m.photo===null||(typeof m.photo==='string'&&m.photo.length>0&&m.photo.length<=Math.ceil(2*1024*1024/3)*4&&m.photo.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(m.photo))));
}
function encodeMemoryBlob(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});}
async function memoryBackup(p){if(!validMemory(p))throw Error('作品数据不完整');const months=[];for(const m of p.months)months.push({note:m.note,photo:m.blob?await encodeMemoryBlob(m.blob):null});return {format:'CalendarCardMemory',version:1,year:p.year,title:p.title,theme:p.theme,months};}
// Bound dimensions before decoding imported JPEG bytes, not only afterwards.
function memoryJpegDimensions(bytes){
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216)return null;
 let i=2;while(i<bytes.length){if(bytes[i++]!==255)return null;while(bytes[i]===255)i++;const marker=bytes[i++];if(marker===0||marker===218||marker===217||i+2>bytes.length)return null;
  if(marker===1||(marker>=208&&marker<=215))continue;
  const length=bytes[i]*256+bytes[i+1];if(length<2||i+length>bytes.length)return null;
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(length<8)return null;const height=bytes[i+3]*256+bytes[i+4],width=bytes[i+5]*256+bytes[i+6];return width&&height?{width,height}:null;}
  i+=length;
 }return null;
}
async function parseMemoryBackup(file){
 if(file.size>MEM_BACKUP_LIMIT)throw Error('备份超过 34 MiB');
 const source=JSON.parse(await file.text());if(!validMemoryBackup(source))throw Error('备份格式或字段无效');
 const p=blankMemory(source.year);p.title=source.title;p.theme=source.theme;const images=Array(12).fill(null);
 try{for(let i=0;i<12;i++){const m=source.months[i];p.months[i].note=m.note;if(m.photo===null)continue;
  const raw=atob(m.photo);if(raw.length>2*1024*1024||raw.length<4||raw.charCodeAt(0)!==255||raw.charCodeAt(1)!==216||raw.charCodeAt(2)!==255)throw Error('第 '+(i+1)+' 月照片不是有效 JPEG');
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),dimensions=memoryJpegDimensions(bytes);if(!dimensions||dimensions.width>1200||dimensions.height>1200)throw Error('第 '+(i+1)+' 月照片尺寸无效');const blob=new Blob([bytes],{type:'image/jpeg'});
  const image=await createImageBitmap(blob);images[i]=image;if(image.width>1200||image.height>1200)throw Error('第 '+(i+1)+' 月照片超过备份尺寸');
  p.months[i].blob=blob;
 }return {p,images};}catch(err){images.forEach(b=>b?.close());throw err;}
}
function memoryTile(i){return {x:32+(i%3)*183,y:152+Math.floor(i/3)*149,w:170,h:135};}
function memoryCrop(iw,ih,w,h){const scale=Math.max(w/iw,h/ih),sw=w/scale,sh=h/scale;return [(iw-sw)/2,(ih-sh)/2,sw,sh];}
function memoryText(ctx,s,x,y,w,size,weight='500'){ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.fillText(s,x,y,w);}
function renderMemory(canvas,p,photos,width){
 if(canvas.width!==width||canvas.height!==width*4/3){canvas.width=width;canvas.height=width*4/3;}const ctx=canvas.getContext('2d'),t=MEM_THEMES[p.theme];ctx.setTransform(width/600,0,0,width/600,0,0);ctx.textAlign='left';ctx.fillStyle=t.bg;ctx.fillRect(0,0,600,800);
 ctx.fillStyle=t.accent;ctx.fillRect(32,36,40,4);memoryText(ctx,'MEMORIES / '+p.year,84,41,470,13);
 ctx.fillStyle=t.ink;memoryText(ctx,p.title,32,103,536,35,'700');
 ctx.fillStyle=t.muted;memoryText(ctx,p.months.filter(m=>m.blob).length+' / 12 MONTHS',32,130,536,12);
 p.months.forEach((m,i)=>{const {x,y,w}=memoryTile(i);ctx.fillStyle=t.tile;ctx.fillRect(x,y,w,99);
   const image=photos[i];if(image){ctx.drawImage(image,...memoryCrop(image.width,image.height,w,99),x,y,w,99);}else{ctx.fillStyle=t.muted;ctx.textAlign='center';memoryText(ctx,String(i+1).padStart(2,'0'),x+w/2,y+58,w-14,31,'600');ctx.textAlign='left';}
   ctx.fillStyle=t.accent;memoryText(ctx,String(i+1).padStart(2,'0')+' 月',x,y+116,w,12,'700');ctx.fillStyle=t.ink;memoryText(ctx,m.note,x,y+134,w,13);
 });
 ctx.fillStyle=t.muted;memoryText(ctx,'CalendarCard',32,775,230,12);ctx.textAlign='right';memoryText(ctx,'A YEAR IN TWELVE MOMENTS',568,775,290,11);ctx.textAlign='left';
}
function memoryDB(){return new Promise((resolve,reject)=>{const request=indexedDB.open(MEM_DB,1);request.onupgradeneeded=()=>request.result.createObjectStore(MEM_STORE,{keyPath:'year'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('存储被其他页面占用'));});}
function memoryRead(db,year){return new Promise((resolve,reject)=>{const r=db.transaction(MEM_STORE,'readonly').objectStore(MEM_STORE).get(year);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function memoryWrite(db,p){return new Promise((resolve,reject)=>{const tx=db.transaction(MEM_STORE,'readwrite');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('保存事务失败'));tx.onabort=()=>reject(tx.error||Error('保存事务取消'));try{tx.objectStore(MEM_STORE).put(p);}catch(err){try{tx.abort();}catch{}reject(err);}});}
// One in-flight write plus the newest snapshot; discard superseded snapshots, not edits.
function memorySaveQueue(write,settled){
 let pending=null,running=null;
 return snapshot=>{
  pending=snapshot;
  if(!running)running=Promise.resolve().then(async()=>{
   while(pending){const current=pending;pending=null;let error=null;
    try{await write(current);}catch(err){error=err||Error('保存失败');}
    if(!pending)settled(error);
   }
   running=null;
  });
  return running;
 };
}
async function readMemoryPhoto(blob){
 const dimensions=memoryJpegDimensions(new Uint8Array(await blob.arrayBuffer()));
 if(!dimensions||dimensions.width>1200||dimensions.height>1200)throw Error('旧照片尺寸无效');
 const image=await createImageBitmap(blob);
 if(image.width>1200||image.height>1200){image.close();throw Error('旧照片尺寸无效');}
 return image;
}
function memoryCanvasBlob(canvas,type,quality){
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('图像生成失败')),type,quality));
}
async function reducedMemoryPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('请选择不超过 15 MiB 的 JPEG、PNG 或 WebP');
 if(file.type==='image/jpeg'){const dimensions=memoryJpegDimensions(new Uint8Array(await file.arrayBuffer()));if(!dimensions||dimensions.width*dimensions.height>40000000)throw Error('JPEG 无效或照片超过 4000 万像素');}
 const bitmap=await createImageBitmap(file);let c=null;
 try{if(bitmap.width*bitmap.height>40000000)throw Error('照片超过 4000 万像素');const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);const blob=await memoryCanvasBlob(c,'image/jpeg',.86);if(blob.size>2*1024*1024)throw Error('照片压缩失败');return blob;}finally{bitmap.close();if(c){c.width=0;c.height=0;}}
}
async function setupMemory(){
 const $=id=>document.getElementById(id),status=s=>$('memory-status').textContent=s;let db=null,p=null,photos=Array(12).fill(null),month=0,busy=false,readOnly=false,saveFailed=false,saveChain=Promise.resolve();
 const ids=['memory-year','memory-title','memory-theme','memory-month','memory-photo','memory-remove','memory-note','memory-export','memory-save','memory-open'];
 function lock(v){busy=v;ids.forEach(id=>$(id).disabled=v);if(!v){$('memory-remove').disabled=!p?.months[month].blob;}}
 const grid=$('memory-grid');for(let i=0;i<12;i++){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',(i+1)+' 月');b.onclick=()=>{if(!busy){month=i;fields();}};grid.append(b);$('memory-month').add(new Option(i+1+' 月',i));}
 function paint(){renderMemory($('memory-canvas'),p,photos,1200);$('memory-canvas').setAttribute('aria-label',p.year+' 年年度记忆海报');$('memory-caption').textContent=p.year+' 年 · '+p.months.filter(m=>m.blob).length+' / 12 张照片';[...grid.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===month)));}
 function fields(){$('memory-year').value=p.year;$('memory-title').value=p.title;$('memory-theme').value=p.theme;$('memory-month').value=month;$('memory-note').value=p.months[month].note;$('memory-photo-state').textContent=p.months[month].blob?'本月照片已添加':'本月暂未添加照片';$('memory-remove').disabled=busy||!p.months[month].blob;paint();}
 const queueSave=memorySaveQueue(snap=>memoryWrite(db,snap),error=>{saveFailed=!!error;status(error?'本机保存失败，请保存 JSON 或导出 PNG。':'本机已保存');});
 function save(){if(!db||readOnly){saveFailed=true;status('当前草稿仅在内存，刷新可能丢失；请保存 JSON 或导出 PNG。');return saveChain;}const snap={...p,months:p.months.map(m=>({...m}))};status('正在保存…');saveChain=queueSave(snap);return saveChain;}
 async function load(year){
   lock(true);try{await saveChain;if(p&&saveFailed&&!confirm('当前年度尚未成功保存，切换会丢失本次未保存修改。继续？')){fields();return;}let old=db?await memoryRead(db,year):null;readOnly=!!old&&!validMemory(old);const next=readOnly||!old?blankMemory(year):old;
   const nextPhotos=[];for(const m of next.months)nextPhotos.push(m.blob?await readMemoryPhoto(m.blob).catch(()=>null):null);
   if(next.months.some((m,i)=>m.blob&&!nextPhotos[i])){readOnly=true;status('部分旧照片无法读取，旧数据不覆盖。');}
   photos.forEach(b=>b?.close());photos=nextPhotos;p=next;month=0;saveFailed=false;fields();
   if(!readOnly&&db){try{localStorage.setItem(MEM_YEAR,String(year));}catch{}status(old?'已读取本机年度海报':'新年度海报');}else if(!db)status('本机存储不可用，请保存 JSON 或导出 PNG。');else status('旧数据无法完整读取，不覆盖原稿。');
   }catch(err){status('读取失败：'+err.message);if(p)fields();}finally{lock(false);}
 }
 lock(true);try{db=await memoryDB();}catch{}let year=new Date().getFullYear();try{const saved=Number(localStorage.getItem(MEM_YEAR));if(Number.isInteger(saved)&&saved>=2000&&saved<=2099)year=saved;}catch{}await load(year);if(!p){p=blankMemory(year);readOnly=true;fields();}
 $('memory-year').onchange=()=>{const y=Number($('memory-year').value);if(!Number.isInteger(y)||y<2000||y>2099){$('memory-year').value=p.year;return;}if(y!==p.year)load(y);};
 $('memory-month').onchange=()=>{month=Number($('memory-month').value);fields();};
 $('memory-title').onchange=()=>{const value=$('memory-title').value;if(!value.trim()){$('memory-title').value=p.title;return;}p.title=value;paint();save();};
 $('memory-theme').onchange=()=>{p.theme=$('memory-theme').value;paint();save();};
 $('memory-note').oninput=()=>{p.months[month].note=$('memory-note').value;paint();save();};
 $('memory-photo').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy)return;const i=month;lock(true);status('正在解码与缩小照片…');try{const blob=await reducedMemoryPhoto(file),bitmap=await createImageBitmap(blob);photos[i]?.close();photos[i]=bitmap;p.months[i].blob=blob;fields();await save();}catch(err){status('图片无法加载：'+err.message);}finally{lock(false);}};
 $('memory-remove').onclick=()=>{if(!p.months[month].blob||!confirm('移除本月照片？保留本月记忆文字。'))return;photos[month]?.close();photos[month]=null;p.months[month].blob=null;fields();save();};
 $('memory-save').onclick=async()=>{if(busy)return;lock(true);try{await saveChain;status('正在生成备份…');const data=await memoryBackup(p),blob=new Blob([JSON.stringify(data)],{type:'application/json'});if(blob.size>MEM_BACKUP_LIMIT)throw Error('备份超过 34 MiB');const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='CalendarCard-memory-'+p.year+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status(saveFailed?'备份已生成；本机草稿尚未保存。':'备份已生成');}catch(err){status('备份失败：'+err.message);}finally{lock(false);}};
 $('memory-open').onclick=()=>$('memory-file').click();
 $('memory-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy)return;lock(true);let imported=null;
  try{await saveChain;if(!db)throw Error('本机存储不可用，未导入');status('正在验证备份…');imported=await parseMemoryBackup(file);
   const existing=await memoryRead(db,imported.p.year);
   if((existing||p.year===imported.p.year)&&!confirm('导入将替换 '+imported.p.year+' 年的年度海报。继续？')){status('已取消导入，原稿保留');return;}
   if(saveFailed&&p.year!==imported.p.year&&!confirm('当前年度有未保存修改，切换会丢失这些修改。继续？')){status('已取消导入，原稿保留');return;}
   // Commit the complete validated record before replacing the current page.
   await memoryWrite(db,imported.p);photos.forEach(b=>b?.close());p=imported.p;photos=imported.images;imported=null;month=0;readOnly=false;saveFailed=false;try{localStorage.setItem(MEM_YEAR,String(p.year));}catch{}fields();status('本机已保存');
  }catch(err){status('导入失败，原稿保留：'+err.message);}finally{imported?.images.forEach(b=>b?.close());lock(false);}
 };
 $('memory-export').onclick=async()=>{if(busy)return;const c=document.createElement('canvas'),year=p.year;lock(true);try{await saveChain;status('正在生成 PNG…');renderMemory(c,p,photos,2400);const blob=await memoryCanvasBlob(c,'image/png');const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='CalendarCard-memory-'+year+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status(saveFailed?'PNG 已生成；本机草稿尚未保存。':'PNG 已生成');}catch{status('PNG 生成失败'+(saveFailed?'；本机草稿尚未保存。':''));}finally{c.width=0;c.height=0;lock(false);}};
}
if(typeof document!=='undefined')setupMemory();
