import fs from 'node:fs';
import path from 'node:path';
import {runMedia} from '../src/media.mjs';
const dir=path.resolve('review/global-ai-2026/stream-fixtures');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
for(const c of m.cases){
 const args=['-hide_banner','-loglevel','error','-y','-loop','1','-framerate','5','-i',path.join(dir,c.scene+'.png')];
 if(c.id==='opening'){
   args.splice(args.length-1,1,path.join(dir,'key.png'));
   args.push('-loop','1','-framerate','5','-i',path.join(dir,'open.png'),'-i',path.join(dir,c.audio),'-filter_complex',"[0:v][1:v]overlay=enable='gte(t,5)':shortest=1[v]",'-map','[v]','-map','2:a');
 }else if(c.audio)args.push('-i',path.join(dir,c.audio),'-map','0:v','-map','1:a');
 else args.push('-f','lavfi','-i','anullsrc=r=16000:cl=mono','-map','0:v','-map','1:a');
 args.push('-t','12','-af','apad','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',path.join(dir,c.video));
 await runMedia(process.env.FFMPEG_PATH||'ffmpeg',args,{timeout:60000});
}
console.log('Created five 12-second synthetic stream recordings, including local speech and silent input.');
