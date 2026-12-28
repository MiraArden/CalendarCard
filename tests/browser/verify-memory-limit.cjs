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

// A high-entropy deterministic synthetic image: close to the 15 MiB upload limit.
// This is not a real camera photo and does not establish device-specific quotas.
const raw=Buffer.allocUnsafe(6000*4000*3);let x=0x12345678;
for(let i=0;i<raw.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;raw[i]=x&255;}
const limit=15*1024*1024;
let photo,quality;
for(quality=91;quality>=55;quality--){photo=await sharp(raw,{raw:{width:6000,height:4000,channels:3}}).jpeg({quality}).toBuffer();if(photo.length<=limit)break;}
assert.ok(photo.length>=limit*.85&&photo.length<=limit,'expected near-limit JPEG: '+photo.length);
const upload=async buffer=>page.locator('#memory-photo').setInputFiles({name:'textured.jpg',mimeType:'image/jpeg',buffer});
await upload(photo);await status('本机已保存');assert.match(await page.locator('#memory-caption').textContent(),/1 \/ 12/);
const download=async id=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator(id).click()]);return fs.readFile(await d.path());};
const before=JSON.parse((await download('#memory-save')).toString());
const stored=Buffer.from(before.months[0].photo,'base64'),meta=await sharp(stored).metadata();assert.deepEqual([meta.width,meta.height],[1200,800]);
const tooLarge=Buffer.concat([photo,Buffer.alloc(limit+1-photo.length)]);await upload(tooLarge);await status('15 MiB');
const after=JSON.parse((await download('#memory-save')).toString());assert.equal(after.months[0].photo,before.months[0].photo);
await page.reload();await page.waitForFunction(()=>document.querySelector('#memory-caption').textContent.includes('1 / 12')&&!document.querySelector('#memory-year').disabled);
const recovered=JSON.parse((await download('#memory-save')).toString());assert.equal(recovered.months[0].photo,before.months[0].photo);
const png=await download('#memory-export'),pm=await sharp(png).metadata();assert.deepEqual([pm.width,pm.height],[2400,3200]);assert.deepEqual(errors,[]);
console.log(JSON.stringify({engine,sourceBytes:photo.length,sourcePixels:24000000,quality,storedBytes:stored.length,pngBytes:png.length}));
console.log('PASS: near-limit synthetic textured JPEG, oversized input rejection, retained backup/reload/export');
}finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
