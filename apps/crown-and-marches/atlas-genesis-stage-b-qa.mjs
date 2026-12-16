// Original frozen DEM and real menu / terrain; separate research qualification.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Use the original frozen-exemplars.json');
const engine=process.env.GENESIS_ENGINE||'chromium',task=process.env.GENESIS_TASK||'quality';
assert.ok(['chromium','webkit'].includes(engine)&&['quality','streaming'].includes(task));
const output=join(root,'genesis-stage-b');mkdirSync(output,{recursive:true});
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
const width=Number(process.env.GENESIS_WIDTH||1280),height=Number(process.env.GENESIS_HEIGHT||800);
const result={engine,task,viewport:{width,height},fixture,rows:[],pageErrors:[]};
const save=()=>writeFileSync(join(output,`${engine}-${task}-${width}x${height}.json`),JSON.stringify(result,null,2)+'\n');
const ready=page=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 assert.equal(await page.locator('#genesis-image-quality').inputValue(),'original');assert.equal(await page.locator('#genesis-land-quality').inputValue(),'full');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');assert.equal(await page.locator('#atlasseed').inputValue(),'atlas-mountain-173');
 await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();await ready(page);
 const scene=await page.evaluate(()=>window.__atlasReview.scene('capital',{zoom:12,full:true,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}));
 await page.waitForFunction(intent=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===intent;},scene.intent,{timeout:90000});
 result.initial=await page.evaluate(()=>({quality:window.__atlasReview.genesisQualityInfo(),meta:window.__atlasReview.meta(),surface:window.__atlasReview.surfaceInfo()}));save();
 if(task==='quality'){
  const capture=async()=>{const data=await page.locator('#atlas').evaluate(c=>c.toDataURL('image/png').split(',')[1]);return {data,hash:createHash('sha256').update(Buffer.from(data,'base64')).digest('hex')};};
  const initial=result.initial.quality,base=await capture();assert.ok(initial.microMask,'Fixture must have terrain micro detail mask');
  assert.equal(initial.actualLandMicro,1);
  const variants=[['economy','full',.75,1],['balanced','full',1,1],['high','full',1.5,1],['ultra','full',2,1],['original','balanced',1.5,.5],['original','economy',1.5,0],['original','full',1.5,1]];
  for(const [image,land,dpr,micro] of variants){
   await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});
   await page.locator('#genesis-image-quality').selectOption(image);await page.locator('#genesis-land-quality').selectOption(land);await page.locator('[data-act="resume"]').click();
   await page.waitForFunction(({image,land})=>{try{const q=window.__atlasReview.genesisQualityInfo();return q.preferences.image===image&&q.preferences.land===land&&q.effective.image===image&&q.effective.land===land;}catch{return false;}},{image,land},{timeout:90000});
   const q=await page.evaluate(()=>window.__atlasReview.genesisQualityInfo()),meta=await page.evaluate(()=>window.__atlasReview.meta()),png=await capture();
   const row={image,land,q,hash:png.hash,sameAsOriginal:png.hash===base.hash};result.rows.push(row);writeFileSync(join(output,`${engine}-${width}x${height}-${image}-${land}.png`),Buffer.from(png.data,'base64'));save();
   assert.equal(q.effective.dpr,dpr);assert.equal(q.actualLandMicro,micro);assert.equal(q.actualWaterMicro,initial.actualWaterMicro);
   assert.deepEqual(q.framebuffer,[Math.round(meta.viewport.canvasWidth*dpr),Math.round(meta.viewport.canvasHeight*dpr)]);assert.deepEqual(q.camera,initial.camera);assert.equal(q.day,initial.day);assert.equal(q.detail,initial.detail);assert.equal(q.contourDetail,initial.contourDetail);
   if(image==='original'&&land==='full')assert.equal(png.hash,base.hash,'Returning to original quality must restore settled raster');
  }
  // Store a nondefault pair and verify persistence from the ordinary startup menu.
  await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').selectOption('economy');await page.locator('#genesis-land-quality').selectOption('balanced');await page.reload();assert.equal(await page.locator('#genesis-image-quality').inputValue(),'economy');assert.equal(await page.locator('#genesis-land-quality').inputValue(),'balanced');result.persistence=true;
 }else{
  for(const core of [128,256,512]){
   try{const probe=await page.evaluate(core=>window.__atlasReview.projectedStreamingProbe({core}),core);result.rows.push({core,probe});}
   catch(e){result.rows.push({core,error:String(e.stack||e)});}save();
  }
  assert.ok(result.rows.some(x=>x.probe),'No real Genesis tile route admitted; inspect coverage refusals');
  for(const x of result.rows.filter(x=>x.probe)){assert.equal(x.probe.segments.length,4);for(const s of x.probe.segments.filter(s=>s.mode==='stream')){assert.ok(s.report.baseReady&&s.report.bytes<=s.report.budget);assert.equal(s.report.failures.length,0);}}
 }
 assert.equal(result.pageErrors.length,0);result.complete=true;save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
