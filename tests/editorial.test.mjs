import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,applyObservation,publicRecap,editEvent,modelContext,chatText,parseWindow} from '../src/core.mjs';
import {runAnalysis} from '../src/analysis.mjs';
const frame=sec=>({id:'frame-'+sec,sec,image:'data:image/png;base64,AA=='});
function scenario(){const s=fresh('live');s.elapsed=1260;s.status='running';for(const sec of [60,600,660,1200,1260]){const f=frame(sec);applyObservation(s,{state:'Stale claim '+sec,events:[{summary:'Original claim '+sec,uncertainty:'Original caveat '+sec,evidenceFrameIds:[f.id]}]},[f]);}return s;}
function edit(s,e,action,summary='Reviewed: player reached the door, not victory.'){
 return editEvent(s,{sessionId:s.id,eventId:e.id,expectedRevision:e.revision||0,action,summary,reason:'Compare with retained frame'});
}
test('correction reaches state, chapters, chat, export and next model context without leaking original text',()=>{
 const s=scenario(),e=s.events.at(-1);edit(s,e,'correct');const out=publicRecap(s),serialized=JSON.stringify(out);
 assert.match(serialized,/Reviewed:/);assert.doesNotMatch(serialized,/Original claim 1260|Original caveat 1260|Stale claim/);
 assert.match(chatText(out),/Reviewed:/);assert.doesNotMatch(modelContext(s),/Original claim 1260|Stale claim/);
 assert.equal(e.summary,'Original claim 1260');assert.equal(e.history.length,1);assert.equal(e.history[0].previousSummary,e.summary);
 const older=s.events[1];edit(s,older,'correct','Reviewed chapter event');assert.match(publicRecap(s).chapters[0].summary,/Reviewed chapter/);
 assert.doesNotMatch(publicRecap(s).chapters[0].summary,/Original claim 600/);
});
test('hide removes event, evidence and cached claims; restore preserves the correction and audit',()=>{
 const s=scenario(),e=s.events.at(-1);edit(s,e,'correct');edit(s,e,'hide');
 const out=publicRecap(s);assert.equal(out.events.some(v=>v.id===e.id),false);assert.equal(out.frames.some(v=>v.id==='frame-1260'),false);
 assert.doesNotMatch(modelContext(s),/Original claim 1260|Reviewed:/);assert.doesNotMatch(JSON.stringify(out),/Original claim 1260|Reviewed:/);
 edit(s,e,'restore');assert.equal(publicRecap(s).events.at(-1).corrected,true);assert.equal(e.history.length,3);
 const restored=JSON.parse(JSON.stringify(s));assert.deepEqual(publicRecap(restored),publicRecap(s));assert.deepEqual(modelContext(restored),modelContext(s));
});
test('stale edits and stale session IDs cannot overwrite new review',()=>{
 const s=scenario(),e=s.events[0],request={sessionId:s.id,eventId:e.id,expectedRevision:0,action:'correct',summary:'First review',reason:''};
 editEvent(s,request);assert.throws(()=>editEvent(s,{...request,summary:'Stale overwrite'}),e=>e.status===409);
 assert.throws(()=>editEvent(s,{...request,sessionId:'another',expectedRevision:1}),e=>e.status===409);assert.equal(e.editedSummary,'First review');
 assert.throws(()=>edit(s,e,'correct',' '));assert.equal(e.revision,1);
});
test('return windows respect publication delay, boundaries, hidden evidence and intersecting gaps',()=>{
 const s=scenario();s.gaps=[{startSec:900,endSec:1230,reason:'Capture unavailable'}];
 const r=publicRecap(s,30,5);assert.deepEqual(r.events.map(e=>e.endSec),[1200]);assert.deepEqual(r.window,{minutes:5,startSec:930,endSec:1230});
 assert.equal(r.frames.length,1);assert.deepEqual(r.gaps[0],{startSec:930,endSec:1230,reason:'Capture unavailable'});
 assert.doesNotMatch(JSON.stringify(r),/Original claim 1260/);assert.doesNotMatch(JSON.stringify(r.chapters),/Original claim 600/);
 assert.equal(publicRecap(s,30,10).events.length,2);assert.equal(publicRecap(s,30,20).events.length,4);
 for(const bad of [0,-5,7,Infinity,'garbage'])assert.throws(()=>parseWindow(bad));
});
test('a blank window does not claim that nothing happened and makes zero AI calls',()=>{
 const s=scenario();s.elapsed=2400;const before=s.calls;const r=publicRecap(s,0,5);
 assert.equal(r.events.length,0);assert.match(chatText(r),/does not establish no change/);assert.equal(s.calls,before);
});
test('AI service failure records a gap, pauses on 429 and preserves existing reviewed work',async()=>{
 const s=scenario();edit(s,s.events.at(-1),'correct');const before=JSON.stringify(publicRecap(s).events);
 const result=await runAnalysis(s,[frame(1300)],{key:'fake',model:'test',budget:1,inputPrice:.75,outputPrice:4.5},{analyzer:async()=>{throw Object.assign(Error('AI HTTP 429'),{status:429});}});
 assert.equal(result.ok,false);assert.equal(s.status,'paused');assert.equal(JSON.stringify(publicRecap(s).events),before);assert.equal(s.gaps.length,1);assert.ok(s.spent>0);assert.equal(s.reserved,0);
});
test('in-flight stale AI result is discarded when a broadcaster correction changes context',async()=>{
 const s=scenario();let release;const pending=new Promise(resolve=>{release=resolve});
 const task=runAnalysis(s,[frame(1320)],{key:'fake',model:'test',budget:1,inputPrice:.75,outputPrice:4.5},{analyzer:()=>pending});
 edit(s,s.events.at(-1),'correct','Reviewed: no victory');release({status:'completed',usage:{input_tokens:20,output_tokens:10},text:JSON.stringify({state:'Stale victory',events:[]})});
 const result=await task;assert.equal(result.ok,false);assert.match(result.error,/discarded/);assert.doesNotMatch(JSON.stringify(publicRecap(s)),/Stale victory/);assert.match(modelContext(s),/no victory/);assert.equal(s.reserved,0);
});
test('malformed model result is rejected atomically and earlier valid events remain available',async()=>{
 const s=scenario(),count=s.events.length;const result=await runAnalysis(s,[frame(1320)],{key:'fake',model:'test',budget:1,inputPrice:.75,outputPrice:4.5},{analyzer:async()=>({status:'completed',usage:{input_tokens:10,output_tokens:5},text:JSON.stringify({state:'Invented',events:[{summary:'Invented',uncertainty:'',evidenceFrameIds:['nonexistent']}]})})});
 assert.equal(result.ok,false);assert.equal(s.events.length,count);assert.doesNotMatch(publicRecap(s).state,/Invented/);assert.ok(s.spent>0);
});
