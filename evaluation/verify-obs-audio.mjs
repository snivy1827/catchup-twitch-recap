// Real OBS pre-mute audio + rendered images through the production local helper.
// Never starts broadcasting, recording, monitoring or a microphone source.
import fs from 'node:fs';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {createHash} from 'node:crypto';
import {OBS} from '../src/obs.mjs';
import {runMedia,probeMedia,validateLayout} from '../src/media.mjs';
import {AUDIO_FILTER_NAME} from '../src/obs-audio.mjs';
const [input,layoutArg,output,profile,startArg='0',tag='final',lengthArg='150']=process.argv.slice(2);
if(!['arceus','monster','general'].includes(profile)||!output)throw Error('Usage: VIDEO LAYOUT_JSON OUT arceus|monster|general START_SECONDS TAG [90..150]');
const excerptSeconds=Number(lengthArg);if(!Number.isFinite(excerptSeconds)||excerptSeconds<90||excerptSeconds>150)throw Error('Use a 90–150 second test excerpt');
const requiredBatches=excerptSeconds>=140?2:1,requiredUntil=requiredBatches===2?100:40;
const start=Number(startArg);if(!Number.isFinite(start)||start<0||start>150)throw Error('Use an excerpt within the authorized recording');
const dir=path.resolve(output);fs.mkdirSync(dir,{recursive:true});const layout=validateLayout(JSON.parse(fs.readFileSync(layoutArg)));
const env=parseEnv(fs.readFileSync('.env','utf8')),obs=new OBS(env.OBS_URL,env.OBS_PASSWORD),base='http://127.0.0.1:3030';
if(!/^[-a-z0-9]{1,16}$/.test(tag))throw Error('Use a short unique acceptance tag');
const sceneName=`CatchUp speech ${profile} ${tag}`,inputName=`CatchUp ${profile} speech ${tag}`;
const report={at:new Date().toISOString(),sourceVersion:JSON.parse(fs.readFileSync('package.json')).version,profile,scope:'Actual installed OBS pre-mute selected-source PCM and rendered images; authorized replay, not on-air Twitch',originalStartSec:start,excerptSeconds,requiredBatches,looped:false,audioOutput:false,apiCostUSD:0,checks:[],status:'starting'};
let previousScene,cookie,sessionId;
const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
async function api(route,data){const r=await fetch(base+route,{...(data?{method:'POST',body:JSON.stringify(data)}:{}),headers:{Cookie:cookie||'',Origin:base,'Content-Type':'application/json'},signal:AbortSignal.timeout(25000)});const d=await r.json();if(!r.ok)throw Error(d.error||'Helper HTTP '+r.status);return d;}
function privateCopies(){
 const data=path.resolve('data/local');const s=JSON.parse(fs.readFileSync(path.join(data,'session.json')));if(s.id!==sessionId)return;
 fs.writeFileSync(path.join(dir,'session.json'),JSON.stringify(s));
 for(const name of ['speech-private.jsonl','obs-audio-private.jsonl','analysis-private.jsonl','usage.jsonl'])if(fs.existsSync(path.join(data,name)))fs.writeFileSync(path.join(dir,name),fs.readFileSync(path.join(data,name),'utf8').split('\n').filter(l=>l&&JSON.parse(l).sessionId===sessionId).join('\n')+'\n');
}
try{
 await obs.connect();report.obsVersion=(await obs.request('GetVersion')).obsVersion;
 if((await obs.request('GetStreamStatus')).outputActive||(await obs.request('GetRecordStatus')).outputActive)throw Error('OBS must not be streaming or recording');
 previousScene=(await obs.request('GetCurrentProgramScene')).currentProgramSceneName;
 cookie=(await fetch(base+'/local')).headers.get('set-cookie')?.split(';')[0];
 const status=await api('/api/status'),health=await api('/api/local/health');
 report.speechModel=health.speechModel;report.speechGPU=health.speechGPU;report.vadReady=health.vadReady;
 if(status.provider!=='local'||status.busy||status.status==='running'||!health.ready||!health.speechReady)throw Error('Pause the helper and start the free local image/speech models first');
 const excerpt=path.join(dir,'authorized-input-with-audio.mp4');
 if(!fs.existsSync(excerpt))await runMedia(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-y','-ss',String(start),'-i',path.resolve(input),'-t',String(excerptSeconds),'-map','0:v:0','-map','0:a:0','-vf','fps=30','-c:v','libx264','-threads','2','-preset','veryfast','-crf','18','-c:a','aac','-b:a','160k','-ar','48000','-ac','2',excerpt],{timeout:180000});
 const meta=await probeMedia(excerpt);if(!meta.audioTracks.length||meta.duration<excerptSeconds-1)throw Error('Test needs the requested excerpt duration with an actual audio track');
 const scenes=await obs.request('GetSceneList');if(!scenes.scenes.some(s=>s.sceneName===sceneName))await obs.request('CreateScene',{sceneName});
 const inputs=await obs.request('GetInputList');let sceneItemId;
 if(inputs.inputs.some(i=>i.inputName===inputName)){
  const prior=await obs.request('GetInputSettings',{inputName});if(path.resolve(prior.inputSettings.local_file||'')!==excerpt)throw Error('Test source belongs to another media file');
  sceneItemId=(await obs.request('GetSceneItemId',{sceneName,sourceName:inputName})).sceneItemId;
 }else ({sceneItemId}=await obs.request('CreateInput',{sceneName,inputName,inputKind:'ffmpeg_source',inputSettings:{local_file:excerpt,is_local_file:true,looping:false,restart_on_activate:true,clear_on_media_end:false,close_when_inactive:true},sceneItemEnabled:false}));
 await obs.request('SetInputMute',{inputName,inputMuted:true});await obs.request('SetInputAudioMonitorType',{inputName,monitorType:'OBS_MONITORING_TYPE_NONE'});
 await obs.request('SetSceneItemEnabled',{sceneName,sceneItemId,sceneItemEnabled:true});await obs.request('SetCurrentProgramScene',{sceneName});
 const listed=await api('/api/obs',{});if(!listed.obsAudioPluginReady||!listed.audioSources.includes(inputName))throw Error('Real OBS did not expose the audio filter/source');
 await api('/api/source',{source:inputName});await api('/api/layout',layout);await api('/api/local/profile',{profile});await api('/api/local/obs-audio',{enabled:true,source:inputName});await api('/api/action',{action:'new',mode:'live'});
 sessionId=(await api('/api/recap')).sessionId;
 await obs.request('TriggerMediaInputAction',{inputName,mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART'});
 await api('/api/action',{action:'start'});report.checks.push('Selected-source native filter installed by the production start action; input muted, monitoring off, original audio retained');report.status='analyzing';report.samples=[];save();
 const began=performance.now();let done=false;
 for(let i=0;i<290;i++){
  await new Promise(r=>setTimeout(r,1000));const s=await api('/api/status'),r=await api('/api/recap');
  if(i%10===0){report.samples.push({elapsedSeconds:(performance.now()-began)/1000,...await obs.request('GetMediaInputStatus',{inputName}),packets:s.obsAudio.stats?.packets,audioCalls:s.audioCalls});save();}
  if(s.errors.length)throw Error(s.errors.at(-1).message);
  if(s.audioCalls>=requiredBatches&&!s.busy&&r.analyzedUntil>=requiredUntil&&r.events.some(e=>e.source==='speech')&&(r.events.some(e=>e.source==='visual')||profile==='general')){
   report.elapsedSeconds=s.elapsed;report.analyzedUntil=r.analyzedUntil;report.calls=s.calls;report.audioCalls=s.audioCalls;report.captureStats=s.captureStats;report.audio=s.obsAudio;report.gaps=r.gaps;report.state=r.state;report.events=r.events.map(({source,summary,startSec,endSec,evidenceFrameIds,evidenceAudioIds,speechKind})=>({source,summary,startSec,endSec,evidenceFrameIds,evidenceAudioIds,speechKind}));
   report.frameHashes=r.frames.map(f=>({sec:f.sec,sha256:createHash('sha256').update(f.image).digest('hex')}));
   if(s.spent!==0||s.obsAudio.stats?.peak<.01||s.obsAudio.stats?.packets<100)throw Error('Missing real non-silent local OBS speech');
   fs.writeFileSync(path.join(dir,'recap.json'),JSON.stringify(r));done=true;break;
  }
 }
 if(!done)throw Error('OBS audio acceptance did not publish the required actual audio analyses with visual state and speech evidence within the timeout');
 await api('/api/action',{action:'pause'});const stopped=await api('/api/status');await new Promise(r=>setTimeout(r,600));const stable=await api('/api/status');
 const filters=await obs.request('GetSourceFilterList',{sourceName:inputName});
 if(stopped.obsAudio.active||stable.obsAudio.stats?.packets!==stopped.obsAudio.stats?.packets||filters.filters.some(f=>f.filterName===AUDIO_FILTER_NAME))throw Error('Pause did not stop audio collection and remove the owned filter');
 report.pausedAudioStats=stable.obsAudio.stats;report.checks.push(`${requiredBatches} local speech transcription/image batches produced visual state and separately cited speech observations`,'Pause stops incoming PCM and removes the owned source filter');privateCopies();report.status='passed';
}catch(e){report.status='not-completed';report.error=e.message;process.exitCode=1;}
finally{
 if(sessionId){try{if((await api('/api/recap')).sessionId===sessionId)await api('/api/action',{action:'pause'});}catch{}try{privateCopies();}catch{}}
 if(previousScene){try{await obs.connect();await obs.request('SetCurrentProgramScene',{sceneName:previousScene});report.restoredOriginalScene=true;}catch{report.restoredOriginalScene=false;}}
 try{report.sourceMuted=(await obs.request('GetInputMute',{inputName})).inputMuted;report.monitorType=(await obs.request('GetInputAudioMonitorType',{inputName})).monitorType;report.streamActive=(await obs.request('GetStreamStatus')).outputActive;report.recordingActive=(await obs.request('GetRecordStatus')).outputActive;}catch{}
 obs.close();save();console.log(JSON.stringify(report));
}
