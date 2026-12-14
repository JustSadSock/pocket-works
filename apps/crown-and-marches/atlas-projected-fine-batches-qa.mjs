// Matched canonical single-source vs 2x2 batching, fresh browser context per case.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
assert.ok(['chromium','webkit'].includes(engine));
const groupSize=Number(process.env.GENESIS_GROUP_SIZE||2);assert.ok([1,2].includes(groupSize));
const dir=join(root,'genesis-stage-i');mkdirSync(dir,{recursive:true});
const result={engine,width,height,groupSize,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-batch-'+groupSize+'-'+width+'x'+height+'.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
 await ready();
 await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});await page.locator('#genesis-image-quality').selectOption(engine==='webkit'?'balanced':'original');await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();await ready();
 for(const full of [true,false]){
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  const before=await page.evaluate(()=>({meta:window.__atlasReview.meta(),quality:window.__atlasReview.genesisQualityInfo(),raster:document.querySelector('#atlas').toDataURL()}));
  const row={full,initial:before.meta,quality:before.quality};result.rows.push(row);save();
  assert.equal(row.initial.full,full);
  const probe=await page.evaluate(groupSize=>window.__atlasReview.projectedRootPreflight({render:true,refine:true,core:128,maxSamples:180000,groupSize}),groupSize);
  assert.equal(probe.full,full);assert.equal(probe.textureCount,probe.sourceCount);assert.ok(probe.rootBytes<=probe.budget/2);assert.ok(probe.sources.every(s=>s.samples<=probe.sourceSampleCap&&(full||s.chartedFine)));assert.equal(probe.route.frames,90);
  for(const [i,s] of probe.samples.entries()){writeFileSync(join(dir,engine+'-'+(full?'full':'restricted')+'-'+i+'.png'),Buffer.from(s.png,'base64'));delete s.png;}
  const demand=probe.demand;assert.ok(demand);assert.equal(demand.groupSize,groupSize);assert.ok(demand.peakNominalBytes<=probe.budget);assert.equal(demand.visits.length,4);assert.ok(demand.inventory.evictions>0);assert.equal(demand.visits[3].built,0);assert.equal(demand.visits[3].reused,demand.visits[3].tiles);assert.ok(demand.visits.every(v=>v.coverage.at(-1)===v.tiles&&v.inventory.resident<=demand.maxSlots&&v.builds.reduce((n,b)=>n+b.tiles.length,0)===v.built&&v.builds.every(t=>t.samples<=180000&&(full||t.chartedFine))));assert.ok(demand.visits.slice(2).every(v=>v.revisit.changed===0));
  for(const [i,v] of demand.visits.entries()){for(const kind of ['coarse','fine']){const key=kind+'Png';writeFileSync(join(dir,engine+'-'+(full?'full':'restricted')+'-visit-'+i+'-'+kind+'.png'),Buffer.from(v[key],'base64'));delete v[key];}}
  row.sourceBuilds=demand.visits.reduce((n,v)=>n+v.builds.length,0);row.sourceSamples=demand.visits.reduce((n,v)=>n+v.builds.reduce((m,b)=>m+b.samples,0),0);row.sourceMs=demand.visits.reduce((n,v)=>n+v.builds.reduce((m,b)=>m+b.ms,0),0);row.probe=probe;save();
  const after=await page.evaluate(()=>({meta:window.__atlasReview.meta(),raster:document.querySelector('#atlas').toDataURL()}));assert.deepEqual(after.meta.receipt,before.meta.receipt);assert.deepEqual(after.meta.camera,before.meta.camera);assert.equal(after.raster,before.raster,'Original game image changed during isolated probe');row.originalUnchanged=true;save();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
