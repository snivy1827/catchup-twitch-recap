// Actual browser interaction recording; screenshots preserve wall-clock durations.
// Synthetic input timestamps are explicitly labelled in the app and captions.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.CATCHUP_PLAYWRIGHT_PATH||'playwright');
const out=path.resolve('review/global-ai-2026'),framesDir=path.join(out,'recording-frames');fs.mkdirSync(framesDir,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const stamp=ms=>{const n=Math.max(0,Math.round(ms)),h=Math.floor(n/3600000),m=Math.floor(n/60000)%60,s=Math.floor(n/1000)%60;return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')},${String(n%1000).padStart(3,'0')}`;};
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),context=await browser.newContext({viewport:{width:1600,height:900}}),page=await context.newPage();
 const base='http://localhost:3017';let running=false,loop,started,shots=[],cues=[];
 const cue=text=>{const t=Date.now()-started;if(cues.length)cues.at(-1).end=t;cues.push({start:t,text});console.log('Recording: '+text.replace(/\n/g,' '));};
 const grab=async()=>{while(running){const t=Date.now();try{const file=String(shots.length).padStart(5,'0')+'.jpg';await page.screenshot({path:path.join(framesDir,file),type:'jpeg',quality:85});shots.push({file,time:Date.now()-started});}catch{}await sleep(Math.max(10,200-(Date.now()-t)));}};
 try {
  await page.goto(base);await page.getByRole('button',{name:'Create',exact:true}).click();await page.waitForTimeout(300);
  await page.goto(base+'/review-input');await page.locator('#input-frames img').first().waitFor();
  started=Date.now();running=true;loop=grab();
  cue('CatchUp Visual helps returning viewers understand missed game progress.\nThis recording operates the actual application, not presentation slides.');await sleep(10000);
  cue('The owner is not a streamer. Original controlled scenes make the inputs reproducible.\nSynthetic timestamps; no OBS capture or Twitch broadcast in this evaluation.');
  await page.locator('#input-frames').scrollIntoViewIfNeeded();await sleep(10000);
  cue('These three ordered frames show a key pickup while the gate stays closed.\nNow we send the actual images through the production AI analysis pipeline.');
  await page.locator('#run').click();await page.waitForFunction(()=>document.querySelector('#result').textContent.startsWith('Real AI result saved.'),{},{timeout:60000});await sleep(6000);
  cue('This is the real model response. The original output is preserved for evaluation.\nReferenced frame IDs are checked, but a valid reference alone does not prove correctness.');
  await page.goto(base+'/recap');await page.locator('.card').first().waitFor();await page.locator('#cards').scrollIntoViewIfNeeded();await sleep(10000);
  await page.locator('.card details > summary').first().click();await page.locator('.card img').first().waitFor();await sleep(10000);
  cue('A second ordinary case opens the gate. No mission-complete screen is shown.\nAI results must stay within what these frames actually establish.');
  await page.goto(base+'/review-input');await page.locator('#case').selectOption('gate');await page.locator('#input-frames').scrollIntoViewIfNeeded();await page.locator('#run').click();await page.waitForFunction(()=>document.querySelector('#result').textContent.startsWith('Real AI result saved.'),{},{timeout:60000});await sleep(5000);
  cue('The demanding case includes an interruption panel and a changed final scene.\nThe reason for the change is unknown; unseen gameplay must not be invented.');
  await page.locator('#case').selectOption('hard');await page.locator('#run').click();await page.waitForFunction(()=>document.querySelector('#result').textContent.startsWith('Real AI result saved.'),{},{timeout:60000});await sleep(5000);
  cue('New in this event: choose how long you were away.\nThe last-five-minute view filters reviewed observations without another AI call.');
  await page.goto(base+'/recap');await page.locator('#window').selectOption('5');await page.locator('#cards').scrollIntoViewIfNeeded();await sleep(14000);
  cue('Switching to twenty minutes includes the earlier gate observation.\nThe current-state summary remains separate from the selected history window.');
  await page.locator('#window').selectOption('20');await page.locator('#window').scrollIntoViewIfNeeded();await sleep(12000);
  cue('New in this event: the broadcaster can refine or correct an observation.\nThis edit clarifies the result; we are not claiming the model hallucinated here.');
  await page.goto(base);await page.locator('#review-panel > summary').click();await page.locator('.edit-card').first().scrollIntoViewIfNeeded();
  const correction='Latest frame: gate CLOSED, keys 0, coins 0. The cause of the change is not shown.';
  await page.locator('.edit-card textarea').first().fill(correction);await sleep(4000);await page.locator('.edit-card').first().getByRole('button',{name:'Save correction'}).click();await page.waitForFunction(()=>document.querySelector('#edit-status').textContent.startsWith('Saved.'));await sleep(6000);
  cue('The correction updates future reply text as well as the viewer recap.\nThis preview sends no Twitch message and makes no model call.');
  await page.locator('#preview').click();await page.locator('#reply').scrollIntoViewIfNeeded();await sleep(10000);
  cue('Viewers see the broadcaster-corrected label and can inspect the original frames.\nChapters, exports and future model context use the reviewed version.');
  await page.goto(base+'/recap');await page.locator('#cards').scrollIntoViewIfNeeded();await page.locator('.card details > summary').first().click();await sleep(12000);
  cue('An observation can also be hidden, then restored.\nThe private audit remains; hidden observations and their unused evidence leave the public output.');
  await page.goto(base);await page.locator('#review-panel > summary').click();await page.locator('.edit-card').first().getByRole('button',{name:'Hide from recap'}).click();await sleep(400);await page.goto(base+'/recap');await page.locator('#cards').scrollIntoViewIfNeeded();await sleep(8000);
  await page.goto(base);await page.locator('#review-panel > summary').click();await page.locator('.edit-card').first().getByRole('button',{name:'Restore visibility'}).click();await sleep(400);await page.goto(base+'/recap');await page.locator('#cards').scrollIntoViewIfNeeded();await sleep(6000);
  cue('Limits: controlled scenes are not proof of real-game or on-air accuracy.\nAudio, automatic public publishing and recall of already-sent messages are outside this version.');
  await page.goto(base+'/review-input');await page.locator('#case').selectOption('hard');await sleep(12000);
  const status=await(await context.request.get(base+'/api/status')).json();fs.writeFileSync(path.join(out,'evidence/recording-session.json'),JSON.stringify({recordedAt:new Date().toISOString(),calls:status.calls,spent:status.spent,source:'Real browser actions, original controlled frames, real API responses. No OBS/Twitch broadcast.',correction},null,2));
 }finally {
  if(started){const duration=Date.now()-started;if(cues.length)cues.at(-1).end=duration;running=false;await loop;
   fs.writeFileSync(path.join(out,'demo-en.srt'),cues.map((c,i)=>`${i+1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n'));
   const lines=['ffconcat version 1.0'];for(let i=0;i<shots.length;i++){lines.push(`file 'recording-frames/${shots[i].file}'`);lines.push('duration '+(((shots[i+1]?.time??duration)-(i===0?0:shots[i].time))/1000).toFixed(3));}if(shots.length)lines.push(`file 'recording-frames/${shots.at(-1).file}'`);
   fs.writeFileSync(path.join(out,'recording.ffconcat'),lines.join('\n'));fs.writeFileSync(path.join(out,'recording-timing.json'),JSON.stringify({durationMs:duration,frames:shots.length,cues},null,2));console.log(JSON.stringify({durationMs:duration,frames:shots.length}));
  }
  await context.close();await browser.close();
 }
})().catch(e=>{console.error(e.stack);process.exitCode=1});
