// Integrated local-review pan experiment; actual Atlas overlays and masked sources.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
assert.ok(['chromium','webkit'].includes(engine));
const dir=join(root,'genesis-stage-c');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-pan-'+width+'x'+height+'.json'),JSON.stringify(result,null,2)+'\n');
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
  const row={full,initial:await page.evaluate(()=>({meta:window.__atlasReview.meta(),status:window.__atlasReview.projectedPan()})),admissions:[]};result.rows.push(row);save();
  assert.equal(row.initial.meta.full,full);assert.equal(row.initial.status.active,false);if(!full)assert.ok(row.initial.meta.stats.chartedFine);
  let core=null;
  for(const size of [256,128]){
   try{const p=await page.evaluate(core=>window.__atlasReview.projectedPan('begin',{core}),size);row.admissions.push({core:size,prime:p});core=size;break;}
   catch(e){row.admissions.push({core:size,error:String(e)});await ready();}
  }
  save();assert.ok(core,'Neither core size admitted; see source coverage refusals');
  await page.evaluate(()=>window.__atlasReview.projectedPan('end'));await ready();
  row.run=await page.evaluate(async core=>{
   const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera;
   const check=(ok,msg)=>{if(!ok)throw Error(msg);};
   const restore=async()=>{r.restoreCamera(origin);for(let n=0;n<600;n++){await raf();const st=r.projectedPan(),p=r.cameraPresentation().camera;if(st.exact&&p.x===origin.x&&p.y===origin.y&&p.zoom===origin.zoom)return;}throw Error('Exact restoration timed out');};
   const nextPreview=async()=>{for(let n=0;n<120;n++){await raf();const s=r.projectedPan();if(s.active&&s.frame&&!s.exact)return s;}throw Error('Preview never presented');};
   const delta=(a,b)=>{check(a.length===b.length,'Different pixel buffer sizes');let pixels=0,max=0,sum=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++){const k=Math.abs(a[i+j]-b[i+j]);d=Math.max(d,k);sum+=k;}if(d)pixels++;max=Math.max(max,d);}return {pixels:a.length/4,different:pixels,max,meanAbsolute:sum/a.length};};
   const describe=s=>({camera:s.camera,point:s.point,picked:s.picked,capitalCell:s.capitalCell,roundtrip:s.roundtrip,full:s.full,known:s.known,human:s.human,exact:s.exact,frame:s.frame,width:s.width,height:s.height});
   const compare=(a,b)=>({reference:describe(a),preview:describe(b),terrain:delta(a.terrain,b.terrain),overlay:delta(a.overlay,b.overlay),final:delta(a.final,b.final),anchorError:Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1]),pickError:Math.hypot(a.picked[0]-b.picked[0],a.picked[1]-b.picked[1])});
   await restore();const base=r.projectedPanSample();check(base.exact,'Missing original receipt');
   const prime=r.projectedPan('begin',{core});await nextPreview();const tiled=r.projectedPanSample(),fidelity=compare(base,tiled);
   check(!tiled.exact&&tiled.readyId===''&&tiled.receipt===null,'Preview published exact receipt');
   check(fidelity.anchorError<1e-7&&fidelity.pickError<1e-7,'Overlay projection / picking moved');
   r.projectedPan('end');await restore();const restored=r.projectedPanSample(),restoration=compare(base,restored);
   check(restored.exact&&restoration.terrain.different===0,'Original terrain not restored pixel exactly');
   const segments=[];
   for(const mode of ['reference','preview','preview','reference']){
    await restore();const prep=mode==='preview'?r.projectedPan('begin',{core}):null;if(prep)await nextPreview();await raf();await raf();
    let prev=await raf(),start=prev,seq=mode==='preview'?r.projectedPan().frame.sequence:Number(c.dataset.atlasFrame),advanced=0;const gaps=[];
    for(let i=0;i<60;i++){
     r.motion(Math.floor(i/5)%2===0?1.6:-1.6,Math.floor(i/10)%2===0?.8:-.8,1);
     const now=await raf(),st=r.projectedPan();gaps.push(now-prev);prev=now;
     if(mode==='preview'){check(st.active&&st.frame&&!st.exact,'Unexpected preview fallback or exact receipt');if(st.frame.sequence>seq)advanced++;seq=st.frame.sequence;}
     else{const n=Number(c.dataset.atlasFrame);if(n>seq)advanced++;seq=n;}
    }
    const elapsed=prev-start,sorted=gaps.slice().sort((a,b)=>a-b),p=q=>sorted[Math.ceil(q*sorted.length)-1];
    segments.push({mode,prep,frames:gaps.length,advanced,fps:60000/elapsed,p50:p(.5),p95:p(.95),p99:p(.99),max:sorted.at(-1),over100:gaps.filter(x=>x>=100).length,gaps});
    if(prep)r.projectedPan('end');await restore();
   }
   // A changed scale is not admitted by the fixed-scale experiment.
   r.projectedPan('begin',{core});await nextPreview();r.motion(0,0,1.025);for(let i=0;i<8;i++)await raf();
   const zoomFallback=r.projectedPan();check(!zoomFallback.active&&!zoomFallback.frame,'Zoom did not invalidate preview');await restore();
   return {prime,fidelity,restoration,segments,zoomFallback:{active:zoomFallback.active,end:zoomFallback.end,exact:zoomFallback.exact}};
  },core);save();
  // Full-map preview must be destroyed before switching into restricted mode.
  if(full){await page.evaluate(core=>window.__atlasReview.projectedPan('begin',{core}),core);await page.waitForFunction(()=>!!document.querySelector('#atlas').dataset.atlasProjectedPan);}
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
