// Focused V2.3 browser verification, including annual project isolation and invalid local storage.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const files=new Set(['index.html','studio.css','studio.js','workspace.js','design.js','annual.js','templates.js','pwa.js','creative.js','vendor/html2canvas.min.js']);
const server=http.createServer(async(req,res)=>{const name=req.url==='/'?'index.html':req.url.slice(1);if(!files.has(name)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(await fs.readFile(path.join(root,name)));});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.CALENDAR_CHROMIUM_PATH?{executablePath:process.env.CALENDAR_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}: {})});
 try{
   const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);await page.waitForFunction(()=>!document.querySelector('#portable-save').disabled);await page.locator('.portable-panel').evaluate(e=>e.open=true);
   await page.locator('#portable-name').fill('原创样式');await page.locator('#portable-save').click();
   page.once('dialog',d=>d.accept('原创样式二'));await page.getByRole('button',{name:'重命名',exact:true}).last().click();assert.match(await page.locator('#portable-list').textContent(),/原创样式二/);
   await page.locator('#annual-create').click();await page.locator('.annual-month').nth(1).click();
   await page.locator('#c-bg').evaluate(e=>{e.value='#334455';e.dispatchEvent(new Event('input',{bubbles:true}));});
   await page.locator('#portable-list').getByRole('button',{name:'应用'}).click();
   assert.equal(await page.evaluate(()=>S.month),2);assert.equal(await page.evaluate(()=>S.mode),'top');
   assert.notEqual(await page.locator('#c-bg').inputValue(),'#334455');await page.locator('#undo-btn').click();assert.equal(await page.locator('#c-bg').inputValue(),'#334455');
   await page.locator('.annual-month').nth(0).click();assert.notEqual(await page.locator('#c-bg').inputValue(),'#334455');
   await page.locator('.annual-month').nth(1).click();assert.equal(await page.locator('#c-bg').inputValue(),'#334455');
   await page.locator('#annual-exit').click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
   const stored=await page.evaluate(()=>{const x=JSON.parse(localStorage.getItem(TEMPLATE_KEY));x.push({bad:true});localStorage.setItem(TEMPLATE_KEY,JSON.stringify(x));return JSON.stringify(x);});
   await page.reload();await page.waitForFunction(()=>document.querySelector('#portable-status').textContent.includes('无效'));
   assert.equal(await page.locator('#portable-save').isDisabled(),true);assert.equal(await page.evaluate(()=>localStorage.getItem(TEMPLATE_KEY)),stored);
   assert.equal(await page.locator('#portable-list .portable-card').count(),1);assert.deepEqual(errors,[]);
   console.log('PASS: template rename, annual month/undo isolation, mobile width, invalid storage preserved');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
