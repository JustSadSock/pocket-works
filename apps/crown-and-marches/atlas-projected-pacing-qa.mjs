// Real composed A/B experiments: defer new GPU work or eliminate fully covered parents.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
assert.ok(['chromium','webkit'].includes(engine));
const dir=join(root,'genesis-stage-e');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-pacing-'+width+'x'+height+'.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
 await ready();await page.evaluate(()=>window.__atlasReview.composition('direct',true));await ready();
 for(const full of [true,false]){
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  const row={full,initial:await page.evaluate(()=>window.__atlasReview.meta()),runs:[]};result.rows.push(row);save();
  assert.equal(row.initial.full,full);if(!full)assert.ok(row.initial.stats.chartedFine);
  const run=await page.evaluate(async()=>{
   const r=window.__atlasReview,raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera;
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const wait=async(test,label,max=600)=>{for(let n=0;n<max;n++){await raf();const s=r.projectedPan();if(test(s))return s;}throw Error(label+' timed out');};
   const restore=async()=>{r.projectedPan('end');r.restoreCamera(origin);await wait(s=>s.exact&&r.cameraPresentation().camera.x===origin.x&&r.cameraPresentation().camera.y===origin.y&&r.cameraPresentation().camera.zoom===origin.zoom,'Exact restore');};
   const start=async(policy,prune)=>{const prep=r.projectedPan('begin',{core:256,zoom:true,policy,prune});await wait(s=>s.active&&s.frame&&!s.exact,'Preview admission');return prep;};
   const fine=()=>wait(s=>s.active&&s.frame?.refinement?.target===1&&s.frame.refinement.refined===s.frame.refinement.total&&!s.frame.refinement.report.pending,'Fine coverage');
   const delta=(a,b)=>{check(a.length===b.length,'Pixel dimensions changed');let different=0,max=0,sum=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++){const q=Math.abs(a[i+j]-b[i+j]);d=Math.max(d,q);sum+=q;}if(d)different++;max=Math.max(max,d);}return {pixels:a.length/4,different,max,meanAbsolute:sum/a.length};};
   const stats=a=>{const s=a.slice().sort((x,y)=>x-y),p=q=>s.length?s[Math.ceil(q*s.length)-1]:null;return {n:s.length,p50:p(.5),p95:p(.95),p99:p(.99),max:s.at(-1)??null};};
   const options={control:['immediate',false],idle:['idle',false],pruned:['immediate',true]};
   await restore();const original=r.projectedPanSample(),runs=[];
   for(const variant of ['control','idle','pruned','pruned','idle','control']){
    await restore();const [policy,prune]=options[variant],prep=await start(policy,prune);
    await raf();await raf();let prev=await raf(),begin=prev,seq=r.projectedPan().frame.sequence,advanced=0,submits=0,changedSubmits=0,skipped=0;
    const gaps=[],cover=[],phases=[];
    for(let i=0;i<48;i++){
     const desired=origin.zoom*(1+.5*(i+1)/48),current=r.cameraPresentation().camera.zoom;r.motion(0,0,desired/current);
     const now=await raf(),s=r.projectedPan();gaps.push(now-prev);prev=now;
     check(s.active&&s.frame&&!s.exact,'Preview fallback during zoom');if(s.frame.sequence>seq){advanced++;seq=s.frame.sequence;const f=s.frame.refinement;check(f.report.baseReady&&f.report.bytes<=f.report.budget&&!f.report.failures.length,'GPU invariant');if(f.job){submits++;if(f.gate.changed)changedSubmits++;}skipped+=f.skippedParents;cover.push(f.refined/f.total);phases.push(s.profile);}
    }
    const elapsed=prev-begin,settleStart=performance.now(),settled=await fine(),settleMs=performance.now()-settleStart,sample=r.projectedPanSample();
    check(!sample.exact&&sample.receipt===null,'Preview published exact receipt');
    if(policy==='idle')check(changedSubmits===0,'Idle policy submitted on motion');
    // Fully refined pan at the same final scale measures pruning without build contention.
    const fineGaps=[];let fineAdvanced=0,fineSkipped=0;seq=settled.frame.sequence;prev=await raf();
    for(let i=0;i<48;i++){r.motion(Math.floor(i/4)%2===0?1:-1,0,1);const now=await raf(),s=r.projectedPan();fineGaps.push(now-prev);prev=now;check(s.active&&s.frame&&!s.exact,'Preview fallback during fine pan');if(s.frame.sequence>seq){fineAdvanced++;seq=s.frame.sequence;fineSkipped+=s.frame.refinement.skippedParents;}}
    runs.push({variant,prep,frames:48,advanced,fps:48000/elapsed,raf:stats(gaps),over100:gaps.filter(x=>x>=100).length,submits,changedSubmits,skipped,meanCoverage:cover.reduce((a,b)=>a+b,0)/Math.max(1,cover.length),settleMs,resources:settled.frame.refinement.report,finePan:{advanced:fineAdvanced,raf:stats(fineGaps),skipped:fineSkipped},phase:Object.fromEntries(['terrainTotalMs','architectureMs','frontierMs','mapMs'].map(k=>[k,stats(phases.map(p=>p?.[k]).filter(Number.isFinite))]))});
   }
   // Same independently refined camera pose: compare pruning vs unpruned pixels.
   await restore();await start('immediate',false);r.motion(0,0,1.5);await fine();const a=r.projectedPanSample();
   await restore();await start('immediate',true);r.motion(0,0,1.5);const pruned=await fine(),b=r.projectedPanSample();
   check(a.camera.x===b.camera.x&&a.camera.y===b.camera.y&&a.camera.zoom===b.camera.zoom,'Different comparison pose');
   const fidelity={terrain:delta(a.terrain,b.terrain),overlay:delta(a.overlay,b.overlay),final:delta(a.final,b.final),skippedParents:pruned.frame.refinement.skippedParents,anchorError:Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])};
   await restore();const end=r.projectedPanSample(),restoration=delta(original.final,end.final);check(restoration.different===0,'Exact original not restored');
   return {runs,fidelity,restoration,pruningPixelExact:fidelity.terrain.different===0&&fidelity.final.different===0};
  });Object.assign(row,run);save();
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
