import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {analyze,localSpeechNotes,speechCandidates} from '../src/vision.mjs';
import {runAnalysis} from '../src/analysis.mjs';
import {runTranscription} from '../src/speech.mjs';
import {fresh,modelContext} from '../src/core.mjs';
import {localEndpoint} from '../src/local.mjs';
import {localEnvironment} from '../src/local-env.mjs';
import {createExtensionBridge,validPacket} from '../src/extension-bridge.mjs';
test('local speech keeps exact source spans so commands cannot be rewritten as completed actions or invented causes',()=>{
 const audio=[{id:'a1',text:'蹲下來。我們還是逃走好了。不能抓。'}];
 const note=quote=>[{quote,evidenceAudioIds:['a1']}];
 assert.throws(()=>localSpeechNotes(note('有蹲下動作'),audio),/exact transcript span/);
 assert.throws(()=>localSpeechNotes(note('因不能抓而選擇逃走'),audio),/exact transcript span/);
 assert.equal(localSpeechNotes(note('蹲下來'),audio)[0].kind,'intent');
 assert.equal(localSpeechNotes(note('明天要自己澆水了，已經沒人幫忙'),[{id:'a1',text:'明天要自己澆水了，已經沒人幫忙'}])[0].kind,'intent');
 assert.equal(localSpeechNotes(note('應該要自己澆水了完蛋了只剩一隻已經坐不過來算了'),[{id:'a1',text:'應該要自己澆水了完蛋了只剩一隻已經坐不過來算了'}])[0].kind,'intent');
 assert.deepEqual(localSpeechNotes(note('我們還是逃走好了'),audio),[{summary:'錄音提到：「我們還是逃走好了」',kind:'intent',evidenceAudioIds:['a1']}]);
 assert.throws(()=>localSpeechNotes([{quote:'蹲下來',evidenceAudioIds:['wrong']}],audio),/exact transcript span/);
 const candidates=speechCandidates([{id:'a1',text:'派他吃欸他叫聲好難聽喔蹲下來'}]);assert.ok(candidates.some(c=>c.quote==='蹲下來'));assert.ok(candidates.every(c=>c.quote.length<=45));
});

test('free launcher strips inherited/file cloud keys and provider choices while preserving only supported integration settings',()=>{
 const env=localEnvironment({PATH:'system-path',OPENAI_API_KEY:'INHERITED_MUST_NOT_REACH_CHILD',OPENAI_MODEL:'paid',AI_PROVIDER:'openai'},'OPENAI_API_KEY=FILE_MUST_NOT_REACH_CHILD\nAI_PROVIDER=openai\nOBS_PASSWORD="local obs password"\nNODE_OPTIONS=untrusted-file-option\n');
 assert.equal(env.AI_PROVIDER,'local');assert.equal(env.OPENAI_API_KEY,undefined);assert.equal(env.OPENAI_MODEL,undefined);assert.equal(env.OBS_PASSWORD,'local obs password');assert.equal(env.PATH,'system-path');assert.equal(env.NODE_OPTIONS,undefined);
 assert.ok(!JSON.stringify(env).includes('MUST_NOT_REACH_CHILD'));
});

test('local inference has no paid fallback or credentials, uses constrained aliases and retains the raw result',async()=>{
 const frames=[{id:'private-uuid',sec:10,image:'data:image/jpeg;base64,AA=='}],config={provider:'local',localBase:'http://127.0.0.1:8090',key:'MUST_NOT_LEAVE',model:'local',hudRecognizer:async f=>({frameId:f.id,lines:[]})};
 let request;
 const result=await analyze(frames,'reviewed',config,async(url,options)=>{request={url,options,body:JSON.parse(options.body)};return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({scene:'battle'})}}],usage:{prompt_tokens:50,completion_tokens:30}})};});
 assert.equal(request.url,'http://127.0.0.1:8090/v1/chat/completions');assert.ok(!JSON.stringify(request).includes('MUST_NOT_LEAVE'));assert.ok(!request.options.headers.Authorization);
 assert.deepEqual(request.body.response_format.json_schema.schema.properties.scene.enum,['map','menu','battle','exploration','preparation','dialogue','puzzle','driving','building','cutscene','gameplay','loading','result','unknown']);
 assert.equal(JSON.parse(result.text).state,'模型估計畫面類型：戰鬥。未取得可確認的 HUD 數值。');assert.deepEqual(JSON.parse(result.text).events,[]);assert.deepEqual(JSON.parse(result.rawText),{scene:'battle'});
 let calls=0;await assert.rejects(analyze(frames,'',config,async()=>{calls++;throw Error('offline');}),/offline/);assert.equal(calls,1);
 for(const base of ['https://api.example.com','http://169.254.169.254','http://127.0.0.1@evil.example','http://localhost/path','http://localhost/?x=1'])assert.throws(()=>localEndpoint(base,'/health'),/loopback/);
});
test('local analysis and speech run without an API key or monetary budget; malformed references still fail',async()=>{
 const s=fresh('recording');s.status='running';s.elapsed=60;const frame={id:'f',sec:59,image:'data:image/jpeg;base64,AA=='};
 const config={provider:'local',budget:0,inputPrice:999,outputPrice:999,speechPrice:999};
 const result=await runAnalysis(s,[frame],config,{analyzer:async()=>({status:'completed',text:JSON.stringify({state:'探索中',events:[]}),usage:{input_tokens:1000,output_tokens:100}})});
 assert.equal(result.ok,true);assert.equal(s.spent,0);assert.equal(s.reserved,0);assert.equal(s.calls,1);
 const speech=await runTranscription(s,{id:'a',startSec:0,endSec:60,buffer:Buffer.alloc(0)},config,{transcriber:async()=>({text:'下一步要回基地'})});
 assert.equal(speech.ok,true);assert.equal(s.spent,0);assert.equal(s.reserved,0);assert.equal(s.audioCalls,1);
 const bad=await runAnalysis(s,[frame],config,{analyzer:async()=>({status:'completed',text:JSON.stringify({state:'錯誤',events:[{summary:'假的',uncertainty:'',evidenceFrameIds:['invented']}]})})});
 assert.equal(bad.ok,false);assert.equal(s.state,'探索中');assert.equal(s.spent,0);
});
test('local visual analysis never receives the transcript or prior speech notes; speech cannot overwrite visual state',async()=>{
 const requests=[],frames=[{id:'frame',sec:10,image:'data:image/jpeg;base64,AA=='}];
 const result=await analyze(frames,'門關閉',{provider:'local',model:'local',hudRecognizer:async f=>({frameId:f.id,lines:[]}),audioEvidence:[{id:'audio',startSec:0,endSec:10,text:'SECRET_SPEECH_PLAN'}]},async(url,options)=>{
  requests.push(JSON.parse(options.body));const value=requests.length===1?{scene:'exploration'}:{highlightIds:['s1']};
  return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}],usage:{prompt_tokens:10,completion_tokens:5}})};
 });
 assert.equal(requests.length,2);assert.ok(!JSON.stringify(requests[0]).includes('SECRET_SPEECH_PLAN'));assert.ok(JSON.stringify(requests[1]).includes('SECRET_SPEECH_PLAN'));assert.ok(!JSON.stringify(requests[1]).includes('image_url'));
 const d=JSON.parse(result.text);assert.match(d.state,/探索/);assert.doesNotMatch(d.state,/開門|SECRET/);assert.equal(d.speechNotes[0].evidenceAudioIds[0],'audio');assert.equal(result.requestCount,2);
 const s=fresh();s.events=[{source:'speech',summary:'SECRET_SPEECH_PLAN',endSec:5}];assert.ok(!modelContext(s,{visualOnly:true}).includes('SECRET_SPEECH_PLAN'));
});
test('paired capture rejects web origins, wrong tokens, paid mode and unbounded or malformed media',async()=>{
 const origin='chrome-extension://'+'a'.repeat(32);let starts=0,packets=0;
 const hooks={getStatus:()=>({ok:true}),onHeartbeat:()=>{},onStart:async()=>({sessionId:'s',n:++starts}),onPacket:async()=>({n:++packets}),onStop:async()=>({ok:true})};
 const bridge=createExtensionBridge({provider:'local',...hooks});
 const server=http.createServer((req,res)=>void bridge.handle(req,res,new URL(req.url,'http://localhost')));
 server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const send=(route,body,token=bridge.token,o=origin)=>fetch(base+'/api/extension/'+route,{method:body?'POST':'GET',headers:{Origin:o,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 try{
  assert.equal((await send('status',null,bridge.token,'https://evil.example')).status,403);
  assert.equal((await send('status',null,'0'.repeat(64))).status,401);
  assert.equal((await send('status',null,'é'.repeat(64))).status,401);
  assert.equal((await send('start',{channelUrl:'https://evil.example/stream'})).status,400);assert.equal(starts,0);
  assert.equal((await send('start',{channelUrl:'https://www.twitch.tv/example'})).status,200);assert.equal(starts,1);
  const packet={sessionId:'s',frames:[{sec:0,image:'data:image/jpeg;base64,AA=='}],endSec:30};
  assert.equal((await send('packet',packet)).status,200);assert.equal(packets,1);
  assert.equal((await send('packet',{...packet,frames:Array(4).fill(packet.frames[0])})).status,400);assert.equal(packets,1);
  assert.equal((await send('packet',{...packet,audio:{wav:'AA==',startSec:0,endSec:30}})).status,400);
  assert.throws(()=>validPacket({...packet,endSec:1e9}),/interval/);
  const paid=createExtensionBridge({provider:'openai',...hooks});const response={headers:{},setHeader(k,v){this.headers[k]=v;},writeHead(status){this.status=status;},end(){}};
  await paid.handle({method:'GET',headers:{origin,authorization:'Bearer '+paid.token}},response,new URL('http://localhost/api/extension/status'));assert.equal(response.status,403);
 }finally{await new Promise(r=>server.close(r));}
});
test('local inference reads every captured HUD frame while only the last image defines the current scene',async()=>{
 const frames=[{id:'earlier',sec:20,image:'data:image/jpeg;base64,AA=='},{id:'middle',sec:40,image:'data:image/jpeg;base64,BB=='},{id:'last',sec:60,image:'data:image/jpeg;base64,CC=='}],seen=[];
 const result=await analyze(frames,'',{provider:'local',gameProfile:'arceus',hudRecognizer:async f=>{seen.push(f.id);return {frameId:f.id,lines:f.id==='middle'?[{id:'level',frameId:f.id,text:'Lv.18',confidence:.99,region:'player',box:[[.1,.85],[.14,.85],[.14,.88],[.1,.88]]}]:[]};}},async(url,o)=>{
  const b=JSON.parse(o.body),images=b.messages[1].content.filter(c=>c.type==='image_url');assert.equal(images.length,1);assert.equal(images[0].image_url.url,frames[2].image);
  return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:'{"scene":"exploration"}'}}],usage:{}})};
 });
 assert.deepEqual(seen,['earlier','middle','last']);const value=JSON.parse(result.text);assert.deepEqual(value.events[0].evidenceFrameIds,['middle']);assert.match(value.events[0].summary,/18/);assert.doesNotMatch(value.state,/等級 18/);assert.equal(result.ocrFrames.length,3);
});
