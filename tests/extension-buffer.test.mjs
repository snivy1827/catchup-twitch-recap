import {test}from'node:test';import assert from'node:assert/strict';
import{queueFrame,queuePCM,takePending}from'../extension/capture-buffer.js';import{validPacket}from'../src/extension-bridge.mjs';
const fresh=()=>({frames:[],pcm:[],pcmLength:0,sending:false});
test('an in-flight analysis preserves queued audio instead of dropping every busy flush',()=>{
 const c=fresh();for(const sec of [0,10,20])queueFrame(c,{sec});queuePCM(c,Float32Array.from({length:30},(_,i)=>i),60);const first=takePending(c);assert.deepEqual(first.frames.map(f=>f.sec),[0,10,20]);
 for(const sec of [30,40,50,60])queueFrame(c,{sec});queuePCM(c,Float32Array.from({length:35},(_,i)=>i+30),60);
 assert.equal(takePending(c),null);assert.equal(c.pcmLength,35);assert.equal(c.frames.length,3);c.sending=false;const next=takePending(c);assert.deepEqual(next.frames.map(f=>f.sec),[40,50,60]);assert.deepEqual([...next.pcm[0]],Array.from({length:35},(_,i)=>i+30));assert.equal(c.droppedFrames,1);
});
test('PCM overload keeps exactly the latest bounded samples and counts the discarded prefix',()=>{
 const c=fresh();queuePCM(c,Float32Array.from({length:40},(_,i)=>i),60);queuePCM(c,Float32Array.from({length:45},(_,i)=>i+40),60);assert.equal(c.pcmLength,60);assert.equal(c.droppedAudioSamples,25);assert.deepEqual(c.pcm.flatMap(a=>[...a]),Array.from({length:60},(_,i)=>i+25));
});
test('bounded queued audio can precede the newest screenshot without being mislabeled as invalid',()=>{
 const b=Buffer.alloc(44+60*32000),text=(at,s)=>b.write(s,at);text(0,'RIFF');b.writeUInt32LE(b.length-8,4);text(8,'WAVE');text(12,'fmt ');b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);text(36,'data');b.writeUInt32LE(b.length-44,40);
 const packet={sessionId:'s',frames:[{sec:40,image:'data:image/png;base64,AA=='},{sec:59,image:'data:image/png;base64,AA=='}],endSec:60,audio:{wav:b.toString('base64'),startSec:0,endSec:60}};
 assert.equal(validPacket(packet).audio.startSec,0);assert.throws(()=>validPacket({...packet,audio:{...packet.audio,endSec:61}}),/Invalid tab audio/);
});
