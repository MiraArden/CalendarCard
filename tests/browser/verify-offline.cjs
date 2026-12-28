const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {engine,launchBrowser,originOutage}=require('./browser-engine.cjs'),sharp=require('sharp');
const root=path.resolve(__dirname,'../..');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
const files=new Set(['index.html','studio.css','studio.js','workspace.js','design.js','annual.js','templates.js','pwa.js','sw.js','manifest.webmanifest','icon.svg','vendor/html2canvas.min.js','time.html','time.css','wallpaper.html','wallpaper.js','memory.html','memory.js','habits.html','legacy.js','capsule.html','capsule.js','create.html','create.css','creative.js']);
let testUpdate=false;
let originUnavailable=false;
const server=http.createServer(async(req,res)=>{if(originUnavailable){req.socket.destroy();return;}
 const name=req.url==='/'?'index.html':req.url.slice(1);
 if(name==='uncached-test'){res.end('not cached');return;}
 if(!files.has(name)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',types[path.extname(name)]||'text/plain');res.setHeader('Cache-Control','no-store');
 let content=await fs.readFile(path.join(root,name));if(name==='sw.js'&&testUpdate)content=content.toString().replace(/(const SHELL_VERSION=')([^']+)(';)/,'$1$2-test-update$3');
 res.end(content);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port;
 const browser=await launchBrowser();
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,acceptDownloads:true});
 await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelector('#offline-status').textContent.includes('已就绪'),{},{timeout:30000});
 const manifest=await page.evaluate(async()=>await (await fetch('manifest.webmanifest')).json());assert.equal(manifest.display,'standalone');
 await page.locator('#tab-top').click();await page.locator('#s-year').selectOption('2028');await page.locator('#s-month').selectOption('2');await page.locator('#s-size').selectOption('4x6');await page.locator('#s-scale').evaluate(e=>{e.closest('details').open=true;});await page.locator('#s-scale').selectOption('150');
 await page.locator('#c-bg').evaluate(e=>{e.value='#226644';e.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='草稿已保存');
 const cached=await page.evaluate(async()=>{const names=await caches.keys();const cache=await caches.open(names.find(n=>n.startsWith('calendarcard-shell:')));return (await cache.keys()).map(r=>new URL(r.url).pathname);});
 assert.equal(cached.length,24);assert.ok(cached.includes('/templates.js')&&cached.includes('/legacy.js')&&!cached.some(n=>/analytics|uncached-test|\/(?:time|habits)\.js$/.test(n)));
 await page.evaluate(()=>fetch('/uncached-test'));
 if(originOutage)originUnavailable=true;else await context.setOffline(true);await page.reload();await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='已恢复本机草稿');assert.equal(await page.locator('#c-bg').inputValue(),'#226644');assert.equal(await page.locator('#s-year').inputValue(),'2028');
 await page.waitForFunction(outage=>document.querySelector('#offline-status').textContent.includes(outage?'已就绪':'离线模式'),originOutage);
 const uncached=await page.evaluate(()=>fetch('/uncached-test',{cache:'no-store'}).then(()=>true,()=>false));assert.equal(uncached,false);
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.locator('#export-top').click()]);
 const metadata=await sharp(await fs.readFile(await download.path())).metadata();assert.deepEqual([metadata.width,metadata.height,metadata.density],[600,900,150]);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 console.log('PASS: first-online shell, cached reload, restored draft, 150 DPI PNG, unlisted request uncached, touch viewport ('+(originOutage?'origin unreachable':'browser offline')+')');
 await page.locator('#annual-create').click();
 await page.locator('#annual-overview').click();await page.waitForFunction(()=>!document.querySelector('#annual-overview-dialog').hidden,{},{timeout:120000});
 assert.equal(await page.evaluate(()=>document.activeElement.id),'annual-overview-close');
 await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.className),'annual-overview-month');
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'annual-overview-close');
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'annual-overview');
 await page.locator('#annual-zip').click();await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#annual-progress').hidden);
 assert.match(await page.locator('#annual-status').textContent(),/取消/);assert.equal(await page.evaluate(()=>document.activeElement.id),'annual-zip');
 await page.locator('#annual-exit').click();
 console.log('PASS: offline annual overview, keyboard trap, Escape cancellation and focus restoration');
 if(originOutage)originUnavailable=false;else await context.setOffline(false);testUpdate=true;await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
 await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting,{},{timeout:30000});
 await page.waitForFunction(()=>document.querySelector('#offline-status').textContent.includes('新版本已准备'));
 assert.equal(await page.evaluate(async()=> (await caches.keys()).filter(n=>n.startsWith('calendarcard-shell:')).length),2);
 assert.equal(await page.locator('#c-bg').inputValue(),'#226644');
 console.log('PASS: new service worker waits; old shell remains available and edit is not reloaded');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
