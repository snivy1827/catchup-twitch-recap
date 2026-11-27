import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const HUD_PROFILES={
 general:[{name:'full',x:0,y:0,w:1,h:1}],
 tft:[{name:'round',x:.25,y:0,w:.45,h:.15},{name:'player',x:.1,y:.78,w:.78,h:.22},{name:'scoreboard',x:.88,y:.04,w:.12,h:.86},{name:'currency',x:.50,y:.80,w:.065,h:.065,scale:3}],
 arceus:[{name:'player',x:0,y:.75,w:.36,h:.25},{name:'opponent',x:.36,y:.12,w:.64,h:.58},{name:'interface',x:0,y:0,w:1,h:.2},{name:'dialogue',x:.2,y:.67,w:.65,h:.18,scale:2},{name:'heading',x:0,y:0,w:.28,h:.16,scale:2},{name:'map-title',x:.045,y:.066,w:.075,h:.06,scale:4,variants:['original','contrast']}],
 monster:[{name:'player',x:0,y:0,w:.42,h:.26},{name:'quest',x:.65,y:.15,w:.35,h:.35},{name:'timer',x:.015,y:0,w:.12,h:.065,scale:4},{name:'objective',x:.876,y:.193,w:.075,h:.045,scale:4,variants:['original','contrast']},{name:'remaining',x:.86,y:.25,w:.14,h:.08,scale:3}]
};
export function validateProfile(profile){if(!Object.hasOwn(HUD_PROFILES,profile))throw Error('Unknown game profile');return profile;}
export async function recognizeHud(frame,config={}){return (await recognizeHudFrames([frame],config))[0];}
export async function recognizeHudFrames(frames,config={}){
 if(!Array.isArray(frames)||!frames.length||frames.length>3||new Set(frames.map(f=>f.id)).size!==frames.length)throw Error('Use one to three uniquely referenced OCR frames');
 const profile=validateProfile(config.gameProfile||'general');
 if(profile==='general')return frames.map(f=>({frameId:f.id,available:false,reason:'Choose a matching HUD profile to read numeric game progress',lines:[]}));
 const packageDir=config.ocrPackageDir||path.join(root,'local-runtime','ocr-packages');
 if(!fs.existsSync(path.join(packageDir,'rapidocr_onnxruntime')))return frames.map(f=>({frameId:f.id,available:false,reason:'Install the optional local OCR components for HUD readings',lines:[]}));
 const savedPython=path.join(root,'local-runtime','ocr-python.json');
 const python=config.ocrPython||(fs.existsSync(savedPython)?JSON.parse(fs.readFileSync(savedPython,'utf8')).python:'python');
 const request={images:frames.map(f=>({id:f.id,image:f.image,regions:HUD_PROFILES[profile]}))};
 const payload=JSON.stringify(request);
 if(Buffer.byteLength(payload)>16_000_000){if(frames.length===1)throw Error('OCR input too large');const results=[];for(const frame of frames)results.push(await recognizeHud(frame,config));return results;}
 const result=await new Promise((resolve,reject)=>{
  const p=spawn(python,[path.join(root,'scripts','ocr-frame.py')],{windowsHide:true,env:{...process.env,PYTHONPATH:packageDir,PYTHONUTF8:'1'},stdio:['pipe','pipe','pipe']});let out='',bytes=0,failed;
  const timer=setTimeout(()=>{failed=Error('Local HUD OCR timed out');p.kill();},90000);
  p.on('error',()=>{clearTimeout(timer);reject(Error('Local OCR needs a compatible Python installation'));});
  p.stdout.setEncoding('utf8');p.stdout.on('data',b=>{bytes+=Buffer.byteLength(b);if(bytes>750000){failed=Error('OCR output too large');p.kill();}else out+=b;});p.stderr.resume();
  p.on('close',code=>{clearTimeout(timer);if(failed)return reject(failed);if(code!==0)return reject(Error('Local HUD OCR failed'));try{resolve(JSON.parse(out));}catch{reject(Error('Invalid local OCR response'));}});
  p.stdin.on('error',()=>{});p.stdin.end(payload);
 });
 if(!Array.isArray(result.results)||result.results.length!==frames.length)throw Error('OCR batch result count mismatch');
 return frames.map((frame,i)=>{
  const r=result.results[i];if(!r||r.id!==frame.id||!Array.isArray(r.lines))throw Error('OCR frame reference mismatch');
  return {frameId:frame.id,available:true,engine:result.engine,seconds:r.seconds,lines:r.lines.map((l,j)=>({...l,id:'o'+(j+1),frameId:frame.id})).filter(l=>typeof l.text==='string'&&l.text.length<=200&&Number.isFinite(l.confidence)&&l.confidence>=.75)};
 });
}
