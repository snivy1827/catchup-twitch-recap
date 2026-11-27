const $=id=>document.getElementById(id);
const viewer=document.body.dataset.viewer==='true';
const recapEndpoint='/api/recap';
const staticSnapshot=false;
const time=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const set=(id,value)=>{if($(id))$(id).textContent=value;};
const eventSummary=e=>(e.source==='speech'?`[Recorded speech: ${e.speechKind}; speaker unverified] `:'')+e.summary;
let last='',editorLast='',minutes=new URLSearchParams(location.search).get('minutes')||'';
async function api(url,body){const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;}
function localWindow(r){
 if(!minutes)return r;
 const endSec=r.window?.endSec ?? r.publishedThrough ?? r.analyzedUntil;
 const startSec=Math.max(0,endSec-Number(minutes)*60),events=r.events.filter(e=>e.endSec>startSec&&e.endSec<=endSec);
 const ids=new Set(events.flatMap(e=>e.evidenceFrameIds));if(r.analyzedUntil>=startSec&&r.analyzedUntil<=endSec)for(const id of r.stateFrameIds||[])ids.add(id);
 return {...r,window:{minutes:Number(minutes),startSec,endSec},events,frames:r.frames.filter(f=>ids.has(f.id)),audioEvidence:(r.audioEvidence||[]).filter(a=>events.some(e=>e.evidenceAudioIds?.includes(a.id))),chapters:r.chapters.map(c=>({...c,summary:events.filter(e=>e.endSec>c.startSec&&e.endSec<=c.endSec).map(eventSummary).slice(-6).join(' ')||'No published observations in this interval.'})).filter(c=>c.endSec>startSec),gaps:r.gaps.filter(g=>g.endSec>startSec&&g.startSec<endSec).map(g=>({...g,startSec:Math.max(startSec,g.startSec),endSec:Math.min(endSec,g.endSec)}))};
}
function renderRecap(r){
 set('mode',r.mode==='browser'?'PRIVATE VIEWER · LOCAL':r.mode==='offline'?'SCRIPTED FIXTURE':r.mode==='recording'?'RECORDING · SAMPLED AI':r.provenance?'CONTROLLED · REAL AI':'LIVE · VISUAL RECAP');
 set('notice',r.provenance || (r.mode==='offline'?'Scripted observations and original artwork. This mode does not measure AI accuracy.':'Sampled game images and optional recorded speech; speaker unverified. Unseen intervals are not reconstructed.'));
 set('current',r.state);set('updated',`Observed through ${time(r.analyzedUntil)} · ${r.events.length} published events${r.status!=='running'?' · '+r.status:''}`);
 set('window-note',r.window?`Showing ${time(r.window.startSec)}–${time(r.window.endSec)}. Missing observations do not establish that nothing happened.`:'Showing all published observations. Choose how long you were away.');
 set('gap-note',`${r.gaps.length} capture/analysis gaps in this view. Evidence images can expire after 100 retained frames.`);
 const key=JSON.stringify([r.events,r.frames.map(f=>f.id),r.chapters,r.gaps,r.window?.minutes,r.editorialRevision,r.stateFrameIds]);
 if(key===last)return;last=key;
 const stateEvidence=$('state-evidence');if(stateEvidence){stateEvidence.replaceChildren();for(const id of r.stateFrameIds||[]){const f=r.frames.find(f=>f.id===id);if(f&&/^data:image\/(jpeg|png|svg\+xml);base64,/.test(f.image)){const img=document.createElement('img');img.src=f.image;img.alt='目前狀態的參考畫面 '+time(f.sec);img.style.maxWidth='100%';stateEvidence.append(img);}}if(!stateEvidence.childElementCount)stateEvidence.textContent='此狀態目前沒有可用的參考截圖。';}
 const open=new Set([...document.querySelectorAll('details[data-evidence][open]')].map(d=>d.dataset.evidence));
 const cards=$('cards');cards.replaceChildren();
 for(const e of [...r.events].reverse()){
   const c=document.createElement('article');c.className='card';c.dataset.eventId=e.id;
   const t=document.createElement('time');t.textContent=`${time(e.startSec)}–${time(e.endSec)}`;c.append(t);
   if(e.corrected){const tag=document.createElement('span');tag.className='badge corrected';tag.textContent='Broadcaster corrected';c.append(tag);}
   const source=document.createElement('p');source.className='eyebrow';source.textContent=e.source==='speech'?`Recorded speech · ${e.speechKind} · speaker unverified`:'Visual observation';c.append(source);
   const h=document.createElement('h3');h.textContent=e.summary;
   const p=document.createElement('p');p.textContent=e.corrected?'Edited by the broadcaster; original evidence is retained for review.':e.uncertainty||'Sampled frames support this observation; intervening actions may be missing.';c.append(h,p);
   const details=document.createElement('details');details.dataset.evidence=e.id;details.open=open.has(e.id);
   const summary=document.createElement('summary');summary.textContent=e.source==='speech'?`Inspect ${e.evidenceAudioIds?.length||0} audio interval reference(s)`:`Inspect ${e.evidenceFrameIds.length} referenced frame(s)`;details.append(summary);
   for(const id of e.evidenceAudioIds||[]){const a=(r.audioEvidence||[]).find(a=>a.id===id),p=document.createElement('p');p.textContent=a?`${time(a.startSec)}–${time(a.endSec)} · Recorded speech, speaker unverified. Raw transcript stays in the operator's private local review.`:'Referenced transcript interval is no longer retained.';details.append(p);}
   for(const id of e.evidenceFrameIds){const f=r.frames.find(f=>f.id===id);if(f&&/^data:image\/(jpeg|png|svg\+xml);base64,/.test(f.image)){const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');img.src=f.image;img.alt=`Referenced frame at ${time(f.sec)}`;caption.textContent=`${time(f.sec)} · A reference is not a guarantee of correctness.`;figure.append(img,caption);details.append(figure);}else{const p=document.createElement('p');p.textContent='Referenced frame is no longer retained.';details.append(p);}}
   c.append(details);cards.append(c);
 }
 if(!r.events.length){const p=document.createElement('p');p.className='empty-state';p.textContent='No published observations in this interval. This is not evidence of no change.';cards.append(p);}
 const gaps=$('gap-list');if(gaps){gaps.replaceChildren();for(const g of r.gaps){const p=document.createElement('p');p.textContent=`${time(g.startSec)}–${time(g.endSec)} · ${g.reason}`;gaps.append(p);}}
 const chapters=$('chapters');chapters.replaceChildren();
 if(!r.chapters.length){const p=document.createElement('p');p.className='muted';p.textContent='Completed ten-minute chapters appear here. Recent observations are above.';chapters.append(p);}
 for(const c of r.chapters){const d=document.createElement('div');d.className='chapter';const t=document.createElement('time');t.textContent=`${time(c.startSec)}–${time(c.endSec)}`;const p=document.createElement('span');p.textContent=c.summary;d.append(t,p);chapters.append(d);}
}
async function refreshEditor(){
 if(viewer||!$('editor-events')||$('editor-events').contains(document.activeElement))return;
 const r=await api('/api/editorial'),key=JSON.stringify(r);if(key===editorLast)return;editorLast=key;
 const list=$('editor-events');list.replaceChildren();
 for(const e of [...r.events].reverse()){
   const form=document.createElement('form');form.className='edit-card';form.dataset.eventId=e.id;
   const heading=document.createElement('h3');heading.textContent=`${time(e.endSec)} · ${e.hidden?'Hidden':e.editedSummary?'Corrected':'AI observation'}`;
   const original=document.createElement('p');original.className='muted';original.textContent=`Original: ${e.summary}`;
   const label=document.createElement('label');label.textContent='Published description';
   const input=document.createElement('textarea');input.value=e.editedSummary??e.summary;input.maxLength=500;input.rows=3;input.required=true;input.setAttribute('aria-label',`Published description at ${time(e.endSec)}`);label.append(input);
   let speechKind;
   if(e.source==='speech'){const kindLabel=document.createElement('label');kindLabel.textContent='Recorded speech category (speaker remains unverified)';speechKind=document.createElement('select');speechKind.setAttribute('aria-label','Recorded speech category');for(const kind of ['intent','reported','conflict','commentary']){const o=document.createElement('option');o.value=kind;o.textContent=kind;speechKind.append(o);}speechKind.value=e.speechKind;kindLabel.append(speechKind);form.append(kindLabel);}
   const reasonLabel=document.createElement('label');reasonLabel.textContent='Review note (private, optional)';const reason=document.createElement('input');reason.maxLength=300;reason.setAttribute('aria-label',`Review note at ${time(e.endSec)}`);reasonLabel.append(reason);
   const buttons=document.createElement('div');buttons.className='buttons';const save=document.createElement('button');save.type='submit';save.className='primary';save.textContent='Save correction';const visibility=document.createElement('button');visibility.type='button';visibility.textContent=e.hidden?'Restore visibility':'Hide from recap';buttons.append(save,visibility);
   const commit=async action=>{save.disabled=visibility.disabled=true;try{await api('/api/editorial',{sessionId:r.sessionId,eventId:e.id,expectedRevision:e.revision,action,summary:input.value,reason:reason.value,...(speechKind?{speechKind:speechKind.value}:{})});set('edit-status','Saved. Future chat replies, chapters, exports and AI context now use the reviewed version. Previously sent messages and previously exported files are not recalled.');document.activeElement?.blur();editorLast='';last='';await refresh();}catch(err){set('edit-status',err.message);save.disabled=visibility.disabled=false;}};
   form.onsubmit=ev=>{ev.preventDefault();void commit('correct');};visibility.onclick=()=>void commit(e.hidden?'restore':'hide');
   const audit=document.createElement('p');audit.className='muted';audit.textContent=`${e.history?.length||0} review action(s) retained privately.`;
   form.append(heading,original,label,reasonLabel,buttons,audit);list.append(form);
 }
 if(!r.events.length)list.textContent='An observed event is needed before review. State-only observations cannot be edited here.';
}
async function refresh(){try{
 const r=await api(recapEndpoint+(!staticSnapshot&&minutes?'?minutes='+minutes:''));renderRecap(staticSnapshot?localWindow(r):r);
 if(!viewer){const s=await api('/api/status');set('status',s.status[0].toUpperCase()+s.status.slice(1));set('clock',`${time(s.elapsed)} elapsed`);set('cost',`$${s.spent.toFixed(4)}`);set('limit',`/ $${s.budget.toFixed(2)}`);set('calls',s.calls);set('gaps',s.gaps);$('budget').max=s.budget||1;$('budget').value=s.spent+s.reserved;set('connection',s.mode==='offline'?'Scripted fixture · no API spend':s.busy?'AI is analyzing…':'Sampling runs only while started');set('live-status',`OBS: ${s.connections.obs}\nAI: ${s.connections.ai}\nTwitch: ${s.connections.twitch}`);$('live-status').style.whiteSpace='pre-line';set('errors',s.errors.map(e=>`${e.at} ${e.message}`).join('\n')||'No errors.');$('step').disabled=s.mode!=='offline';await refreshEditor();}
 }catch(e){set('notice',e.message);}}
function click(id,fn){if($(id))$(id).onclick=async()=>{const b=$(id);b.disabled=true;try{await fn();await refresh();}catch(e){set('notice',e.message);}finally{b.disabled=false;}};}
if($('window')){$('window').value=minutes;$('window').onchange=()=>{minutes=$('window').value;const url=new URL(location.href);minutes?url.searchParams.set('minutes',minutes):url.searchParams.delete('minutes');history.replaceState(null,'',url);last='';void refresh();};}
if(!viewer){
 for(const action of ['start','pause','end','step'])click(action,()=>api('/api/action',{action}));
 click('new',()=>api('/api/action',{action:'new',mode:$('new-mode').value}));
 click('simulate',async()=>{const r=await api('/api/simulate',{id:crypto.randomUUID(),user:'demo-viewer',minutes:minutes||null});set('reply',r.message||'Cooldown active. No extra AI call or chat message.');});
 click('preview',async()=>{const r=await api('/api/preview',{minutes:minutes||null});set('reply',r.message);});
 click('obs',async()=>{const r=await api('/api/obs',{});$('sources').replaceChildren();for(const source of r.sources){const o=document.createElement('option');o.value=source;o.textContent=source;$('sources').append(o);}});
 click('source',()=>api('/api/source',{source:$('sources').value}));click('twitch',()=>api('/api/twitch',{}));
 let zh=false;$('language').onclick=()=>{zh=!zh;document.querySelectorAll('[data-zh]').forEach(e=>{e.dataset.en??=e.textContent;e.textContent=zh?e.dataset.zh:e.dataset.en;});};
}
refresh();setInterval(refresh,2000);
