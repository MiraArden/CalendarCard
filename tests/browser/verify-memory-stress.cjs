const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path'),sharp=require('sharp');
const {engine,launchBrowser}=require('./browser-engine.cjs');
const root=path.resolve(__dirname,'../..'),types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const files=new Set(['index.html','studio.css','studio.js','workspace.js','design.js','annual.js','templates.js','pwa.js','sw.js','manifest.webmanifest','icon.svg','vendor/html2canvas.min.js','time.html','time.css','time.js','wallpaper.html','wallpaper.js','memory.html','memory.js','habits.html','habits.js','capsule.html','capsule.js','create.html','create.css','creative.js']);
const server=http.createServer(async(req,res)=>{const name=req.url==='/'?'index.html':req.url.slice(1);if(!files.has(name)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(name)]);res.end(await fs.readFile(path.join(root,name)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;let browser;
try{browser=await launchBrowser();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
await context.addInitScript(()=>{window.putCount=0;window.failPut=false;const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==='posters'){window.putCount++;if(window.failPut)throw new DOMException('Simulated quota failure','QuotaExceededError');}return put.apply(this,args);};});
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url+'/memory.html');
const status=async text=>page.waitForFunction(t=>document.querySelector('#memory-status').textContent.includes(t)&&!document.querySelector('#memory-year').disabled,text,{timeout:30000});
const year=async y=>{await page.locator('#memory-year').fill(String(y));await page.locator('#memory-year').press('Tab');await page.waitForFunction(y=>document.querySelector('#memory-caption').textContent.includes(y+' 年')&&!document.querySelector('#memory-year').disabled,y);};
await page.waitForFunction(()=>document.querySelector('#memory-caption').textContent.includes('0 / 12')&&!document.querySelector('#memory-year').disabled);await year(2028);
const make=async(color,w,h)=>sharp({create:{width:w,height:h,channels:3,background:color}}).jpeg({quality:92}).toBuffer();
const red=await make('#b13729',6000,4000),blue=await make('#2349ad',4000,6000);
const upload=async(buffer,name='photo.jpg')=>page.locator('#memory-photo').setInputFiles({name,mimeType:'image/jpeg',buffer});
const start=Date.now();for(let i=0;i<12;i++){await page.locator('#memory-month').selectOption(String(i));await upload(i%2?blue:red);await status('本机已保存');}
const uploadMs=Date.now()-start;assert.match(await page.locator('#memory-caption').textContent(),/12 \/ 12/);
await page.locator('#memory-month').selectOption('0');
const countBefore=await page.evaluate(()=>window.putCount);
await page.evaluate(()=>{const e=document.querySelector('#memory-note');for(let i=0;i<80;i++){e.value='edit '+i;e.dispatchEvent(new Event('input'));}});
await status('本机已保存');const writes=await page.evaluate(()=>window.putCount)-countBefore;assert.ok(writes<=2,'burst caused '+writes+' writes');assert.equal(await page.locator('#memory-note').inputValue(),'edit 79');
const download=async id=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator(id).click()]);return fs.readFile(await d.path());};
const backup=JSON.parse((await download('#memory-save')).toString());assert.equal(backup.months.length,12);assert.equal(backup.months[0].note,'edit 79');
for(let i=0;i<12;i++){const photo=Buffer.from(backup.months[i].photo,'base64'),meta=await sharp(photo).metadata();assert.deepEqual([meta.width,meta.height],i%2?[800,1200]:[1200,800]);}
const png=await download('#memory-export'),meta=await sharp(png).metadata();assert.deepEqual([meta.width,meta.height],[2400,3200]);const pixels=await sharp(png).raw().toBuffer({resolveWithObject:true});for(let i=0;i<12;i++){const x=(32+(i%3)*183+85)*4,y=(152+Math.floor(i/3)*149+49)*4,idx=(y*pixels.info.width+x)*pixels.info.channels;const [r,,b]=pixels.data.subarray(idx,idx+3);assert.ok(i%2?b>r*2:r>b*2,'wrong month '+i);}
await page.reload();await page.waitForFunction(()=>document.querySelector('#memory-caption').textContent.includes('12 / 12')&&!document.querySelector('#memory-year').disabled);assert.equal(await page.locator('#memory-note').inputValue(),'edit 79');
// Reject a JPEG declaring 64M pixels before attempting bitmap decode.
const huge=Buffer.from([255,216,255,192,0,8,8,31,64,31,64,1,255,217]);await upload(huge,'huge.jpg');await status('4000 万像素');assert.match(await page.locator('#memory-caption').textContent(),/12 \/ 12/);
// Simulate storage failure: current edits and usable backup stay in memory; old year remains intact.
await page.evaluate(()=>window.failPut=true);await page.locator('#memory-note').fill('未保存修改');await status('本机保存失败');
const failedBackup=JSON.parse((await download('#memory-save')).toString());assert.equal(failedBackup.months[0].note,'未保存修改');await status('本机草稿尚未保存');
page.once('dialog',d=>d.dismiss());await page.locator('#memory-year').fill('2029');await page.locator('#memory-year').press('Tab');await page.waitForFunction(()=>document.querySelector('#memory-year').value==='2028'&&!document.querySelector('#memory-year').disabled);assert.equal(await page.locator('#memory-note').inputValue(),'未保存修改');
const importFile=structuredClone(backup);importFile.months[0].note='不应覆盖';page.once('dialog',d=>d.accept());await page.locator('#memory-file').setInputFiles({name:'restore.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(importFile))});await status('导入失败，原稿保留');assert.equal(await page.locator('#memory-note').inputValue(),'未保存修改');
await page.reload();await page.waitForFunction(()=>document.querySelector('#memory-caption').textContent.includes('12 / 12')&&!document.querySelector('#memory-year').disabled);assert.equal(await page.locator('#memory-note').inputValue(),'edit 79');
await page.locator('#memory-note').fill('恢复保存');await status('本机已保存');await page.reload();await page.waitForFunction(()=>document.querySelector('#memory-note').value==='恢复保存');assert.deepEqual(errors,[]);
console.log(JSON.stringify({engine,sourcePixels:24000000,photos:12,uploadMs,burstEdits:80,burstWrites:writes,backupBytes:Buffer.byteLength(JSON.stringify(backup)),pngBytes:png.length}));
console.log('PASS: twelve 24MP JPEG uploads, bounded stored size, all 12 export tiles, coalesced autosave, rejected oversized JPEG, quota failure, failed import, old data preserved, recovery');
}finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
