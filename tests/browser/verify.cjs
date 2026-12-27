// Opt-in image export regression tests; local-only, no user photos.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const sharp = require('sharp');
const root = path.resolve(__dirname, '../..');
const mime = { '/index.html':'text/html; charset=utf-8', '/studio.js':'application/javascript', '/workspace.js':'application/javascript','/design.js':'application/javascript','/annual.js':'application/javascript', '/studio.css':'text/css', '/vendor/html2canvas.min.js':'application/javascript' };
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
  // Avoid the large centered year title when sampling the background.
  const samples=await page.evaluate(()=>S.mode==='year')?[[.1,.18],[.5,.08],[.9,.82]]:[[.2,.25],[.5,.5],[.8,.75]];
  const points=samples.map(([x,y])=>[(picture.x-bounds.x+x*picture.width)/bounds.width,(picture.y-bounds.y+y*picture.height)/bounds.height]);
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
  console.log('PASS: all 15 existing browser export regression cases');
  // V1.2: edit history, redo branching, local draft and manual ratio.
  await page.locator('#tab-top').click();
  await page.locator('#ratio-auto').uncheck();
  await setRange(page,'r-img-ratio',35);
  await page.waitForFunction(()=>document.querySelector('#v-img-ratio').textContent==='35%');
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='草稿已保存');
  await compareExport(page,'manual portrait image ratio',150,[600,900]);
  await page.locator('#tab-left').click();
  await setRange(page,'r-img-ratio',32);
  await page.waitForFunction(()=>document.querySelector('#v-img-ratio').textContent==='32%');
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='草稿已保存');
  await compareExport(page,'manual landscape image ratio',150,[900,600]);
  await page.locator('#undo-btn').click();
  assert.equal(await page.locator('#r-img-ratio').inputValue(),'35');
  await page.locator('#redo-btn').click();
  assert.equal(await page.locator('#r-img-ratio').inputValue(),'32');
  await page.locator('#undo-btn').click();
  await setRange(page,'r-img-ratio',40);
  await page.waitForFunction(()=>document.querySelector('#redo-btn').disabled);
  assert.equal(await page.locator('#r-img-ratio').inputValue(),'40');
  await page.locator('#file-input').setInputFiles({name:'test.png',mimeType:'image/png',buffer:image});
  await page.waitForFunction(()=>S.useUpload===true);
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='草稿已保存');
  const draftBefore=await page.evaluate(()=>({img:S.uploadedImg,mode:S.mode,ratio:S.imageRatio,brightness:S.br,size:S.size,dpi:document.querySelector('#s-scale').value}));
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='已恢复本机草稿');
  assert.deepEqual(await page.evaluate(()=>({img:S.uploadedImg,mode:S.mode,ratio:S.imageRatio,brightness:S.br,size:S.size,dpi:document.querySelector('#s-scale').value})),draftBefore);
  assert.equal(await page.locator('#undo-btn').isDisabled(),true);
  await compareExport(page,'restored photo draft',150,[900,600]);
  await page.locator('#tab-year').click();
  assert.equal(await page.locator('#image-ratio-wrap').isVisible(),false);
  await page.locator('#undo-btn').click();
  assert.equal(await page.locator('#image-ratio-wrap').isVisible(),true);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#clear-draft').click();
  // Dialog is accepted by the handler installed before triggering this action.
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='草稿已清除');
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='编辑后自动保存');
  assert.equal(await page.evaluate(()=>S.useUpload),false);
  // A discrete series of 35 edits must retain at most 29 undo steps.
  await page.evaluate(()=>{
    const r=document.querySelector('#r-br');
    for(let n=101;n<=135;n++){r.value=n;r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}));}
  });
  for(let i=0;i<29;i++)await page.locator('#undo-btn').click();
  assert.equal(await page.locator('#undo-btn').isDisabled(),true);
  assert.equal(await page.locator('#r-br').inputValue(),'106');
  await page.locator('#redo-btn').focus();
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await page.locator('#r-br').inputValue(),'107');
  await page.locator('#tab-top').click();
  await page.locator('#ratio-auto').uncheck();
  await setRange(page,'r-img-ratio',75);
  assert.ok(await page.evaluate(()=>Number.parseInt(document.querySelector('#v-img-ratio').textContent)<=75));
  assert.ok(await page.evaluate(()=>document.querySelector('#card .mode-top').scrollHeight<=document.querySelector('#card .mode-top').clientHeight+2 || document.querySelector('#export-top').disabled));
  console.log('PASS: V1.2 ratio exports, bounded edit history navigation, redo branching, restored photo and settings, year control, clear/reload');
  // V1.3: palettes, personal dates and portable editable project.
  await page.locator('#ratio-auto').check();
  await page.locator('#s-year').selectOption('2027');
  await page.locator('#s-month').selectOption('5');
  await page.locator('#file-input').setInputFiles({name:'test.png',mimeType:'image/png',buffer:image});
  await page.waitForFunction(()=>S.useUpload===true);
  await page.locator('#extract-palette').evaluate(e=>e.closest('details').open=true);
  await page.locator('#extract-palette').click();
  await page.waitForFunction(()=>document.querySelectorAll('.palette-choice').length===3);
  const beforePalette=await page.locator('#c-bg').inputValue();
  await page.locator('.palette-choice').first().click();
  assert.notEqual(await page.locator('#c-bg').inputValue(),beforePalette);
  await page.locator('#undo-btn').click();
  assert.equal(await page.locator('#c-bg').inputValue(),beforePalette);
  await page.locator('#redo-btn').click();
  await page.locator('#events-sec').evaluate(e=>e.open=true);
  await page.locator('#event-date').fill('2026-05-12');
  await page.locator('#event-label').fill('<b>纪念');
  await page.locator('#event-repeat').check();
  await page.locator('#event-add').click();
  assert.equal(await page.locator('#card .event-tag').textContent(),'<b>纪念');
  assert.equal(await page.locator('#card .event-tag b').count(),0);
  await page.locator('#tab-year').click();
  assert.equal(await page.locator('#card .event-dot').count(),1);
  await page.locator('#tab-top').click();
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='草稿已保存');
  await compareExport(page,'personal date portrait + sampled photo palette',150,[600,900]);
  await page.locator('#project-sec').evaluate(e=>e.open=true);
  const [projectDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#project-save').click()]);
  const projectBytes=await fs.readFile(await projectDownload.path());
  const project=JSON.parse(projectBytes.toString());
  assert.equal(project.format,'CalendarCard');assert.equal(project.project.state.useUpload,true);
  assert.deepEqual(project.project.events,[{date:'2026-05-12',label:'<b>纪念',repeat:true}]);
  const earlierColor=project.project.fields['c-bg'];
  await page.locator('#gallery button').first().click();
  await page.locator('#extract-palette').click();
  await page.waitForFunction(()=>document.querySelectorAll('.palette-choice').length===3);
  await page.locator('.palette-choice').last().click();
  await page.locator('#events-sec .event-item button').last().click();
  assert.equal(await page.locator('#card .event-tag').count(),0);
  await page.locator('#project-file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"CalendarCard","version":1,"project":{}}')});
  await page.waitForFunction(()=>document.querySelector('#project-status').textContent.includes('无效'));
  assert.equal(await page.evaluate(()=>S.useUpload),false);
  const invalid=JSON.parse(projectBytes.toString());invalid.project.fields['s-font']='invalid font';
  await page.locator('#project-file').setInputFiles({name:'invalid-fields.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});
  await page.waitForFunction(()=>document.querySelector('#project-status').textContent.includes('无效'));
  assert.equal(await page.evaluate(()=>S.useUpload),false);
  await page.locator('#project-file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:projectBytes});
  await page.waitForFunction(()=>document.querySelector('#project-status').textContent.includes('项目已打开'));
  assert.equal(await page.locator('#card .event-tag').textContent(),'<b>纪念');
  assert.equal(await page.locator('#c-bg').inputValue(),earlierColor);
  assert.equal(await page.evaluate(()=>S.uploadedImg),project.project.state.uploadedImg);
  await page.locator('#undo-btn').click();
  assert.equal(await page.evaluate(()=>S.useUpload),false);
  assert.equal(await page.locator('#card .event-tag').count(),0);
  await page.locator('#redo-btn').click();
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='草稿已保存');
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#draft-status').textContent==='已恢复本机草稿');
  assert.equal(await page.locator('#card .event-tag').textContent(),'<b>纪念');
  await compareExport(page,'restored portable project PNG',150,[600,900]);
  await page.locator('#events-sec').evaluate(e=>e.open=true);
  await page.locator('#events-sec .event-item button').first().click();
  await page.locator('#event-date').fill('2027-05-13');
  await page.locator('#event-label').fill('旅行');
  await page.locator('#event-repeat').uncheck();
  await page.locator('#event-add').click();
  assert.equal(await page.locator('#card .event-tag').textContent(),'旅行');
  assert.equal(await page.evaluate(()=>S.events.length),1);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS: V1.3 sampled photo palette, recurring date, escaped label, year mark, portable project, invalid import, undo/redo and draft restoration');
  // V2.0: project state stays separate from the single-card draft.
  await page.setViewportSize({width:1365,height:900});
  await page.waitForFunction(()=>!document.querySelector('#annual-create').disabled);
  // Seed a legacy V2.0 draft and exercise atomic migration before creating a new project.
  await page.evaluate(async()=>{
    const db=await openDraftDB();
    await draftTransaction(db,'readwrite',s=>s.put(createAnnual(workspaceAPI.capture()),ANNUAL_KEY));db.close();
  });
  await page.reload();
  await page.waitForFunction(()=>!document.querySelector('#annual-create').disabled);
  assert.equal(await page.locator('#annual-project-select option').count(),1);
  assert.match(await page.locator('#annual-project-select option').first().textContent(),/旧版迁移/);
  assert.equal(await page.evaluate(async()=>{const db=await openDraftDB();const old=await draftTransaction(db,'readonly',s=>s.get(ANNUAL_KEY));db.close();return old===undefined;}),true);
  await page.locator('#annual-resume').click();
  await page.waitForFunction(()=>!document.querySelector('#annual-active').hidden);
  await page.locator('#annual-exit').click();
  page.once('dialog',dialog=>dialog.accept());await page.locator('#annual-clear').click();
  await page.waitForFunction(()=>document.querySelector('#annual-resume').disabled&&document.querySelector('#annual-status').textContent.includes('已删除'));
  const soloBefore=await page.evaluate(()=>JSON.stringify(workspaceAPI.capture()));
  await page.locator('#annual-name').fill('原始作品');
  await page.locator('#annual-create').click();
  assert.equal(await page.locator('.annual-month').count(),12);
  assert.equal(await page.locator('#s-month').isDisabled(),true);
  assert.equal(await page.evaluate(()=>S.month),5);
  await page.locator('.annual-month').nth(0).click();
  assert.equal(await page.evaluate(()=>S.useUpload),false);
  await page.locator('#c-bg').evaluate(e=>{e.value='#123456';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('.annual-month').nth(4).click();
  assert.equal(await page.evaluate(()=>S.useUpload),true);
  assert.notEqual(await page.locator('#c-bg').inputValue(),'#123456');
  await page.locator('.annual-month').nth(0).click();
  assert.equal(await page.locator('#c-bg').inputValue(),'#123456');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#annual-photos').setInputFiles([{name:'01.png',mimeType:'image/png',buffer:image},{name:'02.png',mimeType:'image/png',buffer:await sharp({create:{width:300,height:200,channels:3,background:'#bc6732'}}).png().toBuffer()}]);
  await page.waitForFunction(()=>document.querySelector('#annual-status').textContent.includes('分配'));
  const janPhoto=await page.evaluate(()=>S.uploadedImg);
  await page.locator('.annual-month').nth(1).click();
  assert.notEqual(await page.evaluate(()=>S.uploadedImg),janPhoto);
  await page.locator('.annual-month').nth(0).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#annual-sync').click();
  await page.locator('.annual-month').nth(1).click();
  assert.equal(await page.locator('#c-bg').inputValue(),'#123456');
  assert.notEqual(await page.evaluate(()=>S.uploadedImg),janPhoto);
  const [annualJSON]=await Promise.all([page.waitForEvent('download'),page.locator('#annual-save').click()]);
  const annualBytes=await fs.readFile(await annualJSON.path());
  const annualProject=JSON.parse(annualBytes.toString());
  assert.equal(annualProject.format,'CalendarCardAnnual');
  assert.equal(annualProject.project.months.length,12);
  assert.equal(annualProject.project.months[4].state.useUpload,true);
  await page.locator('#annual-exit').click();
  assert.equal(await page.evaluate(()=>JSON.stringify(workspaceAPI.capture())),soloBefore);
  await page.reload();
  await page.waitForFunction(()=>!document.querySelector('#annual-resume').disabled);
  await page.locator('#annual-resume').click();
  await page.waitForFunction(()=>!document.querySelector('#annual-active').hidden);
  assert.equal(await page.evaluate(()=>S.month),2);
  assert.equal(await page.locator('#c-bg').inputValue(),'#123456');
  const beforeBatch=await page.evaluate(()=>JSON.stringify(workspaceAPI.capture()));
  // The gallery is a raster render of each complete card, not its source photo.
  await page.locator('#annual-overview').click();
  await page.waitForFunction(()=>!document.querySelector('#annual-overview-dialog').hidden,{},{timeout:120000});
  assert.equal(await page.locator('#annual-overview-grid img').count(),12);
  const previewSrc=await page.locator('#annual-overview-grid img').nth(1).getAttribute('src');
  const previewMeta=await sharp(Buffer.from(previewSrc.split(',')[1],'base64')).metadata();
  assert.ok(previewMeta.height>previewMeta.width&&previewMeta.height>=240&&previewMeta.height<=280);
  await page.locator('#annual-overview-close').click();
  assert.equal(await page.evaluate(()=>JSON.stringify(workspaceAPI.capture())),beforeBatch);

  // Cancellation restores the same month and generates no file.
  await page.locator('#annual-zip').click();
  await page.locator('#annual-cancel').click();
  await page.waitForFunction(()=>document.querySelector('#annual-progress').hidden);
  assert.equal(await page.evaluate(()=>JSON.stringify(workspaceAPI.capture())),beforeBatch);
  assert.ok((await page.locator('#annual-status').textContent()).includes('取消'));
  const [zipDownload]=await Promise.all([page.waitForEvent('download',{timeout:120000}),page.locator('#annual-zip').click()]);
  const zip=await fs.readFile(await zipDownload.path());
  let pos=0,months=0;
  while(zip.readUInt32LE(pos)===0x04034b50){
    const size=zip.readUInt32LE(pos+18),nameLen=zip.readUInt16LE(pos+26),name=zip.toString('utf8',pos+30,pos+30+nameLen);
    assert.equal(name,'2027-'+String(++months).padStart(2,'0')+'.png');
    const png=zip.subarray(pos+30+nameLen,pos+30+nameLen+size);
    const metadata=await sharp(png).metadata();assert.deepEqual([metadata.width,metadata.height,metadata.density],[600,900,150]);
    pos+=30+nameLen+size;
  }
  assert.equal(months,12);assert.equal(zip.readUInt32LE(pos),0x02014b50);
  await page.waitForFunction(()=>document.querySelector('#annual-progress').hidden);
  assert.equal(await page.evaluate(()=>JSON.stringify(workspaceAPI.capture())),beforeBatch);
  const [pdfDownload]=await Promise.all([page.waitForEvent('download',{timeout:120000}),page.locator('#annual-pdf').click()]);
  const pdf=await fs.readFile(await pdfDownload.path());assert.ok(pdf.toString('latin1').includes('/Count 12'));
  assert.equal((pdf.toString('latin1').match(/\/MediaBox \[0 0 288\.0000 432\.0000\]/g)||[]).length,12);
  await page.waitForFunction(()=>document.querySelector('#annual-progress').hidden);
  assert.equal(await page.evaluate(()=>JSON.stringify(workspaceAPI.capture())),beforeBatch);
  // Physical-size 300 DPI imposition: two 4x6 portraits per A4 landscape sheet.
  assert.match(await page.locator('#annual-print-plan').textContent(),/6 张纸/);
  await page.locator('#annual-dpi').selectOption('300');
  const [printDownload]=await Promise.all([page.waitForEvent('download',{timeout:180000}),page.locator('#annual-print').click()]);
  const printPDF=await fs.readFile(await printDownload.path());
  assert.match(printPDF.toString('latin1'),/\/Count 6/);
  assert.equal((printPDF.toString('latin1').match(/\/Width 1200 \/Height 1800/g)||[]).length,12);
  await page.waitForFunction(()=>document.querySelector('#annual-progress').hidden);
  assert.equal(await page.evaluate(()=>JSON.stringify(workspaceAPI.capture())),beforeBatch);
  await page.locator('#annual-dpi').selectOption('150');
  console.log('PASS: V2.2 300 DPI imposition, six sheets and 12 original-size cards');
  if(process.env.CALENDAR_QA_ARTIFACT_DIR){await fs.mkdir(process.env.CALENDAR_QA_ARTIFACT_DIR,{recursive:true});await fs.writeFile(path.join(process.env.CALENDAR_QA_ARTIFACT_DIR,'annual.zip'),zip);await fs.writeFile(path.join(process.env.CALENDAR_QA_ARTIFACT_DIR,'annual.pdf'),pdf);await fs.writeFile(path.join(process.env.CALENDAR_QA_ARTIFACT_DIR,'imposed.pdf'),printPDF);}
  await page.locator('#annual-exit').click();
  await page.locator('#annual-file').setInputFiles({name:'bad-annual.json',mimeType:'application/json',buffer:Buffer.from('{"format":"CalendarCardAnnual","version":1,"project":{}}')});
  await page.waitForFunction(()=>document.querySelector('#annual-status').textContent.includes('无效'));
  assert.equal(await page.locator('#annual-active').isVisible(),false);
  await page.locator('#annual-file').setInputFiles({name:'annual.json',mimeType:'application/json',buffer:annualBytes});
  await page.waitForFunction(()=>!document.querySelector('#annual-active').hidden);
  assert.equal(await page.evaluate(()=>S.month),2);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#annual-exit').click();
  // Imported project is a separate entry; rename and duplicate it, edit the copy, then verify isolation.
  assert.equal(await page.locator('#annual-project-select option').count(),2);
  const importedId=await page.locator('#annual-project-select').inputValue();
  await page.locator('#annual-name').fill('导入作品');
  await page.locator('#annual-rename').click();
  await page.waitForFunction(()=>document.querySelector('#annual-status').textContent.includes('重命名'));
  await page.locator('#annual-duplicate').click();
  await page.waitForFunction(()=>!document.querySelector('#annual-active').hidden);
  await page.locator('#c-bg').evaluate(e=>{e.value='#abcdef';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#annual-exit').click();
  assert.equal(await page.locator('#annual-project-select option').count(),3);
  const copiedId=await page.locator('#annual-project-select').inputValue();
  await page.locator('#annual-project-select').selectOption(importedId);
  await page.locator('#annual-resume').click();
  await page.waitForFunction(()=>!document.querySelector('#annual-active').hidden);
  assert.equal(await page.locator('#c-bg').inputValue(),'#123456');
  await page.locator('#annual-exit').click();
  await page.reload();
  await page.waitForFunction(()=>!document.querySelector('#annual-create').disabled);
  assert.equal(await page.locator('#annual-project-select option').count(),3);
  await page.locator('#annual-project-select').selectOption(copiedId);
  await page.locator('#annual-resume').click();
  await page.waitForFunction(()=>!document.querySelector('#annual-active').hidden);
  assert.equal(await page.locator('#c-bg').inputValue(),'#abcdef');
  await page.locator('#annual-exit').click();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#annual-clear').click();
  await page.waitForFunction(()=>document.querySelector('#annual-status').textContent.includes('已删除'));
  await page.reload();
  await page.waitForFunction(()=>!document.querySelector('#annual-create').disabled);
  assert.equal(await page.locator('#annual-project-select option').count(),2);
  assert.equal(await page.evaluate(()=>S.month),5);
  console.log('PASS: V2.1 migration, library create/import, rename, duplicate isolation, deletion, persistence, full-card overview');
  assert.deepEqual(errors,[]);
  console.log('PASS: V2.0 month isolation, batch photo assignment, style sync, solo restoration, reload/resume, 12 PNG ZIP, 12-page PDF, JSON roundtrip and mobile width');
 } finally { await browser?.close();server.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
