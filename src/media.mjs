import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

// Normalized coordinates refer to the COMPLETE input, not a previously cropped preview.
export function validateLayout(value={}) {
  const rect=(r)=>{
    if(!r || ['x','y','w','h'].some(k=>!Number.isFinite(r[k])))throw Error('Draw a valid region');
    const {x,y,w,h}=r;
    if(x<0||y<0||w<.02||h<.02||x+w>1.000001||y+h>1.000001)throw Error('Regions must stay inside the input and be at least 2% wide/high');
    return {x,y,w,h};
  };
  if(!Array.isArray(value.masks??[]) || (value.masks??[]).length>6)throw Error('Use at most six exclusion regions');
  return {crop:rect(value.crop??{x:0,y:0,w:1,h:1}),masks:(value.masks??[]).map(rect)};
}
export function layoutFilter(value,{width=960,height=540}={}) {
  const {crop:c,masks}=validateLayout(value),n=v=>Number(v.toFixed(6));
  // Black out overlapping facecam/chat BEFORE cropping so the model never receives those pixels.
  return [...masks.map(m=>`drawbox=x=iw*${n(m.x)}:y=ih*${n(m.y)}:w=iw*${n(m.w)}:h=ih*${n(m.h)}:color=black:t=fill`),
    `crop=iw*${n(c.w)}:ih*${n(c.h)}:iw*${n(c.x)}:ih*${n(c.y)}`,
    `scale=${width}:${height}:force_original_aspect_ratio=decrease`,`pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`].join(',');
}
export function runMedia(program,args,{input,timeout=45000,maxBytes=4_000_000}={}) {
  return new Promise((resolve,reject)=>{
    const p=spawn(program,args,{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
    const output=[];let size=0,stderr='',failure;
    const timer=setTimeout(()=>{failure=Error('Media processing timed out');p.kill();},timeout);
    p.on('error',e=>{clearTimeout(timer);reject(Error(`Media tool unavailable: ${e.code||'launch failed'}. Install FFmpeg/ffprobe or configure their local paths.`));});
    p.stdout.on('data',b=>{size+=b.length;if(size>maxBytes){failure=Error('Media output too large');p.kill();}else output.push(b);});
    p.stderr.on('data',b=>{stderr=(stderr+b).slice(-5000);});
    p.on('close',code=>{clearTimeout(timer);if(failure)return reject(failure);if(code!==0)return reject(Error('Media input could not be decoded'));resolve({buffer:Buffer.concat(output),stderr});});
    p.stdin.on('error',()=>{});p.stdin.end(input);
  });
}
const ff=()=>process.env.FFMPEG_PATH||'ffmpeg';
const inputArgs=['-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,avi,flv,mpeg,mpegts'];
export async function probeMedia(file) {
  const r=await runMedia(process.env.FFPROBE_PATH||'ffprobe',['-v','error',...inputArgs,'-show_entries','format=duration:stream=index,codec_type,width,height,channels','-of','json',file]);
  const p=JSON.parse(r.buffer),duration=Number(p.format?.duration),video=p.streams?.find(s=>s.codec_type==='video');
  if(!video || !Number.isFinite(duration)||duration<1||duration>14400||video.width>7680||video.height>4320)throw Error('Use a decodable video between 1 second and 4 hours, at most 8K');
  return {duration,width:video.width,height:video.height,audioTracks:p.streams.filter(s=>s.codec_type==='audio').map(s=>({index:s.index,channels:s.channels}))};
}
export async function videoFrame(file,sec,layout={},resolution={}) {
  const width=resolution.width||960,height=resolution.height||540;
  const r=await runMedia(ff(),['-hide_banner','-loglevel','error','-ss',String(sec),...inputArgs,'-i',file,'-frames:v','1','-vf',layout===null?`scale=${width}:${height}:force_original_aspect_ratio=decrease`:layoutFilter(layout,{width,height}),'-f','image2pipe','-vcodec','png','pipe:1'],{maxBytes:8_000_000});
  if(!r.buffer.length)throw Error('No video frame at this time');
  return {id:randomUUID(),sec,image:'data:image/png;base64,'+r.buffer.toString('base64')};
}
export async function prepareFrame(frame,layout,resolution={}) {
  const l=validateLayout(layout);
  if(l.crop.x===0&&l.crop.y===0&&l.crop.w===1&&l.crop.h===1&&!l.masks.length)return frame;
  if(!/^data:image\/(?:jpeg|png);base64,/.test(frame.image))throw Error('Unsupported capture image');
  const r=await runMedia(ff(),['-hide_banner','-loglevel','error','-f','image2pipe','-i','pipe:0','-frames:v','1','-vf',layoutFilter(l,resolution),'-f','image2pipe','-vcodec','png','pipe:1'],{input:Buffer.from(frame.image.split(',')[1],'base64'),maxBytes:8_000_000});
  return {...frame,image:'data:image/png;base64,'+r.buffer.toString('base64'),view:'Selected game region; excluded areas are black'};
}
export async function audioClip(file,start,end,track,target) {
  await runMedia(ff(),['-hide_banner','-loglevel','error','-y','-ss',String(start),...inputArgs,'-i',file,'-t',String(end-start),'-map',`0:${track}`,'-vn','-ac','1','-ar','16000','-af','volumedetect',target]);
  const pcm=fs.readFileSync(target);
  if(pcm.length>24_000_000)throw Error('Audio chunk exceeds upload limit');
  // Silence bypasses the model; this threshold is not a general speech/noise classifier.
  const r=await runMedia(ff(),['-hide_banner','-i',target,'-af','volumedetect','-f','null','-']);
  const peak=Number(r.stderr.match(/max_volume: ([\-\d.]+) dB/)?.[1]??0);
  return {id:randomUUID(),startSec:start,endSec:end,buffer:pcm,silent:peak < -45,speaker:'unverified'};
}
export async function receiveMedia(req,dir) {
  fs.mkdirSync(dir,{recursive:true});const id=randomUUID(),file=path.join(dir,id+'.media');
  const handle=await fs.promises.open(file,'wx');let bytes=0,good=false;
  try {
    for await(const chunk of req){bytes+=chunk.length;if(bytes>1_073_741_824)throw Error('Video must be under 1 GiB');await handle.writeFile(chunk);}
    await handle.close();const meta=await probeMedia(file);good=true;return {id,file,bytes,...meta};
  }finally{await handle.close().catch(()=>{});if(!good)await fs.promises.unlink(file).catch(()=>{});}
}
