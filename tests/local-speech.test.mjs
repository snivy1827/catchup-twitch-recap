import {test}from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import os from'node:os';import path from'node:path';
import {localSpeech,localSpeechSettings,vadSpeechCount}from'../src/local.mjs';
test('quality speech selection uses installed free CUDA assets and can explicitly retain the CPU model',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catchup-model-choice-')),exe=process.platform==='win32'?'whisper-cli.exe':'whisper-cli';
 try{
  assert.equal(localSpeechSettings(dir,{},'cuda').quality,false);assert.throws(()=>localSpeechSettings(dir,{LOCAL_SPEECH_MODEL:'turbo'}),/Install/);
  fs.mkdirSync(path.join(dir,'whisper-cuda','Release'),{recursive:true});fs.writeFileSync(path.join(dir,'whisper-cuda','Release',exe),'');fs.writeFileSync(path.join(dir,'ggml-large-v3-turbo-q5_0.bin'),'');
  assert.equal(localSpeechSettings(dir,{},'cuda').gpu,true);assert.equal(localSpeechSettings(dir,{},'vulkan').quality,false);assert.equal(localSpeechSettings(dir,{LOCAL_SPEECH_MODEL:'small'}).gpu,false);assert.equal(localSpeechSettings(dir,{LOCAL_SPEECH_GPU:'0'}).gpu,false);
  assert.throws(()=>localSpeechSettings(dir,{LOCAL_SPEECH_MODEL:'cloud'}),/auto, small or turbo/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('speech detection gates only an entirely speech-free clip and preserves original PCM plus short utterances otherwise',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catchup-vad-check-')),model=path.join(dir,'model.bin'),vad=path.join(dir,'vad.bin'),bytes=Buffer.from('unchanged original audio including gaps and short utterances');fs.writeFileSync(vad,'test');
 const config={whisperBin:path.join(dir,'whisper-cli.exe'),whisperModel:model,whisperVADModel:vad,speechGPU:true};
 try{
  const calls=[];let count=2;
  const execute=(exe,args,options,cb)=>{
   assert.equal(options.env.AI_PROVIDER,'local');assert.ok(!Object.keys(options.env).some(k=>/^OPENAI_/i.test(k)));
   calls.push({exe,args});const input=args[args.indexOf('-f')+1];assert.deepEqual(fs.readFileSync(input),bytes);
   if(exe.includes('vad-speech-segments'))return cb(null,`Detected ${count} speech segments:\n`);
   assert.ok(!args.includes('--vad'));assert.ok(!args.includes('-ng'));fs.writeFileSync(args[args.indexOf('-of')+1]+'.json',JSON.stringify({transcription:[{text:'蹲下來，等一下，前滾翻。'}]}));cb(null,'');
  };
  const r=await localSpeech({buffer:bytes},config,{execute});assert.equal(r.text,'蹲下來，等一下，前滾翻。');assert.equal(r.vadSegments,2);assert.equal(calls.length,2);
  count=0;calls.length=0;assert.equal((await localSpeech({buffer:bytes},config,{execute})).text,'');assert.equal(calls.length,1);
  assert.throws(()=>vadSpeechCount('unrecognized tool output'),/Invalid/);assert.throws(()=>vadSpeechCount('Detected 0 speech segments:\nDetected 2 speech segments:'),/Invalid/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
