import fs from 'node:fs';
import path from 'node:path';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const logs=['usage.jsonl','analysis-private.jsonl','speech-private.jsonl','obs-audio-private.jsonl'];
function regular(file){try{const st=fs.lstatSync(file);return st.isFile()&&!st.isSymbolicLink()?st:null;}catch{return null;}}
export function sessionInfo(s,{current=false,savedAt=null,bytes=0}={}){
 return {id:s.id,current,mode:s.mode,status:s.status,startedAt:Number.isFinite(s.startedAt)?s.startedAt:null,savedAt,elapsed:s.elapsed||0,analyzedUntil:s.analyzedUntil||0,events:s.events?.length||0,frames:s.frames?.length||0,channel:s.channelURL||s.provenance?.match(/Private viewer capture of (https:\/\/www\.twitch\.tv\/[a-zA-Z0-9_]+\/?) /)?.[1]||null,bytes};
}
export function listLibrary(dir,current){
 const sessions=[];
 for(const name of fs.readdirSync(dir)){
  const match=/^archive-(.+)\.json$/.exec(name);if(!match||!uuid.test(match[1]))continue;
  const file=path.join(dir,name),stat=regular(file);if(!stat)continue;
  try{const s=JSON.parse(fs.readFileSync(file,'utf8'));if(s.id===match[1])sessions.push(sessionInfo(s,{savedAt:stat.mtimeMs,bytes:stat.size}));}catch{}
 }
 sessions.sort((a,b)=>(b.startedAt||b.savedAt)-(a.startedAt||a.savedAt));
 return {current:sessionInfo(current,{current:true}),archives:sessions,archiveCount:sessions.length,archiveBytes:sessions.reduce((n,s)=>n+s.bytes,0)};
}
// Caller enforces local authentication, paused/idle state and expected current id.
// Only known UUID archive files and matching rows in four known log files are touched.
// Uploaded media, settings, keys, external exports and developer backups are excluded.
export function deleteLibrarySessions(dir,current,request){
 if(request.expectedSessionId!==current.id)throw Object.assign(Error('場次已變更，請重新整理後再確認清除。'),{status:409});
 if(!Array.isArray(request.sessionIds)||request.sessionIds.length>1000||request.sessionIds.some(id=>typeof id!=='string'||!uuid.test(id)))throw Error('Invalid session selection');
 if(request.clearCurrent!==undefined&&typeof request.clearCurrent!=='boolean')throw Error('Invalid current-session selection');
 const ids=[...new Set(request.sessionIds)];
 if(ids.includes(current.id)||(!ids.length&&!request.clearCurrent))throw Error('請選擇要清除的資料。');
 const available=new Set(listLibrary(dir,current).archives.map(s=>s.id));
 if(ids.some(id=>!available.has(id)))throw Object.assign(Error('部分場次已不存在，請重新整理後再確認。'),{status:409});
 const selected=new Set([...ids,...(request.clearCurrent?[current.id]:[])]),rewrites=[];
 for(const name of logs){
  const file=path.join(dir,name);if(!regular(file))continue;
  const lines=fs.readFileSync(file,'utf8').split('\n').filter(Boolean),kept=lines.filter(line=>{try{return !selected.has(JSON.parse(line).sessionId);}catch{return true;}});
  if(kept.length!==lines.length)rewrites.push({file,content:kept.length?kept.join('\n')+'\n':''});
 }
 // Resolve/validate the entire selection before the first mutation.
 for(const {file,content}of rewrites){const temp=file+'.library-tmp';if(fs.existsSync(temp))throw Error('Previous cleanup temporary file exists; retry after checking storage');fs.writeFileSync(temp,content,{flag:'wx',mode:0o600});fs.renameSync(temp,file);}
 for(const id of ids)fs.unlinkSync(path.join(dir,`archive-${id}.json`));
 return {deletedArchives:ids.length,clearedCurrent:!!request.clearCurrent,deletedSessionIds:[...selected]};
}
