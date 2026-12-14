// Actual paused Atlas hybrid route: local motion + distant roots + exact handoff.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
const dir=join(root,'genesis-stage-k');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-hybrid.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{}); 
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});await ready();
 await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});await page.locator('#genesis-image-quality').selectOption(engine==='webkit'?'balanced':'original');await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();await ready();
 await page.evaluate(()=>window.__atlasReview.composition('direct',true));await ready();
 for(const full of [true,false]){
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  const row={full,initial:await page.evaluate(()=>window.__atlasReview.meta())};result.rows.push(row);save();
  row.run=await page.evaluate(async full=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera,world=JSON.parse(c.dataset.atlasWorldBounds);
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(a))),b=>b.toString(16).padStart(2,'0')).join('');
   const poseEqual=(a,b)=>a.x===b.x&&a.y===b.y&&a.zoom===b.zoom;
   const wait=async(test,label)=>{const start=performance.now();while(performance.now()-start<90000){await raf();const s=await r.globalTransition();if(test(s))return {s,ms:performance.now()-start};}throw Error(label+' timed out '+JSON.stringify(await r.globalTransition()));};
   const exact=p=>wait(s=>s.exact&&!s.frame&&poseEqual(s.camera,p),'Exact handoff');
   const armed=()=>wait(s=>s.cache?.ready&&s.hybrid?.armed&&!s.hybrid.moving&&s.exact,'Regional arm');
   const restore=async()=>{r.restoreCamera(origin);await exact(origin);};
   const stats=a=>{const s=a.slice().sort((x,y)=>x-y),p=q=>s[Math.ceil(q*s.length)-1]??null;return {n:s.length,p50:p(.5),p95:p(.95),max:s.at(-1)??null};};
   const originalHash=await hash(r.projectedPanSample().final),segments=[];
   const measure=async(mode,route)=>{
    await restore();if(mode==='hybrid')await armed();await raf();await raf();
    let prev=await raf(),start=prev,advanced=0,preview=0,coarse=0,lastExact=Number(c.dataset.atlasFrame),lastPreview=null;
    const gaps=[];
    for(let i=0;i<60;i++){
     if(route==='pan')r.motion(Math.floor(i/5)%2===0?1.6:-1.6,Math.floor(i/10)%2===0?.8:-.8,1);
     else {const desired=origin.zoom*(1+.5*Math.min(1,(i+1)/24,(60-i)/24)),current=r.cameraPresentation().camera.zoom;r.motion(0,0,desired/current);}
     const now=await raf(),s=await r.globalTransition(),p=r.projectedPan();gaps.push(now-prev);prev=now;
     if(s.frame){coarse++;check(!s.exact&&s.readyId==='','Coarse frame certified');}
     if(p.frame){check(mode==='hybrid'&&!s.exact&&s.readyId===''&&p.frame.full===full&&p.frame.requestId===s.requestId,'Regional preview scope/receipt mismatch');if(p.frame.sequence!==lastPreview){preview++;advanced++;lastPreview=p.frame.sequence;}}
     else {const n=Number(c.dataset.atlasFrame);if(n!==lastExact){advanced++;lastExact=n;}}
    }
    const elapsed=prev-start,endPose=r.cameraPresentation().camera,settle=await exact(endPose);
    if(mode==='hybrid')check(preview>=48&&coarse===0,'Hybrid did not exercise continuous regional preview');
    segments.push({mode,route,frames:60,advanced,preview,coarse,fps:60000/elapsed,raf:stats(gaps),over100:gaps.filter(g=>g>=100).length,settleMs:settle.ms,hybrid:settle.s.hybrid});
    await restore();check(await hash(r.projectedPanSample().final)===originalHash,'Original capital exact image changed');
   };
   for(const route of ['pan','zoom'])await measure('reference',route);
   const prime=await r.globalTransition('begin',{hybrid:true});check(prime.ready&&prime.full===full,'Global roots not ready');await armed();
   for(const route of ['pan','zoom'])await measure('hybrid',route);
   const remote={x:origin.x<world[2]/2?world[2]*.82:world[2]*.18,y:origin.y<world[3]/2?world[3]*.82:world[3]*.18,zoom:origin.zoom};
   const visits=[];
   for(const pose of [remote,origin]){
    const at=performance.now();r.restoreCamera(pose);let firstRoot=null,rootFrames=0,lastSeq=0,settleMs=null;
    const w=await wait(s=>{if(s.frame){check(s.cache?.ready&&!s.exact&&s.readyId===''&&s.frame.full===full&&s.frame.requestId===s.requestId,'Global frame invalid');if(firstRoot===null)firstRoot=performance.now()-at;if(s.frame.sequence!==lastSeq){rootFrames++;lastSeq=s.frame.sequence;}}if(s.exact&&!s.frame&&poseEqual(s.camera,pose)){settleMs=performance.now()-at;return true;}return false;},'Distant exact region');
    const sample=r.projectedPanSample(),digest=await hash(sample.final);if(pose===origin)check(digest===originalHash,'Capital restoration failed');
    visits.push({pose,rootFrames,firstRoot,settleMs,hash:digest,cache:w.s.cache});check(w.s.cache?.ready,'Root cache discarded');
   }
   check(visits[0].rootFrames>0,'Cold global transition not exercised');
   const final=await armed();check(final.s.hybrid.arms>=2&&final.s.hybrid.exactHandoffs>=2,'Automatic regional rearm/handoff not exercised');
   return {prime,segments,visits,final:final.s,originalHash};
  },full);save();
  const next=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full:!full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},next.intent,{timeout:90000});
  const after=await page.evaluate(()=>window.__atlasReview.globalTransition());assert.equal(after.cache,null);assert.equal(after.hybrid,null);assert.equal(after.frame,null);assert.ok(after.exact);row.scopeInvalidation=true;save();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
