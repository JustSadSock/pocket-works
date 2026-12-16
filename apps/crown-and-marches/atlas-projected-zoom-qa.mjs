// Stage D: compare actual composed pan/zoom frames, profile overlays independently,
// and verify bounded progressive refinement and exact restoration. Local QA only.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
assert.ok(['chromium','webkit'].includes(engine));
const dir=join(root,'genesis-stage-d');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-zoom-'+width+'x'+height+'.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');
 await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
 await ready();await page.evaluate(()=>window.__atlasReview.composition('direct',true));await ready();
 for(const full of [true,false]){
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  const row={full,initial:await page.evaluate(()=>window.__atlasReview.meta())};result.rows.push(row);save();
  assert.equal(row.initial.full,full);if(!full)assert.ok(row.initial.stats.chartedFine);
  row.run=await page.evaluate(async()=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera;
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const wait=async(test,label,max=600)=>{for(let n=0;n<max;n++){await raf();const s=r.projectedPan();if(test(s))return s;}throw Error(label+' timed out');};
   const restore=async(p=origin)=>{r.projectedPan('end');r.restoreCamera(p);await wait(st=>st.exact&&r.cameraPresentation().camera.x===p.x&&r.cameraPresentation().camera.y===p.y&&r.cameraPresentation().camera.zoom===p.zoom,'Exact restoration');};
   const nextPreview=()=>wait(st=>st.active&&st.frame&&!st.exact,'Preview admission');
   const startPreview=async()=>{const prep=r.projectedPan('begin',{core:256,zoom:true});await nextPreview();return prep;};
   const profileKeys=['layoutMs','textureMs','terrainGpuSubmitMs','terrainTotalMs','frontierMs','visibleAndNaturalOverlaysMs','architectureMs','worldOverlaysMs','labelsAndMarkersMs','mapMs','uiLastMs'];
   const stat=a=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y),p=q=>s.length?s[Math.ceil(q*s.length)-1]:null;return {n:s.length,p50:p(.5),p95:p(.95),p99:p(.99),max:s.at(-1)??null};};
   const metrics=(gaps,profiles)=>Object.fromEntries(profileKeys.map(k=>[k,stat(profiles.map(p=>p?.[k]))]));
   const delta=(a,b)=>{check(a.length===b.length,'Pixel dimensions changed');let different=0,max=0,sum=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++){const q=Math.abs(a[i+j]-b[i+j]);d=Math.max(d,q);sum+=q;}if(d)different++;max=Math.max(max,d);}return {pixels:a.length/4,different,max,meanAbsolute:sum/a.length};};
   const compare=(a,b)=>({terrain:delta(a.terrain,b.terrain),overlay:delta(a.overlay,b.overlay),final:delta(a.final,b.final),anchorError:Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1]),pickError:Math.hypot(a.picked[0]-b.picked[0],a.picked[1]-b.picked[1]),referenceRoundtrip:a.roundtrip,previewRoundtrip:b.roundtrip});
   await restore();const original=r.projectedPanSample();
   const prep=await startPreview(),initial=r.projectedPanSample(),initialDiff=compare(original,initial);
   check(!initial.exact&&initial.readyId===''&&initial.receipt===null,'Preview published exact receipt');
   check(initialDiff.anchorError<1e-7&&initialDiff.pickError<1e-7,'Original-scale geometry drift');
   await restore();
   const segments=[];
   for(const route of ['pan','zoom'])for(const mode of ['reference','preview','preview','reference']){
    await restore();const prime=mode==='preview'?await startPreview():null;await raf();await raf();
    let prev=await raf(),start=prev,seq=prime?r.projectedPan().frame.sequence:Number(c.dataset.atlasFrame),advanced=0,unchanged=0;
    const gaps=[],profiles=[],refinement=[];
    for(let i=0;i<72;i++){
     if(route==='pan')r.motion(Math.floor(i/5)%2===0?1.6:-1.6,Math.floor(i/10)%2===0?.8:-.8,1);
     else {const desired=origin.zoom*(1+.55*Math.min(1,i/24,(71-i)/24)),current=r.cameraPresentation().camera.zoom;r.motion(0,0,desired/current);}
     const now=await raf(),s=r.projectedPan();gaps.push(now-prev);prev=now;
     if(prime){
      check(s.active&&s.frame&&!s.exact,'Unexpected preview fallback or exact receipt');
      if(s.frame.sequence>seq){advanced++;profiles.push(s.profile);seq=s.frame.sequence;}else unchanged++;
      const f=s.frame.refinement;if(f){check(f.report.baseReady&&f.report.bytes<=f.report.budget&&!f.report.failures.length,'Refinement invariant failed');refinement.push({target:f.target,refined:f.refined,total:f.total,pending:!!f.report.pending,bytes:f.report.bytes,job:f.job?.submitMs??null});}
     }else{const n=Number(c.dataset.atlasFrame);if(n>seq){advanced++;profiles.push(s.profile);seq=n;}else unchanged++;}
    }
    const elapsed=prev-start;segments.push({route,mode,prime,frames:gaps.length,advanced,unchanged,fps:gaps.length*1000/elapsed,raf:stat(gaps),over100:gaps.filter(x=>x>=100).length,phase:metrics(gaps,profiles),cacheHits:profiles.filter(p=>p?.humanPoseCacheHit).length,refinement,gaps});
    await restore();
   }
   // Compare a refined zoom pose with an independently drawn original at that pose.
   await startPreview();r.motion(0,0,1.5);const refined=await wait(s=>s.active&&s.frame?.refinement?.target===1&&s.frame.refinement.refined===s.frame.refinement.total&&!s.frame.refinement.report.pending,'Complete fine coverage');
   const zoomPose=r.cameraPresentation().camera,zoomPreview=r.projectedPanSample();await restore(zoomPose);const zoomExact=r.projectedPanSample(),zoomDiff=compare(zoomExact,zoomPreview);
   check(zoomExact.exact&&!zoomPreview.exact,'Incorrect zoom receipt');
   await restore();const end=r.projectedPanSample(),restoration=compare(original,end);check(restoration.terrain.different===0&&restoration.final.different===0,'Exact restoration differs');
   await startPreview();r.motion(0,0,.95);const fallback=await wait(s=>!s.active&&s.exact,'Out-of-band fallback');await restore();
   return {prep,initialDiff,segments,refined:refined.frame.refinement,zoomDiff,restoration,fallback:{active:fallback.active,end:fallback.end,exact:fallback.exact}};
  });save();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
