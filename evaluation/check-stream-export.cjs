const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.CATCHUP_PLAYWRIGHT_PATH||'playwright');
(async()=>{
 const dir=path.resolve('review/global-ai-2026/stream-static'),files=['index.html','style.css','app.js','recap.json'];assert.deepEqual(fs.readdirSync(dir).sort(),files.sort());
 const r=JSON.parse(fs.readFileSync(path.join(dir,'recap.json'),'utf8'));assert.ok(r.events.some(e=>e.source==='speech'&&e.corrected));assert.ok(r.audioEvidence.length);assert.ok(r.audioEvidence.every(a=>!('text'in a)));assert.ok(!JSON.stringify(r).includes('The gate is open now. I have finished the entire mission.'));
 const server=http.createServer((req,res)=>{const f=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(!files.includes(f)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/html');res.end(fs.readFileSync(path.join(dir,f)));});await new Promise(resolve=>server.listen(3021,'127.0.0.1',resolve));
 const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
 await page.goto('http://localhost:3021');await page.getByText('Recorded speech · conflict · speaker unverified',{exact:true}).waitFor();await page.getByText('Broadcaster corrected',{exact:true}).first().waitFor();await page.locator('#window').selectOption('5');await page.waitForTimeout(200);assert.ok(await page.locator('.card').count());await page.locator('.card details').first().evaluate(d=>d.open=true);assert.deepEqual(errors,[]);
 fs.writeFileSync('review/global-ai-2026/evidence/stream/export-check.json',JSON.stringify({at:new Date().toISOString(),passed:true,checks:['four-file independent HTTP export','speech source/category and correction label preserved','audio interval metadata available','raw transcripts excluded','5-minute static filter operates','no JavaScript errors'],errors},null,2));console.log(JSON.stringify({passed:true,errors}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
