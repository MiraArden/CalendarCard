'use strict';
// V2.1 annual collection. The single-card draft remains independent.
const ANNUAL_KEY='annual-v1', ANNUAL_LIMIT=80*1024*1024;
const ANNUAL_LIBRARY_KEY='annual-library-v2', ANNUAL_MAX_PROJECTS=20;
const annualProjectKey=id=>'annual-project:'+id;
function projectTitle(value,fallback){return String(value||'').trim().slice(0,60)||fallback;}
function projectMeta(id,project,name,updated=Date.now()){
 return {id,name:projectTitle(name,project.year+' 年日历'),year:project.year,updated};
}
function validLibrary(x){
 return x?.version===2&&Array.isArray(x.entries)&&x.entries.length<=ANNUAL_MAX_PROJECTS&&
   x.entries.every(e=>typeof e.id==='string'&&/^[a-z0-9-]{1,80}$/.test(e.id)&&typeof e.name==='string'&&e.name.trim()&&e.name.length<=60&&Number.isInteger(e.year)&&e.year>=2026&&e.year<=2035&&Number.isFinite(e.updated))&&
   new Set(x.entries.map(e=>e.id)).size===x.entries.length&&(!x.selected||x.entries.some(e=>e.id===x.selected));
}
function duplicateAnnual(project){return {...project,months:project.months.map((p,i)=>annualMonth(p,project.year,i+1,true))};}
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
// Physical-size print imposition. Coordinates are PDF points (72 per inch), no resizing.
const MM_PT=72/25.4, PRINT_PAPERS={a4:[210,297],'a4-land':[297,210],a3:[297,420],'a3-land':[420,297]};
function planImposition(cards,paper,marginMM=8,gapMM=8){
 const size=PRINT_PAPERS[paper];if(!size)throw Error('不支持的纸张规格');
 const [width,height]=size.map(mm=>mm*MM_PT),margin=marginMM*MM_PT,gap=gapMM*MM_PT,eps=.00001;
 if(!Number.isFinite(margin)||!Number.isFinite(gap)||margin<0||gap<0||margin*2>=Math.min(width,height))throw Error('无效打印边距');
 let sheets=[],items=[],x=margin,top=margin,rowH=0;
 const next=()=>{if(items.length)sheets.push({width,height,items});items=[];x=margin;top=margin;rowH=0;};
 cards.forEach((card,index)=>{
   const w=card.inW*72,h=card.inH*72;
   if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||w>width-2*margin+eps||h>height-2*margin+eps)throw Error((index+1)+'月卡片无法按原尺寸放入纸张，请更换纸张或卡片尺寸。');
   if(x+w>width-margin+eps){top+=rowH+gap;x=margin;rowH=0;}
   if(top+h>height-margin+eps)next();
   items.push({index,x,y:height-top-h,w,h});
   x+=w+gap;rowH=Math.max(rowH,h);
 });
 next();return sheets;
}
function buildImposedPdf(cards,paper,marks=true){
 const sheets=planImposition(cards,paper),enc=new TextEncoder(),parts=[],offsets=[0];let offset=0,id=3;
 const add=v=>{const b=typeof v==='string'?enc.encode(v):v;parts.push(b);offset+=b.size??b.byteLength;};
 const obj=(n,body)=>{offsets[n]=offset;add(n+' 0 obj\n');for(const p of body)add(p);add('\nendobj\n');};
 const ids=sheets.map(s=>{const n=id;id+=2+s.items.length;return n;});
 const f=n=>n.toFixed(5),line=(a,b,c,d)=>[a,b,'m',c,d,'l S'].map(v=>typeof v==='number'?f(v):v).join(' ')+'\n';
 add('%PDF-1.4\n');obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);obj(2,['<< /Type /Pages /Count '+sheets.length+' /Kids ['+ids.map(n=>n+' 0 R').join(' ')+'] >>']);
 sheets.forEach((sheet,i)=>{
   const n=ids[i],resources=sheet.items.map((_,j)=>'/Im'+j+' '+(n+2+j)+' 0 R').join(' ');
   let content='';
   sheet.items.forEach(({index,x,y,w,h},j)=>{
     content+='q\n'+[w,0,0,h,x,y].map(f).join(' ')+' cm\n/Im'+j+' Do\nQ\n';
     if(marks){
       // 1 mm separation, 3 mm mark length; fit in fixed 8 mm margins and gutters.
       const a=MM_PT,b=4*MM_PT;content+='q 0 G 0.35 w\n';
       for(const [cx,cy,dx,dy] of [[x,y,-1,-1],[x+w,y,1,-1],[x,y+h,-1,1],[x+w,y+h,1,1]]){
         content+=line(cx+dx*a,cy,cx+dx*b,cy)+line(cx,cy+dy*a,cx,cy+dy*b);
       }
       content+='Q\n';
     }
     const p=cards[index];
     obj(n+2+j,['<< /Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.blob.size+' >>\nstream\n',p.blob,'\nendstream']);
   });
   obj(n,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+f(sheet.width)+' '+f(sheet.height)+'] /Resources << /XObject << '+resources+' >> >> /Contents '+(n+1)+' 0 R >>']);
   obj(n+1,['<< /Length '+enc.encode(content).length+' >>\nstream\n'+content+'endstream']);
 });
 const start=offset;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
function setupAnnual(){
 const api=workspaceAPI;
 const canChange=()=>{if(uploadPending||(!active&&$('project-open').disabled)){message('照片或项目正在读取，请稍后再操作。');return false;}return true;};
 let project=null,solo=null,db=null,active=false,busy=false,cancelled=false,ready=false,storageSeq=0;
 let library={version:2,entries:[],selected:null};
 // Keep unsaved work in memory if quota/storage fails; durable entries load on demand.
 const unsaved=new Map(),revisions=new Map();
 const message=text=>$('annual-status').textContent=text;
 const storage=text=>$('annual-storage').textContent=text;
 const valid=p=>isAnnual(p,api.validateProject);
 const selectedMeta=()=>library.entries.find(e=>e.id===library.selected);
 const newId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 function librarySnapshot(){return {version:2,entries:library.entries.map(e=>({...e})),selected:library.selected};}
 async function loadSelected(){
   const id=library.selected;if(!id)return null;
   const cached=unsaved.get(id);
   const data=cached?.project||(db&&await draftTransaction(db,'readonly',s=>s.get(annualProjectKey(id))));
   if(!valid(data))throw Error('项目数据不可读取，请从 JSON 备份恢复。');
   return data;
 }
 function persist(){
   const seq=++storageSeq,meta=selectedMeta();
   if(!meta||!project)return Promise.reject(Error('不存在当前项目'));
   const id=meta.id,rev=(revisions.get(id)||0)+1;revisions.set(id,rev);
   meta.updated=Date.now();
   unsaved.set(id,{project,rev});
   if(!db){storage('全年草稿不可用，请保存 JSON 备份。');return Promise.reject(Error('浏览器无法保存全年草稿'));}
   storage('全年草稿保存中…');
   return draftTransaction(db,'readwrite',s=>{
     s.put(project,annualProjectKey(id));
     return s.put(librarySnapshot(),ANNUAL_LIBRARY_KEY);
   }).then(()=>{
     if(unsaved.get(id)?.rev===rev)unsaved.delete(id);
     if(seq===storageSeq)storage('全年草稿已保存');
   }).catch(err=>{if(seq===storageSeq)storage('全年草稿保存失败');throw err;});
 }
 function write(){persist().catch(()=>message('全年草稿保存失败，请保存 JSON 备份。'));}
 function addProject(data,name){
   if(library.entries.length>=ANNUAL_MAX_PROJECTS)throw Error('作品库最多 20 套，请先备份并删除不需要的项目。');
   const id=newId();library.entries.push(projectMeta(id,data,name));library.selected=id;project=data;
   enter();
 }
 function paintLibrary(){
   const select=$('annual-project-select'),meta=selectedMeta();
   // Rebuild only while browsing, not during each slider autosave.
   if(!active){
     select.replaceChildren();
     if(!library.entries.length)select.add(new Option('暂无作品',''));
     [...library.entries].sort((a,b)=>b.updated-a.updated).forEach(e=>select.add(new Option(e.name+' · '+e.year,e.id)));
     select.value=library.selected||'';
     $('annual-project-meta').textContent=meta?new Date(meta.updated).toLocaleString()+' · '+library.entries.length+'/20 套':'0/20 套 · 保存在本浏览器';
   }
   select.disabled=!ready||busy||!meta;
   for(const id of ['annual-resume','annual-clear','annual-rename','annual-duplicate'])$(id).disabled=!ready||busy||!meta;
   $('annual-name').disabled=!ready||busy;
 }
 function updateName(){ $('annual-name').value=selectedMeta()?.name||''; }
 function sink(snapshot){
   if(!active)return Promise.resolve();
   // Save only the month selected by the annual workspace, not the independent single-card draft.
   project.months[project.selected]=annualMonth(snapshot,project.year,project.selected+1,true);
   paint();return persist();
 }
 function paint(){
   $('annual-start').hidden=active;$('annual-active').hidden=!active;
   $('annual-create').disabled=!ready||busy;$('annual-open').disabled=!ready||busy;
   paintLibrary();
   for(const id of ['s-year','s-month','tab-year','project-open'])$(id).disabled=active;
   if(!active){$('annual-months').replaceChildren();return;}
   $('annual-title').textContent=selectedMeta().name+' · '+project.year+' 年 · '+(project.selected+1)+' 月';
   updatePrintPlan();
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
   if(!active||busy||exporting||i===project.selected||!canChange())return;
   api.commit();project.selected=i;api.replace(project.months[i],sink);paint();write();
 }
 function exit(){
   if(!active||busy||exporting||!canChange())return;
   api.commit();active=false;api.replace(solo,null);solo=null;write();project=null;updateName();paint();message('已返回单张卡片；全年项目可继续编辑。');
 }
 $('annual-project-select').onchange=e=>{library.selected=e.target.value||null;project=null;updateName();paint();};
 $('annual-create').onclick=()=>{
   if(exporting||busy||!canChange())return;
   try{addProject(createAnnual(api.capture()),$('annual-name').value);message('已创建独立全年项目。');}
   catch(err){message(err.message);}
 };
 $('annual-resume').onclick=async()=>{
   if(!selectedMeta()||exporting||busy||!canChange())return;
   busy=true;paint();
   try{project=await loadSelected();enter();message('已打开所选项目。');}
   catch(err){message(err.message);}finally{busy=false;paint();}
 };
 $('annual-exit').onclick=exit;
 $('annual-rename').onclick=async()=>{
   const meta=selectedMeta();if(active||busy||!meta)return;
   const name=projectTitle($('annual-name').value,'');if(!name){message('请输入项目名称。');return;}
   const old=meta.name;meta.name=name;
   busy=true;paint();
   try{if(db)await draftTransaction(db,'readwrite',s=>s.put(librarySnapshot(),ANNUAL_LIBRARY_KEY));message('已重命名项目。');}
   catch{meta.name=old;message('项目名称保存失败。');}finally{busy=false;updateName();paint();}
 };
 $('annual-duplicate').onclick=async()=>{
   if(active||busy||exporting||!selectedMeta()||!canChange())return;
   if(library.entries.length>=ANNUAL_MAX_PROJECTS){message('作品库已满，请先备份并删除项目。');return;}
   busy=true;paint();
   try{const name=projectTitle(selectedMeta().name.slice(0,55)+' 副本','副本');const original=await loadSelected();addProject(duplicateAnnual(original),name);message('已复制到独立项目。');}
   catch(err){message(err.message);}finally{busy=false;paint();}
 };
 $('annual-clear').onclick=async()=>{
   const meta=selectedMeta();if(active||busy||!meta||!confirm('删除项目「'+meta.name+'」？不会删除其他项目、单张草稿或已下载的文件。'))return;
   busy=true;paint();
   const next={version:2,entries:library.entries.filter(e=>e.id!==meta.id),selected:null};next.selected=next.entries[0]?.id||null;
   try{
     if(db)await draftTransaction(db,'readwrite',s=>{s.delete(annualProjectKey(meta.id));return s.put(next,ANNUAL_LIBRARY_KEY);});
     library=next;unsaved.delete(meta.id);revisions.delete(meta.id);project=null;storageSeq++;storage('');message('所选全年项目已删除。');
   }catch{message('全年项目删除失败。');}finally{busy=false;updateName();paint();}
 };
 $('annual-sync').onclick=()=>{
   if(!active||busy||exporting||!canChange())return;
   api.commit();
   if(!confirm('将当前版式、字体和配色同步到其余 11 个月？保留各月照片、裁剪、文字、纪念日。'))return;
   const source=project.months[project.selected];
   project.months=project.months.map((p,i)=>i===project.selected?p:synchronizeAnnual(source,p));
   paint();write();message('已同步样式（跨月同步不可用单月撤销）。');
 };
 let returnFocus=null;
 function lock(){
   returnFocus=document.activeElement;
   busy=true;cancelled=false;
   $('annual-progress').hidden=false;$('annual-progress-bar').value=0;
   document.querySelector('.app').inert=true;document.querySelector('.hdr').inert=true;
   $('annual-cancel').disabled=false;$('annual-cancel').focus();
 }
 function unlock(){
   busy=false;$('annual-progress').hidden=true;
   document.querySelector('.app').inert=false;document.querySelector('.hdr').inert=false;paint();
   if(returnFocus?.isConnected&&!returnFocus.disabled&&returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});
   returnFocus=null;
 }
 function progress(text,i){$('annual-progress-text').textContent=text;$('annual-progress-bar').value=i;}
 $('annual-cancel').onclick=()=>{cancelled=true;$('annual-cancel').disabled=true;$('annual-progress-text').textContent='正在取消…';};
 function dialogTab(e){if(e.key!=='Tab')return;const buttons=[...e.currentTarget.querySelectorAll('button:not(:disabled)')];if(!buttons.length){e.preventDefault();return;}const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
 $('annual-progress').addEventListener('keydown',e=>{dialogTab(e);if(e.key==='Escape'){e.preventDefault();if(!$('annual-cancel').disabled)$('annual-cancel').click();}});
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
   try{api.commit();if(!valid(project))throw Error('全年项目含无效设置，请检查月份。');const blob=new Blob([JSON.stringify({format:'CalendarCardAnnual',version:1,name:selectedMeta().name,project})],{type:'application/json'});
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
     ensure();addProject(data.project,typeof data.name==='string'?data.name:data.project.year+' 年日历（导入）');message('已导入为新项目，其他项目未修改。');
   }catch(err){message(err instanceof SyntaxError?'无法解析全年 JSON 文件':err.message);}finally{unlock();}
 };
 function closeOverview(){
   $('annual-overview-dialog').hidden=true;
   $('annual-overview-grid').replaceChildren();
   document.querySelector('.app').inert=false;document.querySelector('.hdr').inert=false;
   $('annual-overview').focus();
 }
 $('annual-overview-close').onclick=closeOverview;
 $('annual-overview-dialog').addEventListener('keydown',e=>{
   dialogTab(e);if(e.key==='Escape'){e.preventDefault();closeOverview();}
 });
 $('annual-overview').onclick=async()=>{
   if(!active||busy||exporting||!canChange())return;
   api.commit();const original=api.beginTemporary();
   lock();exporting=true;
   const previews=[];
   try{
     if(document.fonts?.ready)await document.fonts.ready;
     for(let i=0;i<12;i++){
       ensure();progress('生成 '+(i+1)+' / 12 月预览',i);
       api.showTemporary(project.months[i]);let result;
       try{
         // Target ~260 px on the longest edge, independent of the print size.
         const d=printDimensions(S.size,S.mode),dpi=Math.max(20,Math.round(260/Math.max(d.inW,d.inH)));
         result=await renderCardCanvas(dpi);
         previews.push({src:result.canvas.toDataURL('image/png')});
       }catch(err){previews.push({error:err.message});}
       finally{if(result){result.canvas.width=0;result.canvas.height=0;}}
     }
     ensure();
   }catch(err){message(err.message);}
   finally{try{api.endTemporary(original);}finally{exporting=false;updatePreviewMeta();unlock();}}
   if(cancelled||previews.length!==12)return;
   const grid=$('annual-overview-grid');grid.replaceChildren();
   $('annual-overview-title').textContent=selectedMeta().name+' · 全年成品总览';
   previews.forEach((p,i)=>{
     const b=document.createElement('button');b.type='button';b.className='annual-overview-month';
     if(p.src){const img=document.createElement('img');img.src=p.src;img.alt=(i+1)+'月渲染成品';b.append(img);}
     else{const error=document.createElement('span');error.className='overview-error';error.textContent=p.error;b.append(error);}
     const label=document.createElement('span');label.textContent=monthLabel(i+1)+' 月';b.append(label);
     b.onclick=()=>{closeOverview();switchMonth(i);};grid.append(b);
   });
   document.querySelector('.app').inert=true;document.querySelector('.hdr').inert=true;
   $('annual-overview-dialog').hidden=false;$('annual-overview-close').focus();
 };
 function updatePrintPlan(){
   if(!active||!project)return;
   try{const cards=project.months.map(p=>printDimensions(p.fields['s-size'],p.state.mode));const sheets=planImposition(cards,$('annual-paper').value);$('annual-print-plan').textContent='预计 '+sheets.length+' 张纸 · 原尺寸 · 8 mm 边距及间距';$('annual-print').disabled=false;}
   catch(err){$('annual-print-plan').textContent=err.message;$('annual-print').disabled=true;}
 }
 $('annual-paper').onchange=updatePrintPlan;
 async function batchExport(format){
   if(!active||busy||exporting||!canChange())return;
   api.commit();const paper=$('annual-paper').value,marks=$('annual-crop-marks').checked;
   if(format==='print'){try{planImposition(project.months.map(p=>printDimensions(p.fields['s-size'],p.state.mode)),paper);}catch(err){message(err.message);return;}}
   const original=api.beginTemporary(),dpi=Number($('annual-dpi').value);
   lock();exporting=true;
   const items=[];let retainedBytes=0;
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
       retainedBytes+=items.at(-1).blob.size;
       if(retainedBytes>180*1024*1024)throw Error('批量成品超过180 MiB，请选择较低 DPI 或较小版式。');
     }
     ensure();progress('正在打包全年文件…',12);
     const output=format==='zip'?await buildAnnualZip(items):format==='print'?buildImposedPdf(items,paper,marks):buildAnnualPdf(items);ensure();
     const suffix=format==='print'?'-'+paper+'-print.pdf':'.'+format;
     downloadBlob(output,'CalendarCard-'+project.year+'-'+dpi+'dpi'+suffix);message(format==='print'?'打印拼版 PDF 已生成，按实际大小打印。':'全年 '+format.toUpperCase()+' 已生成，12 张月历。');
   }catch(err){message(err.message);}finally{
     try{api.endTemporary(original);}finally{exporting=false;updatePreviewMeta();unlock();}
   }
 }
 $('annual-zip').onclick=()=>batchExport('zip');$('annual-pdf').onclick=()=>batchExport('pdf');$('annual-print').onclick=()=>batchExport('print');
 (async()=>{
   await api.ready;
   try{
     db=await openDraftDB();
     const saved=await draftTransaction(db,'readonly',s=>s.get(ANNUAL_LIBRARY_KEY));
     if(validLibrary(saved))library=saved;
     else if(saved)throw Error('作品库格式无效');
     else{
       const legacy=await draftTransaction(db,'readonly',s=>s.get(ANNUAL_KEY));
       if(valid(legacy)){
         const id=newId();library={version:2,entries:[projectMeta(id,legacy,legacy.year+' 年日历（旧版迁移）')],selected:id};
         try{await draftTransaction(db,'readwrite',s=>{s.put(legacy,annualProjectKey(id));s.delete(ANNUAL_KEY);return s.put(library,ANNUAL_LIBRARY_KEY);});}
         catch(err){unsaved.set(id,{project:legacy,rev:0});throw err;}
         message('已迁移 V2.0 全年草稿。');
       }
     }
     if(library.entries.length){if(!selectedMeta())library.selected=library.entries[0].id;storage('已读取本机作品库');}
     if(!$('annual-status').textContent.includes('迁移'))message(library.entries.length?'选择作品继续编辑，或新建一套。':'按当前年份和样式创建全年项目。');
   }catch{db?.close();db=null;message('作品库读取或迁移失败，请保留旧稿并使用 JSON 备份。');}
   ready=true;updateName();paint();
 })();
}
