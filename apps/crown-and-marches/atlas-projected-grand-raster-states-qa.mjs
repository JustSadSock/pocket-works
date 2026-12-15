// Matched retained raster immediate versus field-only coalescing; fresh process per case.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
const dir=join(root,'genesis-stage-v');mkdirSync(dir,{recursive:true});
const suite=process.env.GENESIS_SUITE||'states',stress=suite.startsWith('stress-'),duration=stress?40000:suite==='audit'?20000:10000,dpr=Number(process.env.GENESIS_DPR||2);
const cases=(suite==='audit'?['audit']:['single','double']).map(mode=>({mode,rasterStateMode:mode,anchorMode:'current',rasterRatio:1,fieldMode:'combined',naturalMode:'river',regionalPad:192}));
const result={engine,width,height,suite,dpr,duration,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-'+suite+'-grand-raster-states.json'),JSON.stringify(result,null,2)+'\n');
let browser=null; 
try{
 for(const speed of [8])for(const config of cases){const {mode,naturalMode,regionalPad,fieldMode,anchorMode,rasterRatio,rasterStateMode}=config;
  browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
  await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline&grand-camera-review=1&grand-journey-review=1');
  await page.locator('[data-act="genesisgrand"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#genesisplayer').selectOption('0');await page.locator('#genesisorigins').selectOption('frontier');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="genesisgrandstart"]').click();
  const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&!!d.atlasReadyId;},null,{timeout:120000});
  await page.waitForFunction(()=>document.querySelector('.app-shell')?.dataset.campaign==='main'&&document.querySelector('.app-shell')?.dataset.mapVersion==='3'&&document.querySelector('#modal')?.hidden,null,{timeout:120000});await ready();
  await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});await page.locator('#genesis-image-quality').selectOption(engine==='webkit'&&!stress?'balanced':'original');await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();await ready();
  // Benchmark auto-pause preference via normal UI when accessible; do not modify simulation or chart state.
  const before=await page.evaluate(()=>window.__atlasReview.globalTransition('campaign'));
  assert.ok(before.grand&&!before.sandbox&&before.mapVersion===3&&!before.full&&before.landscape.composition&&before.landscape.unified&&before.landscape.fullRaster);
  let attention=page.locator('button[data-act="tab"][data-value="attention"]:visible').first();
  if(!await attention.count()&&await page.locator('#approved-mobile-realm:visible').count()){await page.locator('#approved-mobile-realm:visible').click();attention=page.locator('button[data-act="tab"][data-value="attention"]:visible').first();}
  if(await attention.count()){
   await attention.click();
   for(const k of before.pause){const button=page.locator('#panel [data-act="pausekind"][data-value="'+k+'"]:visible');if(await button.count())await button.click();}
  }
  const close=page.locator('#panel [data-act="close"]:visible').first();if(await close.count())await close.click();
  await page.evaluate(()=>window.__atlasReview.composition('direct',true));await ready();
  const origin=await page.evaluate(async()=>{const r=window.__atlasReview,q=await r.globalTransition('campaign');return {x:q.capital.x,y:q.capital.y,zoom:12};});
  await page.evaluate(p=>window.__atlasReview.restoreCamera(p),origin);await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await ready();
  const row={speed,mode,config,initial:await page.evaluate(async()=>{const r=window.__atlasReview;return {campaign:await r.globalTransition('campaign'),meta:r.meta(),sim:await r.globalTransition('simulation')};})};result.rows.push(row);save();
  {
   row.prime=await page.evaluate(config=>window.__atlasReview.globalTransition('begin',{hybrid:true,overlays:true,live:true,lazyTexture:true,semanticTownCache:true,regionalHumanBake:true,coalesceFields:true,localPermissions:true,localTownPermissions:true,obstacleIndex:true,parcelMode:'resolved',yardMode:'cached',woodlandMode:'cached',naturalMode:config.naturalMode,regionalPad:config.regionalPad,fieldMode:config.fieldMode,anchorMode:config.anchorMode,rasterRatio:config.rasterRatio,rasterStateMode:config.rasterStateMode}),config);
   await page.waitForFunction(async()=>{const s=await window.__atlasReview.globalTransition();return s.exact&&s.hybrid?.grand&&s.hybrid?.armed&&s.hybrid.live&&s.cache?.ready;},null,{timeout:90000});save();
  }
  {
   row.pausedPan=await page.evaluate(async origin=>{
    const r=window.__atlasReview,raf=()=>new Promise(ok=>requestAnimationFrame(ok));
    const read=async()=>{const sim=await r.globalTransition('simulation'),s=await r.globalTransition();return {frame:sim.presentedCampaignFrame,bake:sim.regionalHumanBake,settlementError:sim.settlementError,regional:sim.regional?{requestId:sim.regional.requestId,sequence:sim.regional.sequence}:null,exact:s.exact,armed:!!s.hybrid?.armed,moving:!!s.hybrid?.moving,cache:!!s.cache,end:s.end,request:sim.request};};
    let initial=null,trace=[],deadline=performance.now()+15000;
    r.restoreCamera(origin);
    while(performance.now()<deadline){await raf();const q=await read();if(trace.length<60)trace.push(q);if(q.settlementError||!q.cache)break;if(q.exact&&q.armed&&!q.moving&&q.bake?.builds>0&&q.bake.bytes>0&&!q.bake.preview){initial=q;break;}}
    if(!initial)return {before:null,last:trace.at(-1)?.bake??null,reused:0,trace,reason:'No jointly ready architecture/terrain frame'};
    const before=initial.bake;let reused=0,last=before,prior=initial.frame,steps=[];
    for(let k=0;k<32;k++){
     const f=(k+1)/32;r.restoreCamera({x:origin.x+Math.sin(f*Math.PI*2)*.06,y:origin.y+Math.sin(f*Math.PI*2)*.04,zoom:origin.zoom*(1+.08*Math.sin(f*Math.PI))});
     let q=null;const until=performance.now()+5000;
     while(performance.now()<until){await raf();q=await read();if(q.settlementError||!q.cache||q.frame>prior)break;}
     steps.push(q);if(!q||q.frame<=prior||q.settlementError||!q.cache)break;
     prior=q.frame;if(q.bake?.preview)reused++;last=q.bake??last;
    }
    return {before,last,reused,trace,steps};
   },origin);save();
   assert.ok(row.pausedPan.before&&row.pausedPan.steps?.length===32&&row.pausedPan.reused>=20,'Paused motion did not reuse baked architecture on actual presented frames');
   assert.equal(row.pausedPan.last.epoch,row.pausedPan.before.epoch,'Camera changed mutation epoch');
   assert.equal(row.pausedPan.before.permissionMode,'local');assert.ok(row.pausedPan.before.permissionCells<row.pausedPan.before.totalPermissionCells,'Local raster scope did not reduce checked cells');assert.equal(row.pausedPan.before.townBank?.local,true,'Wrong town permission policy');assert.equal(row.pausedPan.before.parcelMode,'resolved','Wrong parcel policy');assert.ok(row.pausedPan.before.parcelBank,'Missing parcel bank');assert.equal(row.pausedPan.before.yardMode,'cached','Wrong yard policy');assert.ok(row.pausedPan.before.yardBank,'Missing yard bank');assert.equal(row.pausedPan.before.woodlandMode,'cached','Wrong woodland policy');assert.ok(row.pausedPan.before.woodlandBank,'Missing woodland bank');assert.equal(row.pausedPan.before.naturalMode,naturalMode,'Wrong natural mode');assert.equal(row.pausedPan.before.pad,regionalPad,'Wrong raster padding');assert.equal(row.pausedPan.before.fieldMode,fieldMode,'Wrong field policy');assert.equal(row.pausedPan.before.anchorMode,anchorMode);assert.equal(row.pausedPan.before.rasterRatio,rasterRatio);assert.equal(row.pausedPan.before.actualRasterRatio,1,'Prime must be full resolution');assert.equal(row.pausedPan.before.rasterStateMode,rasterStateMode);assert.equal(row.pausedPan.before.rasterStates.entries,rasterStateMode==='single'?0:1);
   assert.equal(row.pausedPan.last.builds,row.pausedPan.before.builds,'Camera triggered a regional rebake');
   await page.evaluate(p=>window.__atlasReview.restoreCamera(p),origin);await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await ready();
   await page.waitForFunction(async()=>{const s=await window.__atlasReview.globalTransition();return s.exact&&s.hybrid?.armed&&!s.hybrid.moving;},null,{timeout:90000});
  }
  await page.locator('#hud .speed button[data-value="'+speed+'"]:visible').click();
  row.run=await page.evaluate(async({speed,mode,origin,duration,stress})=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),check=(v,m)=>{if(!v)throw Error(m);};
   const stat=a=>{const s=a.slice().sort((x,y)=>x-y),p=q=>s[Math.ceil(q*s.length)-1]??null;return {n:s.length,p50:p(.5),p95:p(.95),max:s.at(-1)??null};};
   const initial=await r.globalTransition('simulation');check(initial.speed===speed,'Actual campaign speed not set');
   let prev=await raf(),begin=prev,prevMap=prev,lastExact=initial.frame,lastPreview=null,lastRoot=null,lastChart=initial.chartRevision,inputs=0,advanced=0,regional=0,coarse=0,original=0,cacheLost=null,interruption=null;
   const rafGaps=[],mapGaps=[],timings=[],profiles=[],chartEvents=[],humanPhases=[],townReports=[],bakeReports=[],longFrames=[];let lastTiming=null;
   while(prev-begin<duration&&inputs<Math.ceil(duration/8)){
    const f=Math.min(1,(prev-begin)/duration),desired=origin.zoom*(1+(stress?.65:.35)*(1-Math.abs(2*f-1)));
    r.restoreCamera({x:origin.x+Math.sin(f*Math.PI*8)*(stress?.45:.10),y:origin.y+Math.sin(f*Math.PI*4)*(stress?.28:.06),zoom:desired});inputs++;
    const now=await raf(),sim=await r.globalTransition('simulation'),s=await r.globalTransition();const gap=now-prev;rafGaps.push(gap);prev=now;if(gap>=100)longFrames.push({gap,at:now-begin,day:sim.day,profile:sim.profile??null,timing:sim.frameTiming??null,bake:sim.regionalHumanBake?{builds:sim.regionalHumanBake.builds,permissionRebuilds:sim.regionalHumanBake.permissionRebuilds,structuralRebuilds:sim.regionalHumanBake.structuralRebuilds,coverageDrops:sim.regionalHumanBake.coverageDrops}:null});
    if(sim.chartRevision!==lastChart){chartEvents.push({from:lastChart,to:sim.chartRevision,at:now-begin,day:sim.day});lastChart=sim.chartRevision;}
    if(!s.cache&&cacheLost===null)cacheLost={at:now-begin,end:s.end,chartRevision:sim.chartRevision};
    const q=sim.regional,req=JSON.parse(c.dataset.atlasRequest||'null');let frame=false;
    if(q){check(s.cache?.ready&&!s.exact&&s.readyId===''&&!q.full&&q.requestId===sim.request&&q.knowledge===req?.knowledge,'Stale restricted campaign preview');const key=q.requestId+':'+q.sequence;if(key!==lastPreview){regional++;lastPreview=key;frame=true;}}
    else if(s.frame){check(s.cache?.ready&&!s.exact&&!s.frame.full&&s.frame.requestId===sim.request,'Stale restricted global frame');if(s.frame.sequence!==lastRoot){coarse++;lastRoot=s.frame.sequence;frame=true;}}
    else if(sim.frame!==lastExact){original++;frame=true;}
    lastExact=sim.frame;
    if(frame){advanced++;mapGaps.push(now-prevMap);prevMap=now;if(sim.profile)profiles.push(sim.profile);if(sim.humanPhases)humanPhases.push(sim.humanPhases);if(sim.townCache)townReports.push(sim.townCache);if(sim.regionalHumanBake)bakeReports.push(sim.regionalHumanBake);check(!c.dataset.settlementError,'Settlement rendering failed: '+c.dataset.settlementError);}
    if(sim.frameTiming&&sim.frameTiming.at!==lastTiming){timings.push(sim.frameTiming);lastTiming=sim.frameTiming.at;}
    if(sim.speed!==speed){interruption=await r.globalTransition('campaign');break;}
   }
   const end=await r.globalTransition('simulation'),elapsed=prev-begin;
   check(advanced>0,'Campaign map did not update');check(end.day>initial.day||!!interruption,'No real game days elapsed');
   if(!cacheLost&&!interruption)check(regional>0,'Hybrid campaign preview never exercised');if(!cacheLost&&!interruption)check(bakeReports.some(q=>q.preview&&q.hits>0&&q.bytes<=24*1024*1024),'Regional architecture raster not exercised');check(bakeReports.every(q=>!q.preview||!q.pending||q.pending.kind==='fields'),'Unsafe deferred mutation');check(bakeReports.every(q=>q.maxDeferredAge<=755),'Field preview stale beyond 750ms budget');
   return {initialDay:initial.day,endDay:end.day,days:end.day-initial.day,elapsed,daysPerSecond:(end.day-initial.day)*1000/elapsed,inputs,advanced,regional,coarse,original,rafFps:inputs*1000/elapsed,mapFps:advanced*1000/elapsed,raf:stat(rafGaps),map:stat(mapGaps),over100:rafGaps.filter(v=>v>=100).length,longFrames,chartEvents,cacheLost,interruption,regionalHumanBake:{frames:bakeReports.length,previewFrames:bakeReports.filter(q=>q.preview).length,first:bakeReports[0]??null,last:bakeReports.at(-1)??null,peakBytes:Math.max(0,...bakeReports.map(q=>q.bytes)),deferredPreviewFrames:bakeReports.filter(q=>q.preview&&q.pending?.kind==='fields').length,peakDirtyCells:Math.max(0,...bakeReports.map(q=>q.pending?.cells.length??0)),peakDirtyTiles:Math.max(0,...bakeReports.map(q=>q.pending?.tiles.length??0))},townCache:{frames:townReports.length,hits:townReports.reduce((n,q)=>n+q.hits,0),misses:townReports.reduce((n,q)=>n+q.misses,0),scopeMs:stat(townReports.map(q=>q.scopeMs)),bank:townReports.filter(q=>q.bank).at(-1)?.bank??null},humanPhase:Object.fromEntries(['layoutMs','groundMs','drawMs','searchMs','lookupMs','blendMs','towns','buildings','trees','fields'].map(k=>[k,stat(humanPhases.map(p=>p[k]).filter(Number.isFinite))])),phase:Object.fromEntries(['textureMs','terrainTotalMs','architectureMs','frontierMs','visibleAndNaturalOverlaysMs','worldOverlaysMs','labelsAndMarkersMs','mapMs'].map(k=>[k,stat(profiles.map(p=>p[k]).filter(Number.isFinite))])),framePhase:Object.fromEntries(['simulationMs','uiMs','mapMs'].map(k=>[k,{all:stat(timings.map(t=>t[k])),active:stat(timings.filter(t=>k==='simulationMs'?t.days>0:t[k]>0).map(t=>t[k])),sum:timings.reduce((n,t)=>n+t[k],0)}])),debt:{final:end.frameTiming?.debt??null,clamped:timings.reduce((n,t)=>n+(t.clampedDebt??0),0)},final:await r.globalTransition()};
  },{speed,mode,origin,duration,stress});save();
  const last=row.run.regionalHumanBake.last;assert.ok(last,'Missing raster receipt');assert.ok(last.rasterStates.peakBytes<=24*1024*1024,'Retained raster budget exceeded');assert.equal(last.rasterStates.auditChanged,0);if(rasterStateMode==='audit'&&last.rasterStates.hits>0)assert.ok(last.rasterStates.auditCount>0,'No independent pixel audit');
  await page.locator('#hud .speed button[data-value="0"]:visible').click();await page.evaluate(p=>window.__atlasReview.restoreCamera(p),origin);
  await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await ready();
  await page.waitForFunction(()=>{const v=JSON.parse(document.querySelector('#atlas').dataset.landscapeReveal||'null');return !v||v.pending===0;},null,{timeout:90000});
  await page.waitForFunction(async()=>{const q=await window.__atlasReview.globalTransition(),sim=await window.__atlasReview.globalTransition('simulation');return q.exact&&!q.frame&&!q.hybrid?.moving&&!sim.regionalHumanBake?.preview&&!sim.settlementError;},null,{timeout:90000});
  row.settled=await page.evaluate(async()=>{const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(ok)),q=await r.globalTransition('campaign'),s=await r.globalTransition(),a=r.projectedPanSample();if(q.speed!==0||q.full||!s.exact||s.frame||!a.exact||!a.receipt)throw Error('No exact restricted campaign restoration');const frame=Number(c.dataset.atlasFrame);await r.globalTransition('end');for(let i=0;i<600;i++){await raf();const z=await r.globalTransition();if(Number(c.dataset.atlasFrame)>frame&&z.exact&&!z.frame){const b=r.projectedPanSample(),after=await r.globalTransition('campaign');if(q.day!==after.day||a.width!==b.width||a.height!==b.height)throw Error('Paused campaign changed during comparison');const compare=(u,v)=>{if(!u||!v||u.length!==v.length)return null;let changed=0,max=0,sum=0,bounds=[b.width,b.height,-1,-1];for(let k=0;k<u.length;k+=4){let d=0;for(let j=0;j<4;j++){const n=Math.abs(u[k+j]-v[k+j]);d=Math.max(d,n);sum+=n;}if(d){changed++;const x=(k/4)%b.width,y=Math.floor(k/4/b.width);bounds=[Math.min(bounds[0],x),Math.min(bounds[1],y),Math.max(bounds[2],x),Math.max(bounds[3],y)];}max=Math.max(max,d);}return {pixels:b.width*b.height,changed,max,meanAbsolute:sum/u.length,bounds:changed?bounds:null};};return {day:q.day,receipt:b.receipt,roundtrip:b.roundtrip,originalCompare:compare(a.final,b.final),terrainCompare:compare(a.terrain,b.terrain),overlayCompare:compare(a.overlay,b.overlay),beforeReceipt:a.receipt,campaign:after,point:b.point};}}throw Error('Exact original control frame timeout');});save();assert.equal(row.settled.originalCompare.changed,0,'Regional architecture raster altered settled approved image');assert.equal(row.settled.terrainCompare.changed,0);assert.equal(row.settled.overlayCompare.changed,0);
  // Verify real pointer picking at the capital, no forced click and no synthetic device.
  const pt=await page.evaluate(()=>{const m=window.__atlasReview.meta(),c=document.querySelector('#atlas'),r=c.getBoundingClientRect();return {x:r.left+m.capital.screen[0],y:r.top+m.capital.screen[1],cell:m.capital.cell};});
  const hit=await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id=== 'atlas',pt);
  if(hit){await page.mouse.click(pt.x,pt.y);await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(ok)));const q=await page.evaluate(()=>window.__atlasReview.globalTransition('campaign'));row.pick={hit,selection:q.selection,capital:q.capital,passed:q.selection?.kind==='city'&&q.selection.id===q.capital.id};assert.ok(row.pick.passed,'Capital native pick did not select city');}
  else row.pick={hit:false,reason:'Capital occluded by actual UI',point:pt};
  await page.screenshot({path:join(dir,engine+'-'+speed+'-'+mode+'-campaign.png')});save();await context.close();await browser.close();browser=null;
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{if(browser)await browser.close();}
