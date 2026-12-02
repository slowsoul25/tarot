const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
for(const n of process.argv.slice(2)){await p.goto('file://'+process.cwd()+'/'+n+'.html',{waitUntil:'networkidle'});await p.waitForTimeout(1500);await p.screenshot({path:n+'.png'})}
await b.close()})();
