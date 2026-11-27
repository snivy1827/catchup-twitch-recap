// Capture rendered frames from an existing private OBS test media source.
// This stage performs no AI inference; annotate its actual screenshots before scoring.
import fs from 'node:fs';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {OBS} from '../src/obs.mjs';
import {prepareFrame} from '../src/media.mjs';
const [profile,source,scene,layoutFile,out,...positions]=process.argv.slice(2);
if(!out||!positions.length)throw Error('Usage: PROFILE INPUT SCENE LAYOUT_JSON OUTPUT_DIR SECONDS...');
const times=positions.map(Number);if(times.some(t=>!Number.isFinite(t)||t<0||t>299))throw Error('Use checkpoint seconds within the authorized five-minute test input');
const dir=path.resolve(out);fs.mkdirSync(dir,{recursive:true});
const env=parseEnv(fs.readFileSync('.env','utf8')),obs=new OBS(env.OBS_URL,env.OBS_PASSWORD);
const layout=JSON.parse(fs.readFileSync(layoutFile,'utf8'));
const report={at:new Date().toISOString(),profile,scope:'Actual OBS source seeking and rendered screenshots; no inference in this stage',cases:[]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let previousScene;
try{
 await obs.connect();
 if((await obs.request('GetStreamStatus')).outputActive||(await obs.request('GetRecordStatus')).outputActive)throw Error('OBS must not be streaming or recording');
 previousScene=(await obs.request('GetCurrentProgramScene')).currentProgramSceneName;
 await obs.request('SetInputMute',{inputName:source,inputMuted:true});
 await obs.request('SetCurrentProgramScene',{sceneName:scene});
 await obs.request('TriggerMediaInputAction',{inputName:source,mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART'});await sleep(500);
 for(const sec of times){
  await obs.request('TriggerMediaInputAction',{inputName:source,mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_PLAY'});
  await obs.request('SetMediaInputCursor',{inputName:source,mediaCursor:Math.round(sec*1000)});await sleep(250);
  let status;
  for(let i=0;i<100;i++){status=await obs.request('GetMediaInputStatus',{inputName:source});if(Number.isFinite(status.mediaCursor)&&status.mediaCursor>=sec*1000-40)break;await sleep(80);}
  await obs.request('TriggerMediaInputAction',{inputName:source,mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_PAUSE'});await sleep(250);
  status=await obs.request('GetMediaInputStatus',{inputName:source});
  if(status.mediaState!=='OBS_MEDIA_STATE_PAUSED'||!Number.isFinite(status.mediaCursor))throw Error('Could not freeze the OBS source at a verifiable media position');
  const frame=await obs.capture(source,status.mediaCursor/1000,{width:1920,height:1080}),id=`${profile}-${sec}`;
  fs.writeFileSync(path.join(dir,id+'-raw.jpg'),Buffer.from(frame.image.split(',')[1],'base64'));
  const prepared=await prepareFrame({...frame,id},layout,{width:1920,height:1080});
  fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from(prepared.image.split(',')[1],'base64'));
  report.cases.push({id,profile,targetSec:sec,sec:status.mediaCursor/1000,mediaState:status.mediaState,file:id+'.png'});
  fs.writeFileSync(path.join(dir,'capture.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report.cases.at(-1)));
 }
 report.status='captured';
}catch(e){report.status='failed';report.error=e.message;process.exitCode=1;}
finally{if(previousScene){try{await obs.request('SetCurrentProgramScene',{sceneName:previousScene});report.restoredOriginalScene=true;}catch{}}obs.close();fs.writeFileSync(path.join(dir,'capture.json'),JSON.stringify(report,null,2));}
