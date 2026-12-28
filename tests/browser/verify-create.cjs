const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const {chromium,firefox}=require('playwright');
const root=path.resolve(__dirname,'../..'),types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const files=new Set(['index.html','studio.css','studio.js','workspace.js','design.js','annual.js','templates.js','pwa.js','sw.js','manifest.webmanifest','icon.svg','vendor/html2canvas.min.js','time.html','time.css','time.js','wallpaper.html','wallpaper.js','memory.html','memory.js','habits.html','habits.js','capsule.html','capsule.js','create.html','create.css','creative.js']);
let originUnavailable=false;
const server=http.createServer(async(req,res)=>{if(originUnavailable){req.socket.destroy();return;}const name=req.url==='/'?'index.html':req.url.slice(1);if(!files.has(name)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(name)]);res.end(await fs.readFile(path.join(root,name)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;const browser=await (process.env.CALENDAR_BROWSER==='firefox'?firefox:chromium).launch({headless:true,...(process.env.CALENDAR_BROWSER!=='firefox'&&process.env.CALENDAR_CHROMIUM_PATH?{executablePath:process.env.CALENDAR_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}: {})});
try{const context=await browser.newContext({viewport:{width:1365,height:900}});await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(url+'/create.html');await page.waitForFunction(()=>navigator.serviceWorker.controller);assert.equal(await page.locator('#recent').isVisible(),false);assert.equal(await page.locator('[data-tool]').count(),6);
if(process.env.CALENDAR_QA_ARTIFACT_DIR){await fs.mkdir(process.env.CALENDAR_QA_ARTIFACT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.CALENDAR_QA_ARTIFACT_DIR,'desktop.png'),fullPage:true});}
const routes={calendar:'/',wallpaper:'/wallpaper.html',memory:'/memory.html',challenge:'/time.html',habits:'/habits.html',capsule:'/capsule.html'};
for(const [id,route] of Object.entries(routes)){
 await page.locator('[data-tool="'+id+'"]').click();await page.waitForURL(url+route);assert.equal(await page.evaluate(()=>localStorage.getItem('calendarcard-last-editor-v1')),id);
 if(id!=='calendar')assert.equal(await page.locator('.creative-nav [aria-current=page]').count(),1);
 await page.getByRole('link',{name:'创作工作台',exact:true}).click();await page.waitForURL(url+'/create.html');assert.equal(await page.locator('#recent').isVisible(),true);assert.equal(await page.locator('#recent-link').evaluate(e=>new URL(e.href).pathname),route);
}
await page.locator('#recent-link').focus();await page.keyboard.press('Enter');await page.waitForURL(url+'/capsule.html');await page.getByRole('link',{name:'创作工作台',exact:true}).click();
await page.evaluate(()=>localStorage.setItem('calendarcard-last-editor-v1','https://invalid.example/'));await page.reload();assert.equal(await page.locator('#recent').isVisible(),false);
for(const width of [320,390,768,1365]){
 await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'hub overflowing '+width);
}
await page.setViewportSize({width:390,height:844});if(process.env.CALENDAR_QA_ARTIFACT_DIR)await page.screenshot({path:path.join(process.env.CALENDAR_QA_ARTIFACT_DIR,'mobile.png'),fullPage:true});
if(process.env.CALENDAR_BROWSER==='firefox')originUnavailable=true;else await context.setOffline(true);await page.reload();await page.waitForFunction(ff=>document.querySelector('#offline-status').textContent.includes(ff?'已就绪':'离线模式'),process.env.CALENDAR_BROWSER==='firefox');for(const [id,route] of Object.entries(routes)){
 await page.locator('[data-tool="'+id+'"]').click();await page.waitForURL(url+route);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'editor overflowing '+id);await page.getByRole('link',{name:'创作工作台',exact:true}).click();await page.waitForURL(url+'/create.html');
}
assert.deepEqual(errors,[]);console.log('PASS: 6 real routes, current-route indication, recent editor only, invalid ID ignored, keyboard navigation, 320/390/768/1365 hub layout, all six offline round trips, no page errors');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
