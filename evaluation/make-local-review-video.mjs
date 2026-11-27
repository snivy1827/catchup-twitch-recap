// Assemble real isolated-browser recordings into a private, silent review film.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
const base=path.resolve(process.argv[2]||'review/global-ai-2026/local-open-source/browser-cuda');
const receipt=JSON.parse(fs.readFileSync(path.join(base,'result.json')));
if(receipt.failure||!receipt.recordings||receipt.status?.audioCalls<1)throw Error('Use a completed real browser visual/audio test recording');
const out=path.resolve('review/global-ai-2026/local-open-source/video');fs.mkdirSync(out,{recursive:true});
const ffmpeg=args=>new Promise((resolve,reject)=>{const p=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{cwd:out,windowsHide:true,stdio:['ignore','ignore','pipe']});let err='';p.stderr.on('data',b=>err=(err+b).slice(-3000));p.on('error',reject);p.on('exit',c=>c===0?resolve():reject(Error(err||'Video render failed')));});
const duration=file=>Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',file],{encoding:'utf8',windowsHide:true}).trim());
const encoder=['-an','-c:v','libx264','-threads','2','-preset','fast','-crf','21','-pix_fmt','yuv420p'];
const files=[];
async function clip(name,input,start,seconds,filter='scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0x102523'){
 const file=name+'.mp4';await ffmpeg(['-ss',String(start),'-i',input,'-t',String(seconds),'-vf',filter+',setsar=1,fps=30',...encoder,file]);files.push(file);
}
async function card(name,seconds){
 const file=name+'.mp4',text=name==='01-title'?'CatchUp Local\nOpen source. On device. Viewer controlled.':'Local AI. No paid provider API.\nYour computer does the work.\nOwner review pending.';
 const captions=name+'.srt';fs.writeFileSync(path.join(out,captions),`1\n00:00:00,000 --> 00:01:00,000\n${text}\n`);
 await ffmpeg(['-f','lavfi','-i',`color=c=0x102523:s=1280x720:r=30:d=${seconds}`,'-vf',`subtitles=${captions}:force_style='FontName=Arial,FontSize=30,PrimaryColour=&H00C7F2C6,Alignment=5,Outline=0,Shadow=0'`,...encoder,file]);files.push(file);
}
await card('01-title',8);
await clip('02-local-control',receipt.recordings.control,2,8);
await clip('03-extension',receipt.recordings.popup,0,12,'crop=360:650:0:0,scale=-2:720,pad=1280:720:(ow-iw)/2:0:color=0x102523');
await clip('04-controlled-source',receipt.recordings.source,0,12);
await clip('05-local-analysis',receipt.recordings.control,10,40);
await clip('06-recap',receipt.recordings.control,50,14);
await clip('07-obs-dock',receipt.recordings.control,64,Math.min(11,duration(receipt.recordings.control)-64));
await card('08-limits',25);
fs.writeFileSync(path.join(out,'concat.txt'),files.map(f=>`file '${f}'`).join('\n'));
await ffmpeg(['-f','concat','-safe','1','-i','concat.txt','-c','copy','review-raw.mp4']);
const stamp=n=>{const ms=Math.round(n*1000);return `${String(Math.floor(ms/3600000)).padStart(2,'0')}:${String(Math.floor(ms/60000)%60).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')},${String(ms%1000).padStart(3,'0')}`;};
const captions={
 en:[
 [0,8,'CatchUp Local — open-source stream catch-up\nActual local prototype · private owner review · silent film'],
 [8,16,'A local helper runs free models on your computer.\nNo AI subscription, provider API key or paid fallback.'],
 [16,28,'The viewer loads an unpacked browser extension and pairs it locally.\nA helper restart invalidates this temporary connection code.'],
 [28,40,'Original synthetic test scene, NOT a public Twitch broadcast.\nThe voice claims success; the picture still shows a closed gate.'],
 [40,55,'Actual tabCapture and local model processing.\nOnly samples collected after activation can be summarized.'],
 [55,70,'Whisper transcribes tab audio locally.\nQwen analyzes images and speech in separate requests.'],
 [70,80,'This recorded test completed one audio interval and two Qwen requests.\nNo paid AI API was called. Runtime varies by hardware.'],
 [80,94,'The resulting visual state says the gate is still closed.\nRecorded speech is a separate, unverified claim. Stop preserves the recap.'],
 [94,105,'Broadcasters can add this local page as an OBS custom browser dock.\nOBS mode currently samples pictures; live OBS audio is not connected.'],
 [105,116,'MIT source · Qwen3-VL 4B + Whisper small\nLocal helper and model downloads required; not a store release.'],
 [116,130,'Known limits: game details and speech can be wrong; GPU failures occurred.\nNo two-hour on-air validation. Owner acceptance and submission are pending.']
 ],
 zh:[
 [0,8,'CatchUp Local｜開源本機直播回顧\n實際原型操作 · 私人驗收 · 全片靜音'],
 [8,16,'免費模型在自己的電腦執行。\n不需 AI 訂閱或供應商 API 金鑰，不會切到付費服務。'],
 [16,28,'觀眾自行載入外掛，與本機程式配對。\n本機程式重啟後，臨時連線碼就會失效。'],
 [28,40,'這是自製受控測試素材，不是真正的 Twitch 公開直播。\n語音聲稱完成，但遊戲畫面中的門仍關著。'],
 [40,55,'實際擷取分頁，交給本機模型處理。\n只能整理啟用後取得的內容，無法憑空回顧之前的直播。'],
 [55,70,'Whisper 在本機轉錄分頁音訊。\nQwen 分開處理畫面和語音，避免逐字稿混入畫面判讀。'],
 [70,80,'這次實錄完成一段音訊轉錄與兩次 Qwen 推論。\n沒有呼叫付費 AI API，速度依電腦而異。'],
 [80,94,'畫面狀態顯示門仍關閉；錄音說法另外標示，未經證實。\n停止後保留已產生的回顧，可選最近五分鐘閱讀。'],
 [94,105,'主播可將本機頁面加入 OBS 自訂瀏覽器停駐視窗。\n此入口目前分析畫面，尚未接即時 OBS 音訊。'],
 [105,116,'MIT 開源 · Qwen3-VL 4B＋Whisper small\n仍需本機小程式及模型下載，尚未上架外掛商店。'],
 [116,130,'遊戲細節與語音仍可能錯誤，也曾發生 GPU 故障。\n未做兩小時公開直播驗證；待使用者驗收，尚未交件。']
 ]};
for(const [language,rows] of Object.entries(captions)){
 const srt=`local-demo-${language}.srt`;fs.writeFileSync(path.join(out,srt),rows.map(([a,b,t],i)=>`${i+1}\n${stamp(a)} --> ${stamp(b)}\n${t}\n`).join('\n'));
 const file=`CatchUp-Local-v0.4-review-${language==='zh'?'zh-TW':'en'}.mp4`;
 await ffmpeg(['-i','review-raw.mp4','-vf',`subtitles=${srt}:force_style='FontName=Microsoft JhengHei,FontSize=20,BorderStyle=3,Outline=1,Shadow=0,MarginV=24'`,...encoder,'-movflags','+faststart',file]);
 console.log(file+' '+duration(path.join(out,file)).toFixed(2)+' seconds');
}
fs.writeFileSync(path.join(out,'provenance.json'),JSON.stringify({createdAt:new Date().toISOString(),sourceReceipt:path.relative(out,path.join(base,'result.json')),actualBrowserOperations:true,syntheticControlledInput:true,actualPublicTwitchStream:false,editedForLength:true,audioTracks:0,ownerAcceptancePending:true,sourceRecordings:receipt.recordings},null,2));
