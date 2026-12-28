// Run all suites against an explicitly selected engine; every failure is retained.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const engine=process.env.CALENDAR_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unsupported CALENDAR_BROWSER');
// Avoid spending ten timeouts on an engine that cannot start in this environment.
const probe=spawnSync(process.execPath,['-e',"require('./browser-engine.cjs').launchBrowser().then(async b=>{console.log('Browser preflight:',b.version());await b.close()}).catch(e=>{console.error(e.message);process.exitCode=1})"],{cwd:__dirname,stdio:'inherit',timeout:60000,env:process.env});
if(probe.status!==0||probe.error){console.error('RELEASE BLOCKED: browser unavailable; no browser tests were run.');process.exit(1);}
const suites=[
 ['unit',['--test',path.join(__dirname,'../studio.test.cjs')]],
 ...['verify.cjs','verify-templates.cjs','verify-offline.cjs','verify-create.cjs','verify-time.cjs','verify-wallpaper.cjs','verify-memory.cjs','verify-memory-stress.cjs','verify-habits.cjs','verify-capsule.cjs'].map(f=>[f,[path.join(__dirname,f)]])
];
let failures=0;const results=[];
for(const [name,args] of suites){
 const start=Date.now();console.log('\n=== '+engine+' / '+name+' ===');
 const result=spawnSync(process.execPath,args,{stdio:'inherit',timeout:600000,env:process.env});
 const passed=result.status===0&&!result.error;failures+=passed?0:1;
 results.push({name,passed,seconds:Math.round((Date.now()-start)/1000),status:result.status,error:result.error?.message});
}
console.log('\nRELEASE SUMMARY '+engine);
for(const r of results)console.log((r.passed?'PASS':'FAIL')+' '+r.name+' ('+r.seconds+'s)'+(r.error?' '+r.error:''));
console.log((results.length-failures)+'/'+results.length+' suites passed');
process.exitCode=failures?1:0;
