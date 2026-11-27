import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {videoFrame,prepareFrame,probeMedia,audioClip,runMedia} from '../src/media.mjs';
const dir=path.resolve('review/global-ai-2026/stream-fixtures'),out=path.resolve('review/global-ai-2026/evidence/stream');
const layout=JSON.parse(fs.readFileSync(path.join(dir,'layout.json'),'utf8'));
const file=path.join(dir,'intent.mp4'),meta=await probeMedia(file),raw=await videoFrame(file,0,null),processed=await videoFrame(file,0,layout);
async function rgb(f){return(await runMedia(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-f','image2pipe','-i','pipe:0','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{input:Buffer.from(f.image.split(',')[1],'base64')})).buffer;}
const pixels=await rgb(processed),at=(x,y)=>[...pixels.subarray((y*960+x)*3,(y*960+x)*3+3)];
assert.deepEqual(at(710,400),[0,0,0]);assert.notDeepEqual(at(480,100),[0,0,0]);
const obsPrepared=await prepareFrame(raw,layout),obsPixels=await rgb(obsPrepared);assert.deepEqual([...obsPixels.subarray((400*960+710)*3,(400*960+710)*3+3)],[0,0,0]);
const silent=await audioClip(path.join(dir,'silent.mp4'),0,12,1,path.join(dir,'silence-extracted.wav'));assert.equal(silent.silent,true);
const voice=await audioClip(file,0,12,1,path.join(dir,'voice-extracted.wav'));assert.equal(voice.silent,false);
fs.writeFileSync(path.join(out,'processed.png'),Buffer.from(processed.image.split(',')[1],'base64'));
fs.writeFileSync(path.join(out,'raw.png'),Buffer.from(raw.image.split(',')[1],'base64'));
const report={at:new Date().toISOString(),checks:['real ffprobe metadata','FFmpeg crops fictional chat out','mask pixel in overlapping avatar area is black','game HUD remains visible','same mask applied to OBS image path','silent audio detected locally','speech audio is not classified as silence'],meta,maskPixel:at(710,400),passed:true};
fs.writeFileSync(path.join(out,'media-check.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
