// Matched real composition/DPR experiment, original source and live overlays.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json');
assert.ok(existsSync(fixture),'Original DEM required');
const engine=process.env.GENESIS_ENGINE||'chromium',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390);
assert.ok(['chromium','webkit'].includes(engine));
const dir=join(root,'genesis-stage-f');mkdirSync(dir,{recursive:true});
const result={engine,width,height,rows:[],pageErrors:[]},save=()=>writeFileSync(join(dir,engine+'-composition-'+width+'x'+height+'.json'),JSON.stringify(result,null,2)+'\n');
const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
try{
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>result.pageErrors.push(String(e.stack||e)));
 await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/?atlas-review=1&camera-research=baseline');
 await page.locator('[data-act="atlaslab"]').click();await page.locator('#atlasseed').fill('atlas-mountain-173');await page.locator('#atlasshape').selectOption('continents');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="atlasstart"]').click();
 const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId;},null,{timeout:90000});
 await ready();
 const setQuality=async image=>{
  await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});
  await page.locator('#genesis-image-quality').selectOption(image);await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();
  await page.waitForFunction(image=>{try{const q=window.__atlasReview.genesisQualityInfo();return q.preferences.image===image&&q.effective.image===image&&q.effective.land==='full'&&q.actualLandMicro===1;}catch{return false;}},image,{timeout:90000});
  await ready();
 };
 const cases=[['direct','original'],['copy','original'],['copy','balanced'],['direct','balanced']];
 for(const full of [true,false]){
  const scene=await page.evaluate(full=>window.__atlasReview.scene('capital',{zoom:12,full,tilt:true,surfaceScale:true,identity:true,human:true,urban:true,culture:'organic',keepCache:false}),full);
  await page.waitForFunction(i=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&Number(d.atlasIntent)===i;},scene.intent,{timeout:90000});
  for(const [composition,image] of [...cases,...cases.slice().reverse()]){
   await setQuality(image);await page.evaluate(composition=>window.__atlasReview.composition(composition,true),composition);await ready();
   const row={full,composition,image,initial:await page.evaluate(()=>({meta:window.__atlasReview.meta(),quality:window.__atlasReview.genesisQualityInfo()}))};result.rows.push(row);save();
   assert.equal(row.initial.meta.full,full);if(!full)assert.ok(row.initial.meta.stats.chartedFine);
   assert.equal(row.initial.quality.effective.dpr,image==='original'?1.5:1);
   assert.equal(row.initial.quality.actualLandMicro,1);
   row.run=await page.evaluate(async({composition})=>{
    const r=window.__atlasReview,c=document.querySelector('#atlas'),raf=()=>new Promise(ok=>requestAnimationFrame(()=>ok(performance.now()))),origin=r.cameraPresentation().camera;
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const wait=async(test,label,max=600)=>{for(let n=0;n<max;n++){await raf();const s=r.projectedPan();if(test(s))return s;}throw Error(label+' timed out');};
    const restore=async(p=origin)=>{r.projectedPan('end');r.restoreCamera(p);await wait(s=>s.exact&&r.cameraPresentation().camera.x===p.x&&r.cameraPresentation().camera.y===p.y&&r.cameraPresentation().camera.zoom===p.zoom,'Exact restore');};
    const start=async()=>{const prep=r.projectedPan('begin',{core:256,zoom:true,policy:'idle',prune:true});await wait(s=>s.active&&s.frame&&!s.exact&&s.frame.composition===composition,'Preview admission');return prep;};
    const fine=()=>wait(s=>s.active&&s.frame?.refinement?.target===1&&s.frame.refinement.refined===s.frame.refinement.total&&!s.frame.refinement.report.pending,'Fine coverage');
    const stat=a=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y),p=q=>s.length?s[Math.ceil(q*s.length)-1]:null;return {n:s.length,p50:p(.5),p95:p(.95),p99:p(.99),max:s.at(-1)??null};};
    const delta=(a,b)=>{check(a.length===b.length,'Different pixel buffers');let different=0,max=0,sum=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++){const q=Math.abs(a[i+j]-b[i+j]);d=Math.max(d,q);sum+=q;}if(d)different++;max=Math.max(max,d);}return {pixels:a.length/4,different,max,meanAbsolute:sum/a.length};};
    const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(a))),b=>b.toString(16).padStart(2,'0')).join('');
    const measure=async(mode,route)=>{
     let prev=await raf(),begin=prev,seq=mode==='preview'?r.projectedPan().frame.sequence:Number(c.dataset.atlasFrame),advanced=0;const gaps=[],profiles=[],coverage=[];
     for(let i=0;i<48;i++){
      if(route==='zoom'){const desired=origin.zoom*(1+.5*(i+1)/48),current=r.cameraPresentation().camera.zoom;r.motion(0,0,desired/current);}
      else r.motion(Math.floor(i/4)%2===0?1:-1,0,1);
      const now=await raf(),s=r.projectedPan();gaps.push(now-prev);prev=now;
      let n;if(mode==='preview'){check(s.active&&s.frame&&!s.exact&&s.frame.composition===composition,'Preview fallback');const f=s.frame.refinement;check(f.report.baseReady&&f.report.bytes<=f.report.budget&&!f.report.failures.length,'GPU invariant');coverage.push(f.refined/f.total);n=s.frame.sequence;}else n=Number(c.dataset.atlasFrame);
      if(n>seq){advanced++;seq=n;profiles.push(s.profile);}
     }
     const keys=['textureMs','terrainGpuSubmitMs','terrainTransferSubmitMs','terrainTotalMs','architectureMs','frontierMs','worldOverlaysMs','labelsAndMarkersMs','mapMs'];
     return {mode,route,advanced,frames:48,fps:48000/(prev-begin),raf:stat(gaps),over100:gaps.filter(x=>x>=100).length,coverage:coverage.length?coverage.reduce((a,b)=>a+b,0)/coverage.length:null,phase:Object.fromEntries(keys.map(k=>[k,stat(profiles.map(p=>p?.[k]))])),gaps};
    };
    await restore();const original=r.projectedPanSample();check(original.exact&&original.composition===composition,'Wrong original composition');
    const reference=await measure('reference','zoom');const referencePose=r.cameraPresentation().camera;await restore(referencePose);const zoomExact=r.projectedPanSample();
    const refPan=await measure('reference','pan');await restore();
    const prep=await start(),preview=await measure('preview','zoom'),settleAt=performance.now(),settled=await fine(),settleMs=performance.now()-settleAt,zoomPreview=r.projectedPanSample();
    check(zoomPreview.camera.x===zoomExact.camera.x&&zoomPreview.camera.y===zoomExact.camera.y&&zoomPreview.camera.zoom===zoomExact.camera.zoom,'Different zoom pose');
    check(!zoomPreview.exact&&zoomPreview.receipt===null&&zoomPreview.readyId==='','Preview published exact receipt');
    const comparison={terrain:delta(zoomExact.terrain,zoomPreview.terrain),final:delta(zoomExact.final,zoomPreview.final),anchorError:Math.hypot(zoomExact.point[0]-zoomPreview.point[0],zoomExact.point[1]-zoomPreview.point[1]),pickError:Math.hypot(zoomExact.picked[0]-zoomPreview.picked[0],zoomExact.picked[1]-zoomPreview.picked[1]),exactHash:await hash(zoomExact.final),previewHash:await hash(zoomPreview.final)};
    const finePan=await measure('preview','pan');await restore();const end=r.projectedPanSample(),restoration=delta(original.final,end.final);check(restoration.different===0,'Exact original not restored');
    return {prep,reference,refPan,preview,finePan,settleMs,resources:settled.frame.refinement.report,comparison,restoration,originalHash:await hash(original.final)};
   },{composition});save();
  }
 }
 result.complete=true;assert.equal(result.pageErrors.length,0);save();await context.close();
}catch(e){result.error=String(e.stack||e);save();throw e;}finally{await browser.close();}
