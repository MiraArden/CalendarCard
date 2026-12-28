'use strict';
const WALL_KEY='calendarcard-wallpaper-v1';
const WALL_SIZES={classic:[1080,1920],modern:[1170,2532],tall:[1440,3200]};
const WALL_THEMES={dawn:['#bf8e83','#ead0b2','#54415a'],forest:['#52736a','#b2c3a2','#243a39'],ocean:['#324a6c','#a5c8ce','#34435d'],night:['#171b38','#4d507a','#151b32']};
function wallMonth(year,month,week){
 const days=new Date(Date.UTC(year,month,0)).getUTCDate(),start=(new Date(Date.UTC(year,month-1,1)).getUTCDay()-week+7)%7;
 return Array.from({length:42},(_,i)=>i>=start&&i<start+days?i-start+1:null);
}
function wallCrop(iw,ih,w,h,zoom,x,y){
 const s=Math.max(w/iw,h/ih)*zoom/100,sw=w/s,sh=h/s;
 return [(iw-sw)*x/100,(ih-sh)*y/100,sw,sh];
}
function validWall(p){
 return p&&p.version===1&&Object.hasOwn(WALL_SIZES,p.size)&&Object.hasOwn(WALL_THEMES,p.theme)&&Number.isInteger(p.year)&&p.year>=2000&&p.year<=2099&&Number.isInteger(p.month)&&p.month>=1&&p.month<=12&&['light','dark'].includes(p.panel)&&[0,1].includes(p.week)&&typeof p.note==='string'&&p.note.length<=36&&Number.isFinite(p.zoom)&&p.zoom>=100&&p.zoom<=250&&[p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100);
}
function renderWallpaper(canvas,p,photo,width){
 const [W,H]=WALL_SIZES[p.size],w=600,h=600*H/W;canvas.width=width;canvas.height=Math.round(width*H/W);const ctx=canvas.getContext('2d');ctx.scale(canvas.width/w,canvas.height/h);
 if(photo){const sw=photo.naturalWidth||photo.width,sh=photo.naturalHeight||photo.height;ctx.drawImage(photo,...wallCrop(sw,sh,w,h,p.zoom,p.x,p.y),0,0,w,h);}
 else{
   const colors=WALL_THEMES[p.theme],grad=ctx.createLinearGradient(0,0,w,h);colors.forEach((c,i)=>grad.addColorStop(i/2,c));ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
   const glow=ctx.createRadialGradient(w*.74,h*.25,0,w*.74,h*.25,w*.65);glow.addColorStop(0,'#ffffff45');glow.addColorStop(1,'#ffffff00');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 }
 const light=p.panel==='light',panel=light?'#f6f1e8':'#202630',ink=light?'#302c26':'#f6f1e8',muted=light?'#695d50':'#c2c9d0',accent=light?'#855c38':'#e6c08e';
 const x=38,pw=524,ph=382,top=h*.86-ph;
 ctx.fillStyle=panel;ctx.beginPath();ctx.roundRect(x,top,pw,ph,18);ctx.fill();
 ctx.fillStyle=accent;ctx.font='500 16px system-ui,sans-serif';ctx.fillText(String(p.year)+' /',x+27,top+39);
 ctx.fillStyle=ink;ctx.font='bold 42px Georgia,serif';ctx.fillText(String(p.month).padStart(2,'0'),x+27,top+86);
 const monthNames=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
 ctx.fillStyle=muted;ctx.textAlign='right';ctx.font='500 15px system-ui,sans-serif';ctx.fillText(monthNames[p.month-1],x+pw-27,top+82);ctx.textAlign='left';
 const weekdays=p.week?['一','二','三','四','五','六','日']:['日','一','二','三','四','五','六'];
 const col=(pw-54)/7,base=x+27+col/2;ctx.textAlign='center';ctx.font='500 15px system-ui,sans-serif';ctx.fillStyle=muted;
 weekdays.forEach((name,i)=>ctx.fillText(name,base+i*col,top+119));
 ctx.font='500 23px system-ui,sans-serif';const days=wallMonth(p.year,p.month,p.week);
 days.forEach((day,i)=>{if(day!==null){ctx.fillStyle=weekdays[i%7]==='六'||weekdays[i%7]==='日'?accent:ink;ctx.fillText(day,base+i%7*col,top+150+Math.floor(i/7)*32);}});
 if(p.note){ctx.fillStyle=accent;ctx.font='500 17px system-ui,sans-serif';ctx.fillText(p.note,300,top+358,pw-54);}
 ctx.textAlign='left';
}
function setupWallpaper(){
 const $=id=>document.getElementById(id),status=s=>$('wall-status').textContent=s;
 const d=new Date();let p={version:1,size:'modern',theme:'dawn',year:d.getFullYear(),month:d.getMonth()+1,panel:'light',week:1,note:'',zoom:100,x:50,y:50},photo=null,seq=0,readable=true;
 try{const value=localStorage.getItem(WALL_KEY);if(value){const old=JSON.parse(value);if(validWall(old))p={...p,...Object.fromEntries(Object.keys(p).map(k=>[k,old[k]]))};else{readable=false;status('旧壁纸设置无效，未覆盖原数据。');}}}catch{readable=false;status('本机设置存储不可用。');}
 for(let i=1;i<=12;i++)$('wall-month').add(new Option(i+' 月',i));
 const keys=['size','theme','year','month','panel','week','note','zoom','x','y'];
 const numeric=new Set(['year','month','week','zoom','x','y']);
 function paint(){renderWallpaper($('wall-canvas'),p,photo,720);const [w,h]=WALL_SIZES[p.size];$('wall-caption').textContent=w+' × '+h+' px · '+p.year+' 年 '+p.month+' 月';$('wall-canvas').setAttribute('aria-label',p.year+' 年 '+p.month+' 月日历壁纸');$('wall-export').textContent='导出 PNG · '+w+' × '+h;$('wall-adjust').hidden=!photo;}
 function save(){if(!readable)return;try{localStorage.setItem(WALL_KEY,JSON.stringify(p));status('壁纸设置已保存（不含照片）');}catch{status('壁纸设置保存失败，可继续导出。');}}
 keys.forEach(k=>{const el=$('wall-'+k);el.value=p[k];const event=el.type==='range'||k==='note'?'input':'change';el.addEventListener(event,()=>{const next={...p,[k]:numeric.has(k)?Number(el.value):el.value};if(!validWall(next)){el.value=p[k];status('请输入有效的壁纸参数。');return;}p=next;paint();save();});});
 $('wall-guide').onchange=e=>$('wall-guide-box').hidden=!e.target.checked;
 $('wall-photo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const token=++seq;
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>15*1024*1024){status('请选择不超过 15 MiB 的 JPEG、PNG 或 WebP。');return;}
   let img;
   try{img=await createImageBitmap(f);if(token!==seq){img.close();return;}if(img.width*img.height>40000000)throw Error('照片超过 4000 万像素');photo?.close();photo=img;img=null;paint();status('照片已加载，仅留在当前页面。');}catch(err){img?.close();if(token===seq)status('图片无法加载：'+err.message);}
 };
 $('wall-remove').onclick=()=>{++seq;photo?.close();photo=null;paint();status('已移除照片。');};
 $('wall-export').onclick=()=>{const c=document.createElement('canvas'),filename='CalendarCard-wallpaper-'+p.year+'-'+String(p.month).padStart(2,'0')+'.png';try{renderWallpaper(c,p,photo,WALL_SIZES[p.size][0]);c.toBlob(blob=>{if(blob){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}else status('PNG 生成失败');c.width=0;c.height=0;},'image/png');}catch{status('PNG 生成失败');}};
 paint();
}
if(typeof document!=='undefined')setupWallpaper();
