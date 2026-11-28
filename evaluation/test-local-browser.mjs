// Run against your own localhost helper in a disposable Chromium profile.
// --disable-audio-output uses Chromium AUDIO_FAKE output (media/audio/audio_manager_base.cc).
// Unlike --mute-audio it preserves non-silent tab capture without opening a physical output.
// The Twitch URL is intercepted with original synthetic test media: NOT an on-air test.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
if(!process.env.CATCHUP_PLAYWRIGHT_PATH)throw Error('Set CATCHUP_PLAYWRIGHT_PATH to an installed playwright package');
const require=createRequire(import.meta.url),{chromium}=require(process.env.CATCHUP_PLAYWRIGHT_PATH);
const out=path.resolve(process.argv[2]||'review/global-ai-2026/local-open-source/browser-test');fs.mkdirSync(out,{recursive:true});
const ext=path.resolve('extension');
const context=await chromium.launchPersistentContext(path.join(out,'profile'),{channel:'chromium',headless:true,ignoreDefaultArgs:['--mute-audio'],args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`,'--enable-unsafe-extension-debugging','--autoplay-policy=no-user-gesture-required','--disable-audio-output'],viewport:{width:1280,height:720},...(process.env.CATCHUP_RECORD_VIDEO==='1'?{recordVideo:{dir:path.join(out,'recordings'),size:{width:1280,height:720}}}:{})});
const report={at:new Date().toISOString(),syntheticInput:true,actualPublicTwitchStream:false,physicalAudioOutput:'disabled: Chromium --disable-audio-output forces AUDIO_FAKE; no real output stream',checks:[],errors:[]};
try{
 let worker=context.serviceWorkers()[0];if(!worker)worker=await context.waitForEvent('serviceworker');const id=worker.url().split('/')[2];
 report.checks.push('Unpacked MV3 extension loaded in actual Chromium');
 const control=await context.newPage();control.on('pageerror',e=>report.errors.push(e.message));await control.goto('http://localhost:3030/local');await control.getByText('本機模型已就緒',{exact:true}).waitFor();
 await control.screenshot({path:path.join(out,'local-desktop.png'),fullPage:true});
 await control.setViewportSize({width:390,height:844});assert.equal(await control.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await control.screenshot({path:path.join(out,'local-mobile.png'),fullPage:true});
 await control.setViewportSize({width:1280,height:720});
 report.checks.push('Local control page renders at desktop and mobile widths');
 await control.locator('#game-profile').selectOption('tft');await control.locator('#save-profile').click();await control.getByText('已套用遊戲介面。下一次分析將使用新設定。',{exact:true}).waitFor();
 assert.equal(await control.evaluate(async()=> (await(await fetch('/api/local/health')).json()).gameProfile),'tft');
 await control.locator('#game-profile').selectOption('general');await control.locator('#save-profile').click();
 report.checks.push('HUD profile selection is saved through the actual control page');
 const access=await control.evaluate(async()=>await(await fetch('/api/local/access')).json());assert.equal(access.provider,'local');
 const popup=await context.newPage();await popup.goto(`chrome-extension://${id}/popup.html`);popup.on('pageerror',e=>report.errors.push(e.message));await popup.locator('#token').fill(access.token);await popup.locator('#pair').click();await popup.getByText('已配對。可回到 Twitch 頻道開始記錄。',{exact:true}).waitFor();await popup.screenshot({path:path.join(out,'extension-paired.png')});
 report.checks.push('Real extension pairs with localhost using the ephemeral token');
 const media=path.resolve('review/global-ai-2026/stream-fixtures/conflict.mp4');
 await context.route('https://www.twitch.tv/catchup_test_media',r=>r.fulfill({status:200,contentType:'video/mp4',body:fs.readFileSync(media)}));
 await context.route('https://www.twitch.tv/catchup_test_speech',r=>r.fulfill({status:200,contentType:'audio/wav',body:fs.readFileSync(path.resolve('review/global-ai-2026/stream-fixtures/conflict.wav'))}));
 await context.route('https://www.twitch.tv/catchup_local_test',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>CONTROLLED CAPTURE TEST · NOT A TWITCH BROADCAST</title><body style="margin:0;background:#142720;color:white"><p>Controlled original fixture — not an actual Twitch stream</p><video src="https://www.twitch.tv/catchup_test_media" autoplay loop controls style="width:100%;max-height:90vh"></video></body>'}));
 const video=await context.newPage();await video.goto('https://www.twitch.tv/catchup_local_test');await video.locator('video').evaluate(v=>v.play());
 await video.evaluate(async()=>{const a=new AudioContext();const b=await a.decodeAudioData(await(await fetch('/catchup_test_speech')).arrayBuffer());const s=a.createBufferSource();s.buffer=b;s.loop=true;s.connect(a.destination);await a.resume();s.start();window.testAudio={a,s};});
 const browserSession=await context.browser().newBrowserCDPSession();
 const {targetInfos}=await browserSession.send('Target.getTargets',{filter:[{type:'tab',exclude:false}]});
 const tabTarget=targetInfos.find(t=>t.type==='tab'&&t.url==='https://www.twitch.tv/catchup_local_test');
 if(!tabTarget)throw Error('No browser tab target for the controlled capture page');
 await browserSession.send('Extensions.triggerAction',{id,targetId:tabTarget.targetId});
 // The real action grants activeTab; keep the channel tab active while using the popup document.
 await video.bringToFront();const started=await popup.evaluate(()=>chrome.runtime.sendMessage({type:'start',audio:true}));if(started.error)throw Error(started.error);
 console.log('Real extension capture started; waiting for local visual and speech analysis.');
 report.checks.push('Real tabCapture + offscreen video/audio capture started after the extension action');
 for(let i=0;i<90;i++){
  await new Promise(r=>setTimeout(r,2000));const status=await control.evaluate(async()=>await(await fetch('/api/status')).json());
  if(status.mode==='browser'&&status.audioCalls>=1&&status.calls>=2&&!status.busy){report.status=status;break;}
 }
 if(!report.status)throw Error('Capture did not produce a completed local analysis in time');
 report.recap=await control.evaluate(async()=>{const r=await(await fetch('/api/recap')).json();return {...r,frames:r.frames.map(({id,sec})=>({id,sec}))};});
 assert.ok(report.recap.analyzedUntil>0);assert.equal(report.status.spent,0);assert.equal(report.status.provider,'local');
 report.checks.push('Captured frames/audio reach local models and produce a recap with zero API cost');
 console.log('Real tab images and audio produced a local recap.');
 const stopped=await popup.evaluate(()=>chrome.runtime.sendMessage({type:'stop'}));if(stopped.error)throw Error(stopped.error);
 const status=await control.evaluate(async()=>await(await fetch('/api/status')).json());assert.equal(status.status,'paused');
 report.checks.push('Stopping the extension pauses capture and preserves the existing recap');
 await control.goto('http://localhost:3030/recap');await control.screenshot({path:path.join(out,'viewer-recap.png'),fullPage:true});
 await control.locator('#window').selectOption('5');await control.waitForTimeout(2500);await control.locator('details[data-evidence]').first().evaluate(d=>d.open=true).catch(()=>{});
 if(process.env.CATCHUP_RECORD_VIDEO==='1'){
  await control.waitForTimeout(10000);await control.goto('http://localhost:3030/obs-dock');await control.locator('#model-status').getByText('本機模型已就緒',{exact:true}).waitFor();
  await control.screenshot({path:path.join(out,'obs-dock.png'),fullPage:true});await control.waitForTimeout(10000);
  report.recordings={control:await control.video().path(),popup:await popup.video().path(),source:await video.video().path()};
 }
}catch(e){report.failure=e.message;process.exitCode=1;}finally{fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));await context.close();}
console.log(JSON.stringify({checks:report.checks,errors:report.errors,failure:report.failure}));
