// Production admission: real menu, mouse and wheel input; no atlas-review commands.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const engine=process.env.GENESIS_ENGINE||'chromium',root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=join(root,'frozen-exemplars.json'),out=join(root,'legacy-local-hybrid');
assert.ok(existsSync(fixture));mkdirSync(out,{recursive:true});
const result={engine,rows:[],errors:[]},save=()=>writeFileSync(join(out,engine+'-native.json'),JSON.stringify(result,null,2));
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});let page;
try{
 for(const full of [true,false]){
  const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,serviceWorkers:'block'});page=await context.newPage();page.on('pageerror',e=>result.errors.push(String(e.stack||e)));
  const row={full};result.rows.push(row);save();
  await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/');
  assert.equal(await page.evaluate(()=>typeof window.__atlasReview),'undefined');
  await page.locator('[data-act="atlaslab"]').click();
  await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasfull').setChecked(full);await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
  const settled=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId&&d.atlasReadyId===d.atlasRequestId&&!d.atlasProjectedPan&&!d.atlasDeferredDetail;},null,{timeout:120000});
  const snapshot=()=>page.locator('#atlas').evaluate(c=>{const d=c.dataset,parse=k=>JSON.parse(d[k]||'null');return {release:d.genesisRelease,admission:parse('genesisReleaseAdmission'),receipt:parse('atlasReceipt'),request:parse('atlasRequest'),preview:parse('atlasProjectedPan'),deferred:parse('atlasDeferredDetail'),surface:d.atlasSurface,composition:d.atlasCompositionActive,readyId:d.atlasReadyId,requestId:d.atlasRequestId,error:d.atlasError??d.settlementError??null};});
  const armed=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset,a=JSON.parse(d?.genesisReleaseAdmission||'null');return d?.genesisRelease==='ready'&&a?.armed&&!a.gateMoving&&d.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
  await settled();
  await page.keyboard.press('Escape');await page.locator('#genesis-quality-mode').selectOption('manual');await page.locator('#genesis-image-quality').selectOption('original');await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();await settled();
  const center=await page.evaluate(()=>{const c=document.querySelector('#atlas'),r=c.getBoundingClientRect(),v=JSON.parse(c.dataset.atlasViewport);const x=r.left+v.centerX,y=r.top+v.centerY;if(document.elementFromPoint(x,y)!==c)throw Error('Camera center is obstructed');return {x,y};});
  const initialScale=(await snapshot()).request.view.s;
  await page.mouse.move(center.x,center.y);
  // Normal wheel input targets the tested contour boundary band.
  await page.mouse.wheel(0,-Math.log(44.7/initialScale)*1000);await settled();await armed();
  row.initial=await snapshot();assert.equal(row.initial.composition,'direct');assert.ok(row.initial.request.view.s>30&&row.initial.request.view.s<58);
  assert.equal(row.initial.receipt.contourDetail,8);save();
  await page.evaluate(()=>{const c=document.querySelector('#atlas'),t={samples:0,previews:0,unique:0,scopeErrors:0,exactWhilePreview:0,frames:[],last:'',stop:false};window.__nativeLegacy=t;const tick=()=>{if(t.stop)return;const d=c.dataset;t.samples++;if(d.atlasProjectedPan){const p=JSON.parse(d.atlasProjectedPan);t.previews++;if(d.atlasReadyId||d.atlasReceipt)t.exactWhilePreview++;if(p.requestId!==Number(d.atlasRequestId))t.scopeErrors++;if(t.last!==d.atlasProjectedPan){t.unique++;t.frames.push({full:p.full,requestId:p.requestId});t.last=d.atlasProjectedPan;}}requestAnimationFrame(tick);};requestAnimationFrame(tick);});
  await page.mouse.down();for(let i=0;i<20;i++){await page.mouse.move(center.x+Math.sin(i*.5)*9,center.y+Math.cos(i*.5)*5);await page.waitForTimeout(25);}
  await page.waitForTimeout(350);row.held=await snapshot();assert.ok(row.held.admission?.heldGesture&&row.held.admission?.gateMoving,'Held pointer must retain gesture');
  await page.mouse.up();await settled();await armed();row.pan=await snapshot();
  await page.mouse.move(center.x,center.y);
  for(let i=0;i<10;i++){await page.mouse.wheel(0,-40);await page.waitForTimeout(35);}
  await settled();row.zoom=await snapshot();
  row.motion=await page.evaluate(()=>{window.__nativeLegacy.stop=true;return window.__nativeLegacy;});
  assert.ok(row.motion.unique>=10,'Native gestures did not use local preview');assert.equal(row.motion.scopeErrors,0);assert.equal(row.motion.exactWhilePreview,0);assert.ok(row.motion.frames.every(p=>p.full===full),'Preview crossed knowledge scope');
  assert.ok(row.zoom.request.view.s>=58,'Native zoom did not cross detail boundary');assert.equal(row.zoom.receipt.contourDetail,16,'Settled target must use high contour detail');assert.equal(row.zoom.readyId,row.zoom.requestId);assert.equal(row.zoom.preview,null);assert.equal(row.zoom.deferred,null);assert.equal(row.zoom.error,null);save();
  await page.screenshot({path:join(out,engine+'-native-'+(full?'full':'fog')+'.png')});
  await context.close();
 }
 assert.deepEqual(result.errors,[]);result.complete=true;save();
}catch(e){result.error=String(e.stack||e);try{result.failure=await page.locator('#atlas').evaluate(c=>({...c.dataset}));console.error('Native legacy admission',JSON.stringify({admission:result.failure.genesisReleaseAdmission,error:result.failure.genesisReleaseError,surface:result.failure.atlasSurface,request:result.failure.atlasRequest,preview:result.failure.atlasProjectedPan}));}catch{}save();throw e;}finally{await browser.close();}
