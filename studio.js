'use strict';
// Enhancements layered on the existing editor, retaining original controls and saved presets.
const PRINT_SIZES={
 '4x6':[4,6],'5x7':[5,7],a5:[148/25.4,210/25.4],a4:[210/25.4,297/25.4],
 sq:[6,6],'land-4x6':[6,4],'land-5x7':[7,5],'land-a5':[210/25.4,148/25.4],'land-a4':[297/25.4,210/25.4]
};
const $=id=>document.getElementById(id);
const px=(n)=>n+'px';
function printDimensions(size,mode,dpi=300){
 const [inW,inH]=PRINT_SIZES[size]||PRINT_SIZES['4x6'];
 const w=mode==='year'?840:inW>inH?600:400;
 return {w,h:w*inH/inW,inW,inH,pixelW:Math.round(inW*dpi),pixelH:Math.round(inH*dpi)};
}
function orientedSize(size,mode){
 if(size==='sq'||mode==='year')return size;
 const base=size.replace(/^land-/,'');
 return mode==='left'?'land-'+base:base;
}
function escapeHtml(value){
 return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
let lastMonthSize='4x6',yearCardSize='land-a4',layoutWarning='',exporting=false;
const legacyMode=setMode;
setMode=function(mode){
 if(S.mode==='year')yearCardSize=S.size;
 else lastMonthSize=S.size;
 $('s-size').value=mode==='year'?yearCardSize:orientedSize(lastMonthSize,mode);
 legacyMode(mode);
 $('size-fg').style.display='';
};
const legacyRender=render;
render=function(){
 // Keep both existing orientations usable with either month layout.
 const size=$('s-size').value||'4x6';
 const d=printDimensions(size,S.mode);
 const p=Number($('r-pad').value),innerW=d.w-2*p,innerH=d.h-2*p;
 SIZES[size]={w:innerW,imgH:Math.max(40,innerH*.46),cardH:innerH,calP:Math.round(Math.min(24,innerW*.05)),imgW:$('ratio-auto').checked?48:Number($('r-img-ratio').value),mode:'landscape'};
 legacyRender();
 const card=$('card'),layout=card.querySelector('.mode-'+S.mode);
 card.style.width=px(d.w);card.style.height=px(d.h);
 card.style.transform='none';
 layout.style.height=px(innerH);
 layout.style.width=px(innerW);
 if(S.mode==='year'){
   const banner=layout.firstElementChild;
   banner.classList.add('ci');
   banner.style.flexShrink='0';
   const rest=[...layout.children].slice(1).reduce((sum,el)=>sum+el.offsetHeight,0);
   banner.style.height=px(Math.max(60,Math.min(S.yrImgH,innerH-rest)));
   const grid=layout.querySelector('.months-grid');grid.style.flex='1';grid.style.minHeight='min-content';
 }else if(S.mode==='top'){
   const cal=layout.querySelector('.cal-body'),image=layout.querySelector('.ci');
   const available=Math.max(60,innerH-cal.offsetHeight);
   const target=S.ratioAuto?available:Math.min(available,Math.max(60,innerH*S.imageRatio/100));
   image.style.height=px(target);
   // Keep the calendar at its natural minimum; use spare space for balanced margins.
   if(!S.ratioAuto&&innerH-target>=cal.offsetHeight){
     cal.style.height=px(innerH-target);
     cal.style.display='flex';cal.style.flexDirection='column';cal.style.justifyContent='center';
   }
 }else{
   const cal=layout.querySelector('.cal-body');
   cal.style.minWidth='0';cal.style.overflow='visible';
   if(cal.scrollHeight>cal.clientHeight+2)cal.style.justifyContent='flex-start';
 }
 const ratioWrap=$('image-ratio-wrap');
 ratioWrap.hidden=S.mode==='year';
 $('r-img-ratio').disabled=S.ratioAuto;
 if(S.mode!=='year'){
   const image=layout.querySelector('.ci');
   const actual=Math.round(100*(S.mode==='top'?image.offsetHeight/innerH:image.offsetWidth/innerW));
   $('v-img-ratio').textContent=actual+'%';
   $('ratio-hint').textContent=!S.ratioAuto&&actual!==S.imageRatio?'已按日历所需空间调整（设定 '+S.imageRatio+'%）':'占卡片内'+(S.mode==='top'?'高度':'宽度')+'，不含边框留白。';
 }
 updateGradientPreview(card);
 checkLayout();
 fitPreview();
 updatePreviewMeta();
};
function checkLayout(){
 const card=$('card'),layout=card.querySelector('.mode-'+S.mode),image=layout.querySelector('.ci'),cal=layout.querySelector('.cal-body');
 layoutWarning='';
 const innerH=card.offsetHeight-2*S.cardPad;
 if(image&&(image.offsetHeight<60||image.offsetWidth<60))layoutWarning='图片区域过小，请减少留白或缩小字号。';
 if(S.mode==='year'){
   const used=[...layout.children].reduce((sum,el)=>sum+el.offsetHeight,0);
   if(used>innerH+2)layoutWarning='年历内容超出成品，请缩小字号或选择竖版尺寸。';
 }else if(S.mode==='top'){
   if(image.offsetHeight+cal.offsetHeight>innerH+2||cal.scrollWidth>cal.clientWidth+2||cal.scrollHeight>cal.clientHeight+2)layoutWarning='日历内容超出成品，请缩小字号或减少留白。';
 }else if(cal.scrollHeight>cal.clientHeight+2||cal.scrollWidth>cal.clientWidth+2){
   layoutWarning='日历内容超出成品，请缩小字号或更换尺寸。';
 }
}
function fitPreview(){
 const preview=$('preview-area'),stage=$('preview-stage'),card=$('card');
 const w=card.offsetWidth,h=card.offsetHeight;if(!w||!h)return;
 const pad=innerWidth<=760?28:48;
 const scale=Math.max(.1,Math.min(1,(preview.clientWidth-pad)/w,(preview.clientHeight-pad-78)/h));
 stage.style.width=px(w*scale);stage.style.height=px(h*scale);card.style.transform='scale('+scale+')';
}
function updatePreviewMeta(){
 const dpi=Number($('s-scale').value)||300,d=printDimensions(S.size,S.mode,dpi);
 const meta=$('preview-meta');
 meta.textContent=layoutWarning|| (d.inW*25.4).toFixed(1)+' × '+(d.inH*25.4).toFixed(1)+' mm · '+d.pixelW+' × '+d.pixelH+' px · '+dpi+' DPI';
 meta.classList.toggle('warn',!!layoutWarning);
 for(const id of ['export-btn','export-top'])$(id).disabled=exporting||!!layoutWarning;
}
// Lookup table avoids eight bitwise rounds per byte during large PNG/ZIP exports.
const CRC_TABLE=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0;
});
function crc32(bytes){
 let crc=0xffffffff;
 for(const b of bytes)crc=(crc>>>8)^CRC_TABLE[(crc^b)&255];
 return (crc^0xffffffff)>>>0;
}
async function pngWithDpi(blob,dpi){
 const source=new Uint8Array(await blob.arrayBuffer()),ppm=Math.round(dpi/.0254);
 const signature=[137,80,78,71,13,10,26,10];
 if(!signature.every((byte,i)=>source[i]===byte))throw Error('无效 PNG 签名');
 if(!Number.isInteger(ppm)||ppm<=0||ppm>0xffffffff)throw Error('无效 DPI');
 const chunk=new Uint8Array(21),v=new DataView(chunk.buffer);
 v.setUint32(0,9);chunk.set([112,72,89,115],4);v.setUint32(8,ppm);v.setUint32(12,ppm);chunk[16]=1;v.setUint32(17,crc32(chunk.subarray(4,17)));
 const result=[source.slice(0,8)];let pos=8,hasHeader=false,hasEnd=false;
 while(pos+12<=source.length){
   const len=new DataView(source.buffer,pos,4).getUint32(0),end=pos+len+12;
   if(end>source.length)throw Error('PNG 数据不完整');
   const type=String.fromCharCode(...source.subarray(pos+4,pos+8));
   if(!hasHeader&&(type!=='IHDR'||len!==13))throw Error('PNG 缺失有效 IHDR');
   if(type==='IHDR'){if(hasHeader)throw Error('PNG 存在重复 IHDR');hasHeader=true;}
   if(type!=='pHYs')result.push(source.subarray(pos,end));
   if(type==='IHDR')result.push(chunk);
   pos=end;
   if(type==='IEND'){if(len!==0)throw Error('无效 PNG IEND');hasEnd=true;break;}
 }
 if(!hasHeader||!hasEnd||pos!==source.length)throw Error('PNG 数据不完整');
 return new Blob(result,{type:'image/png'});
}
function coverCrop(w,h,imgW,imgH,zoom,ix,iy){
 const ratio=Math.max(w/imgW,h/imgH)*zoom/100;
 const width=imgW*ratio,height=imgH*ratio;
 return {x:(w-width)/2+w*ix/100,y:(h-height)/2+h*iy/100,width,height};
}
// Snapshot the date, print size, photo data and adjustments before asynchronous export.
function captureExportSettings(state,dpi){
 return Object.freeze(Object.fromEntries([...['mode','year','month','size','useUpload','uploadedImg','galleryKey','zm','ix','iy','br','ct','st'].map(key=>[key,state[key]]),['dpi',dpi]]));
}
function exportFileName(settings){
 const suffix=settings.mode==='year'?settings.year+'年历':settings.year+'年'+settings.month+'月';
 return '日历卡片_'+suffix+'_'+settings.dpi+'dpi.png';
}
// CSS angle 0deg points up; the endpoints span the projection of the whole rectangle.
function gradientGeometry(preset,w,h){
 if(preset.kind==='linear'){
   const angle=preset.angle*Math.PI/180,dx=Math.sin(angle),dy=-Math.cos(angle);
   const length=Math.abs(w*dx)+Math.abs(h*dy);
   return {x0:w/2-dx*length/2,y0:h/2-dy*length/2,x1:w/2+dx*length/2,y1:h/2+dy*length/2};
 }
 if(preset.kind==='radial'){
   const cx=w*preset.center[0],cy=h*preset.center[1];
   // CSS ellipse farthest-corner: expand the farthest-side ellipse to its farthest corner.
   return {cx,cy,rx:Math.max(cx,w-cx)*Math.SQRT2,ry:Math.max(cy,h-cy)*Math.SQRT2};
 }
 throw Error('未知渐变类型');
}
function createGradientCanvas(preset,w,h){
 if(!preset)throw Error('找不到渐变背景');
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),g=gradientGeometry(preset,w,h);
 let gradient;
 if(preset.kind==='linear'){
   gradient=ctx.createLinearGradient(g.x0,g.y0,g.x1,g.y1);
   preset.stops.forEach(([offset,color])=>gradient.addColorStop(offset,color));
   ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 }else{
   // Draw in unit-radius space, then transform the circle into an ellipse.
   ctx.save();ctx.translate(g.cx,g.cy);ctx.scale(g.rx,g.ry);
   gradient=ctx.createRadialGradient(0,0,0,0,0,1);
   preset.stops.forEach(([offset,color])=>gradient.addColorStop(offset,color));
   ctx.fillStyle=gradient;ctx.fillRect(-g.cx/g.rx,-g.cy/g.ry,w/g.rx,h/g.ry);
   ctx.restore();
 }
 return canvas;
}
let previewGradientCache={key:'',url:''};
function updateGradientPreview(card){
 if(S.useUpload&&S.uploadedImg)return;
 const preset=GALLERY_PRESETS[S.galleryKey];
 for(const inner of card.querySelectorAll('.ci-inner')){
   const w=inner.clientWidth,h=inner.clientHeight;if(!w||!h)continue;
   const key=S.galleryKey+':'+w+'x'+h;
   if(previewGradientCache.key!==key){
     const canvas=createGradientCanvas(preset,w,h);
     previewGradientCache={key,url:canvas.toDataURL('image/png')};
     canvas.width=0;canvas.height=0;
   }
   inner.style.backgroundImage='url('+previewGradientCache.url+')';
   inner.style.backgroundSize='100% 100%';inner.style.backgroundPosition='center';
   inner.style.backgroundRepeat='no-repeat';
 }
}
function backgroundFilter(settings){
 return 'brightness('+settings.br+'%) contrast('+settings.ct+'%) saturate('+settings.st+'%)';
}
// Rasterize every source, including gradients: html2canvas cannot faithfully apply CSS filters.
async function flattenBackground(copy,scale,settings){
 const uploaded=settings.useUpload&&settings.uploadedImg;
 let photo;
 if(uploaded){
   photo=new Image();
   await new Promise((resolve,reject)=>{photo.onload=resolve;photo.onerror=()=>reject(Error('照片无法读取'));photo.src=settings.uploadedImg;});
 }
 for(const inner of copy.querySelectorAll('.ci-inner')){
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(inner.clientWidth*scale));
   canvas.height=Math.max(1,Math.round(inner.clientHeight*scale));
   const context=canvas.getContext('2d');
   if(!('filter' in context)&&(settings.br!==100||settings.ct!==100||settings.st!==100)){
     throw Error('当前浏览器不支持图片滤镜导出，请重置滤镜或使用支持 Canvas 滤镜的浏览器');
   }
   const source=photo||createGradientCanvas(GALLERY_PRESETS[settings.galleryKey],canvas.width,canvas.height);
   const crop=coverCrop(canvas.width,canvas.height,uploaded?source.naturalWidth:source.width,uploaded?source.naturalHeight:source.height,settings.zm,settings.ix,settings.iy);
   context.filter=backgroundFilter(settings);
   context.drawImage(source,crop.x,crop.y,crop.width,crop.height);
   inner.style.backgroundImage='url('+canvas.toDataURL('image/png')+')';
   inner.style.backgroundSize='100% 100%';inner.style.backgroundPosition='center';
   inner.style.backgroundRepeat='no-repeat';
   inner.style.filter='none';inner.style.transform='none';
   if(!uploaded){source.width=0;source.height=0;}
   canvas.width=0;canvas.height=0;
 }
}
// Rasterize a frozen card into exact requested pixels; shared by single and batch export.
async function renderCardCanvas(dpi){
 if(typeof html2canvas!=='function')throw Error('导出组件未加载，请刷新。');
 render();if(layoutWarning)throw Error(layoutWarning);
 const settings=captureExportSettings(S,dpi),d=printDimensions(settings.size,settings.mode,dpi);
 const host=document.createElement('div');host.style.cssText='position:fixed;left:0;top:0;z-index:-100;pointer-events:none;';
 const copy=$('card').cloneNode(true);copy.id='export-card';copy.style.transform='none';copy.style.boxShadow='none';copy.style.position='relative';copy.style.backgroundColor=getComputedStyle($('card')).backgroundColor;host.append(copy);document.body.append(host);
 let canvas;
 try{
   await flattenBackground(copy,d.pixelW/d.w,settings);
   canvas=await html2canvas(copy,{scale:d.pixelW/d.w,width:d.w,height:d.h,useCORS:true,allowTaint:false,backgroundColor:null,logging:false});
   const exact=document.createElement('canvas');exact.width=d.pixelW;exact.height=d.pixelH;exact.getContext('2d').drawImage(canvas,0,0,exact.width,exact.height);
   return {canvas:exact,settings,dimensions:d};
 }finally{host.remove();if(canvas){canvas.width=0;canvas.height=0;}}
}
function canvasBlob(canvas,mime,quality){
 return new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('图片生成失败')),mime,quality));
}
function downloadBlob(blob,name){
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.download=name;link.href=url;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
doExport=async function(){
 if(exporting)return;
 render();if(layoutWarning)return;
 exporting=true;
 const buttons=[$('export-btn'),$('export-top')];
 buttons.forEach(b=>{b.disabled=true;b.textContent='生成中…';});
 let result;
 try{
   if(document.fonts?.ready)await document.fonts.ready;
   const dpi=Number($('s-scale').value)||300;
   result=await renderCardCanvas(dpi);
   const blob=await canvasBlob(result.canvas,'image/png');
   downloadBlob(await pngWithDpi(blob,dpi),exportFileName(result.settings));
 }catch(err){console.error(err);alert('导出时遇到问题：'+err.message);}
 finally{if(result){result.canvas.width=0;result.canvas.height=0;}exporting=false;buttons[0].textContent='导出高清图片';buttons[1].textContent='导出 PNG';updatePreviewMeta();}
};
const BUILTIN_STYLES=[
 {name:'经典书页',ink:'#312d25',accent:'#ad905c',bg:'#fffdfa',font:"'Playfair Display',serif"},
 {name:'现代极简',ink:'#202124',accent:'#677a8f',bg:'#f8f9fa',font:"'Inter',sans-serif"},
 {name:'东方墨色',ink:'#263c30',accent:'#a36b45',bg:'#f4efe4',font:"'Noto Serif SC',serif"},
 {name:'海盐蓝调',ink:'#1f3b4c',accent:'#426c87',bg:'#eef5f7',font:"'Montserrat',sans-serif"},
 {name:'复古胶片',ink:'#4c3528',accent:'#9b5739',bg:'#f5ead7',font:"'Cormorant Garamond',serif"},
 {name:'植物图鉴',ink:'#233d31',accent:'#52734e',bg:'#f0f3e8',font:"'Noto Serif SC',serif"}
];
function applyBuiltin(i){
 const p=BUILTIN_STYLES[i];
 for(const [id,val] of Object.entries({'c-text':p.ink,'c-accent':p.accent,'c-hyr':p.accent,'c-bg':p.bg,'s-font':p.font,'s-day-font':''}))$(id).value=val;
 render();
}
function setupEditor(){
 document.querySelectorAll('.sidebar>.sec').forEach((section,i)=>{
   const title=section.querySelector('.sec-title');if(!title)return;
   const details=document.createElement('details');details.className=section.className;details.id=section.id;details.style.cssText=section.style.cssText;
   details.open=[0,1,2,3,5].includes(i);
   const summary=document.createElement('summary');summary.textContent=title.textContent;details.append(summary);
   [...section.childNodes].filter(n=>n!==title).forEach(n=>details.append(n));section.replaceWith(details);
 });
 $('gallery').innerHTML=Object.entries(GALLERY_PRESETS).map(([key,p])=>'<button class="gitem'+(key===S.galleryKey?' on':'')+'" aria-label="'+p.name+'" title="'+p.name+'" onclick="selectGallery(\''+key+'\')" style="background:'+p.bg+'"></button>').join('');
 $('template-grid').innerHTML=BUILTIN_STYLES.map((p,i)=>'<button class="template" onclick="applyBuiltin('+i+')"><span class="template-sample"><i style="background:'+p.accent+'"></i><b style="font-family:'+p.font+';background:'+p.bg+';color:'+p.ink+'">JAN.</b></span>'+p.name+'</button>').join('');
 const card=$('card');let drag=null;
 function updateImage(k,value){const el=$('r-'+k);el.value=Math.max(Number(el.min),Math.min(Number(el.max),Math.round(value)));onSlider(k);}
 card.addEventListener('pointerdown',e=>{
   const image=e.target.closest('.ci');if(!image||e.button!==0)return;
   const r=image.getBoundingClientRect();drag={image,x:e.clientX,y:e.clientY,ix:S.ix,iy:S.iy,w:r.width,h:r.height};
   image.classList.add('dragging');card.setPointerCapture(e.pointerId);e.preventDefault();
 });
 card.addEventListener('pointermove',e=>{
   if(!drag)return;
   updateImage('ix',drag.ix+(e.clientX-drag.x)/drag.w*100);updateImage('iy',drag.iy+(e.clientY-drag.y)/drag.h*100);
 });
 const end=()=>{drag?.image.classList.remove('dragging');drag=null;};
 card.addEventListener('pointerup',end);card.addEventListener('pointercancel',end);card.addEventListener('lostpointercapture',end);
 card.addEventListener('wheel',e=>{if(!e.target.closest('.ci'))return;e.preventDefault();updateImage('zm',S.zm-(e.deltaY>0?5:-5));},{passive:false});
 new ResizeObserver(fitPreview).observe($('preview-area'));
 document.fonts?.ready.then(()=>render());
}
