// Same live lazy hybrid, original overlay resolution, bounded simulation batches.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
const dir=join(root,'genesis-stage-p');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-live-step-cap.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 for(const full of [true,false])for(const speed of [8])for(const mode of ['control','cap3','cap2']){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
  await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
  await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
  const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
  await ready();
  await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});await page.locator('#genesis-image-quality').selectOption(engine==='webkit'?'balanced':'original');await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();await ready();
  await page.evaluate(()=>window.__atlasReview.composition('direct',true));await ready();
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  const stepCap=mode==='control'?null:mode==='cap3'?3:2;
  const row={full,speed,mode,stepCap,initial:await page.evaluate(async()=>({meta:window.__atlasReview.meta(),sim:await window.__atlasReview.globalTransition('simulation')}))};result.rows.push(row);save();
  {
   row.prime=await page.evaluate(stepCap=>window.__atlasReview.globalTransition('begin',{hybrid:true,overlays:true,live:true,lazyTexture:true,stepCap}),stepCap);
   await page.waitForFunction(async()=>{const s=await window.__atlasReview.globalTransition();return s.exact&&s.hybrid?.armed&&s.hybrid.live&&s.cache?.ready;},null,{timeout:90000});save();
  }
  await page.locator('#hud .speed button[data-value="'+speed+'"]').click();
  row.run=await page.evaluate(async({full,speed,mode,stepCap})=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera;
   const check=(v,m)=>{if(!v)throw Error(m);};
   const stat=a=>{const s=a.slice().sort((x,y)=>x-y),p=q=>s[Math.ceil(q*s.length)-1]??null;return {n:s.length,p50:p(.5),p95:p(.95),max:s.at(-1)??null};};
   const initial=await r.globalTransition('simulation');check(initial.speed===speed,'Actual simulation speed not set');
   let prev=await raf(),begin=prev,prevMap=prev,lastExact=initial.frame,lastPreview=null,lastRoot=null,lastChart=initial.chartRevision,inputs=0,advanced=0,regional=0,coarse=0,original=0,cacheLost=null,chartChanges=0;
   const rafGaps=[],mapGaps=[],stepTimes=[],chartEvents=[],timings=[],profiles=[];let lastTiming=null,skipped=0;
   while(prev-begin<6000&&inputs<600){
    const f=Math.min(1,(prev-begin)/6000),desired=origin.zoom*(1+.35*(1-Math.abs(2*f-1))),current=r.cameraPresentation().camera.zoom;
    r.restoreCamera({x:origin.x+Math.sin(f*Math.PI*8)*.10,y:origin.y+Math.sin(f*Math.PI*4)*.06,zoom:desired});inputs++;
    const now=await raf(),sim=await r.globalTransition('simulation'),s=await r.globalTransition();rafGaps.push(now-prev);prev=now;
    check(sim.speed===speed,'Simulation unexpectedly stopped');
    if(sim.chartRevision!==lastChart){chartChanges++;chartEvents.push({from:lastChart,to:sim.chartRevision,at:now-begin,day:sim.day});lastChart=sim.chartRevision;}
    if(!s.cache&&cacheLost===null)cacheLost={at:now-begin,end:s.end,chartRevision:sim.chartRevision};
    const q=sim.regional,req=JSON.parse(c.dataset.atlasRequest||'null');
    let frame=false;
    if(q){check(s.cache?.ready&&!s.exact&&s.readyId===''&&q.full===full&&q.requestId===sim.request&&q.knowledge===req?.knowledge,'Stale regional preview or exact receipt');const key=q.requestId+':'+q.sequence;if(key!==lastPreview){regional++;lastPreview=key;frame=true;}}
    else if(s.frame){check(s.cache?.ready&&!s.exact&&s.frame.full===full&&s.frame.requestId===sim.request,'Stale global frame');if(s.frame.sequence!==lastRoot){coarse++;lastRoot=s.frame.sequence;frame=true;}}
    else if(sim.frame!==lastExact){original++;frame=true;}
    lastExact=sim.frame;
    if(frame){advanced++;mapGaps.push(now-prevMap);prevMap=now;if(sim.profile){profiles.push(sim.profile);if(sim.profile.legacyTextureSkipped)skipped++;}}if(sim.frameTiming&&sim.frameTiming.at!==lastTiming){timings.push(sim.frameTiming);lastTiming=sim.frameTiming.at;}
    if(Number.isFinite(sim.stepMs))stepTimes.push(sim.stepMs);
   }
   const end=await r.globalTransition('simulation'),elapsed=prev-begin;
   check(end.day>initial.day,'No real simulation days elapsed');check(advanced>0,'Map did not update');
   check(regional>0&&skipped>0,'Lazy hybrid not exercised');const caps=timings.filter(t=>t.stepCap===(stepCap??12));check(caps.length>=timings.length*.8,'Requested simulation cap not exercised');check(caps.every(t=>t.days<=(stepCap??12)),'Simulation step cap exceeded');check(profiles.every(p=>p.overlayDpr===2),'Original overlay resolution changed');
   return {initialDay:initial.day,endDay:end.day,days:end.day-initial.day,elapsed,daysPerSecond:(end.day-initial.day)*1000/elapsed,inputs,advanced,regional,coarse,original,rafFps:inputs*1000/elapsed,mapFps:advanced*1000/elapsed,raf:stat(rafGaps),map:stat(mapGaps),stepMsSample:stat(stepTimes),over100:rafGaps.filter(v=>v>=100).length,chartChanges,chartEvents,cacheLost,skipped,phase:Object.fromEntries(['textureMs','terrainTotalMs','architectureMs','frontierMs','visibleAndNaturalOverlaysMs','worldOverlaysMs','labelsAndMarkersMs','mapMs'].map(k=>[k,stat(profiles.map(p=>p[k]).filter(Number.isFinite))])),framePhase:Object.fromEntries(['simulationMs','uiMs','mapMs'].map(k=>[k,{all:stat(timings.map(t=>t[k])),active:stat(timings.filter(t=>k==='simulationMs'?t.days>0:t[k]>0).map(t=>t[k])),sum:timings.reduce((n,t)=>n+t[k],0)}])),observedDays:timings.reduce((n,t)=>n+t.days,0),debt:{initial:initial.frameTiming?.debt??null,final:end.frameTiming?.debt??null,max:Math.max(0,...timings.map(t=>t.debt??0)),clamped:timings.reduce((n,t)=>n+(t.clampedDebt??0),0)},batchCounts:Object.fromEntries([...new Set(timings.map(t=>t.days))].map(d=>[d,timings.filter(t=>t.days===d).length])),final:await r.globalTransition()};
  },{full,speed,mode,stepCap});save();
  await page.locator('#hud .speed button[data-value="0"]').click();await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await ready();
  const settled=await page.evaluate(async()=>({sim:await window.__atlasReview.globalTransition('simulation'),s:await window.__atlasReview.globalTransition(),sample:window.__atlasReview.projectedPanSample()}));
  assert.equal(settled.sim.speed,0);assert.ok(settled.s.exact&&!settled.s.frame&&settled.sample.exact&&settled.sample.receipt);row.settled={day:settled.sim.day,receipt:settled.sample.receipt,roundtrip:settled.sample.roundtrip,cache:settled.s.cache};save();await context.close();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
