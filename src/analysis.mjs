import fs from 'node:fs';
import path from 'node:path';
import {applyObservation,modelContext,reserve} from './core.mjs';
import {analyze} from './vision.mjs';

// Shared by the real OBS path and controlled, explicitly labelled evaluation.
export async function runAnalysis(s,frames,config,{analyzer=analyze,save=()=>{},onStatus=()=>{}}={}) {
  const revision=s.editorialRevision||0;
  const audio=config.audioEvidence||[];
  const transcriptTokens=audio.reduce((n,a)=>n+a.text.length,0);
  const local=config.provider==='local';
  const amount=local?0:((frames.length*3000+4000+transcriptTokens)*config.inputPrice+(audio.length?1800:1200)*config.outputPrice)/1e6;
  try {
    if(!local&&!config.key)throw Error('Configure the local API key before live analysis');
    if(!local&&!reserve(s,config.budget,amount)) {s.status='paused';throw Error('Budget reached. New analysis paused. Existing recap remains available.');}
    s.calls++;save();
    let result;
    const reviewed=s.events.filter(e=>e.source!=='speech'&&(e.hidden||typeof e.editedSummary==='string'));
    const withdrawnFacts=reviewed.flatMap(e=>e.hudFacts||[]);
    const reviewedNote=reviewed.filter(e=>!e.hidden&&e.editedSummary).at(-1)?.editedSummary||'';
    try {result=await analyzer(frames,modelContext(s,{visualOnly:local,reviewedOnly:local}),{...config,previousFacts:s.hudFacts||[],withdrawnFacts,reviewedNote});}
    catch(e) {s.reserved-=amount;s.spent+=amount;throw e;}
    s.reserved-=amount;
    s.calls+=Math.max(0,(result.requestCount||1)-1);
    if(result.speechFailure)s.gaps.push({startSec:audio[0]?.startSec??frames[0].sec,endSec:audio.at(-1)?.endSec??frames.at(-1).sec,reason:'Local speech summary unavailable; visual observations preserved'});
    const u=result.usage;
    if(config.dataDir)fs.appendFileSync(path.join(config.dataDir,'analysis-private.jsonl'),JSON.stringify({at:new Date().toISOString(),sessionId:s.id,frameIds:frames.map(f=>f.id),audioIds:audio.map(a=>a.id),result})+'\n');
    s.spent+=local?0:u && Number.isFinite(u.input_tokens)&&Number.isFinite(u.output_tokens)?(u.input_tokens*config.inputPrice+u.output_tokens*config.outputPrice)/1e6:amount;
    if(config.dataDir)fs.appendFileSync(path.join(config.dataDir,'usage.jsonl'),JSON.stringify({at:new Date().toISOString(),sessionId:s.id,provider:config.provider||'openai',model:config.model,usage:u??null,estimatedCostUSD:local?0:undefined,estimatedIfMissing:!u})+'\n');
    save();
    if(result.status!=='completed')throw Error(local?'Local model output incomplete':'AI output incomplete; usage was charged');
    if(revision!==(s.editorialRevision||0))throw Error('AI result discarded because broadcaster review changed its context. Await the next sample.');
    if(s.status==='running'){
      const before=s.events.length;applyObservation(s,JSON.parse(result.text),frames,audio);
      if(local&&result.hudFacts){s.hudFacts=result.hudFacts;for(const event of s.events.slice(before))if(event.source==='visual')event.hudFacts=(result.eventHudFacts||[]).filter(f=>event.evidenceFrameIds.includes(f.frameId));}
    }
    onStatus('Analyzed successfully');
    return {ok:true,usage:u};
  } catch(e) {
    onStatus(e.message);
    s.gaps.push({startSec:frames[0].sec,endSec:frames.at(-1).sec,reason:'Analysis unavailable'});
    s.errors.push({at:new Date().toISOString(),message:e.message});s.errors=s.errors.slice(-20);
    if([401,403,429].includes(e.status))s.status='paused';
    return {ok:false,error:e.message};
  } finally {save();}
}
