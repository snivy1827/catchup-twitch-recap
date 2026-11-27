import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hudFacts,visualSnapshot,visualBatch} from '../src/hud.mjs';
import {fresh,modelContext,applyObservation,publicRecap,editEvent} from '../src/core.mjs';
import {runAnalysis} from '../src/analysis.mjs';
const line=(text,region,x,y,h=.025,confidence=.99)=>({id:text,frameId:'frame',text,region,confidence,box:[[x,y],[x+.03,y],[x+.03,y+h],[x,y+h]]});
test('TFT distinguishes XP from level, icon noise from currency, and highlighted health from leaderboard peers',()=>{
 const lines=[line('4-2','round',.39,.01),line('Lvl.7','player',.17,.82),line('10/36','player',.24,.82),line('931','currency',.51,.82),line('45','scoreboard',.935,.4),line('92','scoreboard',.955,.3,.011)];
 assert.deepEqual(hudFacts({lines},'tft').map(f=>[f.key,f.value]),[['round','4-2'],['level','7'],['health','45']]);
 const snap=visualSnapshot({scene:'preparation',ocr:{lines},profile:'tft',frame:{id:'frame'}});
 assert.doesNotMatch(snap.state,/931|10\/36|92|單位|勝利/);assert.deepEqual(snap.events[0].evidenceFrameIds,['frame']);
});
test('ambiguous, low-confidence, malformed or wrong-region readings are withheld',()=>{
 const lines=[line('57','currency',.51,.82),line('58','currency',.51,.82),line('Lvl.6','player',.17,.82,.025,.89),line('Lvl.9','round',.17,.82),{...line('4-3','round',.39,.01),box:[[NaN,0]]}];
 assert.deepEqual(hudFacts({lines},'tft'),[]);
 assert.deepEqual(hudFacts({lines:[line('59:0','timer',.04,.01)]},'monster'),[]);
 assert.deepEqual(hudFacts({lines:[line('60:43','timer',.04,.01)]},'monster').map(f=>f.value),['60:43']);
});
test('Arceus does not treat a trainer rank or species count as a battle level',()=>{
 const lines=[line('三星隊員','player',.28,.76),line('圖鑑登錄的數量：30','opponent',.47,.38),line('Lv.12','player',.09,.85),line('42/60','player',.09,.93),line('Lv.8','opponent',.65,.4)];
 assert.deepEqual(hudFacts({lines},'arceus').map(f=>[f.key,f.value]),[['ownLevel','12'],['ownHealth','42/60'],['opponentLevel','8']]);
});
test('smaller highlighted health and high-positioned opponents remain readable without importing unrelated menu levels',()=>{
 assert.deepEqual(hudFacts({lines:[line('27','scoreboard',.938,.33,.016),line('91','scoreboard',.956,.2,.016)]},'tft').map(f=>f.value),['27']);
 const opponent=line('Lv.52','interface',.58,.16),own=[line('Lv.11','player',.09,.85),line('20/56','player',.09,.93)];
 assert.deepEqual(hudFacts({lines:[opponent,...own]},'arceus').map(f=>f.value),['11','20/56','52']);
 const snapshot=visualSnapshot({scene:'exploration',ocr:{lines:[opponent,...own]},profile:'arceus',frame:{id:'frame'}});
 assert.match(snapshot.state,/對戰 HUD/);assert.doesNotMatch(snapshot.state,/探索|逃跑成功/);
 assert.deepEqual(hudFacts({lines:[opponent]},'arceus'),[]);
});
test('only explicit human corrections enter local context, and a state-only observation retains its latest evidence',()=>{
 const s=fresh('recording');s.elapsed=30;
 applyObservation(s,{state:'AI_WRONG_STATE',events:[{summary:'AI_WRONG_EVENT',uncertainty:'',evidenceFrameIds:['old']}]},[{id:'old',sec:10,image:'data:image/png;base64,AA=='}]);
 assert.doesNotMatch(modelContext(s,{visualOnly:true,reviewedOnly:true}),/AI_WRONG/);
 editEvent(s,{sessionId:s.id,eventId:s.events[0].id,expectedRevision:0,action:'correct',summary:'人工修正：尚未獲勝',reason:''});
 assert.match(modelContext(s,{visualOnly:true,reviewedOnly:true}),/尚未獲勝/);
 applyObservation(s,{state:'探索中',events:[]},[{id:'latest',sec:30,image:'data:image/png;base64,AA=='}]);
 const r=publicRecap(s);assert.deepEqual(r.stateFrameIds,['latest']);assert.ok(r.frames.some(f=>f.id==='latest'));
});
test('corrected numeric HUD readings cannot reappear unchanged in the next local state; a genuinely new reading remains publishable',async()=>{
 const s=fresh('recording');s.status='running';let amount='41',sec=10;
 const analyzer=async(frames,_context,config)=>{
  const frame=frames.at(-1),ocr={lines:[{...line(amount,'currency',.515,.82),frameId:frame.id}]};
  const {facts,eventFacts,...value}=visualSnapshot({scene:'preparation',ocr,profile:'tft',frame,...config});
  return {status:'completed',text:JSON.stringify(value),hudFacts:facts,eventHudFacts:eventFacts};
 };
 const run=async()=>{s.elapsed=sec;const result=await runAnalysis(s,[{id:'frame-'+sec,sec,image:'data:image/png;base64,AA=='}],{provider:'local'},{analyzer});assert.equal(result.ok,true);sec+=10;};
 await run();const event=s.events[0];
 editEvent(s,{sessionId:s.id,eventId:event.id,expectedRevision:0,action:'correct',summary:'金幣實際為 40',reason:''});
 await run();assert.doesNotMatch(s.state,/金幣 41/);assert.match(s.state,/金幣實際為 40/);assert.equal(s.events.length,1);
 amount='42';await run();assert.match(s.state,/金幣 42/);assert.equal(s.events.length,2);
 editEvent(s,{sessionId:s.id,eventId:s.events[1].id,expectedRevision:0,action:'hide',reason:''});
 await run();assert.doesNotMatch(s.state,/金幣 42/);
});
test('an intermediate battle HUD survives a batch ending in exploration, with its own evidence time and no stale current health',()=>{
 const frames=[{id:'battle',sec:240},{id:'field',sec:260},{id:'latest',sec:280}];
 const battle=[line('Lv.19','player',.1,.85),line('30/110','player',.1,.93),line('Lv.32','opponent',.6,.2)].map(l=>({...l,frameId:'battle'}));
 const batch=visualBatch({scene:'exploration',frames,ocrFrames:[{lines:battle},{lines:[]},{lines:[]}],profile:'arceus'});
 assert.equal(batch.events.length,1);assert.deepEqual(batch.events[0].evidenceFrameIds,['battle']);assert.match(batch.events[0].summary,/30\/110/);assert.doesNotMatch(batch.state,/30\/110|我方等級|對戰 HUD/);
 const s=fresh('recording');s.elapsed=280;applyObservation(s,batch,frames);
 assert.equal(s.events[0].startSec,240);assert.equal(s.events[0].endSec,240);assert.ok(s.frames.some(f=>f.id==='battle'));assert.ok(s.frames.some(f=>f.id==='latest'));
});
test('Arceus confirmation menus are observations of UI, never proof of executing escape or saving',()=>{
 const ocr={lines:[line('真的要逃走嗎？','dialogue',.24,.75)]};
 const snap=visualSnapshot({scene:'exploration',ocr,profile:'arceus',frame:{id:'frame'}});
 assert.match(snap.state,/逃走確認/);assert.match(snap.state,/尚未證實已執行/);assert.doesNotMatch(snap.state,/已經逃走|逃走成功|逃跑成功/);
 const menu={lines:[line('紀錄','heading',.03,.02),line('現在地點','opponent',.47,.52),line('三星隊員','player',.28,.76)]};
 const record=visualSnapshot({scene:'exploration',ocr:menu,profile:'arceus',frame:{id:'frame'}});assert.match(record.state,/紀錄選單/);assert.doesNotMatch(record.state,/已存檔|等級 3/);
});
test('Monster Hunter separates two clocks and an explicit objective without inventing task completion or NPC roles',()=>{
 const lines=[line('62:11','timer',.04,.01),line('討伐巨戟龍','objective',.88,.2),line('剩餘時間 42:09','remaining',.88,.27),line('米納','quest',.8,.4)];
 const snap=visualSnapshot({scene:'exploration',ocr:{lines},profile:'monster',frame:{id:'frame'}});
 assert.match(snap.state,/左上計時讀值 62:11/);assert.match(snap.state,/右側剩餘時間 42:09/);assert.match(snap.state,/任務目標欄 討伐巨戟龍/);assert.doesNotMatch(snap.state,/已完成|任務成功|米納|屍體/);
});
test('map labels require corroborating views and map UI, without trusting an isolated confident shortened word',()=>{
 const raw={...line('祝慶村','map-title',.05,.08,.03,.82),id:'raw',variant:'original'};
 const contrast={...raw,id:'contrast',variant:'contrast',confidence:.87};
 const incorrect={...raw,id:'white',variant:'white-text',text:'祝村',confidence:.997};
 const task=line('任務列表','opponent',.78,.62);
 const facts=hudFacts({lines:[raw,contrast,incorrect,task]},'arceus');assert.equal(facts[0].value,'祝慶村');assert.deepEqual(facts[0].sourceConfidences,[.82,.87]);assert.deepEqual(facts[0].lineIds,['raw','contrast']);
 assert.deepEqual(hudFacts({lines:[raw,incorrect,task]},'arceus'),[]);assert.deepEqual(hudFacts({lines:[raw,contrast]},'arceus'),[]);
});
test('a complete objective may be corroborated by another view missing only its first glyph; conflicting names are withheld',()=>{
 const full={...line('讨伐巨戟龍','objective',.88,.2,.024,.83),variant:'contrast',id:'full'};
 const partial={...line('伐巨戟龍','objective',.88,.2,.024,.91),variant:'original',id:'partial'};
 const facts=hudFacts({lines:[full,partial]},'monster');assert.equal(facts[0].value,'討伐巨戟龍');assert.deepEqual(facts[0].sourceConfidences,[.83,.91]);
 assert.deepEqual(hudFacts({lines:[full,{...partial,text:'伐巨轟龍'}]},'monster'),[]);
});
test('remaining-time labels anchor a separate numeric box only on the same row, and an escape question remains a question',()=>{
 const anchor=line('剩餘時間','remaining',.89,.27,.02,.81),number=line('43:07','remaining',.94,.27,.02,.99);
 assert.equal(hudFacts({lines:[anchor,number]},'monster')[0].value,'43:07');assert.deepEqual(hudFacts({lines:[anchor,{...number,box:number.box.map(([x,y])=>[x,y+.05])}]},'monster'),[]);
 assert.equal(hudFacts({lines:[line('真的要逃走？','dialogue',.24,.75)]},'arceus')[0].value,'逃走確認（尚未確認執行）');
 assert.deepEqual(hudFacts({lines:[line('真的要逃走','dialogue',.24,.75)]},'arceus'),[]);
});
