import fs from 'node:fs';
import path from 'node:path';
import {runMedia} from '../src/media.mjs';
const dir='review/global-ai-2026/stream-review',timing=JSON.parse(fs.readFileSync(path.join(dir,'timing.json'),'utf8'));
const stamp=ms=>{const n=Math.round(ms/10);return `${Math.floor(n/360000)}:${String(Math.floor(n/6000)%60).padStart(2,'0')}:${String(Math.floor(n/100)%60).padStart(2,'0')}.${String(n%100).padStart(2,'0')}`;};
for(const lang of ['zh','en']){
 const header=`[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Microsoft JhengHei,${lang==='zh'?34:30},&H00FFFFFF,&H000000FF,&H00101816,&H00101816,0,0,0,0,100,100,0,0,1,1,0,2,75,75,35,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
 fs.writeFileSync(path.join(dir,lang+'.ass'),header+timing.cues.map(c=>`Dialogue: 0,${stamp(c.start)},${stamp(c.end)},Default,,0,0,0,,${c[lang].replaceAll('\n','\\N')}\n`).join(''));
 const output=path.join(dir,lang==='zh'?'CatchUp-v0.3-stream-review-zh-TW.mp4':'CatchUp-v0.3-stream-review-en.mp4');
 await runMedia(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-y','-safe','0','-f','concat','-i',path.join(dir,'recording.ffconcat'),'-vf',`pad=1920:1080:160:0:color=0x101816,ass=${dir}/${lang}.ass`,'-r','30','-c:v','libx264','-preset','fast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',output],{timeout:180000});
 console.log(output);
}
