import {test}from'node:test';import assert from'node:assert/strict';
import {generalCandidates,selectedGeneralOCR}from'../src/general.mjs';import {visualBatch}from'../src/hud.mjs';
import {analyze}from'../src/vision.mjs';
const line=(id,text,frameId='frame',confidence=.99)=>({id,text,frameId,confidence,region:'full',box:[[.1,.2],[.5,.2],[.5,.24],[.1,.24]]});
test('general selection works without a game layout but can only cite bounded existing OCR',()=>{
 const frames=[{id:'frame',sec:30}],ocr=[{lines:[line('o1','第七天'),line('o2','3,843G'),line('o3','UNREADABLE','frame',.7),line('cells','221'),line('timer','04:31'),line('key','Caps'),line('button','打開')]}];
 const candidates=generalCandidates(frames,ocr);assert.equal(candidates.length,2);assert.throws(()=>selectedGeneralOCR(frames,ocr,candidates,['invented']),/existing OCR/);
 const selected=selectedGeneralOCR(frames,ocr,candidates,['g1','g2']);const snapshot=visualBatch({scene:'building',frames,ocrFrames:selected,profile:'general'});
 assert.match(snapshot.state,/第七天|3,843G/);assert.doesNotMatch(snapshot.state,/金幣|已完成|獲勝|UNREADABLE/);assert.deepEqual(snapshot.events[0].evidenceFrameIds,['frame']);
});

test('general analysis sends ordered game images and publishes selected OCR at its own frame time',async()=>{
 const frames=[{id:'first',sec:0,image:'data:image/png;base64,AA=='},{id:'last',sec:40,image:'data:image/png;base64,BB=='}];
 const config={provider:'local',gameProfile:'general',hudRecognizer:async f=>({frameId:f.id,lines:f.id==='first'?[line('o1','第七天','first')]:[]})};let selected='g1';
 const fetcher=async(url,o)=>{const b=JSON.parse(o.body);assert.deepEqual(b.messages[1].content.filter(c=>c.type==='image_url').map(c=>c.image_url.url),frames.map(f=>f.image));return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({scene:'menu',selectedTextIds:[selected]})}}]})};};
 const r=await analyze(frames,'',config,fetcher),value=JSON.parse(r.text);assert.deepEqual(value.events[0].evidenceFrameIds,['first']);assert.doesNotMatch(value.state,/第七天/);selected='invented';await assert.rejects(analyze(frames,'',config,fetcher),/existing OCR/);
});
test('generic text is not carried into a later unreadable frame and corrected text stays withdrawn',()=>{
 const frames=[{id:'old',sec:10},{id:'new',sec:30}],ocr=[{lines:[line('o1','任務列表','old')]},{lines:[]}],c=generalCandidates(frames,ocr),selected=selectedGeneralOCR(frames,ocr,c,['g1']);
 const r=visualBatch({scene:'gameplay',frames,ocrFrames:selected,profile:'general'});assert.equal(r.events.length,1);assert.doesNotMatch(r.state,/任務列表/);
 const blocked=visualBatch({scene:'menu',frames:frames.slice(0,1),ocrFrames:selected.slice(0,1),profile:'general',withdrawnFacts:r.eventFacts});assert.equal(blocked.events.length,0);assert.doesNotMatch(blocked.state,/畫面文字 任務列表/);
});
