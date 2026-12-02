const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const {execFileSync}=require('child_process');
const [name,sec]=process.argv.slice(2);const FPS=30,N=FPS*(+sec||8);
(async()=>{const dir=fs.mkdtempSync(path.join(__dirname,'fr-'));
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+__dirname+'/'+name+'.html',{waitUntil:'networkidle'});await p.waitForTimeout(1200);
await p.evaluate(()=>document.getAnimations().forEach(a=>a.pause()));
for(let i=0;i<N;i++){await p.evaluate(t=>document.getAnimations().forEach(a=>{a.currentTime=t}),i*1000/FPS);
 await p.screenshot({path:path.join(dir,String(i).padStart(4,'0')+'.jpg'),type:'jpeg',quality:92})}
await b.close();
execFileSync('ffmpeg',['-v','error','-y','-framerate',String(FPS),'-i',path.join(dir,'%04d.jpg'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',path.join(__dirname,name+'.mp4')]);
fs.rmSync(dir,{recursive:true});console.log('ok')})().catch(e=>{console.error(e);process.exit(1)});
