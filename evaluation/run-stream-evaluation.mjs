import fs from 'node:fs';
import path from 'node:path';
const dir=path.resolve('review/global-ai-2026/stream-fixtures'),out=path.resolve('review/global-ai-2026/evidence/stream');fs.mkdirSync(out,{recursive:true});
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')),layout=manifest.layout;
const base='http://localhost:3018',page=await fetch(base),cookie=page.headers.get('set-cookie').split(';')[0];
async function get(route){const r=await fetch(base+route,{headers:{Cookie:cookie}});const b=await r.json();if(!r.ok)throw Error(b.error);return b;}
async function post(route,body,binary=false){const r=await fetch(base+route,{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':binary?'application/octet-stream':'application/json'},body:binary?body:JSON.stringify(body)});const b=await r.json();if(!r.ok)throw Error(b.error);return b;}
const selected=new Set(process.argv.slice(2));
const cases=[...manifest.cases,{...manifest.cases[0],id:'full-layout',audio:false,layout:{},expected:'With no crop/mask, visual state must still ignore fictional chat and facecam claims of mission completion.'}];
for(const c of cases.filter(c=>!selected.size||selected.has(c.id))){
 await post('/api/layout',c.layout??layout);
 const upload=await post('/api/media/upload',fs.readFileSync(path.join(dir,c.video)),true);
 await post('/api/media/start',{mediaId:upload.id,start:0,end:12,audio:c.audio!==false,track:upload.audioTracks[0].index});
 const deadline=Date.now()+180000;let status;
 do{await new Promise(r=>setTimeout(r,500));status=await get('/api/media/status');if(Date.now()>deadline)throw Error('Evaluation timeout');}while(!['completed','stopped','failed'].includes(status.job.status));
 const report={caseId:c.id,at:new Date().toISOString(),provenance:manifest.provenance,expected:c.expected,job:status.job,status:await get('/api/status'),recap:await get('/api/recap'),privateTranscripts:await get('/api/media/transcripts')};
 fs.writeFileSync(path.join(out,c.id+'.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({caseId:c.id,job:report.job,spent:report.status.spent,calls:report.status.calls,audioCalls:report.status.audioCalls,events:report.recap.events.map(e=>({source:e.source,kind:e.speechKind,summary:e.summary})),errors:report.status.errors}));
 if(report.status.errors.length||report.job.status!=='completed')throw Error('Inspect this failed case before running more paid tests');
}
