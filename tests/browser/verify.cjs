// Opt-in image export regression tests; local-only, no user photos.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const sharp = require('sharp');
const root = path.resolve(__dirname, '../..');
const mime = { '/index.html':'text/html; charset=utf-8', '/studio.js':'application/javascript', '/studio.css':'text/css', '/vendor/html2canvas.min.js':'application/javascript' };
const server = http.createServer(async (req,res)=>{
  const url = req.url==='/' ? '/index.html' : req.url;
  if(!mime[url]) { res.writeHead(404);res.end();return; }
  res.setHeader('Content-Type',mime[url]);res.end(await fs.readFile(path.join(root,url)));
});
const compare = (a,b) => Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
async function raw(image) {
  return sharp(image).removeAlpha().raw().toBuffer({resolveWithObject:true});
}
function pixel(image,fx,fy) {
  const x=Math.max(0,Math.min(image.info.width-1,Math.round(fx*(image.info.width-1))));
  const y=Math.max(0,Math.min(image.info.height-1,Math.round(fy*(image.info.height-1))));
  const i=(y*image.info.width+x)*image.info.channels;
  return [...image.data.subarray(i,i+3)];
}
async function setRange(page,id,value) {
  await page.locator('#'+id).evaluate((element,n)=>{element.value=n;element.dispatchEvent(new Event('input',{bubbles:true}));},value);
}
async function compareExport(page,name,dpi=150,dimensions=[900,600]) {
  await page.locator('#s-scale').evaluate((element,v)=>{element.value=v;element.dispatchEvent(new Event('change',{bubbles:true}));},String(dpi));
  const card=page.locator('#card');
  const bounds=await card.boundingBox(),picture=await card.locator('.ci').boundingBox();
  assert.ok(bounds&&picture&&picture.width>0&&picture.height>0);
  const points=[[.2,.25],[.5,.5],[.8,.75]].map(([x,y])=>[(picture.x-bounds.x+x*picture.width)/bounds.width,(picture.y-bounds.y+y*picture.height)/bounds.height]);
  // Wait for CSS filter transitions, so the screenshot is the final user-visible preview.
  await page.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'));
  const preview=await raw(await card.screenshot({animations:'disabled'}));
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('#export-top').click()]);
  const file=await download.path(),metadata=await sharp(file).metadata(),output=await raw(file);
  assert.deepEqual([metadata.width,metadata.height],dimensions,name+' dimensions');
  assert.ok(Math.abs(metadata.density-dpi)<1,name+' DPI');
  const pairs=points.map(([x,y])=>({preview:pixel(preview,x,y),export:pixel(output,x,y)}));
  const diff=Math.max(...pairs.map(p=>compare(p.preview,p.export)));
  assert.ok(diff<=12,name+' max channel error '+diff+' '+JSON.stringify(pairs));
  console.log(name,JSON.stringify({width:metadata.width,height:metadata.height,dpi:metadata.density,maxChannelError:diff,pairs}));
  return pairs[1].export;
}
(async()=>{
 let browser;
 try {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,...(process.env.CALENDAR_CHROMIUM_PATH?{executablePath:process.env.CALENDAR_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}:{} )});
  console.log('Chromium',browser.version());
  const page=await browser.newPage({viewport:{width:1365,height:900},acceptDownloads:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://fonts.googleapis.com/**',route=>route.abort());
  await page.route('https://fonts.gstatic.com/**',route=>route.abort());
  await page.route('**/_vercel/insights/script.js',route=>route.fulfill({body:'',contentType:'application/javascript'}));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.locator('#preview-meta').waitFor();
  await page.locator('#tab-left').click();
  for(let i=0;i<5;i++){
    await page.locator('#gallery button').nth(i).click();
    const name=await page.locator('#gallery button').nth(i).getAttribute('aria-label');
    const dpi=i===1?300:150,dims=i===1?[1800,1200]:[900,600];
    await setRange(page,'r-br',100);
    const full=await compareExport(page,name+' brightness 100%',dpi,dims);
    await setRange(page,'r-br',60);
    const dark=await compareExport(page,name+' brightness 60%',dpi,dims);
    assert.ok(full.reduce((a,b)=>a+b,0)>dark.reduce((a,b)=>a+b,0),name+' should darken');
  }
  await page.locator('#gallery button').nth(1).click();
  for(const [id,value] of Object.entries({'r-br':75,'r-ct':125,'r-st':70,'r-zm':120,'r-ix':8,'r-iy':-5,'r-pad':12}))await setRange(page,id,value);
  await compareExport(page,'gradient combined filters + zoom + pan + border',300,[1800,1200]);
  // Synthesized test image, no personal or network image data.
  const rgb=Buffer.alloc(600*400*3);
  for(let y=0;y<400;y++)for(let x=0;x<600;x++){
    const i=(y*600+x)*3;rgb[i]=Math.round(50+190*x/599);rgb[i+1]=Math.round(40+180*y/399);rgb[i+2]=Math.round(170-100*x/599);
  }
  const image=await sharp(rgb,{raw:{width:600,height:400,channels:3}}).png().toBuffer();
  await page.locator('#file-input').setInputFiles({name:'test.png',mimeType:'image/png',buffer:image});
  await page.waitForFunction(()=>S.useUpload===true);
  await compareExport(page,'uploaded photo with combined filters',300,[1800,1200]);
  await page.setViewportSize({width:390,height:844});
  await page.locator('#tab-top').click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await compareExport(page,'mobile portrait export',300,[1200,1800]);
  await page.setViewportSize({width:1365,height:900});
  await page.locator('#gallery button').nth(3).click();
  await compareExport(page,'portrait 450 DPI',450,[1800,2700]);
  await page.locator('#tab-year').click();
  await compareExport(page,'annual A4 landscape',150,[1754,1240]);
  assert.deepEqual(errors,[]);
  console.log('PASS: all 15 browser export regression cases');
 } finally { await browser?.close();server.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
