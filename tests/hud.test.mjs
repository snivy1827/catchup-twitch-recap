import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hudFacts,visualSnapshot} from '../src/hud.mjs';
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
