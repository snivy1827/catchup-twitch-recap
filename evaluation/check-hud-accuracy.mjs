// Private input images and prewritten references are deliberately not bundled.
// References are used for scoring AFTER inference; never passed to the model/OCR.
import fs from 'node:fs';
import path from 'node:path';
import {analyze} from '../src/vision.mjs';
const dir=path.resolve(process.argv[2]||'');
const reference=JSON.parse(fs.readFileSync(path.join(dir,'reference-before-analysis.json'),'utf8'));
const token=fs.readFileSync('local-runtime/.inference-token','utf8').trim();
const report={at:new Date().toISOString(),sourceVersion:JSON.parse(fs.readFileSync('package.json','utf8')).version,referenceAuthor:reference.author,apiCostUSD:0,remoteRequests:0,correct:0,missing:0,wrong:0,extra:0,sceneCorrect:0,cases:[]};
const fetchLocal=async(url,options)=>{if(!['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname)){report.remoteRequests++;throw Error('Remote inference is prohibited');}return fetch(url,options);};
for(const c of reference.cases){
 const id=`${c.profile}-${c.sec}`,image=fs.readFileSync(path.join(dir,id+'.png'));
 const frame={id,sec:c.actualMediaSec??c.sec,image:'data:image/png;base64,'+image.toString('base64')};
 const started=performance.now();
 const result=await analyze([frame],'',{provider:'local',model:'Qwen3-VL-4B-Instruct',gameProfile:c.profile,localToken:token},fetchLocal);
 fs.writeFileSync(path.join(dir,id+'-result.json'),JSON.stringify(result,null,2));
 const facts=Object.fromEntries((result.hudFacts||[]).map(f=>[f.key,f.value]));
 const scores={correct:0,missing:0,wrong:0,extra:0};
 for(const [k,v] of Object.entries(c.facts)){if(facts[k]===v)scores.correct++;else if(facts[k]===undefined)scores.missing++;else scores.wrong++;}
 for(const k of Object.keys(facts))if(!(k in c.facts))scores.extra++;
 for(const k of Object.keys(scores))report[k]+=scores[k];
 const scene=JSON.parse(result.rawText).scene,sceneCorrect=[c.scene].flat().includes(scene);if(sceneCorrect)report.sceneCorrect++;
 report.cases.push({id,expected:c.facts,actual:facts,...scores,expectedScene:c.scene,scene,sceneCorrect,state:JSON.parse(result.text).state,seconds:(performance.now()-started)/1000});
 fs.writeFileSync(path.join(dir,'score.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report.cases.at(-1)));
}
console.log(JSON.stringify({correct:report.correct,missing:report.missing,wrong:report.wrong,extra:report.extra,sceneCorrect:report.sceneCorrect,cases:report.cases.length,apiCostUSD:0,remoteRequests:report.remoteRequests}));
