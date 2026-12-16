// Same live lazy hybrid, compare temporary overlay raster resolutions at 8x.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
const dir=join(root,'genesis-stage-o');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-live-overlay-dpr.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 for(const full of [true,false])for(const speed of [8])for(const mode of ['native','medium','economy']){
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
  const overlayCap=mode==='native'?null:mode==='medium'?1.5:1;
  const row={full,speed,mode,overlayCap,initial:await page.evaluate(async()=>({meta:window.__atlasReview.meta(),sim:await window.__atlasReview.globalTransition('simulation')}))};result.rows.push(row);save();
  {
   row.prime=await page.evaluate(overlayCap=>window.__atlasReview.globalTransition('begin',{hybrid:true,overlays:true,live:true,lazyTexture:true,overlayCap}),overlayCap);
   await page.waitForFunction(async()=>{const s=await window.__atlasReview.globalTransition();return s.exact&&s.hybrid?.armed&&s.hybrid.live&&s.cache?.ready;},null,{timeout:90000});save();
  }
  await page.locator('#hud .speed button[data-value="'+speed+'"]').click();
  row.run=await page.evaluate(async({full,speed,mode,overlayCap,originalSize,terrainSize})=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera;
   const check=(v,m)=>{if(!v)throw Error(m);};
   const stat=a=>{const s=a.slice().sort((x,y)=>x-y),p=q=>s[Math.ceil(q*s.length)-1]??null;return {n:s.length,p50:p(.5),p95:p(.95),max:s.at(-1)??null};};
   const initial=await r.globalTransition('simulation');check(initial.speed===speed,'Actual simulation speed not set');
   let prev=await raf(),begin=prev,prevMap=prev,lastExact=initial.frame,lastPreview=null,lastRoot=null,lastChart=initial.chartRevision,inputs=0,advanced=0,regional=0,coarse=0,original=0,cacheLost=null,chartChanges=0;
   const rafGaps=[],mapGaps=[],stepTimes=[],chartEvents=[],timings=[],profiles=[];let lastTiming=null,skipped=0;const rasterCounts={},rasterSizes=new Set();
   while(prev-begin<3000&&inputs<300){
    const f=Math.min(1,(prev-begin)/3000),desired=origin.zoom*(1+.35*(1-Math.abs(2*f-1))),current=r.cameraPresentation().camera.zoom;
    r.restoreCamera({x:origin.x+Math.sin(f*Math.PI*8)*.10,y:origin.y+Math.sin(f*Math.PI*4)*.06,zoom:desired});inputs++;
    const now=await raf(),sim=await r.globalTransition('simulation'),s=await r.globalTransition();rafGaps.push(now-prev);prev=now;
    check(sim.speed===speed,'Simulation unexpectedly stopped');check(sim.terrainSize[0]===terrainSize[0]&&sim.terrainSize[1]===terrainSize[1],'Terrain raster dimensions changed');
    if(sim.chartRevision!==lastChart){chartChanges++;chartEvents.push({from:lastChart,to:sim.chartRevision,at:now-begin,day:sim.day});lastChart=sim.chartRevision;}
    if(!s.cache&&cacheLost===null)cacheLost={at:now-begin,end:s.end,chartRevision:sim.chartRevision};
    const q=sim.regional,req=JSON.parse(c.dataset.atlasRequest||'null');
    let frame=false;
    if(q){check(s.cache?.ready&&!s.exact&&s.readyId===''&&q.full===full&&q.requestId===sim.request&&q.knowledge===req?.knowledge,'Stale regional preview or exact receipt');const key=q.requestId+':'+q.sequence;if(key!==lastPreview){regional++;lastPreview=key;frame=true;}}
    else if(s.frame){check(s.cache?.ready&&!s.exact&&s.frame.full===full&&s.frame.requestId===sim.request,'Stale global frame');if(s.frame.sequence!==lastRoot){coarse++;lastRoot=s.frame.sequence;frame=true;}}
    else if(sim.frame!==lastExact){original++;frame=true;}
    lastExact=sim.frame;
    if(frame){advanced++;mapGaps.push(now-prevMap);prevMap=now;if(sim.profile){profiles.push(sim.profile);if(sim.profile.legacyTextureSkipped)skipped++;const d=sim.profile.overlayDpr;rasterCounts[d]=(rasterCounts[d]??0)+1;rasterSizes.add(sim.overlaySize.join('x'));}}if(sim.frameTiming&&sim.frameTiming.at!==lastTiming){timings.push(sim.frameTiming);lastTiming=sim.frameTiming.at;}
    if(Number.isFinite(sim.stepMs))stepTimes.push(sim.stepMs);
   }
   const end=await r.globalTransition('simulation'),elapsed=prev-begin;
   check(end.day>initial.day,'No real simulation days elapsed');check(advanced>0,'Map did not update');
   check(regional>0&&skipped>0,'Lazy hybrid not exercised');const expected=overlayCap??2;check((rasterCounts[expected]??0)>=advanced*.8,'Requested motion resolution not exercised');check(end.overlayDpr===expected,'Unexpected last overlay raster');const scratch=document.createElement('canvas');scratch.width=originalSize[0];scratch.height=originalSize[1];const ctx=scratch.getContext('2d');ctx.drawImage(document.querySelector('#atlas-terrain-surface'),0,0,scratch.width,scratch.height);ctx.drawImage(c,0,0,scratch.width,scratch.height);const motionPng=scratch.toDataURL('image/png').split(',')[1];
   return {initialDay:initial.day,endDay:end.day,days:end.day-initial.day,elapsed,daysPerSecond:(end.day-initial.day)*1000/elapsed,inputs,advanced,regional,coarse,original,rafFps:inputs*1000/elapsed,mapFps:advanced*1000/elapsed,raf:stat(rafGaps),map:stat(mapGaps),stepMsSample:stat(stepTimes),over100:rafGaps.filter(v=>v>=100).length,chartChanges,chartEvents,cacheLost,skipped,rasterCounts,rasterSizes:[...rasterSizes],motionPng,phase:Object.fromEntries(['textureMs','terrainTotalMs','architectureMs','frontierMs','visibleAndNaturalOverlaysMs','worldOverlaysMs','labelsAndMarkersMs','mapMs'].map(k=>[k,stat(profiles.map(p=>p[k]).filter(Number.isFinite))])),framePhase:Object.fromEntries(['simulationMs','uiMs','mapMs'].map(k=>[k,{all:stat(timings.map(t=>t[k])),active:stat(timings.filter(t=>k==='simulationMs'?t.days>0:t[k]>0).map(t=>t[k])),sum:timings.reduce((n,t)=>n+t[k],0)}])),observedDays:timings.reduce((n,t)=>n+t.days,0),final:await r.globalTransition()};
  },{full,speed,mode,overlayCap,originalSize:row.initial.sim.overlaySize,terrainSize:row.initial.sim.terrainSize});
  writeFileSync(join(dir,engine+'-'+(full?'full':'restricted')+'-'+mode+'-motion.png'),Buffer.from(row.run.motionPng,'base64'));delete row.run.motionPng;save();
  await page.locator('#hud .speed button[data-value="0"]').click();await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await ready();
  const settled=await page.evaluate(async()=>{const r=window.__atlasReview,raf=()=>new Promise(ok=>requestAnimationFrame(ok)),sim=await r.globalTransition('simulation'),s=await r.globalTransition(),a=r.projectedPanSample();if(sim.speed!==0||!s.exact||s.frame||!a.exact||!a.receipt||sim.overlayDpr!==2)throw Error('Original settled raster not restored');await r.globalTransition('end');for(let i=0;i<600;i++){await raf();const q=await r.globalTransition('simulation'),z=await r.globalTransition();if(q.frame>sim.frame&&z.exact&&!z.frame){const b=r.projectedPanSample();if(q.day!==sim.day||b.width!==a.width||b.height!==a.height||a.final.length!==b.final.length||a.final.some((v,k)=>v!==b.final[k]))throw Error('Settled original pixel mismatch');return {day:sim.day,receipt:a.receipt,roundtrip:a.roundtrip,overlaySize:sim.overlaySize,terrainSize:sim.terrainSize,exactPixelRestore:true};}}throw Error('Exact control frame timeout');});
  assert.deepEqual(settled.overlaySize,row.initial.sim.overlaySize);assert.deepEqual(settled.terrainSize,row.initial.sim.terrainSize);assert.ok(settled.exactPixelRestore);row.settled=settled;save();await context.close();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
