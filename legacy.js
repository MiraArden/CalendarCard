'use strict';
// Read and export only the retired tools' original stored values. Never write or delete storage.
function legacyRecords(storage,kind){
 const entries=[];
 if(kind==='challenge'){
  const raw=storage.getItem('calendarcard-challenge-v1');
  if(raw!==null)entries.push({label:'100 天挑战记录',name:'CalendarCard-challenge',raw});
 }else if(kind==='habits'){
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);
   const match=typeof key==='string'&&key.match(/^calendarcard-habits-v1:(20\d{2}-(?:0[1-9]|1[0-2]))$/);
   if(!match)continue;
   const raw=storage.getItem(key);
   if(raw!==null)entries.push({label:match[1]+' 月度记录',name:'CalendarCard-habits-'+match[1],raw});
  }
  entries.sort((a,b)=>a.name.localeCompare(b.name));
 }
 return entries;
}
function setupLegacy(){
 const status=document.getElementById('legacy-status'),list=document.getElementById('legacy-files');
 try{
  const entries=legacyRecords(localStorage,document.body.dataset.retired);
  status.textContent=entries.length?'找到 '+entries.length+' 份旧版记录。':'本浏览器未找到旧版记录。';
  for(const entry of entries){
   const button=document.createElement('button');button.type='button';button.className='legacy-download';button.textContent='下载 '+entry.label;
   button.addEventListener('click',()=>{
    let ext='json';try{JSON.parse(entry.raw);}catch{ext='txt';}
    const url=URL.createObjectURL(new Blob([entry.raw],{type:ext==='json'?'application/json':'text/plain'}));
    const a=document.createElement('a');a.href=url;a.download=entry.name+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   });
   list.append(button);
  }
 }catch{status.textContent='无法读取本机记录；未修改任何数据。请检查浏览器存储权限。';}
}
if(typeof document!=='undefined')setupLegacy();
