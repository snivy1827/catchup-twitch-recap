// Real installed OBS + real local helper. Never starts streaming/recording.
// Dedicated scene uses a video with its audio track removed before OBS loads it.
import fs from 'node:fs';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {OBS} from '../src/obs.mjs';
import {runMedia,probeMedia,validateLayout} from '../src/media.mjs';
import {validateProfile} from '../src/ocr.mjs';
const [videoArg,layoutArg,outArg,profileArg='general']=process.argv.slice(2);
if(!videoArg||!layoutArg||!outArg)throw Error('Usage: node evaluation/verify-local-obs.mjs VIDEO LAYOUT_JSON OUTPUT_DIR [PROFILE]');
const video=path.resolve(videoArg),dir=path.resolve(outArg),profile=validateProfile(profileArg);
if(!fs.existsSync(video))throw Error('Choose a local video you have permission to test');
const layout=validateLayout(JSON.parse(fs.readFileSync(layoutArg,'utf8')));
fs.mkdirSync(dir,{recursive:true});
const e=fs.existsSync('.env')?parseEnv(fs.readFileSync('.env','utf8')):{};
const obs=new OBS(e.OBS_URL||'ws://127.0.0.1:4455',e.OBS_PASSWORD||'');
const base='http://127.0.0.1:3030',sceneName='CatchUp Local acceptance',inputName='CatchUp Local acceptance muted video';
const report={at:new Date().toISOString(),sourceVersion:'0.5.0',test:'real installed OBS, authorized local recording replay; not an on-air Twitch test',apiCostUSD:0,checks:[],status:'starting'};
let cookie,previousScene,ownSession;
const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
async function api(route,data){const r=await fetch(base+route,{...(data?{method:'POST',body:JSON.stringify(data)}:{}),headers:{Cookie:cookie||'',Origin:base,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok)throw Error(d.error||'Local helper HTTP '+r.status);return d;}
try{
 await obs.connect();
 const version=await obs.request('GetVersion');report.obsVersion=version.obsVersion;
 const [stream,record]=await Promise.all([obs.request('GetStreamStatus'),obs.request('GetRecordStatus')]);
 if(stream.outputActive||record.outputActive)throw Error('Pause this acceptance test while OBS is broadcasting or recording');
 report.checks.push('Authenticated with the real OBS WebSocket server; stream and recording inactive');
 const page=await fetch(base+'/local');cookie=page.headers.get('set-cookie')?.split(';')[0];if(!cookie)throw Error('Local control page did not provide a session');
 const health=await api('/api/local/health'),status=await api('/api/status');
 if(health.provider!=='local'||!health.ready)throw Error('Start the free local model first');
 if(status.status==='running'||status.busy)throw Error('Pause the helper and wait for current analysis before testing');
 const silent=path.join(dir,'muted-input.mp4');
 await runMedia(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-y','-protocol_whitelist','file,pipe','-i',video,'-map','0:v:0','-an','-c:v','copy',silent],{timeout:60000});
 if((await probeMedia(silent)).audioTracks.length)throw Error('Acceptance video must have no audio track');
 const scenes=await obs.request('GetSceneList');previousScene=scenes.currentProgramSceneName;
 if(!scenes.scenes.some(s=>s.sceneName===sceneName))await obs.request('CreateScene',{sceneName});
 const inputs=await obs.request('GetInputList');let sceneItemId;
 if(inputs.inputs.some(i=>i.inputName===inputName)){
  const prior=await obs.request('GetInputSettings',{inputName});
  if(path.resolve(prior.inputSettings.local_file||'')!==silent)throw Error('Dedicated test input name is already used by another file');
  sceneItemId=(await obs.request('GetSceneItemId',{sceneName,sourceName:inputName})).sceneItemId;
 }else{
  const kinds=await obs.request('GetInputKindList');if(!kinds.inputKinds.includes('ffmpeg_source'))throw Error('OBS media source is unavailable');
  ({sceneItemId}=await obs.request('CreateInput',{sceneName,inputName,inputKind:'ffmpeg_source',inputSettings:{local_file:silent,is_local_file:true,looping:true,restart_on_activate:true,clear_on_media_end:false},sceneItemEnabled:false}));
 }
 await obs.request('SetInputMute',{inputName,inputMuted:true});
 await obs.request('SetSceneItemEnabled',{sceneName,sceneItemId,sceneItemEnabled:true});
 await obs.request('SetCurrentProgramScene',{sceneName});
 await obs.request('TriggerMediaInputAction',{inputName,mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART'});
 report.checks.push('Loaded an isolated OBS media source with no audio track; input additionally muted');
 const sources=await api('/api/obs',{});if(!sources.sources.includes(inputName))throw Error('Helper did not list the real OBS input');
 await api('/api/source',{source:inputName});await api('/api/layout',layout);await api('/api/local/profile',{profile});
 const preview=await api('/api/obs-preview',{});fs.writeFileSync(path.join(dir,'obs-preview.jpg'),Buffer.from(preview.image.split(',')[1],'base64'));
 await api('/api/action',{action:'new',mode:'live'});ownSession=(await api('/api/recap')).sessionId;
 await api('/api/action',{action:'start'});report.status='analyzing';save();
 let completed=false;
 for(let i=0;i<150;i++){
  await new Promise(r=>setTimeout(r,1000));const current=await api('/api/status'),recap=await api('/api/recap');
  if(current.errors.length)throw Error(current.errors.at(-1).message);
  if(current.calls>0&&!current.busy&&recap.frames.length>0&&recap.events.some(e=>e.source==='visual')){completed=true;report.state=recap.state;report.calls=current.calls;report.analyzedUntil=recap.analyzedUntil;report.frameCount=recap.frames.length;report.apiCostUSD=current.spent;break;}
 }
 if(!completed)throw Error('OBS capture did not complete a local analysis within the test timeout');
 await api('/api/action',{action:'pause'});
 if((await api('/api/status')).status!=='paused')throw Error('Helper did not pause');
 if(report.apiCostUSD!==0)throw Error('Acceptance must use the free local provider');
 report.checks.push('Real helper selected source, captured, analyzed locally and paused with retained evidence');
 obs.close();await obs.connect();await obs.request('GetVersion');report.checks.push('Reconnected to the same authenticated OBS server');
 const after=await obs.request('GetStreamStatus');if(after.outputActive)throw Error('Unexpected active stream');
 report.status='passed';
}catch(error){report.status='not-completed';report.error=error.message;process.exitCode=1;}
finally{
 if(ownSession){try{if((await api('/api/recap')).sessionId===ownSession)await api('/api/action',{action:'pause'});}catch{}}
 if(previousScene){try{await obs.connect();await obs.request('SetCurrentProgramScene',{sceneName:previousScene});report.restoredOriginalScene=true;}catch{report.restoredOriginalScene=false;}}
 obs.close();save();console.log(JSON.stringify(report));
}
