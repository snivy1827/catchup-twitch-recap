import {test} from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import {OBSAudioBuffer,OBSRealtimeAudio,AUDIO_FILTER_NAME,AUDIO_FILTER_KIND,audioSettings} from '../src/obs-audio.mjs';
const token=Buffer.alloc(32,7);
function packet({rate=16000,frames=1600,sequence=0,timestamp=1_000_000_000n,value=.25,key=token}={}){
 const b=Buffer.alloc(60+frames*4);b.write('CUA1');key.copy(b,4);b.writeUInt32LE(rate,36);b.writeUInt32LE(frames,40);b.writeUInt32LE(1,44);b.writeUInt32LE(sequence,48);b.writeBigUInt64LE(timestamp,52);for(let i=0;i<frames;i++)b.writeFloatLE(value,60+i*4);return b;
}
test('OBS speech accepts only authenticated bounded loopback PCM and rejects invalid values, formats and replayed packets',()=>{
 const b=new OBSAudioBuffer({token:Buffer.from(token),now:()=>10});
 assert.equal(b.accept(packet(),'192.0.2.1'),false);assert.equal(b.accept(packet({key:Buffer.alloc(32)})),false);
 assert.equal(b.accept(packet({rate:1000})),false);assert.equal(b.accept(packet({value:NaN})),false);
 assert.equal(b.accept(packet()),true);assert.equal(b.accept(packet()),false);
 assert.equal(b.stats.packets,1);assert.equal(b.stats.rejected,5);
 assert.deepEqual(audioSettings({enabled:false,source:''}),{enabled:false,source:''});assert.throws(()=>audioSettings({enabled:true,source:''}));
 b.close();assert.equal(b.token.every(v=>v===0),true);
});
test('OBS PCM is aligned to session time and resampled to a real 16k mono WAV with silence bypass',()=>{
 const b=new OBSAudioBuffer({token:Buffer.from(token),now:()=>10});
 assert.equal(b.accept(packet({rate:48000,frames:4800})),true);
 const r=b.take(9.9,10);assert.ok(r.capture.coveredSeconds>.0998);assert.equal(r.gaps.length,0);assert.equal(r.clip.buffer.toString('ascii',0,4),'RIFF');assert.equal(r.clip.buffer.readUInt32LE(24),16000);assert.equal(r.clip.buffer.readUInt16LE(22),1);assert.equal(r.clip.origin,'obs-source');assert.equal(r.clip.silent,false);assert.ok(Math.abs(r.clip.buffer.readInt16LE(44)/32768-.25)<.001);
 const silent=new OBSAudioBuffer({token:Buffer.from(token),now:()=>10});silent.accept(packet({value:0}));assert.equal(silent.take(9.9,10).clip.silent,true);b.close();silent.close();
});
test('missing OBS audio produces explicit intervals and never pretends a full capture',()=>{
 let now=10;const b=new OBSAudioBuffer({token:Buffer.from(token),now:()=>now});b.accept(packet());now=11;
 b.accept(packet({sequence:10,timestamp:2_000_000_000n}));const r=b.take(9.9,11);
 assert.equal(b.stats.lostPackets,9);assert.ok(r.capture.coveredSeconds<.201);assert.ok(r.gaps.some(g=>g.endSec-g.startSec>.8));
 assert.throws(()=>b.take(0,100));b.close();
});
test('fractional 48k block boundaries do not insert a missing sample in every 16k resampling block',()=>{
 let now=0;const b=new OBSAudioBuffer({token:Buffer.from(token),now:()=>now});
 for(let i=0;i<10;i++){now=(i+1)*1024/48000;assert.equal(b.accept(packet({rate:48000,frames:1024,sequence:i,timestamp:1_000_000_000n+BigInt(Math.round(i*1024/48000*1e9))})),true);}
 const r=b.take(0,.2);assert.ok(r.capture.coveredSeconds>=.19994);assert.ok(r.capture.rms>.249);b.close();
});
test('UDP listener binds to loopback and receives actual local datagrams without a playback device',async()=>{
 const b=new OBSAudioBuffer({token:Buffer.from(token),now:()=>10});const port=await b.listen(),sender=dgram.createSocket('udp4');
 try{assert.equal(b.socket.address().address,'127.0.0.1');await new Promise((resolve,reject)=>sender.send(packet(),port,'127.0.0.1',e=>e?reject(e):resolve()));for(let i=0;i<20&&b.stats.packets===0;i++)await new Promise(r=>setTimeout(r,5));assert.equal(b.stats.packets,1);}finally{sender.close();b.close();}
});
test('OBS controller attaches only the explicit source filter and removes it on pause, preserving mute/monitoring settings',async()=>{
 const calls=[];const obs={connect:async()=>{},request:async(type,data)=>{calls.push({type,data});if(type==='GetSourceFilterKindList')return {sourceFilterKinds:[AUDIO_FILTER_KIND]};if(type==='GetSourceFilterList')return {filters:[]};return {};}};
 const controller=new OBSRealtimeAudio(obs);await controller.start('Chosen microphone',()=>10);assert.equal(controller.active,true);
 const create=calls.find(c=>c.type==='CreateSourceFilter');assert.equal(create.data.sourceName,'Chosen microphone');assert.equal(create.data.filterKind,AUDIO_FILTER_KIND);assert.match(create.data.filterSettings.token,/^[a-f0-9]{64}$/);
 await controller.stop();assert.equal(controller.status().active,false);assert.ok(calls.some(c=>c.type==='RemoveSourceFilter'&&c.data.filterName===AUDIO_FILTER_NAME));assert.ok(calls.every(c=>!['SetInputMute','SetInputAudioMonitorType','StartStream','StartRecord'].includes(c.type)));
});
test('missing plugins or conflicting user filters fail closed without deleting user configuration',async()=>{
 let mode='missing';const calls=[];const obs={connect:async()=>{},request:async(type,data)=>{calls.push(type);if(type==='GetSourceFilterKindList')return {sourceFilterKinds:mode==='missing'?[]:[AUDIO_FILTER_KIND]};if(type==='GetSourceFilterList')return {filters:[{filterName:AUDIO_FILTER_NAME,filterKind:'some-user-filter'}]};return {};}};
 const c=new OBSRealtimeAudio(obs);await assert.rejects(c.start('Mic',()=>0),/Install/);mode='conflict';await assert.rejects(c.start('Mic',()=>0),/another filter/);assert.equal(c.active,false);assert.ok(!calls.includes('RemoveSourceFilter'));assert.ok(!calls.includes('CreateSourceFilter'));
});
