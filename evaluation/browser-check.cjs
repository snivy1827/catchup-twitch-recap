const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.CATCHUP_PLAYWRIGHT_PATH||'playwright');
const out=path.resolve('review/global-ai-2026/evidence');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto('http://localhost:3017/');await page.waitForSelector('.edit-card',{state:'attached'});
  await page.locator('#review-panel > summary').click();
  const original=await page.locator('.edit-card textarea').first().inputValue();
  const corrected='Reviewed: these frames do not establish any unseen game action.';
  await page.locator('.edit-card textarea').first().fill(corrected);
  await page.locator('.edit-card').first().getByRole('button',{name:'Save correction'}).click();
  await page.waitForFunction(()=>document.querySelector('#edit-status').textContent.startsWith('Saved.'));
  await page.locator('#preview').click();await page.waitForFunction(t=>document.querySelector('#reply').textContent.includes(t),corrected);
  const viewer=await context.newPage();viewer.on('pageerror',e=>errors.push(e.message));await viewer.goto('http://localhost:3017/recap');
  await viewer.getByText(corrected,{exact:true}).first().waitFor();
  await viewer.locator('#window').selectOption('5');await viewer.waitForFunction(()=>document.querySelector('#window-note').textContent.startsWith('Showing 26:00'));
  const counts={five:await viewer.locator('.card').count()};
  await viewer.locator('#window').selectOption('20');await viewer.waitForTimeout(250);counts.twenty=await viewer.locator('.card').count();assert.ok(counts.twenty>counts.five);
  await viewer.locator('.card details').first().evaluate(e=>e.open=true);await viewer.locator('.card img').first().waitFor();
  await viewer.screenshot({path:path.join(out,'viewer-desktop.png'),fullPage:true});
  await page.locator('.edit-card').first().getByRole('button',{name:'Hide from recap'}).click();await page.waitForTimeout(400);await viewer.reload();await viewer.waitForTimeout(250);assert.equal(await viewer.getByText(corrected,{exact:true}).count(),0);
  await page.locator('.edit-card').first().getByRole('button',{name:'Restore visibility'}).click();await page.waitForTimeout(400);await viewer.reload();await viewer.getByText(corrected,{exact:true}).first().waitFor();
  await page.locator('#review-panel').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'review-desktop.png'),fullPage:true});
  for(const width of [390,768,1440]){await viewer.setViewportSize({width,height:900});await viewer.waitForTimeout(150);const overflow=await viewer.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false,'horizontal overflow at '+width);await viewer.screenshot({path:path.join(out,'viewer-'+width+'.png'),fullPage:true});}
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'browser-check.json'),JSON.stringify({checkedAt:new Date().toISOString(),checks:['correction via visible form','future reply preview updated','viewer updated','5/20 minute filtering','evidence expansion','hide and restore via visible controls','390/768/1440px no horizontal overflow','no browser JS errors'],counts,original,corrected,errors},null,2));
  console.log(JSON.stringify({passed:true,counts,errors}));
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
