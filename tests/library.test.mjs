import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {fresh} from '../src/core.mjs';import {listLibrary,deleteLibrarySessions} from '../src/library.mjs';
test('library cleanup selects UUID sessions and their log rows without touching settings or other sessions',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catchup-library-'));try{
  const current=fresh('browser'),old=fresh('browser'),keep=fresh('live');old.startedAt=1234;old.channelURL='https://www.twitch.tv/example';
  for(const s of [old,keep])fs.writeFileSync(path.join(dir,`archive-${s.id}.json`),JSON.stringify(s));
  fs.writeFileSync(path.join(dir,'layout.json'),'keep setting');fs.writeFileSync(path.join(dir,'twitch-private.json'),'keep credential');fs.mkdirSync(path.join(dir,'media'));fs.writeFileSync(path.join(dir,'media/owned.mp4'),'keep uploaded media');fs.writeFileSync(path.join(dir,'archive-not-a-uuid.json'),'unrelated file');
  for(const file of ['usage.jsonl','speech-private.jsonl','analysis-private.jsonl','obs-audio-private.jsonl'])fs.writeFileSync(path.join(dir,file),[old,keep,current].map(s=>JSON.stringify({sessionId:s.id,text:'private test text'})).join('\n')+'\nmalformed-line\n');
  const before=listLibrary(dir,current);assert.equal(before.archiveCount,2);assert.equal(before.archives.find(s=>s.id===old.id).channel,old.channelURL);assert.ok(!JSON.stringify(before).includes('private test text'));
  assert.throws(()=>deleteLibrarySessions(dir,current,{expectedSessionId:keep.id,sessionIds:[old.id]}),/場次已變更/);
  assert.throws(()=>deleteLibrarySessions(dir,current,{expectedSessionId:current.id,sessionIds:['../layout']}),/Invalid session/);
  assert.throws(()=>deleteLibrarySessions(dir,current,{expectedSessionId:current.id,sessionIds:[old.id,fresh().id]}),/不存在/);assert.equal(listLibrary(dir,current).archiveCount,2);
  const result=deleteLibrarySessions(dir,current,{expectedSessionId:current.id,sessionIds:[old.id,old.id]});assert.equal(result.deletedArchives,1);assert.equal(listLibrary(dir,current).archiveCount,1);
  for(const file of ['usage.jsonl','speech-private.jsonl','analysis-private.jsonl','obs-audio-private.jsonl']){const text=fs.readFileSync(path.join(dir,file),'utf8');assert.ok(!text.includes(old.id));assert.ok(text.includes(keep.id));assert.ok(text.includes(current.id));assert.ok(text.includes('malformed-line'));}
  deleteLibrarySessions(dir,current,{expectedSessionId:current.id,sessionIds:[],clearCurrent:true});assert.ok(!fs.readFileSync(path.join(dir,'usage.jsonl'),'utf8').includes(current.id));assert.equal(fs.readFileSync(path.join(dir,'layout.json'),'utf8'),'keep setting');assert.equal(fs.readFileSync(path.join(dir,'twitch-private.json'),'utf8'),'keep credential');assert.equal(fs.readFileSync(path.join(dir,'media/owned.mp4'),'utf8'),'keep uploaded media');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
