// Supplemental review recording: real UI actions and API requests, synthetic input.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.CATCHUP_PLAYWRIGHT_PATH||'playwright');
const out=path.resolve('review/global-ai-2026/stream-review'),shotsDir=path.join(out,'frames');fs.mkdirSync(shotsDir,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),stamp=ms=>{const n=Math.round(ms);return `${String(Math.floor(n/3600000)).padStart(2,'0')}:${String(Math.floor(n/60000)%60).padStart(2,'0')}:${String(Math.floor(n/1000)%60).padStart(2,'0')},${String(n%1000).padStart(3,'0')}`;};
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),context=await browser.newContext({viewport:{width:1600,height:900}}),page=await context.newPage(),base='http://localhost:3018';
 let running=false,loop,started,shots=[],cues=[];
 const cue=(en,zh)=>{const t=Date.now()-started;if(cues.length)cues.at(-1).end=t;cues.push({start:t,en,zh});console.log('Review: '+en.replace(/\n/g,' '));};
 const grab=async()=>{while(running){const t=Date.now(),file=String(shots.length).padStart(5,'0')+'.jpg';await page.screenshot({path:path.join(shotsDir,file),type:'jpeg',quality:85});shots.push({file,time:Date.now()-started});await sleep(Math.max(10,200-(Date.now()-t)));}};
 const draw=async(x,y,w,h)=>{await page.locator('#layout-canvas').scrollIntoViewIfNeeded();const b=await page.locator('#layout-canvas').boundingBox();await page.mouse.move(b.x+b.width*x,b.y+b.height*y);await page.mouse.down();await page.mouse.move(b.x+b.width*(x+w),b.y+b.height*(y+h),{steps:20});await page.mouse.up();};
 try{
  await page.goto(base+'/recording');await page.locator('#file').setInputFiles(path.resolve('review/global-ai-2026/stream-fixtures/conflict.mp4'));await page.locator('#upload').click();await page.waitForFunction(()=>document.querySelector('#media-info').textContent.startsWith('影片 '));await page.waitForTimeout(300);await page.locator('#reset-layout').click();
  await page.locator('#layout-canvas').scrollIntoViewIfNeeded();started=Date.now();running=true;loop=grab();
  cue('New: analyze a recorded stream with chat, facecam and speech.\nThis input uses original art, fictional chat and local synthetic speech — not real gameplay.', '新增：分析含聊天室、鏡頭與語音的直播錄影。\n本素材為自製畫面、虛構聊天與本機合成語音，並非真實遊戲。');await sleep(9000);
  cue('Choose the game region, then mask an overlapping facecam.\nThese are explicit manual regions; automatic layout recognition is not claimed.', '先選遊戲區域，再遮住重疊的實況主鏡頭。\n這是明確的手動區域設定，尚未宣稱自動辨識所有版型。');
  await draw(.002,.002,.746,.995);await page.locator('#draw-mode').selectOption('mask');await draw(.60,.65,.148,.347);await page.locator('#save-layout').click();await sleep(1500);await page.locator('#preview-processed').click();await page.locator('#processed').waitFor({state:'visible'});await page.locator('#processed').scrollIntoViewIfNeeded();await sleep(7000);
  cue('Only the processed image reaches the vision model.\nThe excluded chat and facecam pixels do not become public image evidence.', '視覺模型接收處理後的畫面。\n被排除的聊天室與鏡頭像素，也不會出現在這批公開圖片證據中。');await sleep(6000);
  await page.locator('#speech').check();await page.locator('#consent').check();await page.locator('#analyze-recording').scrollIntoViewIfNeeded();
  const before=await(await context.request.get(base+'/api/recap')).json();
  cue('Now transcribe the selected audio track and analyze the actual frames.\nTwo real paid requests; speech and visual claims remain separate.', '現在轉錄所選音軌，並分析實際輸入畫面。\n執行兩次真實付費請求；錄音說法與畫面觀察分開保存。');
  await page.locator('#analyze-recording').click();
  const deadline=Date.now()+120000;let completed=false;
  while(Date.now()<deadline){const r=await(await context.request.get(base+'/api/recap')).json(),m=await(await context.request.get(base+'/api/media/status')).json();if(r.sessionId!==before.sessionId&&m.job.status==='completed'){completed=true;break;}await sleep(500);}
  if(!completed)throw Error('Recording worker did not complete; inspect retained private evidence');await sleep(4000);
  const raw=await(await context.request.get(base+'/api/recap')).json(),status=await(await context.request.get(base+'/api/status')).json();
  fs.writeFileSync(path.join(out,'model-result-before-review.json'),JSON.stringify({at:new Date().toISOString(),state:raw.state,events:raw.events,provenance:raw.provenance,status},null,2));
  if(!raw.events.some(e=>e.source==='speech'&&e.speechKind==='conflict'))throw Error('Expected conflict case did not reproduce; retain evidence and inspect');
  cue('The recording claims the gate is open and the mission is finished.\nThe visible gate is CLOSED: the model labels this as conflicting speech.', '錄音聲稱門已開啟、任務已完成。\n畫面中的門仍是關閉，因此模型把它標為矛盾的錄音說法。');
  await page.goto(base+'/recap');await page.locator('.card').first().waitFor();await page.locator('#cards').scrollIntoViewIfNeeded();await sleep(10000);
  cue('The original transcript is available in private local review.\nSpeaker identity is unverified; raw transcript text is excluded from public JSON.', '原始逐字稿可在本機私人審查區查看。\n說話者身份未確認；觀眾 JSON 不包含原始逐字稿全文。');
  await page.goto(base+'/recording');await page.locator('#private-speech > summary').click();await page.locator('#load-transcripts').click();await page.locator('#transcripts').scrollIntoViewIfNeeded();await sleep(8000);
  cue('Review the wording and category before sharing.\nThis refinement is labelled; the original model response remains in the private audit.', '分享前可審查說法與語音分類。\n這次文字調整會標明人工修正；原始模型回答留在私人紀錄。');
  await page.goto(base);await page.locator('#review-panel > summary').click();const card=page.locator('.edit-card').filter({has:page.getByLabel('Recorded speech category')}).first();await card.scrollIntoViewIfNeeded();
  await card.locator('textarea').fill('Recorded speech claims an open gate and completed mission. The sampled HUD still reads CLOSED; no mission completion is visually established.');await sleep(3000);await card.getByRole('button',{name:'Save correction'}).click();await page.waitForFunction(()=>document.querySelector('#edit-status').textContent.startsWith('Saved.'));await sleep(4000);
  cue('The viewer sees the reviewed speech label and its audio interval.\nA spoken plan or claim never becomes independently confirmed progress.', '觀眾可看到已審查的錄音標籤與引用音訊區間。\n口頭計畫或聲稱，不會因此成為獨立證實的遊戲進度。');
  await page.goto(base+'/recap');await page.locator('#cards').scrollIntoViewIfNeeded();await page.locator('.card details').first().evaluate(d=>d.open=true);await sleep(8000);
  cue('Limits: manual layout, sampled frames, unverified speakers.\nReal game footage, noisy mixed audio and live OBS audio still need separate validation.', '限制：手動版型、抽樣畫面、說話者未確認。\n真實遊戲、嘈雜混音與 OBS 即時音訊，仍須另外實測或補強。');await sleep(9000);
 }finally{
  if(started){const duration=Date.now()-started;running=false;await loop;if(cues.length)cues.at(-1).end=duration;
   for(const lang of ['en','zh'])fs.writeFileSync(path.join(out,lang+'.srt'),cues.map((c,i)=>`${i+1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c[lang]}\n`).join('\n'));
   const lines=['ffconcat version 1.0'];for(let i=0;i<shots.length;i++){lines.push(`file 'frames/${shots[i].file}'`,`duration ${(((shots[i+1]?.time??duration)-(i===0?0:shots[i].time))/1000).toFixed(3)}`);}if(shots.length)lines.push(`file 'frames/${shots.at(-1).file}'`);
   fs.writeFileSync(path.join(out,'recording.ffconcat'),lines.join('\n'));fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify({durationMs:duration,frames:shots.length,cues},null,2));console.log(JSON.stringify({durationMs:duration,frames:shots.length}));
  }
  await context.close();await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
