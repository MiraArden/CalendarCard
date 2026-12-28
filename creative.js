'use strict';
/* Only the last opened editor identifier is stored. No project content is read here. */
const CREATIVE_TOOLS=Object.freeze([
 {id:'calendar',route:'index.html',href:'./',name:'日历卡片'},
 {id:'wallpaper',route:'wallpaper.html',href:'wallpaper.html',name:'手机日历壁纸'},
 {id:'memory',route:'memory.html',href:'memory.html',name:'年度记忆'},
 {id:'challenge',route:'time.html',href:'time.html',name:'100 天挑战'},
 {id:'habits',route:'habits.html',href:'habits.html',name:'月度习惯'},
 {id:'capsule',route:'capsule.html',href:'capsule.html',name:'时间胶囊'}
].map(Object.freeze));
const CREATIVE_RECENT_KEY='calendarcard-last-editor-v1';
function creativeToolById(id){return CREATIVE_TOOLS.find(t=>t.id===id)||null;}
function creativeToolByPath(pathname){const page=typeof pathname==='string'?(pathname.split('/').pop()||'index.html'):null;return CREATIVE_TOOLS.find(t=>t.route===page)||null;}
function setupCreativeNavigation(){
 const current=creativeToolByPath(location.pathname);
 if(current){try{localStorage.setItem(CREATIVE_RECENT_KEY,current.id);}catch{}return;}
 const recent=document.getElementById('recent');if(!recent)return;
 let tool=null;try{tool=creativeToolById(localStorage.getItem(CREATIVE_RECENT_KEY));}catch{}
 if(!tool)return;
 document.getElementById('recent-label').textContent=tool.name;
 document.getElementById('recent-link').href=tool.href;recent.hidden=false;
}
if(typeof document!=='undefined')setupCreativeNavigation();
