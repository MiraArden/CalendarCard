'use strict';
// V2.0 annual collection. The single-card draft remains independent.
const ANNUAL_KEY='annual-v1', ANNUAL_LIMIT=80*1024*1024;
const PHOTO_FIELDS=['r-br','r-ct','r-st','r-zm','r-ix','r-iy'];
const MONTH_FIELDS=['s-year','s-month','ov-text','ov-on',...PHOTO_FIELDS];
function monthLabel(n){return String(n).padStart(2,'0');}
function annualMonth(source,year,month,keepPhoto){
 const copy={...source,fields:{...source.fields,'s-year':String(year),'s-month':String(month)},state:{...source.state},events:(source.events||[]).map(e=>({...e}))};
 if(copy.state.mode==='year'){
   copy.state.mode='top';copy.fields['s-size']=orientedSize(source.lastMonthSize,'top');
 }
 if(!keepPhoto){copy.state.useUpload=false;copy.state.uploadedImg=null;for(const k of PHOTO_FIELDS)copy.fields[k]=['r-ix','r-iy'].includes(k)?'0':'100';}
 return copy;
}
function createAnnual(source){
 const year=Number(source.fields['s-year']),selected=Number(source.fields['s-month'])-1;
 return {version:1,year,selected,months:Array.from({length:12},(_,i)=>annualMonth(source,year,i+1,i===selected))};
}
function synchronizeAnnual(source,target){
 const result=annualMonth(source,Number(target.fields['s-year']),Number(target.fields['s-month']),true);
 for(const k of MONTH_FIELDS)result.fields[k]=target.fields[k];
 for(const k of ['galleryKey','useUpload','uploadedImg'])result.state[k]=target.state[k];
 result.events=(target.events||[]).map(e=>({...e}));return result;
}
function isAnnual(project,validate){
 return project?.version===1&&Number.isInteger(project.year)&&project.year>=2026&&project.year<=2035&&
 Number.isInteger(project.selected)&&project.selected>=0&&project.selected<12&&Array.isArray(project.months)&&project.months.length===12&&
 project.months.every((p,i)=>validate(p)&&['top','left'].includes(p.state.mode)&&p.fields['s-year']===String(project.year)&&p.fields['s-month']===String(i+1));
}
// Store-only ZIP: PNG is compressed already. Names are ASCII and CRC-32 is verified by any ZIP reader.
async function buildAnnualZip(entries){
 const parts=[],directory=[];let offset=0,centralSize=0;
 const enc=new TextEncoder();
 for(const entry of entries){
   const name=enc.encode(entry.name),bytes=new Uint8Array(await entry.blob.arrayBuffer()),crc=crc32(bytes);
   if(bytes.length>0xffffffff||offset+bytes.length+30+name.length>0xffffffff)throw Error('ZIP 超过 4 GiB');
   const local=new Uint8Array(30+name.length),v=new DataView(local.buffer);
   v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,0x0021,true);v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);local.set(name,30);
   const central=new Uint8Array(46+name.length),c=new DataView(central.buffer);
   c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(14,0x0021,true);c.setUint32(16,crc,true);c.setUint32(20,bytes.length,true);c.setUint32(24,bytes.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);central.set(name,46);
   parts.push(local,entry.blob);directory.push(central);offset+=local.length+bytes.length;centralSize+=central.length;
 }
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
 return new Blob([...parts,...directory,end],{type:'application/zip'});
}
// Minimal PDF 1.4: one JPEG XObject per page, physical page size in points.
function buildAnnualPdf(pages){
 const enc=new TextEncoder(),parts=[],offsets=[0];let offset=0;
 const add=value=>{const data=typeof value==='string'?enc.encode(value):value;parts.push(data);offset+=data.size??data.byteLength;};
 const obj=(id,body)=>{offsets[id]=offset;add(id+' 0 obj\n');for(const part of body)add(part);add('\nendobj\n');};
 add('%PDF-1.4\n');
 obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 obj(2,['<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>']);
 pages.forEach((p,i)=>{
   const id=3+i*3,w=(p.inW*72).toFixed(4),h=(p.inH*72).toFixed(4);
   const content='q\n'+w+' 0 0 '+h+' 0 0 cm\n/Im0 Do\nQ\n';
   obj(id,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>']);
   obj(id+1,['<< /Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.blob.size+' >>\nstream\n',p.blob,'\nendstream']);
   obj(id+2,['<< /Length '+enc.encode(content).length+' >>\nstream\n'+content+'endstream']);
 });
 const start=offset;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
function setupAnnual(){
 const api=workspaceAPI;
 const canChange=()=>{if(uploadPending||(!active&&$('project-open').disabled)){message('照片或项目正在读取，请稍后再操作。');return false;}return true;};
 let project=null,solo=null,db=null,active=false,busy=false,cancelled=false,ready=false,storageSeq=0;
 const message=text=>$('annual-status').textContent=text;
 const storage=text=>$('annual-storage').textContent=text;
 const valid=p=>isAnnual(p,api.validateProject);
 function persist(){
   const seq=++storageSeq;
   if(!db){storage('全年草稿不可用，请保存 JSON 备份。');return Promise.reject(Error('浏览器无法保存全年草稿'));}
   storage('全年草稿保存中…');
   return draftTransaction(db,'readwrite',s=>s.put(project,ANNUAL_KEY))
     .then(()=>{if(seq===storageSeq)storage('全年草稿已保存');})
     .catch(err=>{if(seq===storageSeq)storage('全年草稿保存失败');throw err;});
 }
 function write(){persist().catch(()=>message('全年草稿保存失败，请保存 JSON 备份。'));}
 function sink(snapshot){
   if(!active)return Promise.resolve();
   // Save only the month selected by the annual workspace, not the independent single-card draft.
   project.months[project.selected]=annualMonth(snapshot,project.year,project.selected+1,true);
   paint();return persist();
 }
 function paint(){
   $('annual-start').hidden=active;$('annual-active').hidden=!active;
   $('annual-create').disabled=!ready||busy;$('annual-open').disabled=!ready||busy;
   $('annual-resume').disabled=!ready||!project||busy;$('annual-clear').disabled=!ready||!project||busy;
   for(const id of ['s-year','s-month','tab-year','project-open'])$(id).disabled=active;
   if(!active){if(!project)$('annual-months').replaceChildren();return;}
   $('annual-title').textContent=project.year+' 年 · '+(project.selected+1)+' 月';
   const grid=$('annual-months');
   if(grid.children.length!==12){
     grid.replaceChildren();
     for(let i=0;i<12;i++){
       const b=document.createElement('button');b.type='button';b.className='annual-month';
       const thumb=document.createElement('span');thumb.className='annual-thumb';b.append(thumb,document.createElement('span'));
       b.onclick=()=>switchMonth(i);grid.append(b);
     }
   }
   [...grid.children].forEach((b,i)=>{
     const snapshot=project.months[i],thumb=b.firstElementChild;
     thumb.style.backgroundColor=snapshot.fields['c-bg'];
     const src=snapshot.state.useUpload?'url('+snapshot.state.uploadedImg+')':GALLERY_PRESETS[snapshot.state.galleryKey].bg;
     if(thumb._source!==src){thumb.style.backgroundImage=src;thumb._source=src;}
     b.lastElementChild.textContent=monthLabel(i+1)+'月'+(snapshot.state.useUpload?' · 照片':'');
     b.setAttribute('aria-current',i===project.selected?'true':'false');b.setAttribute('aria-label',(i+1)+'月'+(snapshot.state.useUpload?'，已配置照片':'，渐变背景'));
   });
 }
 function enter(){
   api.commit();solo=api.capture();active=true;
   api.replace(project.months[project.selected],sink);paint();write();
 }
 function switchMonth(i){
   if(!active||busy||i===project.selected||!canChange())return;
   api.commit();project.selected=i;api.replace(project.months[i],sink);paint();write();
 }
 function exit(){
   if(!active||busy||!canChange())return;
   api.commit();active=false;api.replace(solo,null);solo=null;paint();write();message('已返回单张卡片；全年项目可继续编辑。');
 }
 $('annual-create').onclick=()=>{
   if(exporting||busy||!canChange())return;
   if(project&&!confirm('用当前样式创建新的全年项目？会替换本机已有全年项目，建议先保存备份。'))return;
   project=createAnnual(api.capture());enter();
 };
 $('annual-resume').onclick=()=>{if(project&&!exporting&&!busy&&canChange())enter();};
 $('annual-exit').onclick=exit;
 $('annual-clear').onclick=async()=>{
   if(active||busy||!project||!confirm('删除本机全年项目？不会删除单张草稿或已下载的文件。'))return;
   busy=true;paint();
   try{if(db)await draftTransaction(db,'readwrite',s=>s.delete(ANNUAL_KEY));project=null;storageSeq++;storage('');message('本机全年项目已删除。');}
   catch{message('全年项目删除失败。');}finally{busy=false;paint();}
 };
 $('annual-sync').onclick=()=>{
   if(!active||busy||!canChange())return;
   api.commit();
   if(!confirm('将当前版式、字体和配色同步到其余 11 个月？保留各月照片、裁剪、文字、纪念日。'))return;
   const source=project.months[project.selected];
   project.months=project.months.map((p,i)=>i===project.selected?p:synchronizeAnnual(source,p));
   paint();write();message('已同步样式（跨月同步不可用单月撤销）。');
 };
 function lock(){
   busy=true;cancelled=false;
   $('annual-progress').hidden=false;$('annual-progress-bar').value=0;
   document.querySelector('.app').inert=true;document.querySelector('.hdr').inert=true;
   $('annual-cancel').disabled=false;$('annual-cancel').focus();
 }
 function unlock(){
   busy=false;$('annual-progress').hidden=true;
   document.querySelector('.app').inert=false;document.querySelector('.hdr').inert=false;paint();
 }
 function progress(text,i){$('annual-progress-text').textContent=text;$('annual-progress-bar').value=i;}
 $('annual-cancel').onclick=()=>{cancelled=true;$('annual-cancel').disabled=true;$('annual-progress-text').textContent='正在取消…';};
 const ensure=()=>{if(cancelled)throw Error('操作已取消');};
 $('annual-batch').onclick=()=>{if(!exporting&&!busy&&canChange())$('annual-photos').click();};
 $('annual-photos').onchange=async e=>{
   const files=[...e.target.files];e.target.value='';if(!files.length||!active||busy||exporting||!canChange())return;
   if(files.length>12||files.some(f=>f.size>12*1024*1024)||files.reduce((n,f)=>n+f.size,0)>48*1024*1024){message('最多 12 张，每张 12 MiB、总计 48 MiB。');return;}
   if(!confirm('按文件选择顺序，从1月起替换'+files.length+'个月的照片？照片调整将重置。'))return;
   api.commit();lock();
   try{
     const next=[...project.months];
     for(let i=0;i<files.length;i++){
       ensure();progress('检查照片 '+(i+1)+' / '+files.length,i);
       const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('照片读取失败'));reader.readAsDataURL(files[i]);});
       const p=annualMonth(next[i],project.year,i+1,false);p.state.useUpload=true;p.state.uploadedImg=data;
       if(!api.validateProject(p))throw Error('照片格式不支持：'+files[i].name);
       await api.validateProjectPhoto(p);next[i]=p;
     }
     ensure();project.months=next;api.replace(next[project.selected],sink);paint();write();message('已按文件选择顺序分配 '+files.length+' 张照片。');
   }catch(err){message(err.message);}finally{unlock();}
 };
 $('annual-save').onclick=()=>{
   if(!active||busy)return;
   try{api.commit();if(!valid(project))throw Error('全年项目含无效设置，请检查月份。');const blob=new Blob([JSON.stringify({format:'CalendarCardAnnual',version:1,project})],{type:'application/json'});
     if(blob.size>ANNUAL_LIMIT)throw Error('全年项目文件大于80 MiB，请缩小照片。');
     downloadBlob(blob,'CalendarCard-'+project.year+'-annual.json');message('全年 JSON 已生成。');
   }catch(err){message(err.message);}
 };
 $('annual-open').onclick=()=>{if(!busy&&!exporting&&canChange())$('annual-file').click();};
 $('annual-file').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file||busy||exporting||active||!canChange())return;
   if(file.size>ANNUAL_LIMIT){message('全年项目文件超过80 MiB。');return;}
   lock();
   try{
     const data=JSON.parse(await file.text());if(data?.format!=='CalendarCardAnnual'||data.version!==1||!valid(data.project))throw Error('不支持的全年项目格式或数据无效');
     for(let i=0;i<12;i++){ensure();progress('验证月份 '+(i+1)+' / 12',i);await api.validateProjectPhoto(data.project.months[i]);}
     ensure();if(project&&!confirm('打开文件会替换本机已有全年项目，继续吗？'))throw Error('操作已取消');
     project=data.project;enter();message('已打开全年项目。');
   }catch(err){message(err instanceof SyntaxError?'无法解析全年 JSON 文件':err.message);}finally{unlock();}
 };
 async function batchExport(format){
   if(!active||busy||exporting||!canChange())return;
   api.commit();const original=api.beginTemporary(),dpi=Number($('annual-dpi').value);
   lock();exporting=true;
   const items=[];
   try{
     if(document.fonts?.ready)await document.fonts.ready;
     // Preflight all months before expensive rendering; no partially exported collection.
     for(let i=0;i<12;i++){ensure();api.showTemporary(project.months[i]);if(layoutWarning)throw Error((i+1)+'月：'+layoutWarning);}
     for(let i=0;i<12;i++){
       ensure();progress('正在导出 '+(i+1)+' / 12 个月',i);
       api.showTemporary(project.months[i]);const result=await renderCardCanvas(dpi);
       try{
         if(format==='zip'){
           const blob=await pngWithDpi(await canvasBlob(result.canvas,'image/png'),dpi);
           items.push({name:project.year+'-'+monthLabel(i+1)+'.png',blob});
         }else{
           const ctx=result.canvas.getContext('2d');ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,result.canvas.width,result.canvas.height);
           items.push({blob:await canvasBlob(result.canvas,'image/jpeg',.94),width:result.canvas.width,height:result.canvas.height,inW:result.dimensions.inW,inH:result.dimensions.inH});
         }
       }finally{result.canvas.width=0;result.canvas.height=0;}
     }
     ensure();progress('正在打包全年文件…',12);
     const output=format==='zip'?await buildAnnualZip(items):buildAnnualPdf(items);ensure();
     downloadBlob(output,'CalendarCard-'+project.year+'-'+dpi+'dpi.'+format);message('全年 '+format.toUpperCase()+' 已生成，12 张月历。');
   }catch(err){message(err.message);}finally{
     try{api.endTemporary(original);}finally{exporting=false;updatePreviewMeta();unlock();}
   }
 }
 $('annual-zip').onclick=()=>batchExport('zip');$('annual-pdf').onclick=()=>batchExport('pdf');
 (async()=>{
   await api.ready;
   try{db=await openDraftDB();const draft=await draftTransaction(db,'readonly',s=>s.get(ANNUAL_KEY));if(valid(draft)){project=draft;storage('全年草稿已保存');}message(project?'有可继续编辑的全年项目。':'按当前年份和样式创建全年项目。');}
   catch{message('本机存储不可用，仍可使用 JSON 文件保存。');}
   ready=true;paint();
 })();
}
