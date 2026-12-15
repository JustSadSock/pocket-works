import {chromium,webkit} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {specimen} from '../model.mjs';
const out=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/razrez-local';
mkdirSync(out,{recursive:true});
const base='http://127.0.0.1:4173',url=base+'/apps/razrez-tomography/';
const server=spawn(process.execPath,['scripts/serve-site.mjs'],{env:{...process.env,PORT:'4173',POCKET_WORKS_SITE_ROOT:process.env.PW_QA_SITE_ROOT||process.cwd()},stdio:'ignore'});
const records=[];
try{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(url)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}assert.ok(ready,'preview server');
 for(const [engine,launcher] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await launcher.launch({headless:true});
  try{for(const [device,width,height,mobile] of [['phone',390,844,true],['small',320,568,true],['landscape',844,390,true],['desktop',1366,768,false]]){
   const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,reducedMotion:'reduce'});
   const page=await ctx.newPage();const errors=[];let offline=false;page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!(offline&&m.text().includes('net::ERR_INTERNET_DISCONNECTED')))errors.push(m.text())});
   const prefix=engine+'-'+device;const shot=state=>page.screenshot({path:join(out,prefix+'-'+state+'.png'),fullPage:true});
   try{
    await page.goto(url);await page.locator('.cell').first().waitFor();
    assert.equal(await page.locator('.cell').count(),16);await shot('entry');
    await page.locator('.cell').first().click();assert.equal(await page.locator('.cell').first().getAttribute('data-value'),'1');
    await page.locator('#undo').click();assert.equal(await page.locator('.cell').first().getAttribute('data-value'),'-1');
    await page.locator('.cell').first().click();await page.locator('#new').click();assert.equal(await page.locator('#confirm').isVisible(),true);
    await page.locator('#cancel').click();assert.equal(await page.locator('.cell').first().getAttribute('data-value'),'1');
    await page.locator('#check').click();assert.match(await page.locator('#status').innerText(),/Сначала/);
    await page.locator('#scan').click();await page.locator('#scan').click();assert.equal(await page.locator('#scan').isDisabled(),true);assert.equal(await page.locator('.diag').count(),2);
    await shot('scans');
    const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-works:razrez-tomography:session')));
    await page.reload();await page.locator('.cell').first().waitFor();assert.equal(await page.locator('.diag').count(),2);
    const answer=specimen(s.n,s.seed);
    for(let i=0;i<answer.length;i++){const cell=page.locator('.cell').nth(i);for(let j=0;j<3;j++){if(Number(await cell.getAttribute('data-value'))===answer[i])break;await cell.click()}assert.equal(Number(await cell.getAttribute('data-value')),answer[i])}
    await page.locator('#check').click();assert.match(await page.locator('#status').innerText(),/Реконструкция принята/);assert.match(await page.locator('#record').innerText(),/3\/3/);await shot('solved');
    await page.locator('#size').selectOption('6');assert.equal(await page.locator('.cell').count(),36);await shot('six');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'horizontal overflow');
    if(engine==='chromium'){await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);offline=true;await ctx.setOffline(true);await page.reload();await page.locator('.cell').first().waitFor();assert.equal(await page.locator('.cell').count(),36);await page.locator('.cell').first().click();assert.equal(await page.locator('.cell').first().getAttribute('data-value'),'1');await ctx.setOffline(false);offline=false}
    assert.deepEqual(errors,[],'browser errors');records.push({engine,device,success:true,offline:engine==='chromium'});
   }catch(e){records.push({engine,device,success:false,error:String(e),errors});await shot('failure').catch(()=>{})}
   finally{await ctx.close()}
  }}finally{await browser.close()}
 }
}finally{server.kill('SIGTERM');writeFileSync(join(out,'journey.json'),JSON.stringify(records,null,2));console.log(JSON.stringify(records,null,2))}
assert.equal(records.length,8);assert.ok(records.every(r=>r.success),'all journeys pass');
