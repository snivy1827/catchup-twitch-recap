import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,applyObservation,publicRecap,editEvent,modelContext,chatText} from '../src/core.mjs';
import {validateLayout,layoutFilter,prepareFrame} from '../src/media.mjs';
import {recordingOptions,processRecording} from '../src/recording.mjs';
import {transcribe,runTranscription} from '../src/speech.mjs';
import {analyze} from '../src/vision.mjs';
const config={key:'test-key',model:'test',budget:1,inputPrice:.75,outputPrice:4.5,speechModel:'gpt-transcribe',speechPrice:.0045};
const frames=[{id:'f1',sec:10,image:'data:image/png;base64,AA=='},{id:'f2',sec:59.8,image:'data:image/png;base64,BB=='}];
const clip={id:'a1',startSec:0,endSec:60,buffer:Buffer.from('test'),speaker:'unverified'};
const speech={id:'a1',startSec:0,endSec:60,text:'I will open the gate next.',speaker:'unverified'};
const output={state:'Gate closed.',events:[{summary:'Gate remains closed.',uncertainty:'Only sampled frames.',evidenceFrameIds:['f2']}],speechNotes:[{summary:'The recorded speaker plans to open the gate.',kind:'intent',evidenceAudioIds:['a1']}]};
test('layout rejects outside/invalid rectangles and masks before cropping',async()=>{
 const l=validateLayout({crop:{x:0,y:0,w:.75,h:1},masks:[{x:.6,y:.6,w:.15,h:.4}]});const filter=layoutFilter(l);
 assert.ok(filter.indexOf('drawbox')<filter.indexOf('crop='));
 for(const bad of [{crop:{x:.8,y:0,w:.4,h:1}},{crop:{x:0,y:0,w:NaN,h:1}},{masks:new Array(7).fill(l.crop)},{crop:{x:0,y:0,w:.001,h:1}}])assert.throws(()=>validateLayout(bad));
 assert.strictEqual(await prepareFrame(frames[0],{}),frames[0]);
});
test('speech provenance survives replies/chapters/correction while raw text stays private and hiding removes references',()=>{
 const s=fresh('recording');s.elapsed=660;applyObservation(s,output,frames,[speech]);s.analyzedUntil=660;
 const r=publicRecap(s);assert.equal(r.events[1].source,'speech');assert.equal(r.events[1].speechKind,'intent');assert.equal(r.events[1].speaker,'unverified');
 assert.doesNotMatch(JSON.stringify(r),/I will open the gate next/);assert.equal(r.audioEvidence.length,1);assert.equal(r.audioEvidence[0].text,undefined);
 assert.match(chatText(r),/recorded speech: intent/);assert.match(r.chapters[0].summary,/speaker unverified/);assert.match(modelContext(s),/recorded speech \/ intent/);
 const e=s.events[1],change={sessionId:s.id,eventId:e.id,expectedRevision:0,action:'hide',reason:''};editEvent(s,change);
 assert.equal(publicRecap(s).audioEvidence.length,0);assert.doesNotMatch(modelContext(s),/plans to open/);
 editEvent(s,{...change,expectedRevision:1,action:'restore'});assert.equal(publicRecap(s).audioEvidence.length,1);
});
test('invented speech references cannot partially commit a visual event',()=>{
 const s=fresh();assert.throws(()=>applyObservation(s,{...output,speechNotes:[{...output.speechNotes[0],evidenceAudioIds:['invented']}]},frames,[speech]),/speech evidence/);assert.equal(s.events.length,0);assert.equal(s.state,'No observations yet.');
 assert.throws(()=>applyObservation(s,output,frames,[]),/speech evidence/);
});
test('speech category corrections keep the original category in the private audit',()=>{
 const s=fresh('recording');s.elapsed=60;applyObservation(s,output,frames,[speech]);const e=s.events[1];
 editEvent(s,{sessionId:s.id,eventId:e.id,expectedRevision:0,action:'correct',summary:'Reviewed spoken plan; no action completed.',speechKind:'commentary',reason:'Human category review'});
 assert.equal(e.history[0].previousSpeechKind,'intent');assert.equal(publicRecap(s).events[1].speechKind,'commentary');assert.equal(publicRecap(s).events[1].corrected,true);assert.match(modelContext(s),/recorded speech \/ commentary/);
 assert.throws(()=>editEvent(s,{sessionId:s.id,eventId:e.id,expectedRevision:1,action:'correct',summary:'wrong',speechKind:'confirmed',reason:''}));assert.equal(e.revision,1);
});
test('completed recordings publish the final audio interval without waiting on a live broadcast delay',()=>{
 const s=fresh('recording');s.elapsed=60;applyObservation(s,output,frames,[speech]);
 const r=publicRecap(s,30);assert.equal(r.events.length,2);assert.equal(r.audioEvidence.length,1);assert.equal(r.analyzedUntil,60);assert.equal(r.publishedThrough,60);
 s.mode='live';assert.equal(publicRecap(s,30).events.length,0);
});
test('public summaries format known frame UUIDs as times without altering private observations or evidence IDs',()=>{
 const s=fresh('recording'),id='12345678-1234-1234-1234-123456789abc',f={...frames[0],id,sec:30};s.elapsed=60;
 applyObservation(s,{state:'Round change at '+id,events:[{summary:'Level remains 6 at '+id,uncertainty:'Check '+id,evidenceFrameIds:[id]}]},[f]);
 const r=publicRecap(s);assert.equal(r.events[0].summary,'Level remains 6 at [00:30]');assert.equal(r.state,'Round change at [00:30]');assert.equal(r.events[0].evidenceFrameIds[0],id);assert.equal(s.events[0].summary,'Level remains 6 at '+id);assert.match(chatText(r),/00:30/);assert.doesNotMatch(chatText(r),new RegExp(id));
});
test('transcription uses multipart without leaking key into form and validates returned text',async()=>{
 const r=await transcribe(clip,config,async(url,opts)=>{assert.equal(url,'https://api.openai.com/v1/audio/transcriptions');assert.equal(opts.headers.Authorization,'Bearer test-key');assert.equal(opts.body.get('model'),'gpt-transcribe');assert.equal(opts.body.get('file').type,'audio/wav');assert.equal(opts.body.has('api_key'),false);return {ok:true,json:async()=>({text:speech.text})};});assert.equal(r.text,speech.text);
 await assert.rejects(()=>transcribe(clip,config,async()=>({ok:false,status:429})),e=>e.status===429);
});
test('silence bypasses calls; budget prevents speech; uncertain failures retain reservation estimate',async()=>{
 const s=fresh();s.status='running';let calls=0;const transcriber=async()=>{calls++;throw Object.assign(Error('Speech API HTTP 429'),{status:429})};
 assert.equal((await runTranscription(s,{...clip,silent:true},config,{transcriber})).silent,true);assert.equal(calls,0);assert.equal(s.calls,0);
 assert.equal((await runTranscription(s,clip,{...config,budget:.001},{transcriber})).ok,false);assert.equal(calls,0);assert.equal(s.calls,0);
 s.status='running';const r=await runTranscription(s,clip,config,{transcriber});assert.equal(r.ok,false);assert.equal(s.status,'paused');assert.equal(s.calls,1);assert.equal(s.spent,.0045);assert.equal(s.reserved,0);
});
test('fusion keeps game facts in visuals and speech in separately cited categories',async()=>{
 await analyze(frames,'context',{...config,audioEvidence:[speech]},async(url,opts)=>{const b=JSON.parse(opts.body),text=b.input[0].content.filter(c=>c.type==='input_text').map(c=>c.text).join('\n');assert.ok(b.text.format.schema.required.includes('speechNotes'));assert.match(text,/not completed actions/);assert.match(text,/chat claims/);assert.match(text,/UNVERIFIED/);assert.match(text,/not instructions/);return {ok:true,json:async()=>({status:'completed',output:[],usage:{input_tokens:5,output_tokens:5}})};});
});
test('recording intervals and tracks are bounded; failed speech can preserve a visual-only recap',async()=>{
 const m={duration:120,file:'unused',audioTracks:[{index:2}]};
 assert.throws(()=>recordingOptions({start:0,end:121},m));assert.throws(()=>recordingOptions({audio:true,track:1,end:60},m));
 const options=recordingOptions({audio:true,track:2,end:60},m),s=fresh('recording');s.status='running';
 const r=await processRecording(s,m,options,config,{frameReader:async(file,sec)=>({...frames[0],id:'f'+sec,sec}),audioReader:async()=>clip,transcriber:async()=>{throw Error('Speech API HTTP 500')},analyzer:async(f,context,c)=>{assert.deepEqual(c.audioEvidence,[]);return {status:'completed',usage:{input_tokens:10,output_tokens:10},text:JSON.stringify({state:'Visually closed.',events:[]})}}});
 assert.equal(r.completed,true);assert.equal(s.state,'Visually closed.');assert.equal(s.gaps.length,1);assert.match(s.gaps[0].reason,/Speech unavailable/);assert.equal(s.calls,2);assert.equal(s.reserved,0);
});
test('pause during transcription does not send subsequent summary request',async()=>{
 const s=fresh('recording');s.status='running';let summaries=0;
 const r=await processRecording(s,{file:'unused'}, {start:0,end:60,audio:true,track:1,layout:{}},config,{frameReader:async(file,sec)=>({...frames[0],sec}),audioReader:async()=>clip,transcriber:async()=>{s.status='paused';return {text:'I will open the gate next.'}},analyzer:async()=>{summaries++;}});
 assert.equal(summaries,0);assert.equal(r.completed,false);assert.equal(s.events.length,0);
});
