'use strict';
// V1.3: deterministic local photo palettes and personal calendar dates.
const EVENT_LIMIT=100;
function dateKey(y,m,d){return [y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');}
function validEvent(e){
 if(!e||typeof e.date!=='string'||typeof e.label!=='string'||typeof e.repeat!=='boolean')return false;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!e.label.trim()||[...e.label].length>12)return false;
 const [y,m,d]=e.date.split('-').map(Number);
 return y>=2026&&y<=2035&&m>=1&&m<=12&&d>=1&&d<=new Date(y,m,0).getDate();
}
function eventIdentity(e){return e.repeat?'annual:'+e.date.slice(5):'date:'+e.date;}
function validateEvents(events){
 if(!Array.isArray(events)||events.length>EVENT_LIMIT||!events.every(validEvent))return false;
 return new Set(events.map(eventIdentity)).size===events.length;
}
function eventForDate(events,y,m,d){
 const key=dateKey(y,m,d);
 return events.find(e=>!e.repeat&&e.date===key)||events.find(e=>e.repeat&&e.date.slice(5)===key.slice(5));
}
function eventMark(event,mini,color){
 const label=escapeHtml(event.label);
 return mini?`<span class="event-dot" style="background:${color};border:1px solid #444" title="${label}"></span>`:
  `<span class="event-tag" style="color:${color}" title="${label}">${label}</span>`;
}
function hexColor(rgb){return '#'+rgb.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');}
function mixColor(a,b,t){return a.map((v,i)=>v*(1-t)+b[i]*t);}
function relativeLuminance(rgb){
 const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
 return .2126*linear(rgb[0])+.7152*linear(rgb[1])+.0722*linear(rgb[2]);
}
function contrastRatio(a,b){
 const x=relativeLuminance(a),y=relativeLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
function darkenForContrast(rgb,bg,min=4.5){
 let color=rgb;
 // Leave margin for 8-bit rounding.
 for(let i=0;i<24&&contrastRatio(color,bg)<min+.05;i++)color=mixColor(color,[0,0,0],.13);
 return color;
}
function recommendPalettes(rgba){
 const bins=new Map();
 for(let i=0;i<rgba.length;i+=4){
   if(rgba[i+3]<128)continue;
   const rgb=[rgba[i],rgba[i+1],rgba[i+2]],key=rgb.map(v=>v>>5).join(',');
   const bin=bins.get(key)||{n:0,sum:[0,0,0]};bin.n++;
   rgb.forEach((v,j)=>bin.sum[j]+=v);bins.set(key,bin);
 }
 const ranked=[...bins.values()].map(b=>({n:b.n,rgb:b.sum.map(v=>v/b.n)}))
   .sort((a,b)=>b.n-a.n);
 if(!ranked.length)throw Error('图片没有可取色的像素');
 const spread=rgb=>Math.max(...rgb)-Math.min(...rgb);
 const base=ranked[0].rgb;
 const accent=ranked.find(b=>spread(b.rgb)>=35&&b.n>=ranked[0].n*.12)?.rgb||base;
 const other=ranked.find(b=>Math.hypot(...b.rgb.map((v,i)=>v-accent[i]))>65)?.rgb||base;
 const variants=[
   ['柔和浅色',base,accent,.91],
   ['复古暖调',mixColor(other,[194,147,96],.24),mixColor(accent,[153,88,53],.18),.82],
   ['清透简洁',other,accent,.97]
 ];
 return variants.map(([name,tone,emphasis,light])=>{
   const bg=mixColor(tone,[255,255,255],light);
   return {name,bg:hexColor(bg),ink:hexColor(darkenForContrast(mixColor(tone,[0,0,0],.65),bg)),
     accent:hexColor(darkenForContrast(emphasis,bg))};
 });
}
function currentImageSource(){return S.useUpload?S.uploadedImg:S.galleryKey;}
async function sampleSource(source,uploaded){
 let image;
 if(uploaded){
   image=new Image();
   await new Promise((ok,no)=>{image.onload=ok;image.onerror=()=>no(Error('照片无法读取'));image.src=source;});
 }else image=createGradientCanvas(GALLERY_PRESETS[source],64,64);
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
 const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,64,64);
 return ctx.getImageData(0,0,64,64).data;
}
let editingEventKey=null;
function resetEventEditor(){
 editingEventKey=null;
 $('event-label').value='';$('event-repeat').checked=false;
 $('event-add').textContent='添加纪念日';$('event-cancel').hidden=true;
}
function syncEventList(){
 const list=$('event-list');list.replaceChildren();
 for(const event of S.events){
   const row=document.createElement('div');row.className='event-item';
   const label=document.createElement('span');label.textContent=event.date+(event.repeat?' · 每年':'')+'  '+event.label;
   const edit=document.createElement('button');edit.type='button';edit.textContent='编辑';
   edit.onclick=()=>{editingEventKey=eventIdentity(event);$('event-add').textContent='保存修改';$('event-cancel').hidden=false;$('event-date').value=event.date;$('event-label').value=event.label;$('event-repeat').checked=event.repeat;$('event-label').focus();};
   const remove=document.createElement('button');remove.type='button';remove.textContent='删除';
   remove.onclick=()=>{if(editingEventKey===eventIdentity(event))resetEventEditor();S.events=S.events.filter(e=>eventIdentity(e)!==eventIdentity(event));syncEventList();render();};
   row.append(label,edit,remove);list.append(row);
 }
 if(!S.events.length)list.textContent='暂无纪念日';
}
function setupDesign(){
 $('event-date').value=dateKey(S.year,S.month,1);
 $('event-cancel').onclick=resetEventEditor;
 $('event-add').onclick=()=>{
   const event={date:$('event-date').value,label:$('event-label').value.trim(),repeat:$('event-repeat').checked};
   if(!validEvent(event)){$('event-status').textContent='请输入 2026–2035 年有效日期和 1–12 字名称。';return;}
   const rest=S.events.filter(e=>eventIdentity(e)!==eventIdentity(event)&&eventIdentity(e)!==editingEventKey);
   if(rest.length>=EVENT_LIMIT){$('event-status').textContent='最多添加 100 个纪念日。';return;}
   S.events=[...rest,event].sort((a,b)=>a.date.localeCompare(b.date));
   $('event-status').textContent='纪念日已保存';resetEventEditor();syncEventList();render();
 };
 syncEventList();
 $('extract-palette').onclick=async()=>{
   const button=$('extract-palette'),source=currentImageSource(),uploaded=S.useUpload;
   button.disabled=true;$('palette-status').textContent='正在本地取色…';$('palette-options').replaceChildren();
   try{
     const palettes=recommendPalettes(await sampleSource(source,uploaded));
     if(source!==currentImageSource()||uploaded!==S.useUpload)throw Error('图片已更换，请重新取色');
     for(const palette of palettes){
       const choice=document.createElement('button');choice.className='palette-choice';choice.type='button';
       choice.setAttribute('aria-label','应用'+palette.name+'配色');
       for(const color of [palette.bg,palette.ink,palette.accent]){
         const swatch=document.createElement('span');swatch.className='palette-swatch';swatch.style.backgroundColor=color;swatch.title=color;choice.append(swatch);
       }
       choice.append(document.createTextNode(palette.name));
       choice.onclick=()=>{
         if(source!==currentImageSource()||uploaded!==S.useUpload){$('palette-status').textContent='图片已更换，请重新取色';return;}
         for(const [id,value] of Object.entries({'c-bg':palette.bg,'c-text':palette.ink,'c-accent':palette.accent,'c-hyr':palette.accent,'c-yr':palette.ink}))$(id).value=value;
         render();$('palette-status').textContent='已应用'+palette.name;
       };
       $('palette-options').append(choice);
     }
     $('palette-status').textContent='根据原始图片取色，点击方案应用。';
   }catch(err){$('palette-status').textContent=err.message;}
   finally{button.disabled=false;}
 };
}
