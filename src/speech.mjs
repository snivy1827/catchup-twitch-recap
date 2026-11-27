import fs from 'node:fs';
import path from 'node:path';
import {reserve} from './core.mjs';
import {localSpeech} from './local.mjs';

export async function transcribe(clip,config,fetcher=fetch) {
  if(config.provider==='local')return localSpeech(clip,config);
  const form=new FormData();form.set('model',config.speechModel||'gpt-transcribe');
  form.set('file',new Blob([clip.buffer],{type:'audio/wav'}),'speech.wav');
  const r=await fetcher('https://api.openai.com/v1/audio/transcriptions',{method:'POST',signal:AbortSignal.timeout(60000),headers:{Authorization:`Bearer ${config.key}`},body:form});
  if(!r.ok)throw Object.assign(Error(`Speech API HTTP ${r.status}`),{status:r.status});
  const body=await r.json();if(typeof body.text!=='string'||body.text.length>20000)throw Error('Invalid speech transcript');
  return {text:body.text,usage:body.usage??null};
}
export async function runTranscription(s,clip,config,{transcriber=transcribe,save=()=>{}}={}) {
  if(clip.silent)return {ok:true,evidence:[],silent:true};
  const local=config.provider==='local';
  if(!local&&!config.key)throw Error('Configure the local API key first');
  const amount=local?0:Math.ceil(clip.endSec-clip.startSec)/60*config.speechPrice;
  if(!local&&!reserve(s,config.budget,amount)){s.status='paused';return {ok:false,error:'Budget reached before speech analysis'};}
  s.calls++;s.audioCalls=(s.audioCalls||0)+1;save();
  let result;
  try {
    result=await transcriber(clip,config);
    if(config.dataDir)fs.appendFileSync(path.join(config.dataDir,'speech-private.jsonl'),JSON.stringify({at:new Date().toISOString(),sessionId:s.id,id:clip.id,startSec:clip.startSec,endSec:clip.endSec,result})+'\n');
    if(result.omittedReason)return {ok:false,evidence:[],error:result.omittedReason};
    const evidence={id:clip.id,startSec:clip.startSec,endSec:clip.endSec,text:result.text.trim(),speaker:'unverified',...(clip.origin==='obs-source'?{origin:'obs-source'}:{})};
    return {ok:true,evidence:evidence.text?[evidence]:[]};
  }catch(e){if([401,403,429].includes(e.status))s.status='paused';return {ok:false,error:e.message};}
  finally {
    // Duration-based estimate includes silence and rounds the submitted chunk up to a second.
    // Keep the reservation on failed/uncertain requests; never call it an invoice charge.
    s.reserved-=amount;s.spent+=amount;
    if(config.dataDir)fs.appendFileSync(path.join(config.dataDir,'usage.jsonl'),JSON.stringify({at:new Date().toISOString(),sessionId:s.id,kind:'transcription',model:config.speechModel||'gpt-transcribe',durationSec:clip.endSec-clip.startSec,estimatedCostUSD:amount,usage:result?.usage??null,completed:!!result})+'\n');
    save();
  }
}
