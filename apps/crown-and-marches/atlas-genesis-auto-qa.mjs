// Native adaptive-quality UI and camera smoke, separate from strict release QA.
import {chromium,webkit} from '@playwright/test';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original frozen DEM fixture required');
const engine=process.env.GENESIS_ENGINE||'chromium';assert.ok(['chromium','webkit'].includes(engine));
const width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
const out=join(root,'genesis-auto');mkdirSync(out,{recursive:true});
const result={engine,width,height,segments:[],pageErrors:[]},save=()=>writeFileSync(join(out,`${engine}-${width}x${height}.json`),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 assert.equal(await page.locator('#genesis-quality-mode').inputValue(),'manual');
 await page.locator('#genesis-image-quality').selectOption('economy');await page.locator('#genesis-land-quality').selectOption('balanced');
 await page.locator('#genesis-quality-mode').selectOption('auto');
 assert.ok(await page.locator('#genesis-image-quality').isDisabled());assert.ok(await page.locator('#genesis-land-quality').isDisabled());
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');assert.equal(await page.locator('#atlasseed').inputValue(),'atlas-mountain-173');
 await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});await ready();
 const scene=await page.evaluate(()=>window.__atlasReview.scene('capital',{zoom:12,full:true,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}));
 await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
 result.initial=await page.evaluate(()=>window.__atlasReview.genesisQualityInfo());assert.equal(result.initial.auto.enabled,true);assert.equal(result.initial.effective.image,'original');assert.equal(result.initial.effective.land,'full');assert.equal(result.initial.actualLandMicro,1);save();
 for(let segment=0;segment<2;segment++){
  const run=await page.evaluate(async()=>{const r=window.__atlasReview,raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),start=r.genesisAutoStatus(),origin=r.cameraPresentation().camera,frames=[];let prev=await raf();
   for(let i=0;i<220;i++){r.motion(Math.floor(i/5)%2===0?2.4:-2.4,Math.floor(i/10)%2===0?1.2:-1.2,1);const t=await raf();frames.push({gap:t-prev,tier:r.genesisAutoStatus().tier});prev=t;}
   const beforeIdle=r.genesisAutoStatus();await new Promise(ok=>setTimeout(ok,650));const afterIdle=r.genesisAutoStatus();r.restoreCamera(origin);return {start,beforeIdle,afterIdle,frames};});
  result.segments.push(run);save();assert.ok(run.frames.every(f=>f.tier===run.start.tier),'Quality changed during motion');assert.equal(run.beforeIdle.tier,run.start.tier);assert.ok(Math.abs(run.afterIdle.tier-run.start.tier)<=1,'More than one adaptive step');await ready();
 }
 result.after=await page.evaluate(()=>window.__atlasReview.genesisQualityInfo());assert.deepEqual(result.after.preferences,{image:'economy',land:'balanced'});
 await page.keyboard.press('Escape');await page.locator('#genesis-quality-mode').waitFor({state:'visible'});await page.locator('#genesis-quality-mode').selectOption('manual');
 assert.ok(await page.locator('#genesis-image-quality').isEnabled());assert.equal(await page.locator('#genesis-image-quality').inputValue(),'economy');assert.equal(await page.locator('#genesis-land-quality').inputValue(),'balanced');await page.locator('[data-act="resume"]').click();
 await page.waitForFunction(()=>{try{const q=window.__atlasReview.genesisQualityInfo();return !q.auto.enabled&&q.effective.image==='economy'&&q.effective.land==='balanced';}catch{return false;}},null,{timeout:90000});
 result.manualRestored=await page.evaluate(()=>window.__atlasReview.genesisQualityInfo());assert.equal(result.manualRestored.effective.dpr,.75);assert.equal(result.manualRestored.actualLandMicro,.5);
 await page.keyboard.press('Escape');await page.locator('#genesis-quality-mode').selectOption('auto');await page.reload();assert.equal(await page.locator('#genesis-quality-mode').inputValue(),'auto');assert.equal(await page.locator('#genesis-image-quality').inputValue(),'economy');assert.equal(await page.locator('#genesis-land-quality').inputValue(),'balanced');result.persisted=true;assert.equal(result.pageErrors.length,0);result.complete=true;save();
 await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
