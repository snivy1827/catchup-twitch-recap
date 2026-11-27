import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {localEnvironment} from './local-env.mjs';

function executable(dir,name){if(!fs.existsSync(dir))return '';for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.name===name)return p;if(f.isDirectory()){const found=executable(p,name);if(found)return found;}}return '';}
export function localSpeechSettings(runtime,env={},backend='cuda'){
 const choice=env.LOCAL_SPEECH_MODEL||'auto';if(!['auto','small','turbo'].includes(choice))throw Error('LOCAL_SPEECH_MODEL must be auto, small or turbo');
 const cli=process.platform==='win32'?'whisper-cli.exe':'whisper-cli',turboBin=executable(path.join(runtime,'whisper-cuda'),cli),turboModel=path.join(runtime,'ggml-large-v3-turbo-q5_0.bin');
 const turbo=choice==='turbo'||(choice==='auto'&&backend==='cuda'&&!!turboBin&&fs.existsSync(turboModel));
 if(choice==='turbo'&&(!turboBin||!fs.existsSync(turboModel)))throw Error('Install the quality speech models first: node scripts/setup-local.mjs --cuda');
 const bin=env.WHISPER_BIN||(turbo?turboBin:executable(path.join(runtime,'whisper'),cli)),model=env.WHISPER_MODEL||(turbo?turboModel:path.join(runtime,'ggml-small.bin'));
 const gpu=env.LOCAL_SPEECH_GPU===undefined?turbo:env.LOCAL_SPEECH_GPU==='1',vad=path.join(runtime,'ggml-silero-v5.1.2.bin');
 return {bin,model,gpu,language:env.LOCAL_SPEECH_LANGUAGE||'zh',vadModel:fs.existsSync(vad)?vad:'',name:path.basename(model).replace(/^ggml-|\.bin$/g,''),quality:turbo};
}

export function localEndpoint(base,route){
 const u=new URL(base||'http://127.0.0.1:8090');
 if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname))throw Error('Local inference must use a loopback HTTP address without credentials or a path');
 return new URL(route,u).href;
}
export function vadSpeechCount(text){
 const matches=[...text.matchAll(/^Detected (\d+) speech segments:\s*$/gm)];
 if(matches.length!==1||+matches[0][1]>10000)throw Error('Invalid local speech detection result');
 return +matches[0][1];
}
export async function localSpeech(clip,config,{execute=execFile}={}){
 if(!config.whisperBin||!config.whisperModel)throw Error('Local speech model is not configured; install the free local models first');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catchup-speech-')),input=path.join(dir,'audio.wav'),output=path.join(dir,'transcript');
 try{
  fs.writeFileSync(input,clip.buffer);
  const model=path.resolve(config.whisperModel);
  const run=(program,args)=>new Promise((resolve,reject)=>execute(program,args,{cwd:path.dirname(model),env:localEnvironment(process.env),windowsHide:true,timeout:180000,maxBuffer:2_000_000},(e,out)=>e?reject(Error(e.killed?'Local speech timed out':'Local speech failed; verify the installed model and executable')):resolve(out)));
  let vadSegments;
  if(config.whisperVADModel){
   const vad=path.join(dir,'vad.bin');fs.copyFileSync(config.whisperVADModel,vad);
   const vadBin=path.join(path.dirname(path.resolve(config.whisperBin)),process.platform==='win32'?'whisper-vad-speech-segments.exe':'whisper-vad-speech-segments');
   // Gate the WHOLE clip only. Segment trimming dropped short game utterances.
   // If any speech is detected, ASR receives every original PCM sample.
   vadSegments=vadSpeechCount(await run(vadBin,['-f',input,'-vm',vad,'-np','-vspd','100']));
   if(vadSegments===0)return {text:'',speechDetected:false,vadSegments,usage:null};
  }
  // Some Windows builds use narrow argv: keep model/file arguments ASCII even in a Chinese workspace.
  const args=['-m',path.basename(model),'-f',input,'-l',config.speechLanguage||'zh','-oj','-of',output,'-nt','-t','4'];
  if(!config.speechGPU)args.push('-ng');
  await run(path.resolve(config.whisperBin),args);
  const d=JSON.parse(fs.readFileSync(output+'.json','utf8'));
  const text=(d.transcription||[]).map(x=>x.text||'').join(' ').trim();
  if(text.length>20000)throw Error('Local speech result too large');
  if(/([^\s])\1{11,}/u.test(text))return {text:'',rawText:text,omittedReason:'Local transcription contained excessive repetition',usage:null};
  return {text,...(vadSegments===undefined?{}:{speechDetected:true,vadSegments}),usage:null};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
