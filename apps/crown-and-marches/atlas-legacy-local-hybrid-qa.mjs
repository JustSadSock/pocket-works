// Legacy Atlas local-only hybrid A/B: original raster, bounded preview, original exact handoff.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {minReleaseFps,legacyHybridLatencyReceipt} from './atlas-release-fps-qa.mjs';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||1280),height=Number(process.env.GENESIS_HEIGHT||800);
const dir=join(root,'legacy-local-hybrid');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-hybrid.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{}); 
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));page.on('console',m=>{if(m.text().startsWith('[legacy-hybrid]')||m.text().startsWith('[legacy-stop-audit]'))console.log(m.text());});
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});await ready();
 // Keep original camera diagnostic quality; no reduction of raster resolution.
 await page.evaluate(()=>window.__atlasReview.composition('direct',true));await ready();
 for(const full of [true,false]){
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  const row={full,initial:await page.evaluate(()=>window.__atlasReview.meta())};result.rows.push(row);save();
  row.run=await page.evaluate(async ({full,skipBaselineMotion})=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera,world=JSON.parse(c.dataset.atlasWorldBounds);
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(a))),b=>b.toString(16).padStart(2,'0')).join('');
   const poseEqual=(a,b)=>a.x===b.x&&a.y===b.y&&a.zoom===b.zoom;
   const wait=async(test,label)=>{const start=performance.now();while(performance.now()-start<90000){await raf();const s=await r.globalTransition();if(test(s))return {s,ms:performance.now()-start};}throw Error(label+' timed out '+JSON.stringify(await r.globalTransition()));};
   const exact=p=>wait(s=>s.exact&&!s.frame&&poseEqual(s.camera,p),'Exact handoff');
   const armed=()=>wait(s=>s.hybrid?.localOnly&&s.hybrid.armed&&!s.hybrid.moving&&s.exact,'Regional arm');
   const restore=async()=>{r.restoreCamera(origin);await exact(origin);};
   const stats=a=>{const s=a.slice().sort((x,y)=>x-y),p=q=>s[Math.ceil(q*s.length)-1]??null;return {n:s.length,p50:p(.5),p95:p(.95),max:s.at(-1)??null};};
   const originalHash=await hash(r.projectedPanSample().final),segments=[],peakPose={...origin,zoom:origin.zoom*1.5};r.restoreCamera(peakPose);await exact(peakPose);const peakDetail=JSON.parse(c.dataset.atlasRequest).contourDetail;await restore();let stopAudit=null;
   const measure=async(mode,route)=>{
    await restore();if(mode==='hybrid')await armed();let manualPrime=null;if(mode==='manual'){manualPrime=r.projectedPan('begin',{core:128,margin:64,zoom:route==='zoom',...(route==='zoom'?{policy:'idle',prune:true}:{})});await raf();}await raf();await raf();
    let prev=await raf(),start=prev,advanced=0,preview=0,coarse=0,lastExact=Number(c.dataset.atlasFrame),lastPreview=null;
    const gaps=[],trace=[],profiles=[];let lastTraceKey='';
    for(let i=0;i<60;i++){
     if(route==='pan')r.motion(Math.floor(i/5)%2===0?1.6:-1.6,Math.floor(i/10)%2===0?.8:-.8,1);
     else {const desired=origin.zoom*(1+.5*(route==='zoom-stop'?(i+1)/60:1-Math.abs((i+1)/30-1))),current=r.cameraPresentation().camera.zoom;r.motion(0,0,desired/current);}
     const now=await raf(),s=await r.globalTransition(),p=r.projectedPan();gaps.push(now-prev);prev=now;profiles.push({...r.cameraProfile(),regionalPreview:!!JSON.parse(c.dataset.atlasHuman||'null')?.regionalBake?.preview});
     if(s.frame){coarse++;check(!s.exact&&s.readyId==='','Coarse frame certified');}
     if(p.frame){check(mode!=='reference'&&!s.exact&&s.readyId===''&&p.frame.full===full&&p.frame.requestId===s.requestId,'Regional preview scope/receipt mismatch');if(p.frame.sequence!==lastPreview){preview++;advanced++;lastPreview=p.frame.sequence;}}
     else {const n=Number(c.dataset.atlasFrame);if(n!==lastExact){advanced++;lastExact=n;}}
     const req=JSON.parse(c.dataset.atlasRequest||'null'),h=s.hybrid,key=JSON.stringify([!!p.frame,p.active,p.end,s.end,h?.moving,h?.armed,h?.error,req?.revision,c.dataset.atlasPendingId,c.dataset.atlasSurface]);if(key!==lastTraceKey||i===59){trace.push({i,preview:!!p.frame,active:p.active,end:p.end,globalEnd:s.end,moving:h?.moving,armed:h?.armed,error:h?.error,revision:req?.revision,scale:req?.view?.s,bounds:req?.bounds,visible:req?.visible,pending:c.dataset.atlasPendingId,surface:c.dataset.atlasSurface,domain:h?.regional?.domain,composition:c.dataset.atlasCompositionActive});lastTraceKey=key;}
    }
    const elapsed=prev-start,endPose=r.cameraPresentation().camera,measurement={mode,route,frames:60,advanced,preview,coarse,fps:60000/elapsed,raf:stats(gaps),over100:gaps.filter(g=>g>=100).length,trace,manualPrime,phases:Object.fromEntries(['mapMs','terrainTotalMs','frontierMs','architectureMs','labelsAndMarkersMs'].map(k=>{const v=profiles.map(p=>p?.[k]).filter(Number.isFinite);return [k,v.length?stats(v):null];})),regionalReuse:profiles.filter(p=>p.regionalPreview).length,regionalHuman:JSON.parse(c.dataset.atlasHuman||'null')?.regionalBake??null};console.log('[legacy-hybrid] '+JSON.stringify({full,...measurement}));if(mode==='manual')r.projectedPan('end');const settle=await exact(endPose);
    if(route==='zoom-stop'){
     check(JSON.parse(c.dataset.atlasReceipt).contourDetail===peakDetail&&!c.dataset.atlasDeferredDetail,'Quiet handoff did not restore target contour detail');
     const actual=r.projectedPanSample(),meta=r.meta();await r.globalTransition('end');r.restoreCamera(endPose);await exact(endPose);const control=r.projectedPanSample();
     // Re-render after removing every preview resource. Compare the identical
     // actual anchored camera pose, rather than an independently assigned zoom.
     const compare=(a,b)=>{let pixels=0,max=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++)d=Math.max(d,Math.abs(a[i+j]-b[i+j]));if(d)pixels++;max=Math.max(max,d);}return {pixels,max};};
     check(poseEqual(actual.camera,control.camera),'Control camera differs');
     stopAudit={actual:actual.camera,nominal:peakPose,control:control.camera,actualReceipt:actual.receipt,controlReceipt:control.receipt,terrain:compare(actual.terrain,control.terrain),overlay:compare(actual.overlay,control.overlay),final:compare(actual.final,control.final),hash:await hash(actual.final),controlHash:await hash(control.final),meta:{human:meta.human,cache:meta.cache}};
     console.log('[legacy-stop-audit] '+JSON.stringify({full,...stopAudit}));
     await restore();await r.globalTransition('local-begin');await armed();
    }segments.push({...measurement,settleMs:settle.ms,hybrid:settle.s.hybrid});
    await restore();check(await hash(r.projectedPanSample().final)===originalHash,'Original capital exact image changed');
   };
   if(!skipBaselineMotion)for(const route of ['pan','zoom'])await measure('reference',route);
   const prime=await r.globalTransition('local-begin');check(prime.localOnly,'Local hybrid not admitted');await armed();
   for(const route of ['pan','zoom','zoom-stop'])await measure('hybrid',route);
   const final=await armed();const automaticHandoff=segments.filter(q=>q.mode==='hybrid').every(q=>q.hybrid?.exactHandoffs>=1);r.globalTransition('end');await restore();
   // Manual fixed-scale and streaming caches isolate admission from the automatic gate.
   if(segments.some(q=>q.mode==='hybrid'&&q.preview<48)){for(const route of ['pan','zoom']){try{await measure('manual',route);}catch(e){console.log('[legacy-hybrid] '+JSON.stringify({full,mode:'manual',route,error:String(e)}));r.projectedPan('end');await restore();}}}
   return {prime,segments,final:final.s,automaticHandoff,originalHash,stopAudit,peakDetail};
  },{full,skipBaselineMotion:process.env.LEGACY_SKIP_BASELINE_MOTION==='1'});save();
  const next=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full:!full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},next.intent,{timeout:90000});
  const after=await page.evaluate(()=>window.__atlasReview.globalTransition());assert.equal(after.cache,null);assert.equal(after.hybrid,null);assert.equal(after.frame,null);assert.ok(after.exact);row.scopeInvalidation=true;save();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);const floor=minReleaseFps(engine);result.threshold={fps:floor,p95:33.3};const version=JSON.parse(readFileSync(new URL('./app.config.json',import.meta.url),'utf8')).version;const latency=(row,q)=>legacyHybridLatencyReceipt({version,engine,full:row.full,route:q.route,p95:q.raf.p95});result.latencyReceipts=result.rows.flatMap(row=>row.run.segments.filter(q=>q.mode==='hybrid').map(q=>({full:row.full,route:q.route,...latency(row,q)})));result.approvedDeviations=result.latencyReceipts.filter(q=>q.approvedDeviation);for(const receipt of result.approvedDeviations)console.warn('[owner-approved-release-deviation] '+JSON.stringify({version,engine,...receipt}));result.failures=result.rows.flatMap(row=>row.run.segments.filter(q=>q.mode==='hybrid'&&(q.fps<floor||!latency(row,q).passed||q.advanced!==60||q.preview<48||q.coarse!==0||!row.run.automaticHandoff)).map(q=>({full:row.full,route:q.route,fps:q.fps,p95:q.raf.p95,advanced:q.advanced,preview:q.preview,automaticHandoff:row.run.automaticHandoff})));result.regionalFailures=result.rows.flatMap(row=>row.run.segments.filter(q=>q.mode==='hybrid'&&(!q.regionalHuman||q.regionalReuse<54||q.regionalHuman.coverageDrops>4)).map(q=>({full:row.full,route:q.route,reuse:q.regionalReuse,builds:q.regionalHuman?.builds,coverageDrops:q.regionalHuman?.coverageDrops})));result.pixelFailures=result.rows.filter(row=>!row.run.stopAudit||row.run.stopAudit.final.pixels||row.run.stopAudit.terrain.pixels||row.run.stopAudit.overlay.pixels).map(row=>({full:row.full,audit:row.run.stopAudit}));save();await context.close();assert.deepEqual(result.pixelFailures,[],'Exact zoom-stop pixels differ at identical camera pose');assert.deepEqual(result.regionalFailures,[],'Regional overlay must be reused rather than rebuilt per frame');assert.deepEqual(result.failures,[],'Unchanged legacy motion floors and frame delivery');
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
