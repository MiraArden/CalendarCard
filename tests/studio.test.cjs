const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const studio=fs.readFileSync(path.join(root,'studio.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const ctx=vm.createContext({setMode(){},render(){},doExport(){},Blob,Uint8Array,DataView,console});
vm.runInContext(studio,ctx);
const evalIn=code=>vm.runInContext(code,ctx);
test('all print sizes have correct pixel dimensions and preview ratio',()=>{
 for(const size of ['4x6','5x7','a4','a5','sq','land-4x6','land-5x7','land-a4','land-a5']){
   const d=evalIn('printDimensions("'+size+'","top",300)');
   assert.ok(Math.abs(d.w/d.h-d.inW/d.inH)<1e-10);
   assert.equal(d.pixelW,Math.round(d.inW*300));assert.equal(d.pixelH,Math.round(d.inH*300));
 }
 assert.equal(evalIn('printDimensions("4x6","top").pixelW'),1200);
 assert.equal(evalIn('printDimensions("4x6","top").pixelH'),1800);
 assert.equal(evalIn('printDimensions("land-a4","year").pixelW'),3508);
});
test('mode switching normalizes orientation and keeps square',()=>{
 assert.equal(evalIn('orientedSize("a5","left")'),'land-a5');
 assert.equal(evalIn('orientedSize("land-a4","top")'),'a4');
 assert.equal(evalIn('orientedSize("sq","left")'),'sq');
});
test('overlay and preset text are escaped',()=>{
 assert.equal(evalIn('escapeHtml("<img src=x>&")'),'&lt;img src=x&gt;&amp;');
 assert.match(html,/escapeHtml\(S\.ovText\)/);assert.match(html,/escapeHtml\(p\.name\)/);
});
test('PNG pHYs is replaced with actual DPI and valid CRC',async()=>{
 // Existing 1x1 PNG fixture, generated from base64 and not a product image.
 const input=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aACcAAAAASUVORK5CYII=','base64');
 const first=await ctx.pngWithDpi(new Blob([input]),300);
 const second=await ctx.pngWithDpi(first,450);const bytes=Buffer.from(await second.arrayBuffer());
 let pos=8,count=0;
 while(pos+12<=bytes.length){
   const len=bytes.readUInt32BE(pos),type=bytes.toString('ascii',pos+4,pos+8);
   if(type==='pHYs'){count++;assert.equal(bytes.readUInt32BE(pos+8),17717);assert.equal(bytes.readUInt32BE(pos+12),17717);assert.equal(bytes[pos+16],1);assert.equal(bytes.readUInt32BE(pos+17),ctx.crc32(bytes.subarray(pos+4,pos+17)));}
   pos+=len+12;
 }
 assert.equal(count,1);
});
test('all inline JavaScript blocks parse',()=>{
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(match[1].trim())new vm.Script(match[1]);
});
test('photo flattening uses centered cover crop and normalized drag shift',()=>{
 const a=evalIn('coverCrop(1200,600,600,600,100,0,0)');
 assert.equal(a.width,1200);assert.equal(a.height,1200);assert.equal(a.x,0);assert.equal(a.y,-300);
 const b=evalIn('coverCrop(1200,600,600,600,150,10,-10)');
 assert.equal(b.width,1800);assert.equal(b.x,-180);assert.equal(b.y,-660);
});

test('export snapshot is stable after the editor state changes',()=>{
 const state={mode:'top',year:2027,month:1,size:'4x6',useUpload:true,uploadedImg:'photo-a',zm:125,ix:5,iy:0,br:100,ct:100,st:100};
 const shot=ctx.captureExportSettings(state,300);
 state.year=2028;state.month=9;state.uploadedImg='photo-b';state.zm=180;
 assert.equal(shot.uploadedImg,'photo-a');assert.equal(shot.zm,125);
 assert.equal(ctx.exportFileName(shot),'日历卡片_2027年1月_300dpi.png');
 assert.ok(Object.isFrozen(shot));
});
test('PNG DPI writer rejects bad signatures and truncated data',async()=>{
 const input=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aACcAAAAASUVORK5CYII=','base64');
 await assert.rejects(ctx.pngWithDpi(new Blob(['not png']),300),/PNG/);
 await assert.rejects(ctx.pngWithDpi(new Blob([input.subarray(0,input.length-12)]),300),/PNG/);
 await assert.rejects(ctx.pngWithDpi(new Blob([input]),0),/DPI/);
});
test('CSS linear geometry projects onto all rectangle corners',()=>{
 const a=ctx.gradientGeometry({kind:'linear',angle:90},400,200);
 assert.ok(Math.abs(a.x0)<1e-9);assert.ok(Math.abs(a.x1-400)<1e-9);
 assert.ok(Math.abs(a.y0-100)<1e-9);assert.ok(Math.abs(a.y1-100)<1e-9);
 const b=ctx.gradientGeometry({kind:'linear',angle:180},400,200);
 assert.ok(Math.abs(b.y0)<1e-9);assert.ok(Math.abs(b.y1-200)<1e-9);
});
test('radial ellipse reaches the farthest corner',()=>{
 const g=ctx.gradientGeometry({kind:'radial',center:[.4,.3]},400,200);
 assert.equal(g.cx,160);assert.equal(g.cy,60);
 assert.ok(Math.abs(((400-g.cx)/g.rx)**2+((200-g.cy)/g.ry)**2-1)<1e-9);
});
test('export snapshot keeps the selected gallery background',()=>{
 const state={galleryKey:'sakura',br:60,ct:120,st:80};
 const snapshot=ctx.captureExportSettings(state,300);
 state.galleryKey='night';state.br=100;
 assert.equal(snapshot.galleryKey,'sakura');
 assert.equal(ctx.backgroundFilter(snapshot),'brightness(60%) contrast(120%) saturate(80%)');
});
