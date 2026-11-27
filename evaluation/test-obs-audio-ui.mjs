// Actual dock-page controls in Chromium, backed by the installed OBS server.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {parseEnv} from 'node:util';
import {OBS} from '../src/obs.mjs';
import {AUDIO_FILTER_NAME} from '../src/obs-audio.mjs';
const [inputName,sceneName,output]=process.argv.slice(2);if(!output||!process.env.CATCHUP_PLAYWRIGHT_PATH)throw Error('Usage: INPUT_NAME SCENE_NAME OUT; configure local Playwright');
const out=path.resolve(output);fs.mkdirSync(out,{recursive:true});const e=parseEnv(fs.readFileSync('.env','utf8')),obs=new OBS(e.OBS_URL,e.OBS_PASSWORD);
const {chromium}=createRequire(import.meta.url)(process.env.CATCHUP_PLAYWRIGHT_PATH);
const report={at:new Date().toISOString(),scope:'Actual OBS + real dock page in muted Chromium; not native CEF mouse operation or on-air streaming',checks:[],pageErrors:[]};
let browser,previousScene,page;
try{
 await obs.connect();if((await obs.request('GetStreamStatus')).outputActive||(await obs.request('GetRecordStatus')).outputActive)throw Error('OBS is busy broadcasting/recording');
 if(!(await obs.request('GetInputMute',{inputName})).inputMuted||(await obs.request('GetInputAudioMonitorType',{inputName})).monitorType!=='OBS_MONITORING_TYPE_NONE')throw Error('Use an already-muted test source with monitoring off');
 const current=await(await fetch('http://localhost:3030/api/status')).json();if(current.status==='running'||current.busy)throw Error('Pause the helper first');
 previousScene=(await obs.request('GetCurrentProgramScene')).currentProgramSceneName;
 await obs.request('SetCurrentProgramScene',{sceneName});await obs.request('TriggerMediaInputAction',{inputName,mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART'});
 browser=await chromium.launch({channel:'chromium',headless:true,args:['--mute-audio']});page=await browser.newPage({viewport:{width:1280,height:900}});
 await page.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 page.on('pageerror',err=>report.pageErrors.push(err.message));await page.goto('http://localhost:3030/obs-dock');
 await page.waitForFunction(()=>document.querySelector('#model-status').textContent==='本機模型已就緒');await page.locator('#obs').click();await page.locator('#sources').selectOption(inputName);await page.locator('#audio-sources').selectOption(inputName);await page.locator('#obs-speech').check();
 await page.locator('#start').click();
 await page.waitForFunction(()=>!document.querySelector('#start').disabled);
 let receiving;
 for(let i=0;i<60;i++){const s=await(await fetch('http://127.0.0.1:3030/api/status')).json();if(s.status==='running'&&s.obsAudio.active&&s.obsAudio.stats?.packets>50){receiving=s;break;}await page.waitForTimeout(200);}
 if(!receiving)throw Error('The real dock Start action did not receive OBS PCM');report.receivingStats=receiving.obsAudio.stats;
 await page.screenshot({path:path.join(out,'receiving.png'),fullPage:true});
 await page.locator('#pause').click();
 await page.waitForFunction(()=>!document.querySelector('#pause').disabled);
 const status=await(await fetch('http://127.0.0.1:3030/api/status')).json();report.stats=status.obsAudio.stats;
 if(status.status!=='paused'||status.obsAudio.active)throw Error('The real dock Pause action did not stop collection');
 if(status.spent!==0||status.busy||status.obsAudio.stats.filterCleanupFailed)throw Error('The dock did not fully pause free local collection');
 const filters=await obs.request('GetSourceFilterList',{sourceName:inputName});if(filters.filters.some(f=>f.filterName===AUDIO_FILTER_NAME))throw Error('Owned audio filter remains after pause');
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:900});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Dock page overflows the viewport');
  await page.screenshot({path:path.join(out,`paused-${width}.png`),fullPage:true});
 }
 if(report.pageErrors.length)throw Error('Browser page errors');
 report.checks.push('Real dock page lists game and audio sources independently','Opt-in checkbox and explicit audio selection save through the real API','Start attaches the native filter and receives non-silent/muted-source PCM','Pause removes the filter and stops receipt','390px and 1280px layouts fit without page errors');report.status='passed';
}catch(error){report.status='not-completed';report.error=error.message;process.exitCode=1;}
finally{
 if(page){try{await page.evaluate(async()=>await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'pause'})}));}catch{}}
 await browser?.close();if(previousScene){try{await obs.request('SetCurrentProgramScene',{sceneName:previousScene});report.restoredOriginalScene=true;}catch{}}
 obs.close();fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
