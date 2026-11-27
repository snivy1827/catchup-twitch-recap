import { randomUUID } from 'node:crypto';

export function fresh(mode = 'offline') {
  return { id: randomUUID(), mode, status: 'paused', startedAt: null, elapsed: 0,
    events: [], chapters: [], state: 'No observations yet.', analyzedUntil: 0,
    frames: [], calls: 0, spent: 0, reserved: 0, errors: [], gaps: [], fixtureStep: 0,
    editorialRevision: 0, stateRevision: 0 };
}
export class Gate {
  constructor() { this.seen = new Set(); this.users = new Map(); this.last = -Infinity; }
  accept(id, user, now = Date.now()) {
    if (this.seen.has(id)) return false;
    this.seen.add(id);
    if (this.seen.size > 5000) this.seen.delete(this.seen.values().next().value);
    if (now - this.last < 60000 || now - (this.users.get(user) ?? -Infinity) < 120000) return false;
    this.last = now; this.users.set(user, now);
    if(this.users.size > 5000) this.users.delete(this.users.keys().next().value);
    return true;
  }
}
export function validateObservation(value, frames, audio = []) {
  if (!value || typeof value.state !== 'string' || value.state.length > 1000 || !Array.isArray(value.events) || value.events.length > 3) throw Error('Invalid observation');
  const ids = new Set(frames.map(f => f.id));
  const events = value.events.map(e => {
    if (typeof e.summary !== 'string' || !e.summary.trim() || e.summary.length > 500 || typeof e.uncertainty !== 'string' || e.uncertainty.length > 300 || !Array.isArray(e.evidenceFrameIds) || !e.evidenceFrameIds.length || e.evidenceFrameIds.some(id => !ids.has(id))) throw Error('Invalid event evidence');
    const evidence=frames.filter(f=>e.evidenceFrameIds.includes(f.id));
    return { id: randomUUID(), source:'visual', summary: e.summary, uncertainty: e.uncertainty, evidenceFrameIds: [...new Set(e.evidenceFrameIds)], startSec: Math.min(...evidence.map(f=>f.sec)), endSec: Math.max(...evidence.map(f=>f.sec)) };
  });
  if(value.speechNotes!==undefined){
    if(!Array.isArray(value.speechNotes)||value.speechNotes.length>3)throw Error('Invalid speech notes');
    for(const e of value.speechNotes){
      if(typeof e.summary!=='string'||!e.summary.trim()||e.summary.length>500||!['intent','reported','conflict','commentary'].includes(e.kind)||!Array.isArray(e.evidenceAudioIds)||!e.evidenceAudioIds.length||e.evidenceAudioIds.some(id=>!audio.some(a=>a.id===id)))throw Error('Invalid speech evidence');
      const clips=audio.filter(a=>e.evidenceAudioIds.includes(a.id));
      events.push({id:randomUUID(),source:'speech',speechKind:e.kind,summary:e.summary,uncertainty:'Recorded speech, speaker unverified. This is not independent proof of game progress.',evidenceFrameIds:[],evidenceAudioIds:[...new Set(e.evidenceAudioIds)],startSec:Math.min(...clips.map(a=>a.startSec)),endSec:Math.max(...clips.map(a=>a.endSec))});
    }
  }
  return { state: value.state, events };
}
export function applyObservation(s, observation, frames, audio = []) {
  const valid = validateObservation(observation, frames, audio);
  s.state = valid.state; s.stateRevision = s.editorialRevision || 0;
  s.stateFrameIds=[frames.at(-1).id];
  s.events.push(...valid.events); s.analyzedUntil = Math.max(frames.at(-1).sec,...audio.map(a=>a.endSec));
  s.audioEvidence??=[];s.audioEvidence.push(...audio.filter(a=>valid.events.some(e=>e.evidenceAudioIds?.includes(a.id))));s.audioEvidence=s.audioEvidence.slice(-100);
  for (const f of frames) if ((s.stateFrameIds.includes(f.id)||valid.events.some(e => e.evidenceFrameIds.includes(f.id)))&&!s.frames.some(p=>p.id===f.id)) s.frames.push(f);
  s.frames = s.frames.slice(-100);
  const chapter = Math.floor(s.analyzedUntil / 600);
  if (chapter > s.chapters.length) {
    const start = s.chapters.length * 600;
    s.chapters.push({ startSec: start, endSec: s.analyzedUntil, summary: s.events.filter(e => e.endSec > start).map(e => e.summary).slice(-6).join(' ') || s.state });
  }
}
export const eventText=e=>(e.source==='speech'?`[Recorded speech: ${e.speechKind}; speaker unverified] `:'')+(e.editedSummary??e.summary);
export function readableEvidenceText(value,frames) {
  const refs=new Map(frames.map(f=>[f.id,`${String(Math.floor(f.sec/60)).padStart(2,'0')}:${String(Math.floor(f.sec%60)).padStart(2,'0')}`]));
  // Display formatting only. Original observations and reference IDs remain in the audit/schema.
  return value.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,id=>refs.has(id)?`[${refs.get(id)}]`:id);
}
export function visibleEvent(e) {
  return { id:e.id, summary:e.editedSummary ?? e.summary, uncertainty:e.editedSummary ? 'Broadcaster correction; retained evidence may not establish every edited statement.' : e.uncertainty,
    evidenceFrameIds:e.evidenceFrameIds, startSec:e.startSec, endSec:e.endSec,
    source:e.source||'visual',...(e.source==='speech'?{speechKind:e.speechKind,speaker:'unverified',evidenceAudioIds:e.evidenceAudioIds}:{}),
    corrected:typeof e.editedSummary === 'string', revision:e.revision || 0,
    ...(e.editedAt ? {editedAt:e.editedAt} : {}) };
}
export function editEvent(s, change) {
  if (change.sessionId !== s.id) throw Object.assign(Error('Session changed. Reload before editing.'),{status:409});
  const e=s.events.find(e=>e.id===change.eventId);
  if (!e) throw Error('Event not found');
  if (change.expectedRevision !== (e.revision || 0)) throw Object.assign(Error('This event changed. Reload and review the latest version.'),{status:409});
  if (!['correct','hide','restore'].includes(change.action)) throw Error('Invalid editorial action');
  if (typeof change.reason!=='string' || change.reason.length>300) throw Error('Reason must be at most 300 characters');
  if (change.action==='correct' && (typeof change.summary!=='string' || !change.summary.trim() || change.summary.trim().length>500)) throw Error('Correction must contain 1–500 characters');
  if(change.speechKind!==undefined && (e.source!=='speech'||!['intent','reported','conflict','commentary'].includes(change.speechKind)))throw Error('Invalid speech category correction');
  const at=new Date().toISOString();
  e.history ??=[];
  e.history.push({at,action:change.action,previousSummary:e.editedSummary ?? e.summary,previousHidden:!!e.hidden,previousSpeechKind:e.speechKind,reason:change.reason});
  if(change.action==='correct') {e.editedSummary=change.summary.trim();e.editedAt=at;if(change.speechKind!==undefined)e.speechKind=change.speechKind;}
  else e.hidden=change.action==='hide';
  e.revision=(e.revision||0)+1;s.editorialRevision=(s.editorialRevision||0)+1;
  // Invalidate every cached state/chapter: a later state may repeat the edited claim.
  // Original observations stay private for audit, never as future model context.
  s.stateRevision=-1;s.chapters=[];
  return {eventId:e.id,revision:e.revision,editorialRevision:s.editorialRevision};
}
export function modelContext(s,{visualOnly=false,reviewedOnly=false}={}) {
  const events=s.events.filter(e=>!e.hidden&&(!visualOnly||e.source!=='speech')&&(!reviewedOnly||typeof e.editedSummary==='string')).slice(-8).map(e=>`${e.endSec}s [${e.source==='speech'?'recorded speech / '+e.speechKind+' / unverified speaker':'visual'}]: ${e.editedSummary ?? e.summary}${e.editedSummary ? ' [broadcaster correction]' : ''}`);
  const state=reviewedOnly?'Use current images and explicit human corrections only. Previous AI claims are excluded.':(s.stateRevision ?? 0)===(s.editorialRevision||0) ? s.state : 'Previous state was invalidated by broadcaster review. Use the reviewed observations below and new frames only.';
  return [state,...events].join('\n').slice(-6000);
}
export function parseWindow(value) {
  if(value==null || value==='')return null;
  const n=Number(value);
  if(![5,10,20].includes(n))throw Error('Choose a 5, 10 or 20 minute window');
  return n;
}
export function publicRecap(s, delay = 0, minutes = null, now=Date.now()) {
  minutes=parseWindow(minutes);
  // Pausing collection must not freeze already captured evidence in the delay queue.
  const afterPause=s.mode==='live'&&s.status!=='running'&&Number.isFinite(s.pausedAt)?Math.max(0,(now-s.pausedAt)/1000):0;
  const cutoff=Math.max(0,['offline','recording','browser'].includes(s.mode) ? s.elapsed : Math.min(s.elapsed,s.elapsed+afterPause-delay));
  const since=minutes===null ? 0 : Math.max(0,cutoff-minutes*60);
  const released=s.events.filter(e=>!e.hidden && e.endSec<=cutoff).map(visibleEvent).map(e=>({...e,summary:readableEvidenceText(e.summary,s.frames),uncertainty:readableEvidenceText(e.uncertainty,s.frames)}));
  const events=released.filter(e=>e.endSec>since||(e.endSec===0&&since===0));
  const allowed = new Set(events.flatMap(e => e.evidenceFrameIds));
  const chapters=[];
  // Derive chapters from reviewed events, not stale persisted text.
  for(let start=0;start+600<=Math.min(s.analyzedUntil,cutoff);start+=600) {
    const part=events.filter(e=>e.endSec>start && e.endSec<=start+600);
    if(start+600>since)chapters.push({startSec:Math.max(start,since),endSec:start+600,summary:part.map(eventText).slice(-6).join(' ') || 'No published observations in this interval.'});
  }
  const reviewed=(s.stateRevision ?? 0)!==(s.editorialRevision||0);
  const stateFrameIds=!reviewed&&s.analyzedUntil<=cutoff&&s.analyzedUntil>=since?(s.stateFrameIds||[]):[];
  for(const id of stateFrameIds)allowed.add(id);
  const fallback=released.length?eventText(released.at(-1)):null;
  const state=reviewed ? (fallback || 'No published observations remain after broadcaster review.') :
    (s.analyzedUntil<=cutoff ? s.state : (fallback || 'Waiting for the broadcast delay.'));
  const gaps=s.gaps.filter(g=>g.startSec<cutoff && g.endSec>since).map(g=>({...g,startSec:Math.max(since,g.startSec),endSec:Math.min(cutoff,g.endSec)}));
  return { mode: s.mode, sessionId: s.id, status: s.status, elapsed: s.elapsed,
    analyzedUntil: Math.min(s.analyzedUntil, Math.max(0, cutoff)), publishedThrough:cutoff,
    state:readableEvidenceText(state,s.frames), stateFrameIds, chapters, events, editorialRevision:s.editorialRevision||0,
    window:minutes===null ? null : {minutes,startSec:since,endSec:cutoff},
    ...(s.provenance ? {provenance:s.provenance} : {}),
    frames: s.frames.filter(f => allowed.has(f.id)).map(f => ({ id: f.id, sec: f.sec, image: f.image })),
    // Raw transcripts stay in the private local audit, not public JSON or exports.
    audioEvidence:(s.audioEvidence||[]).filter(a=>events.some(e=>e.evidenceAudioIds?.includes(a.id))).map(a=>({id:a.id,startSec:a.startSec,endSec:a.endSec,speaker:'unverified'})),
    gaps };
}
export function chatText(recap, url = '') {
  const changes=recap.events.slice(-2).map(e=>`${e.corrected?'[corrected] ':''}${e.source==='speech'?'[recorded speech: '+e.speechKind+'; speaker unverified] ':''}${e.summary}`).join(' ');
  const base = recap.analyzedUntil > 0 ? (recap.window ? `CatchUp [last ${recap.window.minutes}m]: ${changes || 'No observed events in this window; this does not establish no change.'} Now: ${recap.state}` : `CatchUp [${Math.floor(recap.analyzedUntil / 60)}m]: ${recap.state} ${changes}`) : 'CatchUp: Building the first recap. Please try again shortly.';
  const suffix = url ? ` | ${url}` : '';
  return [...base].slice(0, Math.max(0, 350 - [...suffix].length)).join('') + suffix;
}
export function reserve(s, budget, amount) {
  if (!Number.isFinite(amount) || amount <= 0 || s.spent + s.reserved + amount > budget) return false;
  s.reserved += amount; return true;
}
export const SCHEMA = { type: 'object', additionalProperties: false, required: ['state', 'events'], properties: {
  state: { type: 'string' }, events: { type: 'array', maxItems: 3, items: { type: 'object', additionalProperties: false,
    required: ['summary', 'uncertainty', 'evidenceFrameIds'], properties: { summary: { type: 'string' }, uncertainty: { type: 'string' }, evidenceFrameIds: { type: 'array', items: { type: 'string' } } } } } } };

export const AUDIO_SCHEMA={...SCHEMA,required:[...SCHEMA.required,'speechNotes'],properties:{...SCHEMA.properties,speechNotes:{type:'array',maxItems:3,items:{type:'object',additionalProperties:false,required:['summary','kind','evidenceAudioIds'],properties:{summary:{type:'string'},kind:{type:'string',enum:['intent','reported','conflict','commentary']},evidenceAudioIds:{type:'array',items:{type:'string'}}}}}}};
