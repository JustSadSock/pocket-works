// Actual global transition with scoped coarse political overlays.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
const dir=join(root,'genesis-stage-l');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-coarse-overlay.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
 await ready();
 await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});await page.locator('#genesis-image-quality').selectOption(engine==='webkit'?'balanced':'original');await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();await ready();
 await page.evaluate(()=>window.__atlasReview.composition('direct',true));await ready();
 for(const full of [true,false]){
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  const row={full,initial:await page.evaluate(()=>window.__atlasReview.meta())};result.rows.push(row);save();
  const run=await page.evaluate(async full=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera,world=JSON.parse(c.dataset.atlasWorldBounds);
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(a))),b=>b.toString(16).padStart(2,'0')).join('');
   const exact=async()=>{const start=performance.now();while(performance.now()-start<90000){await raf();const s=await r.globalTransition();if(s.exact&&!s.frame)return s;}throw Error('Original region did not settle');};
   const base=r.projectedPanSample(),originalHash=await hash(base.final),prime=await r.globalTransition('begin',{overlays:true,hybrid:true});await exact();
   check(prime.ready&&prime.built===prime.roots&&prime.full===full,'Root prime failed');
   const primed=r.projectedPanSample();check(await hash(primed.final)===originalHash,'Prime disturbed live map');
   const targets=await r.globalTransition('targets'),allowed=new Set(targets.map(t=>t.cell)),bounds=r.meta().bounds,far=targets.filter(t=>t.x<bounds[0]-8||t.x>bounds[2]+8||t.y<bounds[1]-8||t.y>bounds[3]+8).sort((a,b)=>Math.hypot(b.x-origin.x,b.y-origin.y)-Math.hypot(a.x-origin.x,a.y-origin.y))[0];if(full)check(!!far,'No distant city fixture');const remote=far?{x:far.x,y:far.y,zoom:origin.zoom}:{x:origin.x<world[2]/2?world[2]*.82:world[2]*.18,y:origin.y<world[3]/2?world[3]*.82:world[3]*.18,zoom:origin.zoom};
   const route=[];
   for(const pose of [remote,origin,remote,origin]){
    const start=performance.now();r.restoreCamera(pose);let frames=0,rootFrames=0,firstRoot=null,lastSeq=0,png=null,overlay=null,previous=start;const gaps=[];
    while(performance.now()-start<90000){
     const now=await raf(),s=await r.globalTransition();frames++;gaps.push(now-previous);previous=now;
     if(s.frame){check(s.cache?.ready&&s.frame.full===full&&s.readyId===''&&!s.exact,'Root published exact receipt or stale scope');check(s.frame.requestId===s.requestId,'Stale root frame');check(!c.dataset.atlasHuman,'Stale architecture during coarse transition');const o=s.frame.overlay;check(o&&o.detailedArchitecture===false&&o.frontier&&o.projection.bytes<=4*1024*1024,'Coarse overlay not composed');check(o.cities.every(t=>allowed.has(t.cell)&&Number.isFinite(t.x)&&Number.isFinite(t.y)),'Uncharted city or invalid projection');if(pose===remote&&far)check(o.cities.some(t=>t.cell===far.cell),'Distant city not drawn');if(s.frame.sequence!==lastSeq){lastSeq=s.frame.sequence;rootFrames++;}if(firstRoot===null){firstRoot=performance.now()-start;const terrain=document.querySelector('#atlas-terrain-surface');check(terrain&&getComputedStyle(terrain).display!=='none','Root layer hidden');overlay=o;const scratch=document.createElement('canvas');scratch.width=c.width;scratch.height=c.height;const ctx=scratch.getContext('2d');ctx.drawImage(terrain,0,0,scratch.width,scratch.height);ctx.drawImage(c,0,0);png=scratch.toDataURL('image/png').split(',')[1];const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let ink=0;for(let k=3;k<data.length;k+=4)if(data[k])ink++;overlay={...overlay,ink};if(o.cities.length)check(ink>0,'City marker layer empty');}}
     if(s.exact&&s.camera.x===pose.x&&s.camera.y===pose.y&&s.camera.zoom===pose.zoom&&!s.frame){
      const sample=r.projectedPanSample();check(sample.exact&&sample.receipt,'Missing settled original');route.push({pose,frames,rootFrames,firstRoot,settleMs:performance.now()-start,maxGap:Math.max(...gaps),hash:await hash(sample.final),roundtrip:sample.roundtrip,receipt:sample.receipt,png,overlay,cache:s.cache});break;
     }
    }
    check(route.length>0&&route.at(-1).pose===pose,'Cold region timed out');
   }
   check(route[0].rootFrames>0,'No global root frame exercised on cold jump');check(route.every(v=>v.cache?.ready),'Root cache unexpectedly discarded');check(route[1].hash===originalHash&&route[3].hash===originalHash,'Original capital restoration mismatch');check(route[0].hash===route[2].hash,'Remote revisit changed exact raster');
   const end=await r.globalTransition();return {prime,originalHash,route,end,target:far??null,authorizedCities:targets.length};
  },full);
  for(const [i,v] of run.route.entries())if(v.png){writeFileSync(join(dir,engine+'-'+(full?'full':'restricted')+'-transition-'+i+'.png'),Buffer.from(v.png,'base64'));delete v.png;}
  row.run=run;save();
  // Changing knowledge/intent must remove the previous cache, including full map roots.
  const next=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full:!full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},next.intent,{timeout:90000});
  const after=await page.evaluate(()=>window.__atlasReview.globalTransition());assert.equal(after.cache,null);assert.equal(after.frame,null);assert.ok(after.exact);row.scopeInvalidation=true;save();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
