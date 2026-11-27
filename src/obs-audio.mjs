import dgram from 'node:dgram';
import {randomBytes,randomUUID,timingSafeEqual,createHash} from 'node:crypto';
export const AUDIO_FILTER_KIND='catchup_audio_tap_v1';
export const AUDIO_FILTER_NAME='CatchUp Local speech';
export function audioSettings(value){
 if(!value||typeof value.enabled!=='boolean'||typeof value.source!=='string'||value.source.length>200||(value.enabled&&!value.source.trim()))throw Error('Select an OBS audio source before enabling speech');
 return {enabled:value.enabled,source:value.source};
}
function wav(pcm){
 const header=Buffer.alloc(44);header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(16000,24);header.writeUInt32LE(32000,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);return Buffer.concat([header,pcm]);
}
// Receives only one explicitly selected OBS filter, with a fresh token per start.
// Buffer and resampling are bounded. Audio never reaches a playback device.
export class OBSAudioBuffer{
 constructor({now=()=>0,token=randomBytes(32),maxSeconds=90}={}){
  if(!Buffer.isBuffer(token)||token.length!==32)throw Error('Invalid local audio token');
  this.token=token;this.now=now;this.maxSeconds=maxSeconds;this.blocks=[];this.bufferedBytes=0;this.stats={packets:0,bytes:0,rejected:0,lostPackets:0,droppedSeconds:0,peak:0};
 }
 accept(packet,address='127.0.0.1'){
  const reject=()=>{this.stats.rejected++;return false;};
  if(address!=='127.0.0.1'||!Buffer.isBuffer(packet)||packet.length<64||packet.length>32828||packet.toString('ascii',0,4)!=='CUA1'||!timingSafeEqual(packet.subarray(4,36),this.token))return reject();
  const rate=packet.readUInt32LE(36),frames=packet.readUInt32LE(40),channels=packet.readUInt32LE(44),sequence=packet.readUInt32LE(48),timestamp=packet.readBigUInt64LE(52);
  if(rate<8000||rate>192000||!frames||frames>8192||channels!==1||packet.length!==60+frames*4)return reject();
  const delta=this.sequence===undefined?1:(sequence-this.sequence)>>>0;
  if(delta===0||delta>10000)return reject();
  const received=this.now();if(!Number.isFinite(received)||received<0)return reject();
  if(this.firstTimestamp!==undefined&&timestamp<this.lastTimestamp)return reject();
  const duration=frames/rate;
  const start=this.firstTimestamp===undefined?Math.max(0,received-duration):this.firstSec+Number(timestamp-this.firstTimestamp)/1e9;
  if(start>received+.5||start<received-this.maxSeconds)return reject();
  const values=new Float32Array(frames);let peak=0;
  for(let i=0;i<frames;i++){const v=packet.readFloatLE(60+i*4);if(!Number.isFinite(v)||Math.abs(v)>1.001)return reject();values[i]=v;peak=Math.max(peak,Math.abs(v));}
  if(this.firstTimestamp===undefined){this.firstTimestamp=timestamp;this.firstSec=start;}
  this.lastTimestamp=timestamp;this.sequence=sequence;this.stats.lostPackets+=delta-1;
  this.stats.packets++;this.stats.bytes+=frames*4;this.stats.peak=Math.max(this.stats.peak,peak);this.stats.lastReceivedSec=received;this.stats.lastAudioEndSec=start+duration;
  this.blocks.push({start,end:start+duration,rate,values});this.bufferedBytes+=values.byteLength;
  while(this.blocks.length&&this.blocks[0].end<received-this.maxSeconds){const old=this.blocks.shift();this.stats.droppedSeconds+=old.end-old.start;this.bufferedBytes-=old.values.byteLength;}
  // Also bound memory if an untrusted sender supplies overlapping timestamps.
  while(this.blocks.length>10000||this.bufferedBytes>24_000_000){const old=this.blocks.shift();this.stats.droppedSeconds+=old.end-old.start;this.bufferedBytes-=old.values.byteLength;}
  return true;
 }
 async listen(){
  this.socket=dgram.createSocket('udp4');this.socket.on('message',(b,r)=>this.accept(b,r.address));
  this.socket.on('error',()=>{this.stats.transportError=true;});
  await new Promise((resolve,reject)=>{this.socket.once('error',reject);this.socket.bind(0,'127.0.0.1',()=>{this.socket.removeListener('error',reject);resolve();});});
  return this.socket.address().port;
 }
 take(startSec,endSec){
  if(!Number.isFinite(startSec)||!Number.isFinite(endSec)||startSec<0||endSec<=startSec||endSec-startSec>90)throw Error('OBS speech interval must be within 90 seconds');
  const count=Math.round((endSec-startSec)*16000),pcm=Buffer.alloc(count*2),covered=new Uint8Array(count);
  for(const b of this.blocks){
   const first=Math.max(0,Math.ceil((b.start-startSec)*16000)),last=Math.min(count,Math.ceil((b.end-startSec)*16000));
   for(let i=first;i<last;i++){
    const at=(startSec+i/16000-b.start)*b.rate,index=Math.floor(at),fraction=at-index;
    if(index<0||index>=b.values.length)continue;
    const value=b.values[index]*(1-fraction)+b.values[Math.min(index+1,b.values.length-1)]*fraction;
    pcm.writeInt16LE(Math.round(Math.max(-1,Math.min(1,value))*32767),i*2);covered[i]=1;
   }
  }
  const coverage=covered.reduce((n,v)=>n+v,0);let peak=0,squares=0,gapStart=-1;const gaps=[];
  for(let i=0;i<=count;i++){
   if(i<count){const v=pcm.readInt16LE(i*2)/32768;peak=Math.max(peak,Math.abs(v));squares+=v*v;}
   if(i<count&&!covered[i]){if(gapStart<0)gapStart=i;}
   else if(gapStart>=0){if(i-gapStart>=4000)gaps.push({startSec:startSec+gapStart/16000,endSec:startSec+i/16000,reason:'Selected OBS audio source unavailable'});gapStart=-1;}
  }
  this.blocks=this.blocks.filter(b=>b.end>endSec);this.bufferedBytes=this.blocks.reduce((n,b)=>n+b.values.byteLength,0);
  const capture={origin:'obs-source',coveredSeconds:coverage/16000,intervalSeconds:endSec-startSec,peak,rms:Math.sqrt(squares/count),sha256:createHash('sha256').update(pcm).digest('hex')};
  return {clip:coverage?{id:randomUUID(),startSec,endSec,buffer:wav(pcm),silent:peak<.005623,speaker:'unverified',origin:'obs-source',capture}:null,gaps,capture};
 }
 close(){if(this.socket){this.socket.close();this.socket=null;}this.token.fill(0);this.blocks=[];this.bufferedBytes=0;}
}
export class OBSRealtimeAudio{
 constructor(obs){this.obs=obs;this.active=false;this.lastStats=null;}
 async start(source,now){
  await this.stop();await this.obs.connect();
  const kinds=await this.obs.request('GetSourceFilterKindList');
  if(!kinds.sourceFilterKinds.includes(AUDIO_FILTER_KIND))throw Error('Install the CatchUp OBS audio filter and restart OBS before enabling speech');
  await this.obs.request('GetInputAudioTracks',{inputName:source});
  const filters=await this.obs.request('GetSourceFilterList',{sourceName:source});
  const existing=filters.filters.find(f=>f.filterName===AUDIO_FILTER_NAME);
  if(existing&&existing.filterKind!==AUDIO_FILTER_KIND)throw Error('The CatchUp audio filter name belongs to another filter; rename it before starting');
  this.buffer=new OBSAudioBuffer({now});this.source=source;
  try{
   const port=await this.buffer.listen(),settings={token:this.buffer.token.toString('hex'),port};
   if(existing)await this.obs.request('SetSourceFilterSettings',{sourceName:source,filterName:AUDIO_FILTER_NAME,filterSettings:settings});
   else await this.obs.request('CreateSourceFilter',{sourceName:source,filterName:AUDIO_FILTER_NAME,filterKind:AUDIO_FILTER_KIND,filterSettings:settings});
   this.attached=true;
   await this.obs.request('SetSourceFilterEnabled',{sourceName:source,filterName:AUDIO_FILTER_NAME,filterEnabled:true});
   this.active=true;
  }catch(e){await this.stop();throw e;}
 }
 take(start,end){if(!this.active)return {clip:null,gaps:[{startSec:start,endSec:end,reason:'OBS speech capture is not active'}]};return this.buffer.take(start,end);}
 status(){return {active:this.active,source:this.source||'',stats:this.buffer?{...this.buffer.stats}:this.lastStats};}
 async stop(){
  this.active=false;
  if(this.buffer){this.lastStats={...this.buffer.stats};this.buffer.close();this.buffer=null;}
  if(this.attached){this.attached=false;try{await this.obs.connect();await this.obs.request('RemoveSourceFilter',{sourceName:this.source,filterName:AUDIO_FILTER_NAME});}catch{this.lastStats={...this.lastStats,filterCleanupFailed:true};}}
 }
}
