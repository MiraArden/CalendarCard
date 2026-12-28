'use strict';
const CHALLENGE_KEY='calendarcard-challenge-v1',CHALLENGE_LENGTH=100,CHALLENGE_LIMIT=32*1024;
const THEMES={linen:{bg:'#fbf8f2',ink:'#45362a',muted:'#786b5b',accent:'#976d43',cell:'#eee5d7',done:'#976d43',doneText:'#fff'},forest:{bg:'#f3f5ed',ink:'#273d2d',muted:'#536e55',accent:'#50734f',cell:'#e1e9da',done:'#50734f',doneText:'#fff'},blue:{bg:'#f0f5fa',ink:'#283d58',muted:'#536e89',accent:'#426b96',cell:'#dfe8f2',done:'#426b96',doneText:'#fff'}};
function dayAt(start,n){
 if(typeof start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(start))return null;
 const t=Date.parse(start+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==start)return null;
 return new Date(t+n*86400000).toISOString().slice(0,10);
}
function validChallenge(p){
 return p?.format==='CalendarCardChallenge'&&p.version===1&&typeof p.title==='string'&&p.title.trim().length>0&&p.title.length<=28&&typeof p.goal==='string'&&p.goal.length<=56&&typeof p.start==='string'&&p.start>='2000-01-01'&&p.start<='2099-09-23'&&dayAt(p.start,99)!==null&&Object.hasOwn(THEMES,p.theme)&&Array.isArray(p.done)&&p.done.length===100&&p.done.every(x=>typeof x==='boolean');
}
function defaultChallenge(){
 const d=new Date(),start=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 return {format:'CalendarCardChallenge',version:1,title:'100 天人生重启',goal:'每天完成一件重要的事',start,theme:'linen',done:Array(100).fill(false)};
}
function fitText(ctx,text,x,y,width,max,min,font){
 let size=max;while(size>min){ctx.font='600 '+size+'px '+font;if(ctx.measureText(text).width<=width)break;size--;}
 ctx.font='600 '+size+'px '+font;ctx.fillText(text,x,y,width);
}
function renderChallenge(canvas,p,width=1200){
 canvas.width=width;canvas.height=width*4/3;const ctx=canvas.getContext('2d'),c=THEMES[p.theme],factor=width/600;ctx.scale(factor,factor);
 const serif='"Georgia","Noto Serif SC",serif',sans='system-ui,"Noto Sans SC",sans-serif';
 ctx.fillStyle=c.bg;ctx.fillRect(0,0,600,800);ctx.fillStyle=c.accent;ctx.fillRect(40,39,48,4);
 ctx.font='500 12px '+sans;ctx.fillText('100 DAYS / PERSONAL RECORD',99,44);
 ctx.fillStyle=c.ink;fitText(ctx,p.title,40,94,520,38,18,serif);
 ctx.fillStyle=c.muted;fitText(ctx,p.goal||'每天向目标迈进一步',40,126,520,17,11,sans);
 ctx.font='14px '+sans;ctx.fillText(p.start.replaceAll('-','.')+' — '+dayAt(p.start,99).replaceAll('-','.'),40,161);
 const count=p.done.filter(Boolean).length;ctx.textAlign='right';ctx.fillStyle=c.accent;ctx.font='bold 25px '+serif;ctx.fillText(count+' / 100',560,161);ctx.textAlign='left';
 ctx.fillStyle=c.cell;ctx.fillRect(40,177,520,5);ctx.fillStyle=c.accent;ctx.fillRect(40,177,520*count/100,5);
 for(let i=0;i<100;i++){
   const x=40+(i%10)*52,y=205+Math.floor(i/10)*52,done=p.done[i];
   ctx.fillStyle=done?c.done:c.cell;ctx.beginPath();ctx.roundRect(x,y,45,45,4);ctx.fill();
   ctx.fillStyle=done?c.doneText:c.ink;ctx.textAlign='center';ctx.font='bold 15px '+sans;ctx.fillText(String(i+1).padStart(2,'0'),x+22.5,y+19);
   ctx.font='9px '+sans;ctx.fillText(dayAt(p.start,i).slice(5).replace('-','/'),x+22.5,y+34);
 }
 ctx.textAlign='left';ctx.strokeStyle=c.cell;ctx.beginPath();ctx.moveTo(40,745);ctx.lineTo(560,745);ctx.stroke();
 ctx.fillStyle=c.muted;ctx.font='12px '+sans;ctx.fillText('CalendarCard',40,768);ctx.textAlign='right';ctx.fillText('ONE DAY AT A TIME',560,768);
}
function setupChallenge(){
 const $=id=>document.getElementById(id),status=t=>$('challenge-status').textContent=t;
 let p=defaultChallenge(),available=true,selectedDay=0;
 try{const saved=localStorage.getItem(CHALLENGE_KEY);if(saved){const val=JSON.parse(saved);if(validChallenge(val))p=val;else{available=false;status('旧草稿格式无效，未覆盖。可先导出当前挑战。');}}}catch{available=false;status('本地存储不可用，可导出 JSON 备份。');}
 function save(){if(!available)return;try{localStorage.setItem(CHALLENGE_KEY,JSON.stringify(p));status('挑战已保存至本机');}catch{status('存储失败，请保存 JSON 备份');}}
 const grid=$('challenge-grid'),daySelect=$('challenge-day-select');
 for(let i=0;i<CHALLENGE_LENGTH;i++){const b=document.createElement('button');b.type='button';b.onclick=()=>toggleDay(i);grid.append(b);daySelect.add(new Option('',String(i)));}
 function paintDay(){
   daySelect.value=String(selectedDay);const done=p.done[selectedDay],date=dayAt(p.start,selectedDay);
   $('challenge-day-prev').disabled=selectedDay===0;$('challenge-day-next').disabled=selectedDay===CHALLENGE_LENGTH-1;
   $('challenge-day-toggle').textContent=done?'取消打卡':'完成打卡';
   $('challenge-day-toggle').setAttribute('aria-pressed',String(done));
   $('challenge-day-state').textContent=date+' · 第 '+(selectedDay+1)+' 天 · '+(done?'已完成':'未完成');
 }
 function chooseDay(i){if(!Number.isInteger(i)||i<0||i>=CHALLENGE_LENGTH)return;selectedDay=i;paintDay();}
 function toggleDay(i){selectedDay=i;p.done[i]=!p.done[i];paint();save();}
 daySelect.onchange=()=>chooseDay(Number(daySelect.value));
 $('challenge-day-prev').onclick=()=>chooseDay(selectedDay-1);
 $('challenge-day-next').onclick=()=>chooseDay(selectedDay+1);
 $('challenge-day-toggle').onclick=()=>toggleDay(selectedDay);
 function paint(){
   renderChallenge($('challenge-card'),p);
   const count=p.done.filter(Boolean).length;$('challenge-count').textContent=count+' / 100';$('challenge-progress').value=count;$('challenge-end').textContent='结束 '+dayAt(p.start,99);
   [...grid.children].forEach((b,i)=>{const date=dayAt(p.start,i),label='第 '+(i+1)+' 天 '+date;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(p.done[i]));daySelect.options[i].textContent='第'+(i+1)+'天 · '+date.slice(5).replace('-','/');});paintDay();
 }
 function fields(){for(const k of ['title','goal','start','theme'])$('challenge-'+k).value=p[k];paint();}
 for(const k of ['title','goal','start','theme'])$('challenge-'+k).addEventListener('change',()=>{
   const v=$('challenge-'+k).value, next={...p,[k]:v};if(!validChallenge(next)){$('challenge-'+k).value=p[k];status('请输入有效的名称与开始日期。');return;}
   if(k==='start'&&v!==p.start&&p.done.some(Boolean)&&!confirm('修改开始日期会移动全部打卡对应的日期，保留打卡序号。继续？')){$('challenge-start').value=p.start;return;}
   p=next;paint();save();
 });
 function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('challenge-export').onclick=()=>{const c=document.createElement('canvas');renderChallenge(c,p,1800);c.toBlob(blob=>{if(blob)download(blob,'CalendarCard-100days.png');else status('PNG 生成失败');c.width=0;c.height=0;},'image/png');};
 $('challenge-save').onclick=()=>download(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}),'CalendarCard-100days.json');
 $('challenge-open').onclick=()=>$('challenge-file').click();
 $('challenge-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>CHALLENGE_LIMIT)throw Error('挑战文件超过 32 KiB');const v=JSON.parse(await f.text());if(!validChallenge(v))throw Error('无效挑战文件');if(!confirm('导入将替换当前挑战，建议先保存 JSON。继续？'))return;p={format:v.format,version:v.version,title:v.title,goal:v.goal,start:v.start,theme:v.theme,done:[...v.done]};fields();save();}catch(err){status(err instanceof SyntaxError?'JSON 解析失败':err.message);}};
 $('challenge-reset').onclick=()=>{if(confirm('清除当前挑战的全部打卡？名称和日期保持不变。')){p.done=Array(100).fill(false);paint();save();}};
 fields();
}
if(typeof document!=='undefined')setupChallenge();
