const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.CATCHUP_PLAYWRIGHT_PATH||'playwright');
const dir=path.resolve('review/global-ai-2026/static');
(async()=>{
 const names=['index.html','style.css','app.js','recap.json'];assert.deepEqual(fs.readdirSync(dir).sort(),[...names].sort());
 const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(!names.includes(name)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',name.endsWith('.json')?'application/json':name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(path.join(dir,name)));});
 await new Promise(r=>server.listen(3020,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true});
 try{const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:3020/');await page.locator('.card').first().waitFor();
 await page.locator('#window').selectOption('5');await page.waitForTimeout(200);const five=await page.locator('.card').count();
 await page.locator('#window').selectOption('20');await page.waitForTimeout(200);const twenty=await page.locator('.card').count();assert.ok(twenty>five);assert.deepEqual(errors,[]);
 const before=(await(await fetch('http://localhost:3017/api/status')).json()).calls;
 for(const minutes of [5,10,20])await fetch('http://localhost:3017/api/recap?minutes='+minutes);
 const after=(await(await fetch('http://localhost:3017/api/status')).json()).calls;assert.equal(after,before);
 await page.screenshot({path:'review/global-ai-2026/evidence/static-export.png',fullPage:true});
 const result={checkedAt:new Date().toISOString(),staticWindowCounts:{five,twenty},browserErrors:errors,realSessionQueryCalls:{before,after,delta:after-before},files:names};fs.writeFileSync('review/global-ai-2026/evidence/export-check.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
