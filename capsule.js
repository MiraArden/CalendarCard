'use strict';
const CAPSULE_KEY='calendarcard-capsule-v1',CAPSULE_LIMIT=48*1024,CAPSULE_ROUNDS=310000;
function capsuleDate(s){if(typeof s!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(s))return false;const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;}
function capsuleToday(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function capsuleB64(a){return btoa(String.fromCharCode(...a));}
function capsuleBytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function capsuleValidB64(s,max){return typeof s==='string'&&s.length>0&&s.length<=max&&s.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(s);}
function validCapsule(p){
 if(!p||p.format!=='CalendarCardCapsule'||p.version!==1||!capsuleDate(p.openDate)||p.rounds!==CAPSULE_ROUNDS||!capsuleValidB64(p.salt,24)||!capsuleValidB64(p.iv,16)||!capsuleValidB64(p.ciphertext,34000))return false;
 try{return capsuleBytes(p.salt).length===16&&capsuleBytes(p.iv).length===12&&capsuleBytes(p.ciphertext).length>=16;}catch{return false;}
}
function validCapsuleLetter(p){return p&&typeof p.title==='string'&&p.title.trim().length>0&&p.title.length<=60&&typeof p.message==='string'&&p.message.trim().length>0&&p.message.length<=4000;}
function capsuleClean(p){return {format:p.format,version:p.version,openDate:p.openDate,rounds:p.rounds,salt:p.salt,iv:p.iv,ciphertext:p.ciphertext};}
function capsuleAAD(p){return new TextEncoder().encode(JSON.stringify([p.format,p.version,p.openDate,p.rounds]));}
async function capsuleKey(password,salt){
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:CAPSULE_ROUNDS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function sealCapsule(letter,openDate,password){
 if(!validCapsuleLetter(letter)||!capsuleDate(openDate)||typeof password!=='string'||password.length<12||password.length>128)throw Error('请检查标题、信件、日期和口令');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),p={format:'CalendarCardCapsule',version:1,openDate,rounds:CAPSULE_ROUNDS,salt:capsuleB64(salt),iv:capsuleB64(iv)};
 const key=await capsuleKey(password,salt),plain=new TextEncoder().encode(JSON.stringify({title:letter.title,message:letter.message}));try{p.ciphertext=capsuleB64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:capsuleAAD(p)},key,plain)));return p;}finally{plain.fill(0);}
}
async function openCapsule(p,password){
 if(!validCapsule(p)||typeof password!=='string'||password.length<12||password.length>128)throw Error('胶囊格式或口令无效');
 const key=await capsuleKey(password,capsuleBytes(p.salt)),plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:capsuleBytes(p.iv),additionalData:capsuleAAD(p)},key,capsuleBytes(p.ciphertext)));
 try{const letter=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));if(!validCapsuleLetter(letter))throw Error('信件格式无效');return {title:letter.title,message:letter.message};}finally{plain.fill(0);}
}
function setupCapsule(){
 const $=id=>document.getElementById(id),status=t=>$('capsule-status').textContent=t;let record=null,compose=true,busy=false,readError=false;
 try{const raw=localStorage.getItem(CAPSULE_KEY);if(raw){const p=JSON.parse(raw);if(!validCapsule(p))throw Error('invalid');record=capsuleClean(p);compose=false;}}catch{readError=true;status('无法读取旧胶囊，未覆盖原数据。');}
 function clearSecrets(){for(const id of ['capsule-password','capsule-confirm','capsule-unlock-password','capsule-import-password'])$(id).value='';}
 function display(letter=null){const date=compose?$('capsule-date').value:record?.openDate;$('capsule-preview-date').textContent=date||'—';$('capsule-preview-title').textContent=letter?letter.title:compose?($('capsule-title').value||'致未来的我'):'一封写给未来的信';$('capsule-preview-message').textContent=letter?letter.message:compose?($('capsule-message').value||'在这里留下今天的愿望、想法和记忆。'):'信件已封存。输入口令读取。';$('capsule-hide').hidden=!letter;}
 function fields(){ $('capsule-compose').hidden=!compose;$('capsule-cancel').hidden=!record;$('capsule-sealed').hidden=compose;if(!compose)$('capsule-date-label').textContent='约定开启 '+record.openDate+(record.openDate>capsuleToday()?' · 尚未到约定日期':' · 已到约定日期');display();}
 function lock(v){busy=v;for(const el of document.querySelectorAll('.settings input,.settings textarea,.settings button'))el.disabled=v;}
 function save(p){localStorage.setItem(CAPSULE_KEY,JSON.stringify(p));record=p;readError=false;}
 $('capsule-date').value=capsuleToday();for(const id of ['capsule-date','capsule-title','capsule-message'])$(id).oninput=()=>display();
 $('capsule-seal').onclick=async()=>{if(busy)return;const password=$('capsule-password').value;if(password!==$('capsule-confirm').value){status('两次口令不一致');return;}if((record||readError)&&!confirm('封存新胶囊会替换本机原胶囊。请确认已有备份。继续？'))return;
  lock(true);status('正在加密…');try{const p=await sealCapsule({title:$('capsule-title').value,message:$('capsule-message').value},$('capsule-date').value,password);save(p);$('capsule-title').value='';$('capsule-message').value='';compose=false;clearSecrets();fields();status('已加密保存至本机，请保存密文备份。');}catch{status('封存失败：检查输入、HTTPS/localhost 及本机存储；信件未被清空。');}finally{lock(false);}
 };
 $('capsule-unlock').onclick=async()=>{if(busy)return;if(record.openDate>capsuleToday()&&!confirm('尚未到约定日期，仍然提前读取？')){clearSecrets();return;}lock(true);display();try{const letter=await openCapsule(record,$('capsule-unlock-password').value);display(letter);status('信件已解封显示；刷新或隐藏后需重新输入口令。');}catch{status('无法解封：口令错误或密文受损。');}finally{clearSecrets();lock(false);}};
 $('capsule-hide').onclick=()=>{display();clearSecrets();status('信件已隐藏');};
 $('capsule-new').onclick=()=>{if(!confirm('开始新胶囊？旧胶囊在新胶囊成功封存前仍保留。'))return;compose=true;clearSecrets();fields();status('新信件尚未保存，旧胶囊仍保留。');};
 $('capsule-cancel').onclick=()=>{if(!record||!confirm('放弃未封存的新信件，返回旧胶囊？'))return;$('capsule-title').value='';$('capsule-message').value='';clearSecrets();compose=false;fields();status('旧胶囊已恢复显示。');};
 $('capsule-save').onclick=()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));a.href=url;a.download='CalendarCard-capsule-'+record.openDate+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('capsule-open').onclick=()=>$('capsule-file').click();
 $('capsule-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;lock(true);try{if(f.size>CAPSULE_LIMIT)throw Error('文件过大');const v=JSON.parse(await f.text());if(!validCapsule(v))throw Error('格式无效');
   if((record||readError||$('capsule-title').value||$('capsule-message').value)&&!confirm('导入将替换本机胶囊并丢弃未封存信件。请确认已有备份。继续？')){status('取消导入，原稿保留');return;}
   // Authenticate with the user's password before replacing any old ciphertext.
   await openCapsule(v,$('capsule-import-password').value);
   save(capsuleClean(v));compose=false;$('capsule-title').value='';$('capsule-message').value='';clearSecrets();fields();status('密文已验证并导入；请使用原口令读取。');
  }catch(err){status('导入失败，原稿保留：格式、口令或存储错误。');}finally{$('capsule-import-password').value='';lock(false);}
 };
 fields();if(!globalThis.crypto?.subtle){status('此页面不支持 Web Crypto；请通过 HTTPS 或 localhost 使用。');$('capsule-seal').disabled=true;$('capsule-unlock').disabled=true;}
}
if(typeof document!=='undefined')setupCapsule();
