import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{spawn}from'node:child_process';
import {fresh} from '../src/core.mjs';
test('local library requires cookie, origin, paused state and current session id; clearing creates a persisted blank recap',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catchup-library-http-')),current=fresh('browser'),old=fresh('browser');current.events=[];current.startedAt=Date.now()-60000;current.elapsed=60;current.frames=[];
 fs.writeFileSync(path.join(dir,'session.json'),JSON.stringify(current));fs.writeFileSync(path.join(dir,`archive-${old.id}.json`),JSON.stringify(old));
 const base='http://127.0.0.1:31348',proc=spawn(process.execPath,['src/server.mjs'],{env:{...process.env,PORT:'31348',AI_PROVIDER:'local',CATCHUP_DATA_DIR:dir},windowsHide:true,stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Server timeout')),8000);proc.stdout.once('data',()=>{clearTimeout(t);resolve();});proc.once('exit',()=>{clearTimeout(t);reject(Error('Server exited'));});});
  const cookie=(await fetch(base+'/local')).headers.get('set-cookie').split(';')[0],post=(b,origin=base)=>fetch(base+'/api/local/library/delete',{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(b)}),request={expectedSessionId:current.id,sessionIds:[old.id]};
  assert.equal((await fetch(base+'/api/local/library')).status,403);assert.equal((await post(request,'https://evil.example')).status,403);assert.equal((await post({...request,expectedSessionId:old.id})).status,409);
  const lib=await(await fetch(base+'/api/local/library',{headers:{Cookie:cookie}})).json();assert.equal(lib.archiveCount,1);
  const access=await(await fetch(base+'/api/local/access',{headers:{Cookie:cookie}})).json(),start=await fetch(base+'/api/extension/start',{method:'POST',headers:{Authorization:'Bearer '+access.token,'Content-Type':'application/json'},body:JSON.stringify({channelUrl:'https://www.twitch.tv/example'})}),started=await start.json();assert.equal(start.status,200);assert.ok(started.startedAt);
  assert.equal((await post({expectedSessionId:started.sessionId,sessionIds:[old.id]})).status,409);assert.ok(fs.existsSync(path.join(dir,`archive-${old.id}.json`)));
  await fetch(base+'/api/extension/stop',{method:'POST',headers:{Authorization:'Bearer '+access.token,'Content-Type':'application/json'},body:JSON.stringify({sessionId:started.sessionId})});
  const cleared=await(await post({expectedSessionId:started.sessionId,sessionIds:[old.id],clearCurrent:true})).json();assert.equal(cleared.ok,true);assert.notEqual(cleared.library.current.id,started.sessionId);assert.equal(cleared.library.current.startedAt,null);
  const recap=await(await fetch(base+'/api/recap')).json();assert.equal(recap.analyzedUntil,0);assert.equal(recap.events.length,0);assert.equal(recap.frames.length,0);assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'session.json'))).id,recap.sessionId);assert.ok(!fs.existsSync(path.join(dir,`archive-${old.id}.json`)));assert.ok(fs.existsSync(path.join(dir,`archive-${current.id}.json`)));
 }finally{await new Promise(resolve=>{proc.once('exit',resolve);proc.kill();});fs.rmSync(dir,{recursive:true,force:true});}
});
