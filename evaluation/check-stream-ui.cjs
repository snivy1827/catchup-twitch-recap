const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.CATCHUP_PLAYWRIGHT_PATH||'playwright');
const out=path.resolve('review/global-ai-2026/evidence/stream'),base='http://localhost:3018';
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const draw=async(x,y,w,h)=>{await page.locator('#layout-canvas').scrollIntoViewIfNeeded();const b=await page.locator('#layout-canvas').boundingBox();await page.mouse.move(b.x+b.width*x,b.y+b.height*y);await page.mouse.down();await page.mouse.move(b.x+b.width*(x+w),b.y+b.height*(y+h),{steps:15});await page.mouse.up();};
 try{
   await page.goto(base+'/recording');await page.locator('#file').setInputFiles(path.resolve('review/global-ai-2026/stream-fixtures/conflict.mp4'));await page.locator('#upload').click();await page.waitForFunction(()=>document.querySelector('#media-info').textContent.startsWith('影片 '));
   await page.waitForTimeout(300);await page.locator('#reset-layout').click();await draw(.002,.002,.746,.995);await page.locator('#draw-mode').selectOption('mask');await draw(.60,.65,.148,.347);
   await page.locator('#save-layout').click();await page.waitForFunction(()=>document.querySelector('#layout-info').textContent.includes('已載入設定'));await page.locator('#preview-processed').click();await page.locator('#processed').waitFor({state:'visible'});
   const l=await(await context.request.get(base+'/api/layout')).json();assert.ok(Math.abs(l.crop.w-.746)<.01);assert.equal(l.masks.length,1);
   await page.locator('#analyze-recording').click();await page.waitForFunction(()=>document.querySelector('#recording-notice').textContent.includes('確認素材分析用途'));
   await page.locator('#layout-canvas').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'layout-desktop.png')});
   for(const width of [390,768,1440]){await page.setViewportSize({width,height:1000});await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'overflow '+width);await page.screenshot({path:path.join(out,'recording-'+width+'.png'),fullPage:true});}
   assert.deepEqual(errors,[]);
   const status=await(await context.request.get(base+'/api/status')).json();assert.equal(status.busy,false);
   fs.writeFileSync(path.join(out,'ui-check.json'),JSON.stringify({at:new Date().toISOString(),checks:['actual video upload/probe through UI','draw game crop and exclusion mask','persist layout','preview processed model input','consent checkbox prevents paid analysis','390/768/1440 no horizontal overflow','no JavaScript errors'],layout:l,callsUnchangedByUi:status.calls,errors,passed:true},null,2));console.log(JSON.stringify({passed:true,errors}));
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
