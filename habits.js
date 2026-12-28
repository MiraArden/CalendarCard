'use strict';
const HABIT_PREFIX='calendarcard-habits-v1:',HABIT_LAST='calendarcard-habits-last-month',HABIT_LIMIT=16*1024;
const HABIT_THEMES={linen:{bg:'#fbf8f2',ink:'#45362a',muted:'#786b5b',accent:'#976d43',cell:'#eee5d7'},forest:{bg:'#f3f5ed',ink:'#273d2d',muted:'#536e55',accent:'#50734f',cell:'#e1e9da'},blue:{bg:'#f0f5fa',ink:'#283d58',muted:'#536e89',accent:'#426b96',cell:'#dfe8f2'}};
function habitDays(period){if(typeof period!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(period))return 0;const [y,m]=period.split('-').map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate();}
function newHabit(name,n){return {name,done:Array(n).fill(false)};}
function blankHabits(period){return {format:'CalendarCardHabits',version:1,period,title:'月度习惯记录',theme:'linen',habits:[newHabit('每日阅读',habitDays(period))]};}
function validHabits(p){const n=habitDays(p?.period);return !!n&&p.format==='CalendarCardHabits'&&p.version===1&&typeof p.title==='string'&&p.title.trim().length>0&&p.title.length<=28&&Object.hasOwn(HABIT_THEMES,p.theme)&&Array.isArray(p.habits)&&p.habits.length>=1&&p.habits.length<=5&&p.habits.every(h=>h&&typeof h.name==='string'&&h.name.trim().length>0&&h.name.length<=20&&Array.isArray(h.done)&&h.done.length===n&&h.done.every(x=>typeof x==='boolean'));}
function cleanHabits(p){return {format:p.format,version:p.version,period:p.period,title:p.title,theme:p.theme,habits:p.habits.map(h=>({name:h.name,done:[...h.done]}))};}
function habitStats(h){let count=0,longest=0,run=0;for(const done of h.done){if(done){count++;run++;longest=Math.max(longest,run);}else run=0;}return {count,longest};}
function habitShiftMonth(period,delta){
 if(!habitDays(period)||![-1,1].includes(delta))return null;
 const [y,m]=period.split('-').map(Number),date=new Date(Date.UTC(y,m-1+delta,1)),next=date.toISOString().slice(0,7);
 return habitDays(next)?next:null;
}
function carryHabits(p){
 if(!validHabits(p))return null;const period=habitShiftMonth(p.period,1);if(!period)return null;
 return {...blankHabits(period),title:p.title,theme:p.theme,habits:p.habits.map(h=>newHabit(h.name,habitDays(period)))};
}
function renderHabits(canvas,p,width=1200){
 canvas.width=width;canvas.height=width*4/3;const ctx=canvas.getContext('2d'),t=HABIT_THEMES[p.theme],n=habitDays(p.period);ctx.scale(width/600,width/600);
 ctx.fillStyle=t.bg;ctx.fillRect(0,0,600,800);ctx.fillStyle=t.accent;ctx.fillRect(34,35,42,4);ctx.font='500 12px system-ui';ctx.fillText('MONTHLY RITUALS / '+p.period,88,40);
 ctx.fillStyle=t.ink;ctx.font='bold 35px system-ui';ctx.fillText(p.title,34,93,532);
 const total=p.habits.reduce((s,h)=>s+habitStats(h).count,0);ctx.fillStyle=t.muted;ctx.font='15px system-ui';ctx.fillText('完成 '+total+' / '+(n*p.habits.length)+' 次',34,131);
 ctx.fillStyle=t.cell;ctx.fillRect(34,148,532,6);ctx.fillStyle=t.accent;ctx.fillRect(34,148,532*total/(n*p.habits.length),6);
 const spacious=p.habits.length<=2,block=spacious?268:112,offset=(new Date(p.period+'-01T00:00:00Z').getUTCDay()+6)%7;
 p.habits.forEach((h,i)=>{const y=181+i*block,stats=habitStats(h);ctx.fillStyle=t.ink;ctx.font='600 17px system-ui';ctx.fillText(h.name,34,y,315);ctx.textAlign='right';ctx.fillStyle=t.muted;ctx.font='12px system-ui';ctx.fillText(stats.count+'/'+n+' · 最长连续 '+stats.longest+' 天',566,y);ctx.textAlign='left';
  if(spacious){ctx.fillStyle=t.muted;ctx.font='12px system-ui';ctx.textAlign='center';['一','二','三','四','五','六','日'].forEach((label,d)=>ctx.fillText(label,34+d*76+35,y+27));ctx.textAlign='left';}
  h.done.forEach((done,d)=>{const k=spacious?d+offset:d,cols=spacious?7:16,step=spacious?76:33.25,w=spacious?70:29,h=p.habits.length===1?Math.min(94,Math.floor((515-5*(Math.ceil((n+offset)/7)-1))/Math.ceil((n+offset)/7))):spacious?31:29,row=h+5,x=34+(k%cols)*step,dy=y+(spacious?35:10)+Math.floor(k/cols)*row;ctx.fillStyle=done?t.accent:t.cell;ctx.beginPath();ctx.roundRect(x,dy,w,h,4);ctx.fill();ctx.textAlign='center';ctx.fillStyle=done?'#fff':t.ink;ctx.font=(p.habits.length===1?'22':'12')+'px system-ui';ctx.fillText(String(d+1),x+w/2,dy+h/2+(p.habits.length===1?8:4));ctx.textAlign='left';});
 });
 ctx.fillStyle=t.muted;ctx.font='12px system-ui';ctx.fillText('CalendarCard',34,775);ctx.textAlign='right';ctx.fillText('SMALL STEPS EVERY DAY',566,775);ctx.textAlign='left';
}
function setupHabits(){
 const $=id=>document.getElementById(id),status=t=>$('habit-status').textContent=t;
 const d=new Date();let period=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),p=blankHabits(period),selected=0,readOnly=false,saveFailed=false,busy=false;
 function save(){if(readOnly){saveFailed=true;status('旧稿不可读取，当前修改仅在内存，请保存 JSON。');return false;}try{localStorage.setItem(HABIT_PREFIX+p.period,JSON.stringify(p));saveFailed=false;status('本机已保存');return true;}catch{saveFailed=true;status('保存失败，请备份 JSON');return false;}}
 function load(m){try{const raw=localStorage.getItem(HABIT_PREFIX+m);if(raw){const v=JSON.parse(raw);if(!validHabits(v)||v.period!==m)throw Error('invalid');p=cleanHabits(v);}else p=blankHabits(m);readOnly=false;saveFailed=false;try{localStorage.setItem(HABIT_LAST,m);}catch{}status(raw?'已读取本机记录':'新月份记录');}catch{p=blankHabits(m);readOnly=true;saveFailed=false;status('旧稿无法读取，未覆盖；可导出当前记录。');}selected=0;fields();}
 function monthControls(){ $('habit-prev').disabled=!habitShiftMonth(p.period,-1);$('habit-next').disabled=!habitShiftMonth(p.period,1);$('habit-carry').disabled=!habitShiftMonth(p.period,1);}
 function fields(){ monthControls();$('habit-period').value=p.period;$('habit-title').value=p.title;$('habit-theme').value=p.theme;const select=$('habit-select');select.replaceChildren();p.habits.forEach((h,i)=>select.add(new Option(h.name,i)));select.value=selected;$('habit-name').value=p.habits[selected].name;$('habit-add').disabled=p.habits.length>=5;$('habit-remove').disabled=p.habits.length<=1;
  const grid=$('habit-days');grid.replaceChildren();const first=new Date(p.period+'-01T00:00:00Z').getUTCDay(),offset=(first+6)%7;for(const label of ['一','二','三','四','五','六','日']){const span=document.createElement('span');span.className='habit-week';span.textContent=label;grid.append(span);}for(let i=0;i<offset;i++)grid.append(document.createElement('span'));for(let i=0;i<habitDays(p.period);i++){const b=document.createElement('button');b.type='button';b.textContent=i+1;b.dataset.day=i;b.setAttribute('aria-label',p.period+'-'+String(i+1).padStart(2,'0'));b.onclick=()=>{if(busy)return;p.habits[selected].done[i]=!p.habits[selected].done[i];paint();save();};grid.append(b);}paint();}
 function paint(){const h=p.habits[selected],stats=habitStats(h),n=habitDays(p.period),total=p.habits.reduce((s,h)=>s+habitStats(h).count,0);$('habit-count').textContent=stats.count+' / '+n;$('habit-all').textContent='全部 '+total+' / '+(n*p.habits.length);$('habit-progress').max=n;$('habit-progress').value=stats.count;for(const b of $('habit-days').querySelectorAll('button'))b.setAttribute('aria-pressed',String(h.done[Number(b.dataset.day)]));renderHabits($('habit-canvas'),p);}
 $('habit-month-hint').hidden=$('habit-period').type==='month';
 try{const last=localStorage.getItem(HABIT_LAST);if(habitDays(last))period=last;}catch{}load(period);
 function switchMonth(m){if(!habitDays(m)||busy){$('habit-period').value=p.period;return;}if(m===p.period)return;if(saveFailed&&!confirm('当前月份未成功保存，切换会丢失未保存修改。继续？')){$('habit-period').value=p.period;return;}load(m);}
 $('habit-period').onchange=()=>switchMonth($('habit-period').value);
 $('habit-prev').onclick=()=>switchMonth(habitShiftMonth(p.period,-1));
 $('habit-next').onclick=()=>switchMonth(habitShiftMonth(p.period,1));
 $('habit-carry').onclick=()=>{
  if(busy)return;
  const next=carryHabits(p);if(!next)return;
  if(readOnly||saveFailed){status('请先确保本月记录成功保存或备份 JSON，再续用习惯。');return;}
  try{
   if(localStorage.getItem(HABIT_PREFIX+next.period)!==null){status(next.period+' 已有记录，未覆盖。可点击「下个月」查看。');return;}
   // Write the new record first. Remain on the source month if storage fails.
   localStorage.setItem(HABIT_PREFIX+next.period,JSON.stringify(next));
   p=next;selected=0;readOnly=false;saveFailed=false;
   try{localStorage.setItem(HABIT_LAST,p.period);}catch{}
   fields();status('已沿用到 '+p.period+'；打卡全部从零开始，本月原记录保留。');
  }catch(err){status('续用失败，原记录保留：'+err.message);}
 };
 for(const k of ['title','theme'])$('habit-'+k).onchange=()=>{const v=$('habit-'+k).value,next={...p,[k]:v};if(!validHabits(next)){$('habit-'+k).value=p[k];return;}p=next;paint();save();};
 $('habit-select').onchange=()=>{selected=Number($('habit-select').value);fields();};
 $('habit-name').onchange=()=>{const name=$('habit-name').value;if(!name.trim()||name.length>20){$('habit-name').value=p.habits[selected].name;return;}p.habits[selected].name=name;$('habit-select').options[selected].textContent=name;paint();save();};
 $('habit-add').onclick=()=>{if(p.habits.length>=5)return;p.habits.push(newHabit('新习惯 '+(p.habits.length+1),habitDays(p.period)));selected=p.habits.length-1;fields();save();};
 $('habit-remove').onclick=()=>{if(p.habits.length<=1||!confirm('删除当前习惯及其全部打卡？其他习惯不受影响。'))return;p.habits.splice(selected,1);selected=Math.min(selected,p.habits.length-1);fields();save();};
 function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('habit-save').onclick=()=>download(new Blob([JSON.stringify(p)],{type:'application/json'}),'CalendarCard-habits-'+p.period+'.json');
 $('habit-export').onclick=()=>{const c=document.createElement('canvas'),m=p.period;renderHabits(c,p,1800);c.toBlob(blob=>{if(blob)download(blob,'CalendarCard-habits-'+m+'.png');else status('PNG 生成失败');c.width=0;c.height=0;},'image/png');};
 $('habit-open').onclick=()=>$('habit-file').click();
 $('habit-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy)return;busy=true;const controls=[...document.querySelectorAll('.settings input,.settings select,.settings button')];const disabled=controls.map(c=>c.disabled);controls.forEach(c=>c.disabled=true);
  try{if(file.size>HABIT_LIMIT)throw Error('文件超过 16 KiB');const v=JSON.parse(await file.text());if(!validHabits(v))throw Error('文件格式无效');const next=cleanHabits(v),old=localStorage.getItem(HABIT_PREFIX+v.period);if((old||v.period===p.period)&&!confirm('替换 '+v.period+' 月份的习惯记录？')){status('取消导入，原稿保留');return;}if(saveFailed&&v.period!==p.period&&!confirm('当前月份尚未保存，切换会丢失未保存修改。继续？'))return;localStorage.setItem(HABIT_PREFIX+v.period,JSON.stringify(next));p=next;selected=0;readOnly=false;saveFailed=false;try{localStorage.setItem(HABIT_LAST,p.period);}catch{}fields();status('本机已保存');}catch(err){status('导入失败，原稿保留：'+err.message);}finally{busy=false;controls.forEach((c,i)=>c.disabled=disabled[i]);$('habit-add').disabled=p.habits.length>=5;$('habit-remove').disabled=p.habits.length<=1;monthControls();}
 };
}
if(typeof document!=='undefined')setupHabits();
