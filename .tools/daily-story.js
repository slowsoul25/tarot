// 每日運勢限動影片：把使用者拍的牌背照片／影片做成 1080x1920 限動，加上日期和「留言 A 或 B」
// 用法: NODE_PATH=$(npm root -g) node .tools/daily-story.js <照片或影片> <輸出.mp4> [YYYY-MM-DD] [秒數]
//  - 照片會自動切出牌背、放到星空背景上浮動（RAW=1 則直接用原照片）
//  - 日期預設今天（台灣時間）；照片預設 10 秒（慢慢放大），影片照原長度（最多 15 秒）
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {chromium}=require('playwright');
const [input,out,dateArg,secArg]=process.argv.slice(2);
if(!input||!out){console.error('usage: daily-story.js <input> <out.mp4> [YYYY-MM-DD] [seconds]');process.exit(2)}
const tz=new Date(Date.now()+8*3600e3);
const ds=dateArg||tz.toISOString().slice(0,10);
const [Y,M,D]=ds.split('-').map(Number);const wd='日一二三四五六'[new Date(Date.UTC(Y,M-1,D)).getUTCDay()];
const isVideo=/\.(mp4|mov|m4v|webm)$/i.test(input);
const RAW=process.env.RAW==='1';let compose=false,AB_TOP=1180;
const mkHtml=()=>`<!doctype html><html><head><meta charset="utf-8"><style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@500;700&family=Cormorant+Garamond:ital,wght@1,600&display=swap');
*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent}
body{font-family:'Noto Sans TC',sans-serif;color:#fff;position:relative}
.top{position:absolute;left:0;right:0;top:0;height:560px;background:linear-gradient(rgba(30,22,40,.62),rgba(30,22,40,0))}
.bot{position:absolute;left:0;right:0;bottom:0;height:640px;background:linear-gradient(rgba(30,22,40,0),rgba(30,22,40,.66))}
.head{position:absolute;top:150px;left:0;right:0;text-align:center;text-shadow:0 3px 18px rgba(0,0,0,.35)}
.en{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:600;font-size:40px;letter-spacing:8px;opacity:.92}
.t{font-size:92px;font-weight:700;letter-spacing:10px;margin-top:14px}
.d{display:inline-block;margin-top:22px;font-size:44px;font-weight:500;letter-spacing:3px;padding:10px 34px;border:2px solid rgba(255,255,255,.75);border-radius:60px;background:rgba(255,255,255,.12)}
.ab{position:absolute;top:${AB_TOP}px;left:0;right:0;display:flex;justify-content:space-around;padding:0 140px}
.ab span{width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.88);color:#7E6D96;font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:600;font-size:96px;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(0,0,0,.25)}
.cta{position:absolute;bottom:250px;left:0;right:0;text-align:center;text-shadow:0 3px 18px rgba(0,0,0,.4)}
.c1{font-size:44px;font-weight:500;letter-spacing:3px;opacity:.95}
.c2{font-size:64px;font-weight:700;letter-spacing:4px;margin-top:16px}
.c3{font-size:42px;font-weight:500;letter-spacing:2px;margin-top:14px}
.h{position:absolute;bottom:130px;left:0;right:0;text-align:center;font-size:32px;letter-spacing:3px;opacity:.85}
</style></head><body>${compose?'':'<div class="top"></div><div class="bot"></div>'}
<div class="head"><div class="en">· slow soul tarot ·</div><div class="t">每日運勢</div><div class="d">${M}月${D}日・星期${wd}</div></div>
<div class="ab"><span>A</span><span>B</span></div>
<div class="cta"><div class="c1">憑第一直覺選一張✨</div><div class="c2">回覆 A 或 B</div><div class="c3">我會傳答案給你💌</div></div>
<div class="h">🌿 慢靈魂 @slowsoul_tarot</div></body></html>`;

const bgHtml=`<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0}html,body{width:1080px;height:1920px}
body{background:radial-gradient(ellipse at 50% 38%,#3a3f8f 0%,#262a6e 38%,#171a4a 72%,#0f1136 100%);position:relative;overflow:hidden}
.h{position:absolute;border-radius:50%;filter:blur(90px)}
.h1{width:900px;height:700px;left:90px;top:620px;background:rgba(150,170,255,.28)}
.h2{width:700px;height:600px;left:-260px;top:-160px;background:rgba(190,160,240,.30)}
.h3{width:760px;height:620px;right:-300px;bottom:-200px;background:rgba(120,200,230,.22)}
.s{position:absolute;background:#fff;border-radius:50%}
.g{position:absolute;color:#f3d98b;text-shadow:0 0 18px rgba(243,217,139,.8)}
.moon{position:absolute;right:90px;top:110px;width:120px;height:120px;border-radius:50%;box-shadow:-26px 12px 0 0 #f6e3a6;filter:drop-shadow(0 0 22px rgba(246,227,166,.7));opacity:.9}
</style></head><body><div class="h h1"></div><div class="h h2"></div><div class="h h3"></div><div class="moon"></div><div id="st"></div>
<script>let r=7;const R=()=>{r=(r*16807)%2147483647;return r/2147483647};let h='';
for(let i=0;i<170;i++){const z=R()*3.2+1;h+='<div class="s" style="left:'+(R()*1080)+'px;top:'+(R()*1920)+'px;width:'+z+'px;height:'+z+'px;opacity:'+(.35+R()*.6)+'"></div>'}
const sp=[[110,560,40],[960,980,34],[80,1500,30],[930,1600,42],[520,120,26],[300,1750,24],[760,420,22]];
sp.forEach(([x,y,f])=>h+='<div class="g" style="left:'+x+'px;top:'+y+'px;font-size:'+f+'px">✦</div>');document.getElementById('st').innerHTML=h</script></body></html>`;
(async()=>{
  const tmp=fs.mkdtempSync(path.join(path.dirname(path.resolve(out)),'.ds-'));
  const ov=path.join(tmp,'overlay.png');
  let cards=[];
  if(!isVideo&&!RAW){try{const r=JSON.parse(execFileSync('python3',['-I',path.join(__dirname,'cutout_cards.py'),input,tmp,'2']).toString().trim().split('\n').pop());if(r.length===2){cards=r;compose=true}}catch(e){}}
  if(compose)AB_TOP=1235;

  const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
  await p.setContent(mkHtml(),{waitUntil:'networkidle'});await p.waitForTimeout(800);
  await p.screenshot({path:ov,omitBackground:true});
  const bgp=path.join(tmp,'bg.png');if(compose){await p.setContent(bgHtml,{waitUntil:'load'});await p.waitForTimeout(300);await p.screenshot({path:bgp})}
  await b.close();
  const fill='scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920';
  let args;

  if(compose){
    const sec=Number(secArg)||10,CW=420,GAP=60,X1=(1080-CW*2-GAP)/2,X2=X1+CW+GAP,Y=600;
    args=['-v','error','-y','-loop','1','-i',bgp,'-loop','1','-i',cards[0],'-loop','1','-i',cards[1],'-i',ov,'-filter_complex',
      `[0:v]scale=1188:2112,zoompan=z='1+0.04*on/${sec*30}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${sec*30}:s=1080x1920:fps=30[bg];`+
      `[1:v]scale=${CW}:-1,format=rgba[a];[2:v]scale=${CW}:-1,format=rgba[b];`+
      `[bg][a]overlay=x=${X1}:y='${Y}+12*sin(2*PI*t/4)':shortest=1[t1];[t1][b]overlay=x=${X2}:y='${Y}+12*sin(2*PI*t/4+PI)':shortest=1[t2];[t2][3:v]overlay=0:0,format=yuv420p[v]`,
      '-map','[v]','-t',String(sec),'-c:v','libx264','-preset','medium','-crf','19','-movflags','+faststart',out];
  }else
  if(isVideo){
    const dur=Math.min(15,parseFloat(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',input]).toString())||10);
    args=['-v','error','-y','-t',String(dur),'-i',input,'-i',ov,'-filter_complex',`[0:v]${fill},fps=30[bg];[bg][1:v]overlay=0:0,format=yuv420p[v]`,'-map','[v]','-an','-c:v','libx264','-preset','medium','-crf','20','-movflags','+faststart',out];
  }else{
    const sec=Number(secArg)||10,fr=sec*30;
    args=['-v','error','-y','-loop','1','-i',input,'-i',ov,'-filter_complex',
      `[0:v]scale=2160:3840:force_original_aspect_ratio=increase,crop=2160:3840,zoompan=z='1+0.06*on/${fr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${fr}:s=1080x1920:fps=30[bg];[bg][1:v]overlay=0:0,format=yuv420p[v]`,
      '-map','[v]','-t',String(sec),'-c:v','libx264','-preset','medium','-crf','20','-movflags','+faststart',out];
  }
  execFileSync('ffmpeg',args,{stdio:['ignore','ignore','inherit']});
  fs.copyFileSync(ov,out.replace(/\.mp4$/i,'')+'_overlay.png');fs.rmSync(tmp,{recursive:true});
  console.log(JSON.stringify({out,date:`${M}/${D}（${wd}）`,source:compose?'cutout':(isVideo?'video':'photo')}));
})().catch(e=>{console.error(e.message||e);process.exit(1)});
