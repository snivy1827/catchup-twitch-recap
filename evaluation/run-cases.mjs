import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'review/global-ai-2026/evidence');fs.mkdirSync(out,{recursive:true});
const base='http://localhost:3017';
const cookie=(await fetch(base)).headers.get('set-cookie').split(';')[0];
const cases=JSON.parse(fs.readFileSync(path.join(root,'evaluation/scenes/cases.json'),'utf8'));
const results=[];
for(const c of cases){
  const before=await (await fetch(base+'/api/recap')).json();
  const started=Date.now();
  const r=await fetch(base+'/api/review',{method:'POST',headers:{'Content-Type':'application/json',Origin:base,Cookie:cookie},body:JSON.stringify({caseId:c.id})});
  const result=await r.json();if(!r.ok||!result.ok)throw Error(JSON.stringify(result));
  const after=await (await fetch(base+'/api/recap')).json();
  const newEvents=after.events.filter(e=>!before.events.some(b=>b.id===e.id));
  const item={caseId:c.id,title:c.title,expected:c.expected,wallTimeMs:Date.now()-started,result,state:after.state,newEvents,provenance:after.provenance};
  results.push(item);fs.writeFileSync(path.join(out,'ai-results.json'),JSON.stringify(results,null,2));
  fs.writeFileSync(path.join(out,c.id+'-public.json'),JSON.stringify(after,null,2));
  console.log(JSON.stringify({case:c.id,milliseconds:item.wallTimeMs,state:item.state,newEvents:newEvents.map(e=>({summary:e.summary,uncertainty:e.uncertainty})),calls:result.calls,spent:result.spent}));
}
console.log('Raw, unedited model observations saved separately from subsequent broadcaster corrections.');
