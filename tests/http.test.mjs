import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
test('offline HTTP workflow, CSRF boundary, cooldown, export and restart persistence',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'catchup-test-'));const port=31347;const base=`http://localhost:${port}`;
 let proc;const start=async()=>{
   proc=spawn(process.execPath,['src/server.mjs'],{env:{...process.env,PORT:String(port),MODE:'offline',CATCHUP_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
   await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Server start timeout')),8000);proc.stdout.once('data',()=>{clearTimeout(timeout);resolve();});proc.once('exit',code=>{clearTimeout(timeout);reject(Error(`Server exited ${code}`));});});
 };
 const stop=async()=>{const p=proc;await new Promise(resolve=>{p.once('exit',resolve);p.kill();});proc=null;};
 try{
   await start();const page=await fetch(base);assert.equal(page.status,200);assert.match(await page.text(),/CatchUp/);const cookie=page.headers.get('set-cookie').split(';')[0];
   const post=(url,b,origin=base)=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},body:JSON.stringify(b)});
   assert.equal((await fetch(base+'/recording')).status,200);
   assert.equal((await fetch(base+'/api/layout')).status,403);assert.equal((await fetch(base+'/api/media/transcripts')).status,403);
   assert.equal((await post('/api/layout',{crop:{x:0,y:0,w:.75,h:1},masks:[]})).status,200);
   assert.equal((await post('/api/layout',{crop:{x:.8,y:0,w:.5,h:1}})).status,400);
   const savedLayout=await(await fetch(base+'/api/layout',{headers:{Cookie:cookie}})).json();assert.equal(savedLayout.crop.w,.75);
   assert.equal((await post('/api/local/profile',{profile:'tft'},'https://evil.example')).status,403);
   assert.equal((await post('/api/local/profile',{profile:'invented'})).status,400);
   assert.equal((await post('/api/local/profile',{profile:'tft'})).status,200);
   assert.equal((await post('/api/media/start',{mediaId:'unknown',start:0,end:30})).status,400);
   assert.equal((await fetch(base+'/api/media/upload',{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/octet-stream'},body:'invalid'})).status,403);
   assert.equal((await post('/api/action',{action:'step'},'https://evil.example')).status,403);
   assert.equal((await post('/api/action',{action:'step'})).status,200);
   const r=await(await fetch(base+'/api/recap')).json();assert.equal(r.events.length,1);assert.equal(r.analyzedUntil,60);assert.match(r.frames[0].image,/data:image/);
   const reply=await(await post('/api/simulate',{id:'a',user:'viewer'})).json();assert.match(reply.message,/CatchUp/);
   assert.equal((await(await post('/api/simulate',{id:'b',user:'viewer'})).json()).message,null);
   assert.equal((await(await fetch(base+'/api/status')).json()).calls,0);
   assert.equal((await fetch(base+'/.env')).status,404);assert.equal((await fetch(base+'/src/server.mjs')).status,404);
   const exported=await(await fetch(base+'/api/export')).json();assert.equal(exported.events.length,1);assert.ok(!('spent'in exported));
   assert.equal((await fetch(base+'/api/editorial')).status,403);
   const e=r.events[0],change={sessionId:r.sessionId,eventId:e.id,expectedRevision:0,action:'correct',summary:'Reviewed door remains closed.',reason:'Private audit note'};
   assert.equal((await post('/api/editorial',change,'https://evil.example')).status,403);
   assert.equal((await post('/api/editorial',change)).status,200);assert.equal((await post('/api/editorial',change)).status,409);
   const reviewed=await(await fetch(base+'/api/export')).json();assert.equal(reviewed.events[0].summary,change.summary);
   assert.ok(!JSON.stringify(reviewed).includes('Private audit note'));assert.ok(!JSON.stringify(reviewed).includes(e.summary));
   const preview=await(await post('/api/preview',{minutes:5})).json();assert.match(preview.message,/Reviewed door/);
   assert.equal((await fetch(base+'/api/recap?minutes=7')).status,400);
   await stop();await start();const persisted=await(await fetch(base+'/api/recap?minutes=5')).json();assert.equal(persisted.events[0].corrected,true);assert.equal(persisted.events[0].summary,change.summary);
   const newPage=await fetch(base),newCookie=newPage.headers.get('set-cookie').split(';')[0];
   const health=await(await fetch(base+'/api/local/health',{headers:{Cookie:newCookie}})).json();assert.equal(health.gameProfile,'tft');
   const hide=await fetch(base+'/api/editorial',{method:'POST',headers:{'Content-Type':'application/json',Origin:base,Cookie:newCookie},body:JSON.stringify({...change,expectedRevision:1,action:'hide'})});assert.equal(hide.status,200);
   const hidden=await(await fetch(base+'/api/recap')).json();assert.equal(hidden.events.length,0);assert.equal(hidden.frames.length,0);assert.ok(!JSON.stringify(hidden).includes(change.summary));
 }finally{if(proc)await stop();await rm(dir,{recursive:true,force:true});}
});
