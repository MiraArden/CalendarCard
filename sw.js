'use strict';
// Version must be bumped whenever the static shell changes. Never cache photos, downloads,
// analytics, remote fonts or arbitrary requests. Activate updates only after old tabs close.
const SHELL_VERSION='v3.0.0-beta.2';
const SCOPE=new URL(self.registration.scope);
const PREFIX='calendarcard-shell:'+SCOPE.pathname+':';
const CACHE=PREFIX+SHELL_VERSION;
const SHELL=['index.html','studio.css','studio.js','workspace.js','design.js','annual.js','templates.js','pwa.js','vendor/html2canvas.min.js','manifest.webmanifest','icon.svg','time.html','time.css','time.js','wallpaper.html','wallpaper.js','memory.html','memory.js','habits.html','habits.js','capsule.html','capsule.js','create.html','create.css','creative.js'];
const urls=SHELL.map(p=>new URL(p,SCOPE).href);
const byPath=new Map(urls.map(url=>[new URL(url).pathname,url]));
const index=urls[0];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
   for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
   await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);if(url.origin!==SCOPE.origin)return;
 const root=url.pathname===SCOPE.pathname||url.pathname===new URL(index).pathname;
 const key=event.request.mode==='navigate'&&root?index:byPath.get(url.pathname);
 if(!key)return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);const response=await cache.match(key);return response||fetch(event.request);})());
});
