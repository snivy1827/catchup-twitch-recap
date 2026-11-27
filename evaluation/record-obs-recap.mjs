// Silent, private browser recording of an actual installed-OBS acceptance run.
// Native OBS dock controls are operated separately; this page only reads the recap.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFile} from 'node:child_process';
if(!process.env.CATCHUP_PLAYWRIGHT_PATH)throw Error('Set CATCHUP_PLAYWRIGHT_PATH to a local Playwright installation');
const {chromium}=createRequire(import.meta.url)(process.env.CATCHUP_PLAYWRIGHT_PATH);
const out=path.resolve(process.argv[2]||'review/obs-recap');fs.mkdirSync(out,{recursive:true});
const report={at:new Date().toISOString(),sourceVersion:JSON.parse(fs.readFileSync('package.json','utf8')).version,scope:'Browser recap of actual OBS source capture; native OBS dock controls tested separately',onAir:false,audioOutput:false,checks:[]};
const browser=await chromium.launch({channel:'chromium',headless:true,args:['--mute-audio']});
const context=await browser.newContext({viewport:{width:1280,height:720},recordVideo:{dir:path.join(out,'raw'),size:{width:1280,height:720}}});
let recording;
try{
 await context.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 const page=await context.newPage();page.on('pageerror',e=>{report.pageErrors??=[];report.pageErrors.push(e.message);});
 await page.goto('http://localhost:3030/recap');
 const status=await page.evaluate(async()=>await(await fetch('/api/status')).json());
 if(status.mode!=='live'||status.provider!=='local')throw Error('Expected a real local OBS session');
 report.checks.push('Opened the actual local OBS recap, not scripted fixtures');
 const initial=await page.evaluate(async()=>await(await fetch('/api/recap')).json());report.sessionId=initial.sessionId;
 let recap;
 for(let i=0;i<150;i++){
  recap=await page.evaluate(async()=>await(await fetch('/api/recap')).json());
  if(recap.sessionId!==report.sessionId)throw Error('Session changed during recording');
  if(recap.frames.length&&recap.events.some(e=>e.source==='visual'))break;
  recap=null;await page.waitForTimeout(1000);
 }
 if(!recap)throw Error('No published OBS evidence became available');
 await page.locator('#state-evidence').locator('..').evaluate(d=>d.open=true);
 await page.waitForTimeout(3000);
 if(!await page.locator('#state-evidence img:visible').count())await page.locator('details[data-evidence]').first().evaluate(d=>d.open=true);
 const evidenceImage=page.locator('#state-evidence img:visible, details[data-evidence] img:visible').first();
 await evidenceImage.waitFor({state:'visible',timeout:5000});
 await page.screenshot({path:path.join(out,'recap-with-evidence.png'),fullPage:true});
 await evidenceImage.scrollIntoViewIfNeeded();await page.waitForTimeout(8000);
 const event=page.locator('details[data-evidence]:has(img)').first();
 await event.evaluate(d=>d.open=true);
 await event.locator('img').first().waitFor({state:'visible',timeout:5000});
 await event.locator('..').scrollIntoViewIfNeeded();await page.waitForTimeout(5000);
 await page.screenshot({path:path.join(out,'event-with-evidence.png'),fullPage:true});
 await event.locator('img').first().scrollIntoViewIfNeeded();await page.waitForTimeout(8000);
 if(recap.events.some(e=>e.source==='speech')){
  const speech=page.locator('#cards .card').filter({has:page.locator('.eyebrow',{hasText:'Recorded speech'})}).first();
  await speech.scrollIntoViewIfNeeded();await page.waitForTimeout(8000);
  await page.screenshot({path:path.join(out,'speech-with-reference.png'),fullPage:true});
  report.speechNotes=recap.events.filter(e=>e.source==='speech').map(({summary,speechKind,startSec,endSec})=>({summary,speechKind,startSec,endSec}));
  report.checks.push('Actual OBS recorded-speech excerpts and interval references visible alongside visual observations');
 }
 report.checks.push('Actual game summary and referenced screenshot are visible after the publication delay');
 report.state=recap.state;report.frames=recap.frames.map(({id,sec})=>({id,sec}));
 await page.goto('http://localhost:3030/obs-dock');await page.locator('#current').scrollIntoViewIfNeeded();await page.waitForTimeout(5000);
 await page.screenshot({path:path.join(out,'dock-current.png'),fullPage:true});
 report.status='passed';recording=await page.video().path();
}catch(e){report.status='failed';report.error=e.message;process.exitCode=1;}
finally{await context.close();await browser.close();}
if(recording){
 const target=path.join(out,'CatchUp-OBS-review.mp4');
 await new Promise((resolve,reject)=>execFile(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-y','-i',recording,'-an','-c:v','libx264','-threads','2','-preset','fast','-crf','21','-pix_fmt','yuv420p',target],{windowsHide:true,timeout:120000},e=>e?reject(e):resolve()));
 report.video=target;
}
fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
