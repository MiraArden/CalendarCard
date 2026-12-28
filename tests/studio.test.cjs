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

vm.runInContext(fs.readFileSync(path.join(root,'design.js'),'utf8'),ctx);
test('personal dates validate actual Gregorian dates and recurrence keys',()=>{
 assert.equal(ctx.validEvent({date:'2028-02-29',label:'闰日',repeat:true}),true);
 assert.equal(ctx.validEvent({date:'2027-02-29',label:'生日',repeat:false}),false);
 assert.equal(ctx.validEvent({date:'2027-04-31',label:'旅行',repeat:false}),false);
 assert.equal(ctx.validEvent({date:'2027-04-30',label:'1234567890123',repeat:false}),false);
 assert.equal(ctx.validateEvents([{date:'2027-05-01',label:'A',repeat:true},{date:'2028-05-01',label:'B',repeat:true}]),false);
});
test('exact year date overrides annual date; leap day does not shift',()=>{
 const events=[{date:'2028-02-29',label:'闰日',repeat:true},{date:'2032-02-29',label:'特殊闰日',repeat:false}];
 assert.equal(ctx.eventForDate(events,2032,2,29).label,'特殊闰日');
 assert.equal(ctx.eventForDate(events,2027,2,28),undefined);
 assert.equal(ctx.eventForDate(events,2028,2,29).label,'闰日');
 assert.match(ctx.eventMark({label:'<tag>'},false,'#334455'),/&lt;tag&gt;/);
});
test('local color recommendations are deterministic and meet 4.5:1 contrast',()=>{
 const samples=Uint8Array.from([240,220,190,255,121,10,45,255,55,155,40,255,0,0,0,0]);
 const palettes=ctx.recommendPalettes(samples);
 assert.equal(palettes.length,3);
 assert.equal(JSON.stringify(palettes),JSON.stringify(ctx.recommendPalettes(samples)));
 const rgb=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
 for(const p of palettes){
   assert.ok(ctx.contrastRatio(rgb(p.ink),rgb(p.bg))>=4.5);
   assert.ok(ctx.contrastRatio(rgb(p.accent),rgb(p.bg))>=4.5);
 }
 assert.throws(()=>ctx.recommendPalettes(Uint8Array.from([1,2,3,0])),/像素/);
});

ctx.TextEncoder=TextEncoder;
vm.runInContext(fs.readFileSync(path.join(root,'annual.js'),'utf8'),ctx);
test('annual collection initializes 12 independent months and keeps only active photo',()=>{
 const source={version:1,fields:{'s-year':'2027','s-month':'5','s-size':'4x6','r-br':'80','r-ix':'5','ov-text':'a'},state:{mode:'top',galleryKey:'jianming',useUpload:true,uploadedImg:'data'},lastMonthSize:'4x6',events:[{date:'2027-05-01',label:'A',repeat:false}]};
 const collection=ctx.createAnnual(source);
 assert.equal(collection.months.length,12);assert.equal(collection.selected,4);
 assert.equal(collection.months[4].state.uploadedImg,'data');assert.equal(collection.months[0].state.uploadedImg,null);
 assert.equal(collection.months[0].fields['r-br'],'100');
 assert.equal(collection.months[11].fields['s-month'],'12');
 collection.months[0].events[0].label='B';assert.equal(collection.months[1].events[0].label,'A');
 assert.equal(ctx.isAnnual(collection,()=>true),true);
 collection.months[11].fields['s-month']='1';assert.equal(ctx.isAnnual(collection,()=>true),false);
});
test('style sync preserves month-specific photo, text, crop and events',()=>{
 const src={version:1,fields:{'s-year':'2027','s-month':'1','c-bg':'#222222','r-zm':'100','ov-text':'src'},state:{mode:'left',useUpload:true,uploadedImg:'photo1',galleryKey:'a'},events:[]};
 const dst={version:1,fields:{'s-year':'2027','s-month':'2','c-bg':'#ffffff','r-zm':'120','ov-text':'dst'},state:{mode:'top',useUpload:true,uploadedImg:'photo2',galleryKey:'b'},events:[{date:'2027-02-01',label:'B',repeat:false}]};
 const out=ctx.synchronizeAnnual(src,dst);
 assert.equal(out.fields['c-bg'],'#222222');assert.equal(out.state.mode,'left');assert.equal(out.state.uploadedImg,'photo2');
 assert.equal(out.fields['s-month'],'2');assert.equal(out.fields['r-zm'],'120');assert.equal(out.fields['ov-text'],'dst');assert.equal(out.events[0].label,'B');
});
test('ZIP store headers, CRC and central directory offsets are valid',async()=>{
 const zip=Buffer.from(await (await ctx.buildAnnualZip([{name:'2027-01.png',blob:new Blob(['test'])}])).arrayBuffer());
 assert.equal(zip.readUInt32LE(0),0x04034b50);assert.equal(zip.readUInt32LE(14),ctx.crc32(Buffer.from('test')));
 const end=zip.length-22,central=zip.readUInt32LE(end+16);assert.equal(zip.readUInt32LE(central),0x02014b50);
 assert.equal(zip.readUInt16LE(end+10),1);assert.equal(zip.readUInt32LE(central+42),0);
});
test('PDF page sizes and xref offsets are correct',async()=>{
 const pdf=Buffer.from(await ctx.buildAnnualPdf([{inW:4,inH:6,width:600,height:900,blob:new Blob(['JPEG'])}]).arrayBuffer()).toString();
 assert.match(pdf,/\/MediaBox \[0 0 288\.0000 432\.0000\]/);assert.match(pdf,/\/Count 1/);
 const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(xref,xref+4),'xref');
 const entries=pdf.slice(xref).split('\n').slice(3,8);
 for(let i=0;i<entries.length;i++){const offset=Number(entries[i].slice(0,10));assert.ok(pdf.slice(offset).startsWith((i+1)+' 0 obj'));}
});

test('V2.1 library metadata validation rejects duplicate identities and invalid selection',()=>{
 const first=ctx.projectMeta('project-1',{year:2027},'  自定义  ',123);
 assert.equal(first.name,'自定义');assert.equal(first.updated,123);
 assert.equal(ctx.validLibrary({version:2,entries:[first],selected:first.id}),true);
 assert.equal(ctx.validLibrary({version:2,entries:[first,first],selected:first.id}),false);
 assert.equal(ctx.validLibrary({version:2,entries:[first],selected:'missing'}),false);
 assert.equal(ctx.validLibrary({version:2,entries:[{...first,id:'bad:/'}],selected:null}),false);
});
test('V2.1 independent project duplication copies monthly fields and events',()=>{
 const source={version:1,fields:{'s-year':'2027','s-month':'5','s-size':'4x6','r-br':'80'},state:{mode:'top',galleryKey:'jianming',useUpload:true,uploadedImg:'data'},events:[{date:'2027-05-01',label:'A',repeat:false}]};
 const project=ctx.createAnnual(source),copy=ctx.duplicateAnnual(project);
 copy.months[4].fields['r-br']='40';copy.months[4].events[0].label='B';
 assert.equal(project.months[4].fields['r-br'],'80');assert.equal(project.months[4].events[0].label,'A');
 assert.equal(copy.months[4].state.uploadedImg,'data');
});
test('CRC32 IEEE reference vector',()=>assert.equal(ctx.crc32(Buffer.from('123456789')),0xcbf43926));

test('V2.2 A4 landscape packs 12 original-size 4x6 portrait cards onto six sheets',()=>{
 const cards=Array.from({length:12},()=>({inW:4,inH:6}));
 const sheets=ctx.planImposition(cards,'a4-land');
 assert.equal(sheets.length,6);
 assert.deepEqual(Array.from(sheets.flatMap(s=>s.items.map(i=>i.index))),Array.from({length:12},(_,i)=>i));
 for(const s of sheets){assert.equal(s.items.length,2);assert.ok(Math.abs(s.width-841.88976)<.001);assert.ok(Math.abs(s.height-595.27559)<.001);for(const i of s.items){assert.equal(i.w,288);assert.equal(i.h,432);assert.ok(i.x>=8*72/25.4-1e-5&&i.y>=8*72/25.4-1e-5);assert.ok(i.x+i.w<=s.width-8*72/25.4+1e-5&&i.y+i.h<=s.height-8*72/25.4+1e-5);}assert.ok(s.items[1].x-s.items[0].x-288>=8*72/25.4-1e-5);}
});
test('V2.2 mixed dimensions preserve input order and do not overlap; oversized sheets are rejected',()=>{
 const cards=[{inW:6,inH:4},{inW:4,inH:6},{inW:5,inH:7},{inW:6,inH:6},{inW:4,inH:6}];
 const sheets=ctx.planImposition(cards,'a3-land');
 assert.deepEqual(Array.from(sheets.flatMap(s=>s.items.map(i=>i.index))),[0,1,2,3,4]);
 for(const s of sheets)for(const a of s.items)for(const b of s.items)if(a!==b)assert.ok(a.x+a.w<=b.x+1e-5||b.x+b.w<=a.x+1e-5||a.y+a.h<=b.y+1e-5||b.y+b.h<=a.y+1e-5);
 assert.throws(()=>ctx.planImposition([{inW:210/25.4,inH:297/25.4}],'a4'),/无法按原尺寸/);
 assert.throws(()=>ctx.planImposition(cards,'bad'),/不支持/);
});
test('V2.2 imposed PDF xrefs, original-size matrices and optional vector crop marks',async()=>{
 const cards=Array.from({length:3},()=>({inW:4,inH:6,width:1200,height:1800,blob:new Blob([Uint8Array.from([255,216,255,217])])}));
 for(const mark of [true,false]){
  const pdf=Buffer.from(await ctx.buildImposedPdf(cards,'a4-land',mark).arrayBuffer()).toString('latin1');
  assert.match(pdf,/\/Count 2/);assert.equal((pdf.match(/288\.00000 0\.00000 0\.00000 432\.00000/g)||[]).length,3);
  assert.equal((pdf.match(/ l S/g)||[]).length,mark?24:0);
  const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);const lines=pdf.slice(xref).split('\n');const count=Number(lines[1].split(' ')[1]);
  for(let i=1;i<count;i++)assert.ok(pdf.slice(Number(lines[i+2].slice(0,10))).startsWith(i+' 0 obj'));
 }
});

vm.runInContext(fs.readFileSync(path.join(root,'templates.js'),'utf8'),ctx);
test('V2.3 portable style whitelists fields and excludes photo, dates, text and events',()=>{
 const fields=Object.fromEntries(evalIn('TEMPLATE_FIELDS').map(k=>[k,'sample']));fields['s-size']='4x6';
 const snapshot={fields:{...fields,'s-year':'2027','s-month':'5','ov-text':'Private text','r-zm':'140'},state:{mode:'top',align:'center',yearPos:'tl',ovImgPos:'cc',uploadedImg:'Private photo',useUpload:true},events:[{label:'Private event'}]};
 const template=ctx.makeTemplate(snapshot,'  My style  ');const json=JSON.stringify(template);
 assert.equal(template.name,'My style');assert.doesNotMatch(json,/Private|uploadedImg|s-year|s-month|ov-text|r-zm|events/);
 const target={...snapshot,fields:{...snapshot.fields,'s-year':'2028','s-month':'2'},state:{...snapshot.state,mode:'left'}};
 const merged=ctx.mergeTemplate(template,target,()=>true);
 assert.equal(merged.fields['s-year'],'2028');assert.equal(merged.fields['s-size'],'land-4x6');assert.equal(merged.state.mode,'left');assert.equal(merged.state.uploadedImg,'Private photo');assert.equal(merged.fields['ov-text'],'Private text');assert.equal(merged.events,target.events);
 assert.throws(()=>ctx.mergeTemplate({...template,fields:{...template.fields,'ov-text':'injection'}},target,()=>true),/无效/);
 assert.throws(()=>ctx.mergeTemplate(template,target,()=>false),/无效样式/);
});
test('V2.3 template imports never silently overwrite same-name records',()=>{
 const items=[{name:'Style'},{name:'Style (2)'}];assert.equal(ctx.uniqueTemplateName('Style',items),'Style (3)');
 const long='x'.repeat(40);assert.equal(ctx.uniqueTemplateName(long,[{name:long}]).length,40);
 assert.throws(()=>ctx.uniqueTemplateName(' ',[]),/请输入/);
});

vm.runInContext(fs.readFileSync(path.join(root,'time.js'),'utf8'),ctx);
test('V3.0 alpha 100-day challenge spans leap days and calendar years without DST drift',()=>{
 assert.equal(ctx.dayAt('2028-02-28',1),'2028-02-29');assert.equal(ctx.dayAt('2028-02-28',2),'2028-03-01');assert.equal(ctx.dayAt('2027-12-30',3),'2028-01-02');assert.equal(ctx.dayAt('2027-02-29',0),null);
 const p={format:'CalendarCardChallenge',version:1,title:'100 天',goal:'复习',start:'2027-12-30',theme:'linen',done:Array(100).fill(false)};
 assert.equal(ctx.validChallenge(p),true);assert.equal(ctx.dayAt(p.start,99),'2028-04-07');assert.equal(ctx.validChallenge({...p,done:[true]}),false);assert.equal(ctx.validChallenge({...p,theme:'invalid'}),false);
});

vm.runInContext(fs.readFileSync(path.join(root,'wallpaper.js'),'utf8'),ctx);
test('V3.0 alpha.2 wall calendar respects leap year and both week starts',()=>{
 const mon=Array.from(ctx.wallMonth(2028,2,1)),sun=Array.from(ctx.wallMonth(2028,2,0));
 assert.equal(mon.indexOf(1),1);assert.equal(sun.indexOf(1),2);assert.equal(mon.filter(Boolean).length,29);assert.equal(ctx.wallMonth(2027,2,1).filter(Boolean).length,28);
});
test('wallpaper cover crop preserves aspect and bounds at extreme offsets',()=>{
 for(const [zoom,x,y] of [[100,0,0],[250,100,100],[150,50,70]]){
   const [sx,sy,w,h]=ctx.wallCrop(1200,800,600,1300,zoom,x,y);
   assert.ok(sx>=0&&sy>=0&&sx+w<=1200.00001&&sy+h<=800.00001);assert.ok(Math.abs(w/h-600/1300)<1e-9);
 }
});

vm.runInContext(fs.readFileSync(path.join(root,'memory.js'),'utf8'),ctx);
test('annual memory has 12 independent months, valid years and validated image records',()=>{
 const p=ctx.blankMemory(2028);p.months[0].note='First';assert.equal(p.months[1].note,'');
 assert.equal(ctx.validMemory(p),true);assert.equal(ctx.validMemory({...p,year:2100}),false);
 p.months[0].blob=new Blob(['x'],{type:'image/png'});assert.equal(ctx.validMemory(p),false);p.months[0].blob=new Blob(['x'],{type:'image/jpeg'});assert.equal(ctx.validMemory(p),true);
});
test('annual memory tile geometry fits poster and photos crop within source',()=>{
 const tiles=Array.from({length:12},(_,i)=>ctx.memoryTile(i));assert.ok(tiles.every(t=>t.x>=32&&t.y>=152&&t.x+t.w<=568&&t.y+t.h<=734));
 const [x,y,w,h]=ctx.memoryCrop(400,800,170,99);assert.ok(x>=0&&y>=0&&x+w<=400.00001&&y+h<=800.00001);assert.ok(Math.abs(w/h-170/99)<1e-9);
});
test('memory backup validates schema, exact month count, bounded base64 and metadata',()=>{
 const p={format:'CalendarCardMemory',version:1,year:2028,title:'Memory',theme:'linen',months:Array.from({length:12},()=>({note:'',photo:null}))};
 assert.equal(ctx.validMemoryBackup(p),true);
 for(const bad of [{...p,format:'other'},{...p,version:2},{...p,year:2100},{...p,months:p.months.slice(1)},{...p,title:' '},{...p,theme:'other'}])assert.equal(ctx.validMemoryBackup(bad),false);
 p.months[0].photo='data:image/jpeg;base64,xx';assert.equal(ctx.validMemoryBackup(p),false);p.months[0].photo='/9j/';assert.equal(ctx.validMemoryBackup(p),true);p.months[0].photo='AAAA'.repeat(700000);assert.equal(ctx.validMemoryBackup(p),false);
});
test('memory JPEG header bounds dimensions before image decoding',()=>{
 const jpeg=Uint8Array.from([255,216,255,192,0,8,8,4,176,3,32,1,255,217]);
 assert.equal(ctx.memoryJpegDimensions(jpeg).width,800);assert.equal(ctx.memoryJpegDimensions(jpeg).height,1200);
 assert.equal(ctx.memoryJpegDimensions(jpeg.slice(0,8)),null);assert.equal(ctx.memoryJpegDimensions(Uint8Array.from([255,216,255,218])),null);
});

vm.runInContext(fs.readFileSync(path.join(root,'habits.js'),'utf8'),ctx);
test('monthly habits validate month length, leap years, bounds, and independent habits',()=>{
 assert.equal(ctx.habitDays('2028-02'),29);assert.equal(ctx.habitDays('2027-02'),28);assert.equal(ctx.habitDays('2026-04'),30);assert.equal(ctx.habitDays('2100-01'),0);
 const p=ctx.blankHabits('2028-02');p.habits.push(ctx.newHabit('运动',29));p.habits[0].done[0]=true;assert.equal(p.habits[1].done[0],false);assert.equal(ctx.validHabits(p),true);assert.equal(ctx.validHabits({...p,period:'2027-02'}),false);
 p.habits.push(ctx.newHabit('x',29),ctx.newHabit('y',29),ctx.newHabit('z',29),ctx.newHabit('overflow',29));assert.equal(ctx.validHabits(p),false);
});
test('habit count and longest streak handle gaps and trailing completion',()=>{
 const h={name:'read',done:[true,true,false,true,true,true,false,true]};assert.equal(ctx.habitStats(h).count,6);assert.equal(ctx.habitStats(h).longest,3);
});

Object.assign(ctx,{crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa});
vm.runInContext(fs.readFileSync(path.join(root,'capsule.js'),'utf8'),ctx);
test('capsule date validation and encrypted roundtrip, random salt/IV, wrong password and tamper rejection',async()=>{
 const letter={title:'Future',message:'一封信'},password='long unique password';
 assert.equal(ctx.capsuleDate('2028-02-29'),true);assert.equal(ctx.capsuleDate('2027-02-29'),false);
 const a=await ctx.sealCapsule(letter,'2028-02-29',password),b=await ctx.sealCapsule(letter,'2028-02-29',password);
 assert.equal(ctx.validCapsule(a),true);assert.notEqual(a.salt,b.salt);assert.notEqual(a.iv,b.iv);assert.ok(!JSON.stringify(a).includes('一封信'));const opened=await ctx.openCapsule(a,password);assert.equal(opened.message,letter.message);
 await assert.rejects(ctx.openCapsule(a,'wrong password'));await assert.rejects(ctx.openCapsule({...a,openDate:'2028-03-01'},password));assert.equal(ctx.validCapsule({...a,rounds:1}),false);
 await assert.rejects(ctx.sealCapsule(letter,'2028-02-29','short'));
});
test('capsule handles maximum escaped message and rejects altered ciphertext',async()=>{
 const password='long unique password',message='X'+String.fromCharCode(1).repeat(3999),p=await ctx.sealCapsule({title:'X',message},'2028-02-29',password);
 assert.equal(ctx.validCapsule(p),true);assert.equal((await ctx.openCapsule(p,password)).message,message);
 const ciphertext=(p.ciphertext[0]==='A'?'B':'A')+p.ciphertext.slice(1);await assert.rejects(ctx.openCapsule({...p,ciphertext},password));
});

vm.runInContext(fs.readFileSync(path.join(root,'creative.js'),'utf8'),ctx);
test('creative navigation resolves only six known editors and rejects untrusted recent IDs',()=>{
 assert.equal(ctx.creativeToolByPath('/').id,'calendar');assert.equal(ctx.creativeToolByPath('/sub/index.html').id,'calendar');
 assert.equal(ctx.creativeToolByPath('/sub/habits.html').id,'habits');assert.equal(ctx.creativeToolByPath('/create.html'),null);assert.equal(ctx.creativeToolByPath('/unknown.html'),null);
 assert.equal(ctx.creativeToolById('https://evil.example'),null);assert.equal(ctx.creativeToolById('__proto__'),null);assert.equal(ctx.creativeToolById('capsule').href,'capsule.html');
 const hub=fs.readFileSync(path.join(root,'create.html'),'utf8');for(const name of ['calendar','wallpaper','memory','challenge','habits','capsule'])assert.equal((hub.match(new RegExp('data-tool="'+name+'"','g'))||[]).length,1);
});

test('habit carry advances valid months and copies only names/title/theme without shared history',()=>{
 assert.equal(ctx.habitShiftMonth('2028-12',1),'2029-01');assert.equal(ctx.habitShiftMonth('2028-01',-1),'2027-12');
 assert.equal(ctx.habitShiftMonth('2099-12',1),null);assert.equal(ctx.habitShiftMonth('2000-01',-1),null);assert.equal(ctx.habitShiftMonth('bad',1),null);
 const source=ctx.blankHabits('2028-01');source.habits[0].done[0]=true;source.habits.push(ctx.newHabit('运动',31));source.theme='forest';source.title='计划';
 const next=ctx.carryHabits(source);assert.equal(next.period,'2028-02');assert.equal(next.theme,'forest');assert.equal(next.title,'计划');assert.equal(next.habits[0].done.length,29);assert.equal(next.habits[1].name,'运动');assert.equal(next.habits[0].done.some(Boolean),false);
 next.habits[0].done[2]=true;assert.equal(source.habits[0].done[2],false);assert.equal(source.habits[0].done[0],true);assert.equal(ctx.carryHabits(ctx.blankHabits('2099-12')),null);
});

test('offline shell contains each local page dependency and no duplicate or non-static paths',()=>{
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');const match=sw.match(/const SHELL=\[([^\]]+)\]/);assert.ok(match);
 const assets=[...match[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);assert.equal(new Set(assets).size,assets.length);
 for(const asset of assets){assert.match(asset,/^[a-zA-Z0-9_/-]+\.[a-zA-Z0-9.]+$/);assert.ok(fs.statSync(path.join(root,asset)).isFile());}
 for(const f of assets.filter(a=>a.endsWith('.html'))){const html=fs.readFileSync(path.join(root,f),'utf8');
  for(const [,url] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
   if(url==='./'||url.startsWith('#')||url.startsWith('/')||/^https?:/.test(url)||!/[.](?:html|css|js|svg|webmanifest)$/.test(url))continue;
   assert.ok(assets.includes(url),f+' missing shell asset '+url);
  }
 }
 assert.ok(!assets.some(a=>/analytics|insights|json|photo|backup/.test(a)));
});

test('memory autosave keeps at most one active write and newest pending snapshot; reports latest result',async()=>{
 const writes=[],results=[];let finish;
 const enqueue=ctx.memorySaveQueue(p=>{writes.push(p);return new Promise((resolve,reject)=>{finish={resolve,reject};});},e=>results.push(e?.message||'saved'));
 const first=enqueue('first');await Promise.resolve();assert.deepEqual(writes,['first']);
 for(let i=0;i<30;i++)assert.equal(enqueue('edit '+i),first);
 finish.reject(Error('old failed'));await new Promise(setImmediate);assert.deepEqual(writes,['first','edit 29']);assert.deepEqual(results,[]);
 finish.resolve();await first;assert.deepEqual(results,['saved']);
 const last=enqueue('last');await Promise.resolve();finish.reject(Error('quota'));await last;assert.deepEqual(results,['saved','quota']);
 const retry=enqueue('retry');await Promise.resolve();finish.resolve();await retry;assert.deepEqual(results,['saved','quota','saved']);
});

test('all supported 2026–2035 civil dates agree with HKO lunar month boundaries and Qingming',()=>{
 const lunar=vm.createContext({Date});
 const start=html.indexOf('const LUNAR_DAYS='),end=html.indexOf('/* ═════════',start);
 vm.runInContext(html.slice(start,end),lunar);
 const source=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/hko-month-starts.json'),'utf8'));
 const starts=source.monthStarts.map(x=>({...x,ms:Date.parse(x.date+'T00:00:00Z')}));
 let i=0,checked=0;
 for(let t=Date.UTC(2026,0,1);t<Date.UTC(2036,0,1);t+=86400000){
  while(i+1<starts.length&&starts[i+1].ms<=t)i++;
  const d=new Date(t),y=d.getUTCFullYear(),m=d.getUTCMonth()+1,day=d.getUTCDate(),p=starts[i],actual=lunar.getLunarDate(y,m,day);
  assert.ok(actual,d.toISOString());
  assert.equal(actual.month,p.month,d.toISOString());assert.equal(actual.day,(t-p.ms)/86400000+1,d.toISOString());assert.equal(actual.isLeap,p.isLeap,d.toISOString());
  if(m===4&&day===source.qingming[y])assert.equal(lunar.getSpecialDay(y,m,day,actual)[0],'清明节');
  if(!actual.isLeap&&actual.month===1&&actual.day===1){
   assert.equal(lunar.getSpecialDay(y,m,day,actual)[0],'春节');
   const prev=new Date(t-86400000);const py=prev.getUTCFullYear(),pm=prev.getUTCMonth()+1,pd=prev.getUTCDate();assert.equal(lunar.getSpecialDay(py,pm,pd,lunar.getLunarDate(py,pm,pd))[0],'除夕');
  }
  if(actual.isLeap&&actual.month===5&&actual.day===5)assert.equal(lunar.getSpecialDay(y,m,day,actual),null);
  checked++;
 }
 assert.equal(checked,3652);
 assert.equal(lunar.getLunarDate(2033,12,22).isLeap,true);
 assert.equal(lunar.getLunarDate(2031,4,22).isLeap,true);
});
