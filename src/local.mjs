import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';

export function localEndpoint(base,route){
 const u=new URL(base||'http://127.0.0.1:8090');
 if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname))throw Error('Local inference must use a loopback HTTP address without credentials or a path');
 return new URL(route,u).href;
}
export async function localSpeech(clip,config){
 if(!config.whisperBin||!config.whisperModel)throw Error('Local speech model is not configured; install the free local models first');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catchup-speech-')),input=path.join(dir,'audio.wav'),output=path.join(dir,'transcript');
 try{
  fs.writeFileSync(input,clip.buffer);
  const model=path.resolve(config.whisperModel);
  // Some Windows builds use narrow argv: keep model/file arguments ASCII even in a Chinese workspace.
  await new Promise((resolve,reject)=>execFile(path.resolve(config.whisperBin),['-m',path.basename(model),'-f',input,'-l',config.speechLanguage||'zh','-oj','-of',output,'-nt','-t','4','-ng'],{cwd:path.dirname(model),windowsHide:true,timeout:180000,maxBuffer:2_000_000},e=>e?reject(Error(e.killed?'Local speech timed out':'Local speech failed; verify the installed model and executable')):resolve()));
  const d=JSON.parse(fs.readFileSync(output+'.json','utf8'));
  const text=(d.transcription||[]).map(x=>x.text||'').join(' ').trim();
  if(text.length>20000)throw Error('Local speech result too large');
  if(/([^\s])\1{11,}/u.test(text))return {text:'',rawText:text,omittedReason:'Local transcription contained excessive repetition',usage:null};
  return {text,usage:null};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
