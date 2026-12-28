const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),sharp=require('sharp');
const {engine,launchBrowser,originOutage}=require('./browser-engine.cjs');
const root=path.resolve(__dirname,'../..'),types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const files=new Set(['index.html','studio.css','studio.js','workspace.js','design.js','annual.js','templates.js','pwa.js','sw.js','manifest.webmanifest','icon.svg','vendor/html2canvas.min.js','time.html','time.css','time.js','wallpaper.html','wallpaper.js','memory.html','memory.js','habits.html','habits.js','capsule.html','capsule.js','create.html','create.css','creative.js']);
let originUnavailable=false;
const server=http.createServer(async(req,res)=>{if(originUnavailable){req.socket.destroy();return;}const name=req.url==='/'?'index.html':req.url.slice(1);if(!files.has(name)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(name)]);res.end(await fs.readFile(path.join(root,name)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await launchBrowser();
 try{const context=await browser.newContext({viewport:{width:1365,height:900},hasTouch:true,acceptDownloads:true});await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByRole('link',{name:'100 天挑战'}).click();await page.waitForFunction(()=>navigator.serviceWorker.controller);
 await page.locator('#challenge-title').fill('人生重启实验');await page.locator('#challenge-goal').fill('每天学习与运动');await page.locator('#challenge-start').fill('2028-02-28');await page.locator('#challenge-theme').selectOption('forest');
 const days=page.locator('#challenge-grid button');assert.equal(await days.count(),100);assert.match(await days.nth(1).getAttribute('aria-label'),/2028-02-29/);
 await days.nth(0).click();await days.nth(99).click();assert.equal(await page.locator('#challenge-count').textContent(),'2 / 100');
 await days.nth(0).press('Space');assert.equal(await page.locator('#challenge-count').textContent(),'1 / 100');
 const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#challenge-export').click()]);const png=await fs.readFile(await d.path());const metadata=await sharp(png).metadata();assert.deepEqual([metadata.width,metadata.height],[1800,2400]);
 const [j]=await Promise.all([page.waitForEvent('download'),page.locator('#challenge-save').click()]);const json=await fs.readFile(await j.path());assert.equal(JSON.parse(json).done.filter(Boolean).length,1);
 if(process.env.CALENDAR_QA_ARTIFACT_DIR){await fs.mkdir(process.env.CALENDAR_QA_ARTIFACT_DIR,{recursive:true});await fs.writeFile(path.join(process.env.CALENDAR_QA_ARTIFACT_DIR,'challenge.png'),png);await page.screenshot({path:path.join(process.env.CALENDAR_QA_ARTIFACT_DIR,'challenge-desktop.png')});}
 await page.reload();assert.equal(await page.locator('#challenge-count').textContent(),'1 / 100');
 page.once('dialog',x=>x.accept());await page.locator('#challenge-reset').click();assert.equal(await page.locator('#challenge-count').textContent(),'0 / 100');
 page.once('dialog',x=>x.accept());await page.locator('#challenge-file').setInputFiles({name:'challenge.json',mimeType:'application/json',buffer:json});await page.waitForFunction(()=>document.querySelector('#challenge-count').textContent==='1 / 100');
 await page.locator('#challenge-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.waitForFunction(()=>document.querySelector('#challenge-status').textContent.includes('无效'));assert.equal(await page.locator('#challenge-count').textContent(),'1 / 100');
 await page.setViewportSize({width:320,height:740});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const choice=page.locator('#challenge-day-select'),toggle=page.locator('#challenge-day-toggle'),prev=page.locator('#challenge-day-prev'),next=page.locator('#challenge-day-next');
 assert.equal(await choice.locator('option').count(),100);assert.match(await choice.locator('option').nth(1).textContent(),/02\/29/);
 for(const control of [choice,toggle,prev,next]){const box=await control.boundingBox();assert.ok(box.width>=44&&box.height>=44,'small touch target');}
 await choice.selectOption('0');assert.equal(await prev.isDisabled(),true);await next.tap();assert.equal(await choice.inputValue(),'1');assert.match(await page.locator('#challenge-day-state').textContent(),/2028-02-29/);
 await toggle.tap();assert.equal(await days.nth(1).getAttribute('aria-pressed'),'true');assert.equal(await toggle.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#challenge-count').textContent(),'2 / 100');
 await toggle.press('Space');assert.equal(await days.nth(1).getAttribute('aria-pressed'),'false');assert.equal(await page.locator('#challenge-count').textContent(),'1 / 100');
 await choice.selectOption('99');assert.equal(await next.isDisabled(),true);assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 await days.nth(4).tap();assert.equal(await choice.inputValue(),'4');assert.equal(await toggle.getAttribute('aria-pressed'),'true');await toggle.tap();assert.equal(await page.locator('#challenge-count').textContent(),'1 / 100');
 if(originOutage)originUnavailable=true;else await context.setOffline(true);await page.reload();assert.equal(await page.locator('#challenge-title').inputValue(),'人生重启实验');assert.equal(await days.nth(99).getAttribute('aria-pressed'),'true');await choice.selectOption('99');assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 assert.deepEqual(errors,[]);console.log('PASS: 100-day challenge, leap date, keyboard check, independent draft, PNG 1800x2400, JSON, reset, invalid import, offline reload, 320px touch targets, direct grid/selector synchronization and date boundaries');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
