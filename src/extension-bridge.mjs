import {randomBytes,timingSafeEqual,randomUUID} from 'node:crypto';
const extensionOrigin=o=>/^chrome-extension:\/\/[a-p]{32}$/.test(o||'');
export function validPacket(b){
 if(typeof b.sessionId!=='string'||!Array.isArray(b.frames)||!b.frames.length||b.frames.length>3)throw Error('Send one to three sampled frames');
 let previous=-1;
 const frames=b.frames.map(f=>{
  if(!Number.isFinite(f.sec)||f.sec<0||f.sec>14400||f.sec<=previous||typeof f.image!=='string'||f.image.length>2_000_000||!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(f.image))throw Error('Invalid sampled frame');
  previous=f.sec;return {id:randomUUID(),sec:f.sec,image:f.image};
 });
 if(!Number.isFinite(b.endSec)||b.endSec<previous||b.endSec>14400||b.endSec-frames[0].sec>90)throw Error('Invalid capture interval');
 let audio;
 if(b.audio){
  const a=b.audio;
  if(typeof a.wav!=='string'||a.wav.length>2_700_000||!/^[A-Za-z0-9+/]+=*$/.test(a.wav)||!Number.isFinite(a.startSec)||!Number.isFinite(a.endSec)||a.startSec<0||a.endSec<=a.startSec||a.endSec-a.startSec>60||a.endSec>b.endSec+.1)throw Error('Invalid tab audio');
  const buffer=Buffer.from(a.wav,'base64');
  if(buffer.length<44||buffer.length>1_920_044||buffer.toString('ascii',0,4)!=='RIFF'||buffer.toString('ascii',8,12)!=='WAVE'||buffer.toString('ascii',12,16)!=='fmt '||buffer.readUInt32LE(16)!==16||buffer.readUInt16LE(20)!==1||buffer.readUInt16LE(22)!==1||buffer.readUInt32LE(24)!==16000||buffer.readUInt16LE(34)!==16||buffer.toString('ascii',36,40)!=='data'||buffer.readUInt32LE(40)!==buffer.length-44||Math.abs((buffer.length-44)/32000-(a.endSec-a.startSec))>1)throw Error('Expected bounded 16kHz mono PCM WAV');
  let peak=0;for(let i=44;i+1<buffer.length;i+=2)peak=Math.max(peak,Math.abs(buffer.readInt16LE(i)));
  audio={id:randomUUID(),buffer,startSec:a.startSec,endSec:a.endSec,silent:peak<185,speaker:'unverified'};
 }
 return {frames,audio,endSec:b.endSec};
}
export function createExtensionBridge({provider,getStatus,onStart,onPacket,onStop,onHeartbeat,onPreview}){
 const token=randomBytes(32).toString('hex');
 const auth=req=>{const supplied=req.headers.authorization?.replace(/^Bearer /,'')||'';return /^[0-9a-f]{64}$/.test(supplied)&&timingSafeEqual(Buffer.from(supplied),Buffer.from(token));};
 return {token,async handle(req,res,url){
  if(!url.pathname.startsWith('/api/extension/'))return false;
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));return true;};
  const origin=req.headers.origin;
  // Privileged extension fetches may omit Origin. The random bearer is required in either case.
  if(origin&&!extensionOrigin(origin))return send(403,{error:'A paired browser extension is required'});
  if(origin)res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
  if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.setHeader('Access-Control-Allow-Private-Network','true');return send(200,{});}
  if(!auth(req))return send(401,{error:'Open the local control page and pair this extension again'});
  if(provider!=='local')return send(403,{error:'Viewer capture requires local inference. Paid API fallback is disabled.'});
  try{
   if(req.method==='GET'&&url.pathname==='/api/extension/status'){onHeartbeat(url.searchParams.get('sessionId'));return send(200,getStatus());}
   if(req.method!=='POST')return send(405,{error:'Method not allowed'});
   const chunks=[];let bytes=0;for await(const c of req){bytes+=c.length;if(bytes>8_800_000)throw Error('Capture packet too large');chunks.push(c);}
   const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(url.pathname==='/api/extension/start'||url.pathname==='/api/extension/preview'){
    const channel=new URL(b.channelUrl);
    if(channel.protocol!=='https:'||channel.hostname!=='www.twitch.tv'||!/^\/[a-zA-Z0-9_]{1,25}\/?$/.test(channel.pathname)||channel.search||channel.hash)throw Error('Select a Twitch channel page');
    if(url.pathname.endsWith('/preview')){const p=validPacket(b);if(!onPreview||p.frames.length!==1||p.audio||p.endSec!==0)throw Error('Send one still preview without audio');return send(200,await onPreview(channel.href,p.frames[0]));}
    return send(200,await onStart(channel.href));
   }
   if(url.pathname==='/api/extension/packet')return send(200,await onPacket(validPacket(b),b.sessionId));
   if(url.pathname==='/api/extension/stop')return send(200,await onStop(b.sessionId));
   return send(404,{error:'Not found'});
  }catch(e){return send(e.status||400,{error:e.message});}
 }};
}
