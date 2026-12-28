'use strict';
// Style-only portable templates. Whitelist fields; never serialize user content.
const TEMPLATE_KEY='calendarcard-style-templates-v1', TEMPLATE_MAX=30, TEMPLATE_LIMIT=64*1024;
const TEMPLATE_FIELDS=['s-size','ratio-auto','r-img-ratio','r-pad','c-pad','csh-rounded','csh-sharp','cs-min','cs-grid','s-hdr-layout','hdr-yr-show','s-hyr-font','r-hyr-sz','c-hyr','ann-hol','ann-lun','ann-none','s-font','r-ms','s-day-font','s-day-weight','r-ds','c-text','c-accent','c-bg','s-yr-font','r-ys','c-yr','yr-outline','r-yr-imgh','s-yr-month-layout','ov-on','ova-img','ova-cal','ovd-h','ovd-v','ov-font','ov-sz','ov-col'];
const TEMPLATE_STATE=['align','yearPos','ovImgPos'];
function templateName(value){return typeof value==='string'?value.trim().slice(0,40):'';}
function makeTemplate(snapshot,name){
 return {format:'CalendarCardStyle',version:1,name:templateName(name),fields:Object.fromEntries(TEMPLATE_FIELDS.map(k=>[k,snapshot.fields[k]])),state:Object.fromEntries(TEMPLATE_STATE.map(k=>[k,snapshot.state[k]]))};
}
function exactKeys(value,keys){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));}
function mergeTemplate(template,snapshot,validate){
 if(!exactKeys(template,['format','version','name','fields','state'])||template.format!=='CalendarCardStyle'||template.version!==1||!templateName(template.name)||template.name.length>40||!exactKeys(template.fields,TEMPLATE_FIELDS)||!exactKeys(template.state,TEMPLATE_STATE))throw Error('无效或不兼容的样式模板');
 const next={...snapshot,fields:{...snapshot.fields,...template.fields},state:{...snapshot.state,...template.state}};
 if(!validate(next))throw Error('模板包含无效样式参数');
 // Preserve the active mode (especially an annual month), with mode-consistent dimensions.
 next.fields['s-size']=orientedSize(next.fields['s-size'],next.state.mode);
 if(!validate(next))throw Error('模板尺寸无效');
 return next;
}
function uniqueTemplateName(name,items){
 const base=templateName(name);if(!base)throw Error('请输入模板名称');
 let next=base,n=2;while(items.some(t=>t.name===next)){const suffix=' ('+(n++)+')';next=base.slice(0,40-suffix.length)+suffix;}return next;
}
function setupTemplates(){
 const api=workspaceAPI, status=t=>$('portable-status').textContent=t;
 let templates=[];
 function read(){
   try{const value=JSON.parse(localStorage.getItem(TEMPLATE_KEY)||'[]');if(!Array.isArray(value)||value.length>TEMPLATE_MAX)throw Error();
     templates=value.filter(t=>{try{mergeTemplate(t,api.capture(),api.validateProject);return true;}catch{return false;}});
     if(templates.length!==value.length){status('部分旧模板无效；可导出合法模板，但不会覆盖旧数据。');return false;}
   }catch{status('模板库读取失败；不会自动覆盖原数据。');return false;}return true;
 }
 let readable=false;
 function save(next){
   if(!readable)throw Error('模板库不可读取，请先备份浏览器数据');
   try{localStorage.setItem(TEMPLATE_KEY,JSON.stringify(next));}catch{throw Error('模板保存失败，请检查浏览器存储');}
   templates=next;paint();
 }
 function add(template){
   if(templates.length>=TEMPLATE_MAX)throw Error('模板库最多 30 套，请先导出并删除不需要的模板');
   mergeTemplate(template,api.capture(),api.validateProject);
   const item={...template,name:uniqueTemplateName(template.name,templates)};
   save([...templates,item]);status('已保存独立模板「'+item.name+'」。');
 }
 function exportOne(item){
   const filename=item.name.replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,40)||'style';
   downloadBlob(new Blob([JSON.stringify(item,null,2)],{type:'application/json'}),'CalendarCard-'+filename+'.style.json');status('已导出样式，不含照片、文字或纪念日。');
 }
 function paint(){
   const list=$('portable-list');list.replaceChildren();
   $('portable-count').textContent=templates.length+'/30 套';
   for(const [i,item] of templates.entries()){
     const card=document.createElement('div');card.className='portable-card';
     const head=document.createElement('div');head.className='portable-head';
     const palette=document.createElement('span');palette.className='portable-swatches';
     for(const key of ['c-bg','c-text','c-accent']){const c=document.createElement('span');c.style.backgroundColor=item.fields[key];palette.append(c);}
     const name=document.createElement('strong');name.className='preset-name';name.textContent=item.name;name.title=item.name;head.append(palette,name);card.append(head);
     const actions=document.createElement('div');actions.className='portable-actions';
     const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='pact-btn';b.textContent=label;b.onclick=()=>{try{fn();}catch(e){status(e.message);}};actions.append(b);};
     button('应用',()=>{if(exporting||uploadPending)throw Error('当前正在处理文件，请稍后重试');api.applySnapshot(mergeTemplate(item,api.capture(),api.validateProject));status('已应用模板，可撤销；照片及个人内容不变。');});
     button('导出',()=>exportOne(item));
     button('重命名',()=>{const v=prompt('模板名称',item.name);if(v===null)return;const label=uniqueTemplateName(v,templates.filter((_,n)=>n!==i));save(templates.map((t,n)=>n===i?{...t,name:label}:t));status('模板已重命名。');});
     button('删除',()=>{if(confirm('删除模板「'+item.name+'」？不会删除作品。')){save(templates.filter((_,n)=>n!==i));status('模板已删除。');}});
     card.append(actions);list.append(card);
   }
 }
 $('portable-save').onclick=()=>{try{api.commit();add(makeTemplate(api.capture(),$('portable-name').value));$('portable-name').value='';}catch(e){status(e.message);}};
 $('portable-open').onclick=()=>$('portable-file').click();
 $('portable-file').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   try{if(file.size>TEMPLATE_LIMIT)throw Error('模板文件超过 64 KiB');const data=JSON.parse(await file.text());add(data);}
   catch(err){status(err instanceof SyntaxError?'模板 JSON 解析失败':err.message);}
 };
 (async()=>{await api.ready;readable=read();paint();$('portable-save').disabled=!readable;$('portable-open').disabled=!readable;})();
}
