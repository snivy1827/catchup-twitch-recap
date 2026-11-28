import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { fresh, Gate, applyObservation, publicRecap, chatText, editEvent, parseWindow } from './core.mjs';
import { fixtureFrame, fixtureObservation } from './fixture.mjs';
import { OBS } from './obs.mjs';
import { runAnalysis } from './analysis.mjs';
import { Twitch } from './twitch.mjs';
import {validateLayout,prepareFrame,receiveMedia,videoFrame} from './media.mjs';
import {recordingOptions,processRecording} from './recording.mjs';
import {createExtensionBridge} from './extension-bridge.mjs';
import {runTranscription} from './speech.mjs';
import {localEndpoint} from './local.mjs';
import {validateProfile} from './ocr.mjs';
import {OBSRealtimeAudio,audioSettings,AUDIO_FILTER_KIND} from './obs-audio.mjs';
import {listLibrary,deleteLibrarySessions} from './library.mjs';
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dataDir=process.env.CATCHUP_DATA_DIR || path.join(root,'data');fs.mkdirSync(dataDir,{recursive:true});
const stateFile=path.join(dataDir,'session.json');
const env=process.env;const port=Number(env.PORT||3000);
const numeric=(k,d)=>{const n=Number(env[k]??d);if(!Number.isFinite(n)||n<0)throw Error(`Invalid ${k}`);return n;};
const budget=numeric('SESSION_BUDGET_USD',1), inputPrice=numeric('INPUT_USD_PER_MILLION',.75),outputPrice=numeric('OUTPUT_USD_PER_MILLION',4.5), delay=numeric('PUBLISH_DELAY_SECONDS',30);
const publicUrl=env.PUBLIC_RECAP_URL||'';
const speechPrice=numeric('SPEECH_USD_PER_MINUTE',.0045);
const layoutFile=path.join(dataDir,'layout.json'),mediaFile=path.join(dataDir,'media.json');
let layout=validateLayout(fs.existsSync(layoutFile)?JSON.parse(fs.readFileSync(layoutFile,'utf8')):{});
let media=fs.existsSync(mediaFile)?JSON.parse(fs.readFileSync(mediaFile,'utf8')):null,mediaBusy=false;
let mediaJob={status:'idle'};
const provider=env.AI_PROVIDER||'local';if(!['local','openai'].includes(provider))throw Error('AI_PROVIDER must be local or openai');
const profileFile=path.join(dataDir,'game-profile.json');
let gameProfile=validateProfile(fs.existsSync(profileFile)?JSON.parse(fs.readFileSync(profileFile,'utf8')).profile:'general');
const captureResolution=()=>provider==='local'?{width:1920,height:1080}:{};
const analysisConfig=()=>({provider,gameProfile,ocrPython:env.LOCAL_OCR_PYTHON,localToken:env.CATCHUP_LOCAL_TOKEN,key:provider==='openai'?env.OPENAI_API_KEY:undefined,model:provider==='local'?'Qwen3-VL-4B-Instruct':env.OPENAI_MODEL||'gpt-5.4-mini',localBase:env.LOCAL_AI_URL||'http://127.0.0.1:8090',whisperBin:env.WHISPER_BIN,whisperModel:env.WHISPER_MODEL,whisperVADModel:env.WHISPER_VAD_MODEL,speechGPU:env.LOCAL_SPEECH_GPU==='1',speechLanguage:env.LOCAL_SPEECH_LANGUAGE||'auto',budget,inputPrice:provider==='local'?0:inputPrice,outputPrice:provider==='local'?0:outputPrice,dataDir,speechModel:provider==='local'?path.basename(env.WHISPER_MODEL||'unconfigured-local'):env.SPEECH_MODEL||'gpt-transcribe',speechPrice:provider==='local'?0:speechPrice});
if(provider==='local')localEndpoint(analysisConfig().localBase,'/health');
const aiReady=()=>provider==='local'||!!env.OPENAI_API_KEY;
if(publicUrl && (!/^https:\/\//.test(publicUrl)||publicUrl.length>180)) throw Error('PUBLIC_RECAP_URL must be HTTPS and <=180 characters');
let s=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):fresh(env.MODE==='live'?'live':'offline');
s.status='paused';s.spent+=s.reserved;s.reserved=0;
if(s.mode==='live'&&!Number.isFinite(s.pausedAt))s.pausedAt=Date.now();
const save=()=>{fs.writeFileSync(stateFile+'.tmp',JSON.stringify(s));fs.renameSync(stateFile+'.tmp',stateFile);};save();
const archiveCurrent=()=>{if(s.startedAt||s.events.length||s.frames.length||s.calls)fs.writeFileSync(path.join(dataDir,`archive-${s.id}.json`),JSON.stringify(s));};
const cookie=randomBytes(32).toString('hex');let gate=new Gate(),simGate=new Gate(),batch=[],busy=false,captureBusy=false,lastCapture=0,oauthState=null;
let connections={obs:'Not connected',ai:'Not tested',twitch:'Not connected'};
const obs=new OBS(env.OBS_URL||'ws://127.0.0.1:4455',env.OBS_PASSWORD||'');let source=env.OBS_SOURCE||'';
const obsAudioFile=path.join(dataDir,'obs-audio.json');
let obsAudioConfig=audioSettings(fs.existsSync(obsAudioFile)?JSON.parse(fs.readFileSync(obsAudioFile,'utf8')):{enabled:false,source:''});
const obsAudio=new OBSRealtimeAudio(obs);let audioThrough=0,liveTransition=false,obsAudioPluginReady=false;
let twitch;
const error=e=>{s.errors.push({at:new Date().toISOString(),message:e.message});s.errors=s.errors.slice(-20);save();};
let extensionLastSeen=0,extensionThrough=-1,browserPreview=null;
const bridge=createExtensionBridge({provider,getStatus:()=>({provider,busy,status:s.status,sessionId:s.id,recap:recap(),message:connections.ai}),
 onHeartbeat:id=>{if(id===s.id&&s.mode==='browser')extensionLastSeen=Date.now();},
 onPreview:async(channel,frame)=>{if(busy||captureBusy||mediaBusy||liveTransition||s.status==='running')throw Error('Pause before preparing a game-region preview');browserPreview={channel,frame,at:Date.now()};return {ok:true};},
 onStart:async channel=>{
  if(busy||captureBusy||mediaBusy||liveTransition||s.status==='running')throw Object.assign(Error('Pause the current session before starting a viewer capture'),{status:409});
  archiveCurrent();s=fresh('browser');s.status='running';s.startedAt=Date.now();s.channelURL=channel;
  s.provenance='Private viewer capture of '+channel+' · local sampled images and optional tab audio · speaker unverified · no Twitch chat messages or cloud AI.';
  extensionLastSeen=Date.now();extensionThrough=-1;save();return {ok:true,sessionId:s.id,startedAt:s.startedAt};
 },
 onPacket:async(packet,id)=>{
  if(s.id!==id||s.mode!=='browser'||s.status!=='running')throw Object.assign(Error('Viewer session changed or stopped'),{status:409});
  if(busy||captureBusy||mediaBusy)throw Object.assign(Error('Local analyzer is busy; this capture interval was skipped'),{status:409});
  if(packet.frames[0].sec<=extensionThrough)throw Error('Capture times must increase');
  if(extensionThrough>=0&&packet.frames[0].sec-extensionThrough>12)s.gaps.push({startSec:extensionThrough,endSec:packet.frames[0].sec,reason:'Viewer capture interval skipped or unavailable'});
  extensionThrough=packet.endSec;extensionLastSeen=Date.now();s.elapsed=packet.endSec;busy=true;save();
  s.captureStats??={packets:0,audioPackets:0,silentAudioPackets:0};s.captureStats.packets++;if(packet.audio){s.captureStats.audioPackets++;if(packet.audio.silent)s.captureStats.silentAudioPackets++;}
  try{
   const frames=[];for(const f of packet.frames)frames.push(await prepareFrame(f,layout,captureResolution()));
   let evidence=[];
   if(packet.audio){try{const a=await runTranscription(s,packet.audio,analysisConfig(),{save});evidence=a.evidence||[];if(!a.ok)throw Error(a.error);}catch(e){s.gaps.push({startSec:packet.audio.startSec,endSec:packet.audio.endSec,reason:'Local speech unavailable; visual analysis only'});connections.ai=e.message;}}
   if(s.status!=='running')return {ok:false,stopped:true};
   const result=await runAnalysis(s,frames,{...analysisConfig(),audioEvidence:evidence},{save,onStatus:message=>{connections.ai=message;}});
   return {...result,recap:recap()};
  }finally{busy=false;save();}
 },
 onStop:async id=>{if(id!==s.id||s.mode!=='browser')throw Error('Viewer session changed');s.status='paused';save();return {ok:true};}
});
const recap=(minutes=null)=>publicRecap(s,delay,minutes);
const command=(id,user,minutes=null)=>gate.accept(id,user)?chatText(recap(minutes),publicUrl):null;
const tokenFile=path.join(dataDir,'twitch-private.json');
const reviewDir=env.CATCHUP_REVIEW_DIR ? path.resolve(env.CATCHUP_REVIEW_DIR) : null;
const reviewCases=reviewDir ? JSON.parse(fs.readFileSync(path.join(reviewDir,'cases.json'),'utf8')) : [];
const storeToken=async cfg=>fs.writeFileSync(tokenFile,JSON.stringify({token:cfg.token,refreshToken:cfg.refreshToken}),{mode:0o600});
async function connectTwitch(tokens) {
  twitch?.stop();twitch=new Twitch({clientId:env.TWITCH_CLIENT_ID,secret:env.TWITCH_CLIENT_SECRET,...tokens},command,status=>{connections.twitch=status;},storeToken);
  await twitch.start();
}
function advanceFixture() {
  s.elapsed+=60;const f=fixtureFrame(s.fixtureStep,s.elapsed);
  applyObservation(s,fixtureObservation(s.fixtureStep,[f]),[f]);s.fixtureStep++;save();
}
async function analyzeBatch(frames) {
  if(busy||s.status!=='running') return;busy=true;
  try {
    let evidence=[];
    if(s.mode==='live'&&obsAudioConfig.enabled){
      const end=frames.at(-1).sec,start=Math.max(audioThrough,end-90);
      if(start>audioThrough)s.gaps.push({startSec:audioThrough,endSec:start,reason:'OBS speech buffer exceeded; older audio omitted'});
      if(end>start){
        const captured=obsAudio.take(start,end);audioThrough=end;s.gaps.push(...captured.gaps);
        s.captureStats??={};s.captureStats.obsAudioIntervals=(s.captureStats.obsAudioIntervals||0)+1;
        if(captured.clip){
          s.captureStats.obsAudioCoveredSeconds=(s.captureStats.obsAudioCoveredSeconds||0)+captured.capture.coveredSeconds;
          fs.appendFileSync(path.join(dataDir,'obs-audio-private.jsonl'),JSON.stringify({at:new Date().toISOString(),sessionId:s.id,startSec:start,endSec:end,...captured.capture})+'\n');
          const result=await runTranscription(s,captured.clip,analysisConfig(),{save});
          if(result.ok)evidence=result.evidence||[];
          else s.gaps.push({startSec:start,endSec:end,reason:'OBS recorded speech unavailable; visual analysis preserved'});
        }
      }
    }
    if(s.status==='running')await runAnalysis(s,frames,{...analysisConfig(),audioEvidence:evidence},{save,onStatus:message=>{connections.ai=message;}});
  }
  finally {if(s.mode==='live'&&s.status!=='running'&&obsAudio.active)await obsAudio.stop();busy=false;save();}
}
async function tick() {
  if(s.status!=='running')return;
  if(s.mode==='browser'){
    s.elapsed=Math.max(s.elapsed,(Date.now()-s.startedAt)/1000);
    if(Date.now()-extensionLastSeen>90000){s.gaps.push({startSec:Math.max(0,s.elapsed-90),endSec:s.elapsed,reason:'Browser capture disconnected'});s.status='paused';save();}
    return;
  }
  if(s.mode==='offline') {if(Date.now()-lastCapture>=3000){lastCapture=Date.now();advanceFixture();}return;}
  if(s.mode!=='live')return;
  s.elapsed=Math.floor((Date.now()-s.startedAt)/1000);
  if(!busy&&batch.length>=(provider==='local'?3:6)){const frames=batch;batch=[];void analyzeBatch(frames);}
  if(Date.now()-lastCapture<(provider==='local'?20000:10000)||captureBusy)return;
  lastCapture=Date.now();
  captureBusy=true;
  try {
    const sessionId=s.id,frame=await prepareFrame(await obs.capture(source,s.elapsed,captureResolution()),layout,captureResolution());
    if(s.id!==sessionId||s.status!=='running')return;
    batch.push(frame);connections.obs='Connected';
    const limit=provider==='local'?3:6;
    while(batch.length>limit){const lost=batch.shift();s.gaps.push({startSec:lost.sec,endSec:batch[0].sec,reason:'Buffered OBS sample replaced while analyzer busy'});}
    if(batch.length>=limit&&!busy){const frames=batch;batch=[];void analyzeBatch(frames);}
  }
  catch(e){connections.obs=e.message;s.gaps.push({startSec:Math.max(0,s.elapsed-(provider==='local'?20:10)),endSec:s.elapsed,reason:'Capture unavailable'});error(e);}
  finally {captureBusy=false;save();}
}
const timer=setInterval(()=>void tick().catch(error),1000);timer.unref();
const json=(res,value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
async function body(req){let b='';for await(const chunk of req){b+=chunk;if(b.length>16000)throw Error('Request too large');}return b?JSON.parse(b):{};}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  const host=req.headers.host;
  if(![`localhost:${port}`,`127.0.0.1:${port}`].includes(host))return json(res,{error:'Invalid host'},403);
  const url=new URL(req.url,`http://${host}`);
  try {
    if(await bridge.handle(req,res,url))return;
    if(req.method==='POST') {
      if(req.headers.origin!==`http://${host}`||!req.headers.cookie?.split('; ').includes(`catchup=${cookie}`))return json(res,{error:'Local authorization required'},403);
      if(url.pathname==='/api/media/upload'){
        if(mediaBusy||busy||captureBusy||s.status==='running')throw Error('Pause and wait for the current task first');
        mediaBusy=true;
        try{media=await receiveMedia(req,path.join(dataDir,'media'));fs.writeFileSync(mediaFile,JSON.stringify(media));return json(res,{id:media.id,duration:media.duration,width:media.width,height:media.height,audioTracks:media.audioTracks});}
        finally{mediaBusy=false;}
      }
      const b=await body(req);
      if(liveTransition)throw Error('Wait for the OBS speech connection to finish');
      if(url.pathname==='/api/local/library/delete'){
        if(s.status==='running'||busy||captureBusy||mediaBusy||liveTransition)throw Object.assign(Error('請先停止記錄，等待處理結束後再清除資料。'),{status:409});
        const result=deleteLibrarySessions(dataDir,s,b);
        if(result.clearedCurrent){s=fresh('browser');batch=[];gate=new Gate();simGate=new Gate();extensionThrough=-1;extensionLastSeen=0;browserPreview=null;mediaJob={status:'idle'};save();}
        return json(res,{ok:true,...result,library:listLibrary(dataDir,s)});
      }
      if(url.pathname==='/api/local/obs-audio'){
        if(s.status==='running'||busy||captureBusy||mediaBusy||liveTransition)throw Error('Pause and wait before changing OBS speech');
        const settings=audioSettings(b);
        if(settings.enabled){if(provider!=='local')throw Error('OBS speech requires the free local launcher');await obs.connect();await obs.request('GetInputAudioTracks',{inputName:settings.source});const kinds=await obs.request('GetSourceFilterKindList');obsAudioPluginReady=kinds.sourceFilterKinds.includes(AUDIO_FILTER_KIND);if(!obsAudioPluginReady)throw Error('Install the CatchUp OBS audio filter and restart OBS first');}
        obsAudioConfig=settings;fs.writeFileSync(obsAudioFile,JSON.stringify(settings));return json(res,{ok:true,settings});
      }
      if(url.pathname==='/api/local/profile'){
        if(s.status==='running'||busy||captureBusy||mediaBusy)throw Error('Pause and wait before changing the game profile');
        gameProfile=validateProfile(b.profile);fs.writeFileSync(profileFile,JSON.stringify({profile:gameProfile}));s.hudFacts=[];save();return json(res,{ok:true,profile:gameProfile});
      }
      if(url.pathname==='/api/layout'){
        if(s.status==='running'||busy||captureBusy||mediaBusy)throw Error('Pause and wait before changing the layout');
        layout=validateLayout(b);fs.writeFileSync(layoutFile,JSON.stringify(layout));batch=[];return json(res,{ok:true,layout});
      }
      if(url.pathname==='/api/obs-preview'){
        if(captureBusy||mediaBusy||busy||s.status==='running')throw Error('Pause before inspecting the input');
        captureBusy=true;try{const frame=await obs.capture(source,0,captureResolution());return json(res,b.processed?await prepareFrame(frame,layout,captureResolution()):frame);}finally{captureBusy=false;}
      }
      if(url.pathname==='/api/media/start'){
        if(!media||media.id!==b.mediaId)throw Error('Select the current local video first');
        if(mediaBusy||busy||captureBusy||s.status==='running')throw Error('Pause and wait for the current task first');
        if(!aiReady())throw Error('Configure the selected AI provider first');
        const options=recordingOptions({...b,layout},media),activeMedia=media;
        archiveCurrent();s=fresh('recording');
        s.provenance='Local recording analysis · user-selected game region and exclusion masks · sampled visual evidence'+(options.audio?' + recorded speech (speaker unverified)':' · no audio analysis')+' · not a Twitch live test.';
        s.status='running';s.elapsed=options.start;s.startedAt=Date.now();batch=[];gate=new Gate();simGate=new Gate();save();
        mediaBusy=busy=true;mediaJob={status:'starting',startSec:options.start,endSec:options.end};
        void processRecording(s,activeMedia,options,analysisConfig(),{save,onStatus:message=>{connections.ai=message;},onProgress:p=>{mediaJob=p;}})
          .then(result=>{mediaJob={status:result.completed?'completed':'stopped',...result};})
          .catch(e=>{s.status='paused';mediaJob={status:'failed',error:e.message};error(e);})
          .finally(()=>{mediaBusy=busy=false;save();});
        return json(res,{ok:true});
      }
      if(url.pathname==='/api/action') {
        if(liveTransition)throw Error('Wait for the OBS speech connection to finish');
        if(b.action==='new') {if(busy||captureBusy||mediaBusy)throw Error('Wait for the in-flight task');liveTransition=true;try{await obsAudio.stop();archiveCurrent();s=fresh(b.mode==='live'?'live':'offline');gate=new Gate();simGate=new Gate();batch=[];}finally{liveTransition=false;}}
        else if(b.action==='start') {
          if(s.status==='running'||busy||captureBusy||mediaBusy)throw Error('Pause and wait before starting a session');
          if(!['offline','live'].includes(s.mode))throw Error('Use the recording/extension page, or create a new live/fixture session.');
          if(s.mode==='live'&&(!aiReady()||!source))throw Error('Configure the selected AI provider and select an OBS source first');
          liveTransition=true;
          try{
            s.startedAt=Date.now()-s.elapsed*1000;audioThrough=s.elapsed;
            if(s.mode==='live'&&obsAudioConfig.enabled){await obsAudio.start(obsAudioConfig.source,()=>Math.max(0,(Date.now()-s.startedAt)/1000));s.provenance='Actual OBS sampled images + selected-source recorded speech · speaker unverified · local models only · no broadcast required.';}
            s.status='running';delete s.pausedAt;lastCapture=0;
          }finally{liveTransition=false;}
        }
        else if(b.action==='pause'||b.action==='end'){s.status=b.action==='end'?'ended':'paused';if(s.mode==='live')s.pausedAt=Date.now();batch=[];liveTransition=true;try{await obsAudio.stop();}finally{liveTransition=false;}}
        else if(b.action==='step'){if(s.mode!=='offline')throw Error('Only available in offline mode');advanceFixture();}
        else throw Error('Unknown action');save();return json(res,{ok:true});
      }
      if(url.pathname==='/api/editorial') {const result=editEvent(s,b);save();return json(res,{ok:true,...result});}
      if(reviewDir && url.pathname==='/api/review') {
        if(busy||captureBusy||mediaBusy||s.status==='running')throw Error('Pause and wait for any in-flight task first.');
        const c=reviewCases.find(c=>c.id===b.caseId);if(!c)throw Error('Unknown controlled case');
        if(s.mode!=='controlled') {archiveCurrent();s=fresh('controlled');}
        if(c.endSec<=s.elapsed)throw Error('This case has already run. Create a new fixture session before repeating the evaluation.');
        const frames=c.frames.map(f=>({id:f.id,sec:f.sec,image:'data:image/png;base64,'+fs.readFileSync(path.join(reviewDir,f.file)).toString('base64')}));
        s.provenance='Controlled original game scenes · real AI analysis · synthetic timeline · no OBS capture or Twitch broadcast. This is not an on-air test.';
        s.status='running';s.elapsed=c.endSec;save();
        await analyzeBatch(frames);s.status='paused';save();
        return json(res,{ok:connections.ai==='Analyzed successfully',caseId:c.id,message:connections.ai,calls:s.calls,spent:s.spent});
      }
      if(url.pathname==='/api/simulate') {
        const minutes=parseWindow(b.minutes);
        return json(res,{message:simGate.accept(String(b.id||randomBytes(8).toString('hex')),String(b.user||'demo-viewer'))?chatText(recap(minutes),publicUrl):null});
      }
      if(url.pathname==='/api/preview')return json(res,{message:chatText(recap(parseWindow(b.minutes)),publicUrl),simulation:true});
      if(url.pathname==='/api/obs') {
        const sources=await obs.sources();connections.obs='Connected';
        const audioSources=(await Promise.all(sources.map(async inputName=>{try{await obs.request('GetInputAudioTracks',{inputName});return inputName;}catch{return null;}}))).filter(Boolean);
        try{obsAudioPluginReady=(await obs.request('GetSourceFilterKindList')).sourceFilterKinds.includes(AUDIO_FILTER_KIND);}catch{obsAudioPluginReady=false;}
        return json(res,{sources,audioSources,obsAudioPluginReady});
      }
      if(url.pathname==='/api/source'){if(s.status==='running'||captureBusy||busy||mediaBusy)throw Error('Pause before changing source');if(typeof b.source!=='string'||b.source.length>200)throw Error('Invalid source');source=b.source;batch=[];return json(res,{ok:true});}
      if(url.pathname==='/api/twitch') {if(!fs.existsSync(tokenFile))throw Error('Use Connect Twitch to authorize first');await connectTwitch(JSON.parse(fs.readFileSync(tokenFile,'utf8')));return json(res,{ok:true});}
      return json(res,{error:'Not found'},404);
    }
    if(req.method!=='GET')return json(res,{error:'Method not allowed'},405);
    if(url.pathname.startsWith('/api/local/')){
      if(!req.headers.cookie?.split('; ').includes(`catchup=${cookie}`))return json(res,{error:'Open the local control page first'},403);
      if(url.pathname==='/api/local/access')return json(res,{token:bridge.token,provider,port});
      if(url.pathname==='/api/local/library')return json(res,listLibrary(dataDir,s));
      if(url.pathname==='/api/local/obs-audio')return json(res,{settings:obsAudioConfig,pluginReady:obsAudioPluginReady,...obsAudio.status()});
      if(url.pathname==='/api/local/health'){
        let ready=false;try{ready=(await fetch(localEndpoint(analysisConfig().localBase,'/health'),{headers:env.CATCHUP_LOCAL_TOKEN?{Authorization:'Bearer '+env.CATCHUP_LOCAL_TOKEN}:{},redirect:'error',signal:AbortSignal.timeout(2000)})).ok;}catch{}
        return json(res,{provider,ready,gameProfile,ocrReady:fs.existsSync(path.join(root,'local-runtime','ocr-packages','rapidocr_onnxruntime')),speechReady:!!env.WHISPER_BIN&&!!env.WHISPER_MODEL&&fs.existsSync(env.WHISPER_BIN)&&fs.existsSync(env.WHISPER_MODEL),speechModel:analysisConfig().speechModel,speechGPU:analysisConfig().speechGPU,speechLanguage:analysisConfig().speechLanguage,vadReady:!!env.WHISPER_VAD_MODEL&&fs.existsSync(env.WHISPER_VAD_MODEL),model:analysisConfig().model,obs:connections.obs});
      }
    }
    if(url.pathname==='/api/layout'||url.pathname==='/api/browser-preview'||url.pathname.startsWith('/api/media/')){
      if(!req.headers.cookie?.split('; ').includes(`catchup=${cookie}`))return json(res,{error:'Open the local control page first'},403);
      if(url.pathname==='/api/browser-preview'){if(!browserPreview||Date.now()-browserPreview.at>600000)throw Error('Return to the Twitch tab and use the extension preview button first');return json(res,url.searchParams.get('processed')==='1'?await prepareFrame(browserPreview.frame,layout,captureResolution()):browserPreview.frame);}
        if(url.pathname==='/api/layout')return json(res,layout);
      if(url.pathname==='/api/media/status')return json(res,{job:mediaJob,media:media?{id:media.id,duration:media.duration,width:media.width,height:media.height,audioTracks:media.audioTracks}:null});
      if(url.pathname==='/api/media/transcripts')return json(res,{audioEvidence:s.audioEvidence||[]});
      if(url.pathname==='/api/media/preview'){
        if(!media||mediaBusy)throw Error('Select a video and wait for the current task first');
        const at=Number(url.searchParams.get('at')||0);if(!Number.isFinite(at)||at<0||at>=media.duration)throw Error('Preview time is outside the video');
        return json(res,await videoFrame(media.file,at,url.searchParams.get('processed')==='1'?layout:null));
      }
      return json(res,{error:'Not found'},404);
    }
    if(reviewDir && url.pathname==='/api/review/cases')return json(res,reviewCases.map(({id,title,frames,endSec})=>({id,title,endSec,frames:frames.map(f=>({sec:f.sec,file:f.file}))})));
    if(reviewDir && /^\/review-frame\/[a-z0-9-]+\.png$/.test(url.pathname)) {
      const name=url.pathname.split('/').at(-1);
      if(!reviewCases.some(c=>c.frames.some(f=>f.file===name)))return json(res,{error:'Not found'},404);
      res.setHeader('Content-Type','image/png');return res.end(fs.readFileSync(path.join(reviewDir,name)));
    }
    if(url.pathname==='/auth/twitch') {
      if(!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)throw Error('Set Twitch Client ID and Client Secret in .env');
      oauthState={value:randomBytes(32).toString('hex'),until:Date.now()+300000};
      const auth=new URL('https://id.twitch.tv/oauth2/authorize');auth.search=new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,redirect_uri:env.TWITCH_REDIRECT_URI||'http://localhost:3000/auth/twitch/callback',response_type:'code',scope:'user:read:chat user:write:chat',state:oauthState.value}).toString();
      res.writeHead(302,{Location:auth.href,'Set-Cookie':`catchup=${cookie}; HttpOnly; SameSite=Lax; Path=/`});return res.end();
    }
    if(url.pathname==='/auth/twitch/callback') {
      if(!oauthState||oauthState.until<Date.now()||url.searchParams.get('state')!==oauthState.value||!req.headers.cookie?.includes(`catchup=${cookie}`))throw Error('OAuth state expired or invalid');oauthState=null;
      if(!url.searchParams.get('code'))throw Error('Twitch authorization declined');
      const r=await fetch('https://id.twitch.tv/oauth2/token',{method:'POST',signal:AbortSignal.timeout(10000),body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,code:url.searchParams.get('code'),grant_type:'authorization_code',redirect_uri:env.TWITCH_REDIRECT_URI||'http://localhost:3000/auth/twitch/callback'})});
      if(!r.ok)throw Error(`OAuth exchange HTTP ${r.status}`);
      const t=await r.json();const tokens={token:t.access_token,refreshToken:t.refresh_token};await storeToken(tokens);await connectTwitch(tokens);res.writeHead(302,{Location:'/'});return res.end();
    }
    if(url.pathname==='/api/recap')return json(res,recap(parseWindow(url.searchParams.get('minutes'))));
    if(url.pathname==='/api/editorial') {
      if(!req.headers.cookie?.split('; ').includes(`catchup=${cookie}`))return json(res,{error:'Open the local control page first'},403);
      return json(res,{sessionId:s.id,events:s.events.slice(-50).map(e=>({...e,revision:e.revision||0})),editorialRevision:s.editorialRevision||0});
    }
    if(url.pathname==='/api/status')return json(res,{provider,sessionId:s.id,startedAt:s.startedAt,channelURL:s.channelURL||s.provenance?.match(/Private viewer capture of (https:\/\/www\.twitch\.tv\/[a-zA-Z0-9_]+\/?) /)?.[1]||null,mode:s.mode,status:s.status,elapsed:s.elapsed,calls:s.calls,audioCalls:s.audioCalls||0,spent:s.spent,reserved:s.reserved,budget,busy,source,obsAudio:{enabled:obsAudioConfig.enabled,...obsAudio.status()},connections,captureStats:s.captureStats,chatStats:twitch?.stats??null,errors:s.errors,gaps:s.gaps.length});
    if(url.pathname==='/api/export')return json(res,recap(parseWindow(url.searchParams.get('minutes'))));
    const files={'/':'index.html','/recap':'recap.html','/app.js':'app.js','/style.css':'style.css','/recording':'recording.html','/recording.js':'recording.js'};
    Object.assign(files,{'/local':'local.html','/obs-dock':'local.html','/local.js':'local.js'});
    if(reviewDir){files['/review-input']='review.html';files['/review.js']='review.js';}
    const file=files[url.pathname];if(!file)return json(res,{error:'Not found'},404);
    if(file==='index.html'||file==='review.html'||file==='recording.html'||file==='local.html')res.setHeader('Set-Cookie',`catchup=${cookie}; HttpOnly; SameSite=Lax; Path=/`);
    res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');
    res.end(fs.readFileSync(path.join(root,'public',file)));
  } catch(e) {error(e);json(res,{error:e.message},[409].includes(e.status)?e.status:400);}
});
server.listen(port,'127.0.0.1',()=>console.log(`CatchUp ready: http://localhost:${port} (local only; ${s.mode})`));
async function stop(){s.status='paused';save();twitch?.stop();await obsAudio.stop();obs.close();server.close();process.exit(0);}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
