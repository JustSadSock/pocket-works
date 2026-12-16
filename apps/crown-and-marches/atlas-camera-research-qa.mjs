// Run only on a local server with the original frozen DEM fixture.
// Independent ABBA contexts, no changes to release gate or existing scenarios.
import {chromium,webkit} from '@playwright/test';
import {aggregatePresentation} from './atlas-presentation-evidence.mjs';
import {continuousMotionPass} from './atlas-release-fps-qa.mjs';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration';
const fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Use the same frozen DEM fixture as original camera QA');
const output=join(root,'camera-research');mkdirSync(output,{recursive:true});
const factors=['no-install-finish','no-viewport-query','camera-unthrottle'];
const factor=process.env.GENESIS_FACTOR||'no-viewport-query';assert.ok(factors.includes(factor));
const engine=process.env.GENESIS_ENGINE||'chromium';assert.ok(['chromium','webkit'].includes(engine));
const composition=process.env.GENESIS_COMPOSITION||'direct';assert.ok(['copy','direct','resident'].includes(composition));
const width=Number(process.env.GENESIS_WIDTH||1280),height=Number(process.env.GENESIS_HEIGHT||800);
assert.ok(Number.isInteger(width)&&width>0&&Number.isInteger(height)&&height>0);
const url='http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=';
const rows=[],path=join(output,`${engine}-${composition}-${factor}-${width}x${height}.json`);
const save=()=>writeFileSync(path,JSON.stringify({engine,composition,factor,viewport:{width,height},fixture,rows},null,2));
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{ });
const waitReady=page=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
const waitPose=(page,pose)=>page.waitForFunction(p=>{try{const r=window.__atlasReview,m=r.meta(),c=m.camera;return Math.abs(c.x-p.x)<1e-7&&Math.abs(c.y-p.y)<1e-7&&Math.abs(c.zoom-p.zoom)<1e-9&&Math.abs(m.receipt.view.x-m.expectedView.x)<1e-7&&Math.abs(m.receipt.view.y-m.expectedView.y)<1e-7&&Math.abs(m.receipt.view.s-m.expectedView.s)<1e-9;}catch{return false;}},pose,{timeout:90000});
const percentile=(values,p)=>{const s=values.slice().sort((a,b)=>a-b);return s.length?s[Math.ceil(p*s.length)-1]:null;};
try{
 for(const [index,mode] of ['baseline',factor,factor,'baseline'].entries()){
  const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
  const page=await context.newPage(),row={index,mode,segments:[],pageErrors:[]};rows.push(row);
  page.on('pageerror',e=>row.pageErrors.push(String(e.stack||e)));
  try{
   await page.goto(url+mode);
   await page.locator('[data-act="atlaslab"]').click();
   await page.locator('#atlasseed').fill('atlas-mountain-173');
   assert.equal(await page.locator('#atlasseed').inputValue(),'atlas-mountain-173');
   await page.locator('#atlasshape').selectOption('continents');
   await page.locator('#atlasdem').setInputFiles(fixture);
   await page.locator('[data-act="atlasstart"]').click();await waitReady(page);
   await page.evaluate(c=>window.__atlasReview.composition(c,true),composition);
   const scene=await page.evaluate(()=>window.__atlasReview.scene('capital',{zoom:12,full:true,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}));
   await page.waitForFunction(intent=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===intent;},scene.intent,{timeout:90000});
   row.initial=await page.evaluate(()=>{const r=window.__atlasReview;return {surface:r.surfaceInfo(),meta:r.meta(),diagnostic:r.cameraResearch({clear:true,verifyViewport:true})};});
   assert.equal(row.initial.diagnostic.mode,mode);assert.equal(row.initial.surface.active,composition);assert.ok(row.initial.diagnostic.viewport.matches);
   const origin=row.initial.meta.camera;
   for(const kind of ['warm-pan','zoom-crossing','running-pan']){
    await page.evaluate(o=>{const r=window.__atlasReview;r.cameraResearch({simulationSpeed:0});r.restoreCamera(o);},origin);await waitPose(page,origin);
    const sample=await page.evaluate(async kind=>{
     const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now())));
     r.cameraProfiling(false);r.cameraResearch({simulationSpeed:kind==='running-pan'?1:0});await raf();await raf();r.cameraResearch({clear:true});
     const frames=[];let prev=await raf(),start=prev,last=Number(c.dataset.atlasFrame);r.presentationEvidence('begin');
     for(let i=0;i<60;i++){
      const zoom=kind==='zoom-crossing'?Math.exp((i<30?1:-1)*.045):1;
      const pose=r.motion(kind==='zoom-crossing'?0:(Math.floor(i/5)%2===0?2.4:-2.4),kind==='zoom-crossing'?0:(Math.floor(i/10)%2===0?1.2:-1.2),zoom);
      const at=await raf(),frame=Number(c.dataset.atlasFrame);frames.push({inputId:pose.inputId,inputAt:pose.inputAt,pose:pose.camera,gapMs:at-prev,frame,advanced:frame>last});prev=at;last=frame;
     }
     const elapsedMs=prev-start;await raf();await raf();await raf();const journal=r.presentationEvidence('end');const telemetry=r.cameraResearch({clear:true});r.cameraResearch({simulationSpeed:0});return {frames,elapsedMs,journal,telemetry};
    },kind);
    const delivery=aggregatePresentation(sample.journal,sample.frames,sample.elapsedMs),gaps=sample.frames.map(f=>f.gapMs);
    const result={kind,...sample,delivery,rafFps:1000*gaps.length/gaps.reduce((a,b)=>a+b,0),rafP50:percentile(gaps,.5),rafP95:percentile(gaps,.95),rafP99:percentile(gaps,.99),rafMax:Math.max(...gaps),rafOver100:gaps.filter(g=>g>=100).length};
    row.segments.push(result);save();
    await page.evaluate(o=>window.__atlasReview.restoreCamera(o),origin);await waitPose(page,origin);
    result.post=await page.evaluate(()=>window.__atlasReview.cameraResearch({verifyViewport:true}));
    assert.ok(result.post.viewport.matches,'independent viewport query differs');
    result.restored=true;result.originalCameraGate=continuousMotionPass(engine,{...delivery,frames:sample.frames,restored:true,rafFps:result.rafFps,rafP95:result.rafP95});
    save();
   }
   row.complete=true;
  }catch(e){row.error=String(e.stack||e);}finally{save();await context.close();}
 }
}finally{await browser.close();save();}
console.log(JSON.stringify(rows.map(r=>({index:r.index,mode:r.mode,complete:r.complete??false,error:r.error,segments:r.segments.map(s=>({kind:s.kind,rafP95:s.rafP95,rafMax:s.rafMax,fps:s.delivery.fps,delivered:s.delivery.advanced,gate:s.originalCameraGate,installs:s.telemetry.events.filter(e=>e.type==='install').length}))})),null,2));
assert.ok(rows.length===4&&rows.every(r=>r.complete&&r.segments.length===3&&!r.pageErrors.length),'Incomplete experiment; inspect report');
