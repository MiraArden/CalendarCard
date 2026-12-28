// Test-only browser selection. A real browser is required; never silently fall back.
const {chromium,firefox,webkit}=require('playwright');
const engine=process.env.CALENDAR_BROWSER||'chromium';
const engines={chromium,firefox,webkit};
if(!Object.hasOwn(engines,engine))throw Error('CALENDAR_BROWSER must be chromium, firefox, or webkit');
async function launchBrowser(){
 return engines[engine].launch({headless:true,...(engine==='chromium'&&process.env.CALENDAR_CHROMIUM_PATH?{executablePath:process.env.CALENDAR_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}: {})});
}
// Firefox Playwright offline emulation prevents navigation before the worker can
// respond; use a test origin that drops HTTP connections for non-Chromium engines.
const originOutage=engine!=='chromium';
module.exports={engine,launchBrowser,originOutage};
