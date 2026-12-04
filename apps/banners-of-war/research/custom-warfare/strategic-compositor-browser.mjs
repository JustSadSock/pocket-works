// Focused Chromium-only opaque static-surface blit probe.
// Uses the pinned Alder Reach art artifact and the ordinary battle input path.
// No camera/state injection; all viewport timing comes from CDP screencast frames.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {withPreview,saved,receipt,clickUnit,key} from './browser-helpers.mjs';

const PIN={id:15244108584,sha256:'0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04'};
const VIEWPORT={width:1440,height:900},DPR=1,INPUTS=240,INPUT_MS=4000;
const PLAN_HINT='Выберите знамя или приказ. Пустая карта — камера.';
const OUTPUT=resolve(process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/strategic-compositor');
const sha=b=>createHash('sha256').update(b).digest('hex');
async function hashFile(path){const h=createHash('sha256');for await(const chunk of createReadStream(path))h.update(chunk);return h.digest('hex')}
async function pinnedAssets(){
 const dir=process.env.PW_COMPOSITOR_ARTIFACT_DIR;
 assert(dir,'Workflow did not prepare the pinned compositor runtime artifact');
 assert(process.env.RUNNER_TEMP,'GitHub runner temp directory is unavailable');
 assert.equal(resolve(dir),resolve(process.env.RUNNER_TEMP,'banners-compositor-artifact'),'Prepared artifact must remain in the ephemeral runner temp directory');
 const manifest=JSON.parse(await readFile(join(dir,'verified-artifact.json'),'utf8'));
 assert.equal(manifest.schema,1,'Unsupported runtime artifact manifest schema');
 assert.deepEqual(manifest.artifact,{id:PIN.id,name:'banners-diorama-candidate',runId:46097554811,expired:false,expiresAt:manifest.artifact?.expiresAt,zipSha256:PIN.sha256},'Pinned artifact identity manifest mismatch');
 assert(Date.parse(manifest.artifact.expiresAt)>Date.now(),'Pinned artifact expired before browser qualification');
 const atlas=JSON.parse(await readFile(join(dir,'mixed-atlas.json'),'utf8'));
 const pages=Array.isArray(atlas.pages)?atlas.pages.map((_,i)=>String(i)):Object.keys(atlas.pages||{});
 assert(pages.length>0&&pages.every(id=>/^\d+$/.test(id)),'Prepared mixed atlas page index is invalid');
 const required=['mixed-atlas.json',...pages.map(id=>'page-'+id+'.png'),...['grass','sparse','road','stone'].map(k=>k+'.png'),...['tree1','tree2','tree3','bush'].flatMap(k=>[k+'.png',k+'.json'])];
 assert.deepEqual(Object.keys(manifest.files||{}).sort(),required.slice().sort(),'Prepared runtime resource list differs from the pinned loader requirements');
 let runtimeBytes=0;
 for(const name of required){
  const actual=await hashFile(join(dir,name));
  assert.equal(actual,manifest.files[name],'Prepared runtime resource SHA-256 mismatch: '+name);
  runtimeBytes+=(await readFile(join(dir,name))).length;
 }
 assert.equal(runtimeBytes,manifest.runtimeBytes,'Prepared runtime byte count does not match its manifest');
 console.log('Prepared Candidate Artifact verified: run='+manifest.artifact.runId+', id='+manifest.artifact.id+', name='+manifest.artifact.name+', ZIP SHA-256='+manifest.artifact.zipSha256+', runtimeFiles='+required.length+', runtimeBytes='+runtimeBytes+'.');
 return {dir,manifest};
}
function summary(values){
 const a=values.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return {count:0,p50:null,p95:null,max:null,mean:null};
 const q=p=>a[Math.min(a.length-1,Math.max(0,Math.ceil(p*a.length)-1))];
 return {count:a.length,p50:q(.5),p95:q(.95),max:a.at(-1),mean:a.reduce((n,x)=>n+x,0)/a.length};
}
async function settle(page,compositor=false){
 await page.waitForFunction(()=>{const r=window.integratedQA?.receipt();return r?.art&&r.immutable&&r.stats?.fieldStyle==='alder-relief'&&r.stats?.terrain?.backend==='relief-cache'&&r.stats?.terrain?.uncovered===0&&r.stats?.terrain?.miss===0&&r.stats?.terrain?.detailReady===true},{},{timeout:90000});
 if(compositor){
  try{
   await page.waitForFunction(()=>{const c=window.integratedQA?.compositorSample();return c?.ready===true||!!c?.failure||(c?.lastBuild?.detailReady===false&&c.staticBuildAttempts>=5)},{},{timeout:90000});
  }catch(error){
   const sample=await page.evaluate(()=>window.integratedQA?.compositorSample()??null),currentReceipt=await receipt(page);
   await writeFile(join(OUTPUT,'candidate-compositor-state.json'),JSON.stringify({sample,receipt:currentReceipt},null,2));
   throw new Error('Compositor readiness timed out; last state='+JSON.stringify(sample),{cause:error});
  }
  const sample=await page.evaluate(()=>window.integratedQA?.compositorSample()??null);
  if(!sample?.ready){
   const currentReceipt=await receipt(page);
   await writeFile(join(OUTPUT,'candidate-compositor-state.json'),JSON.stringify({sample,receipt:currentReceipt},null,2));
   throw new Error('Compositor rejected candidate: '+JSON.stringify(sample));
  }
 }
 return receipt(page);
}
async function tick(page){await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))}
async function anchor(page){
 const point=await page.evaluate(()=>{const m=document.getElementById('map'),b=m.getBoundingClientRect();for(const [fx,fy] of [[.5,.46],[.6,.44],[.4,.46],[.55,.57]]){const x=b.left+b.width*fx,y=b.top+b.height*fy;if(document.elementFromPoint(x,y)===m)return {x,y}}return null});
 assert(point,'No unobstructed map anchor');return point;
}
async function panTo(page,delta){
 if(Math.hypot(delta.x,delta.y)<.01)return;
 const at=await anchor(page);await page.mouse.move(at.x,at.y);await page.mouse.down();await page.mouse.move(at.x+delta.x,at.y+delta.y,{steps:5});await page.mouse.up();await tick(page);
}
async function settlePlanHint(page){
 // The first native Confirm click in Plan only prompts for confirmation.
 // Wait for the actual HUD timer to restore the ordinary persistent hint.
 await page.locator('#confirm').click();
 await page.waitForFunction(text=>document.getElementById('maphint').textContent===text,PLAN_HINT,{timeout:15000});
}
async function visiblePlanHint(page){
 const hint=page.locator('#maphint');
 const bounds=await hint.boundingBox();
 const text=await hint.textContent();
 assert(bounds&&bounds.width>0&&bounds.height>0&&await hint.isVisible(),'Native plan hint is not visible');
 assert.equal(text,PLAN_HINT,'Native plan hint is not in the matched state');
 return {text,bounds};
}
async function assertOpaqueMap(page){
 const alpha=await page.locator('#map').evaluate(canvas=>canvas.getContext('2d').getContextAttributes().alpha);
 assert.equal(alpha,false,'Main Canvas must use an opaque 2D context');
}
async function captureFive(page,label,out){
 await page.locator('#fit').click();const initial=await settle(page,label==='candidate'),base=initial.camera,positions=[[0,0],[48,22],[-48,22],[48,-22],[-48,-22]],images=[];
 let previous={x:0,y:0};
 for(let i=0;i<positions.length;i++){
  const [x,y]=positions[i];await panTo(page,{x:x-previous.x,y:y-previous.y});previous={x,y};
  const r=await settle(page,label==='candidate');assert.equal(r.camera.k,base.k,'Zoom changed during fixed-zoom probe');
  assert.equal(r.camera.dpr,DPR);assert.equal(r.camera.tactical,false);
  assert(Math.abs(r.camera.o.x-(base.o.x+x))<.1&&Math.abs(r.camera.o.y-(base.o.y+y))<.1,'Camera missed matched Pan position '+i);
  if(label==='candidate'){
   const c=await page.evaluate(()=>window.integratedQA.compositorSample());assert(c?.ready&&c.painterOrderVerified,'Compositor candidate left its qualified path');
   assert.equal(c.staticBuilds,1,'Static layer rebuilt during Pan');
   assert.equal(c.staticSurfaceAttached,false,'Static surface was attached to the DOM');
   assert.deepEqual([c.source.width,c.source.height],[VIEWPORT.width,VIEWPORT.height],'Blit did not cover the viewport');
   assert(Math.hypot(c.source.x-(c.overscanX-x),c.source.y-(c.overscanY-y))<.1,'Static source rectangle diverged from camera');
  }
  const hint=await visiblePlanHint(page);
  const file=resolve(out,label+'-position-'+(i+1)+'.png'),png=await page.screenshot({path:file,animations:'disabled'});
  images.push({file,png,hint,camera:r.camera,save:await saved(page),authority:await page.evaluate(()=>window.integratedQA.compositionFrame())});
 }
 return {base,images,final:await receipt(page),save:await saved(page),authority:await page.evaluate(()=>window.integratedQA.compositionFrame())};
}
async function comparePng(page,a,b){
 const sources=[a.toString('base64'),b.toString('base64')];
 return page.evaluate(async sources=>{
  const images=await Promise.all(sources.map(src=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=fail;im.src='data:image/png;base64,'+src})));
  const [a,b]=images;if(a.width!==b.width||a.height!==b.height)throw Error('Screenshot dimensions differ');
  const c=document.createElement('canvas');c.width=a.width;c.height=a.height;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(a,0,0);const x=g.getImageData(0,0,c.width,c.height).data;g.clearRect(0,0,c.width,c.height);g.drawImage(b,0,0);const y=g.getImageData(0,0,c.width,c.height).data;
  let changed=0,max=0,sum=0;for(let i=0;i<x.length;i+=4){let d=0;for(let k=0;k<3;k++){const q=Math.abs(x[i+k]-y[i+k]);d=Math.max(d,q);sum+=q}if(d>12)changed++;max=Math.max(max,d)}
  return {width:c.width,height:c.height,changedFraction:changed/(c.width*c.height),changedPixels:changed,maxChannelDelta:max,meanAbsoluteChannelError:sum/(c.width*c.height*3),threshold:12,scope:'full browser viewport PNG'};
 },sources);
}
async function measureViewportPan(page,label){
 await page.locator('#fit').click();const before=await settle(page,label==='candidate'),startCamera=before.camera,at=await anchor(page),cdp=await page.context().newCDPSession(page),frames=[];
 const onFrame=payload=>{const ts=payload.metadata?.timestamp;if(Number.isFinite(ts))frames.push({timestamp:ts,pageScaleFactor:payload.metadata.pageScaleFactor,deviceWidth:payload.metadata.deviceWidth,deviceHeight:payload.metadata.deviceHeight});void cdp.send('Page.screencastFrameAck',{sessionId:payload.sessionId}).catch(()=>{})};
 cdp.on('Page.screencastFrame',onFrame);
 await page.evaluate(()=>{const m=document.getElementById('map'),events=[];window.__compositorInputEvents=events;for(const type of ['pointerdown','pointermove','pointerup'])m.addEventListener(type,e=>events.push({type,trusted:e.isTrusted,pointerId:e.pointerId,pointerType:e.pointerType,buttons:e.buttons,x:e.clientX,y:e.clientY}),true);window.__compositorCpu=[];window.__compositorCollect=true;let prev=-1;function sample(now){if(!window.__compositorCollect)return;const s=window.integratedQA.compositionSample();if(s&&s.sequence!==prev){window.__compositorCpu.push({at:now,sequence:s.sequence,fullFrameCpuMs:s.fullFrameCpuMs,drawMs:s.drawMs,groundMs:s.groundMs,compositor:s.compositor});prev=s.sequence}requestAnimationFrame(sample)}requestAnimationFrame(sample);window.integratedQA.cameraInputTrace(true);window.__compositorPointer=null;m.addEventListener('pointerdown',e=>{window.__compositorPointer={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,trusted:e.isTrusted}},{once:true,capture:true})});
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:40,maxWidth:1440,maxHeight:900,everyNthFrame:1});
 await page.mouse.move(at.x,at.y);await page.mouse.down();const down=await page.evaluate(()=>window.__compositorPointer);assert(down?.trusted,'Native pointerdown was not trusted');
 const input=await page.evaluate(async({down,dx,dy})=>{
  const m=document.getElementById('map'),started=performance.now();let sent=0;
  for(let i=0;i<240;i++){const due=started+i*(4000/240),delay=due-performance.now();if(delay>0)await new Promise(ok=>setTimeout(ok,delay));const t=i/239*Math.PI*2,x=down.x+dx*Math.sin(t),y=down.y+dy*Math.sin(t);m.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,pointerId:down.id,pointerType:down.type,buttons:1,clientX:x,clientY:y}));sent++}
  return {sent,elapsedMs:performance.now()-started};
 },{down,dx:48,dy:22});
 await page.mouse.move(down.x,down.y);await page.mouse.up();await tick(page);
 await cdp.send('Page.stopScreencast');await page.evaluate(()=>{window.__compositorCollect=false;window.integratedQA.cameraInputTrace(false)});
 const events=await page.evaluate(()=>window.__compositorInputEvents),cpu=await page.evaluate(()=>window.__compositorCpu),after=await receipt(page),compositor=after.stats.compositor;
 const synthetic=events.filter(e=>e.type==='pointermove'&&!e.trusted),pointerDown=events.find(e=>e.type==='pointerdown'),pointerUp=events.findLast(e=>e.type==='pointerup');
 assert.equal(input.sent,INPUTS);assert.equal(synthetic.length,INPUTS,'Input trace did not contain exactly 240 synthetic moves');
 assert(pointerDown?.trusted&&pointerUp?.trusted,'Pan path lacked trusted pointerdown/up');
 assert(synthetic.every(e=>e.pointerId===pointerDown.pointerId),'Synthetic moves changed pointer ID');
 const cameraDriftPx=Math.hypot(after.camera.o.x-startCamera.o.x,after.camera.o.y-startCamera.o.y);
 assert(cameraDriftPx<.1,'Pan trajectory did not return to its initial camera');
 const stamps=frames.map(f=>f.timestamp).filter((v,i,a)=>i===0||v>a[i-1]),intervals=stamps.slice(1).map((v,i)=>(v-stamps[i])*1000);
 assert(stamps.length>=20,'Insufficient whole-viewport Chromium compositor screencast frames');
 const activeCpu=cpu.map(x=>x.fullFrameCpuMs).filter(Number.isFinite);
 assert(activeCpu.length>=20,'Insufficient full-frame CPU samples');
 let staticPan=null;
 if(label==='candidate'){
  const start=before.stats.compositor;
  staticPan={
   builds:compositor?.staticBuilds,
   viewportBlits:compositor?.viewportBlits-start.viewportBlits,
   paintedFrames:after.paintSequence-before.paintSequence,
   terrainDraws:compositor?.terrainDraws-start.terrainDraws,
   stable:cpu.every(({compositor:c})=>c?.ready&&c.staticBuilds===1&&c.staticBuildAttempts===1&&c.terrainDraws===start.terrainDraws),
   oneBlitPerPaint:cpu.every(({sequence,compositor:c})=>c?.viewportBlits-start.viewportBlits===sequence-before.paintSequence)
  };
 }
 await cdp.detach();
 return {label,input:{events:events.length,syntheticMoves:synthetic.length,nativePointerDown:pointerDown,nativePointerUp:pointerUp,elapsedMs:input.elapsedMs},viewport:{width:1440,height:900,dpr:1,frameSource:'CDP Page.screencastFrame full viewport compositor output',timestamps:stamps.length,fps:(stamps.length-1)/((stamps.at(-1)-stamps[0])||1),intervalsMs:summary(intervals)},cpu:{fullFrameMs:summary(activeCpu),drawMs:summary(cpu.map(x=>x.drawMs)),groundMs:summary(cpu.map(x=>x.groundMs))},compositor:compositor||null,staticPan,camera:{before:startCamera,after:after.camera,driftPx:cameraDriftPx},frames:frames.length};
}
async function memorySnapshot(page,label){
 const cdp=await page.context().newCDPSession(page);let events=[],dump=null,traceError=null;
 const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
 cdp.on('Tracing.dataCollected',x=>events.push(...(x.value||[])));
 try{
  await cdp.send('Tracing.start',{categories:'disabled-by-default-memory-infra',options:'record-until-full',transferMode:'ReportEvents'});
  dump=await cdp.send('Tracing.requestMemoryDump',{deterministic:true});
  await cdp.send('Tracing.end');await Promise.race([complete,new Promise((_,reject)=>setTimeout(()=>reject(Error('Memory trace timeout')),10000))]);
 }catch(e){traceError=String(e);await cdp.send('Tracing.end').catch(()=>{})}
 const memoryEvents=events.filter(e=>e.name==='process_memory_dump'||e.name==='global_memory_dump');
 const gpuPaths=new Set();function walk(v,path=''){if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){const p=path+'/'+k;if(/gpu|shared.?image|canvas/i.test(p))gpuPaths.add(p);walk(x,p)}}for(const e of memoryEvents)walk(e.args||{});
 const userAgent=await page.evaluate(async()=>{if(!performance.measureUserAgentSpecificMemory)return {supported:false};try{const m=await performance.measureUserAgentSpecificMemory();return {supported:true,bytes:m.bytes,breakdown:m.breakdown}}catch(e){return {supported:true,error:e.name+': '+e.message}}});
 const dom=await cdp.send('Memory.getDOMCounters').catch(e=>({error:String(e)}));
 const explicitSurfaces=await page.evaluate(()=>({
  ...window.integratedQA.reliefSurfaceBytes(),
  staticCanvasBytes:window.integratedQA.compositorSample()?.staticCanvasBytes||0
 }));
 await cdp.detach();
 return {label,request:dump,traceError,memoryDumpEvents:memoryEvents.length,gpuAllocatorPaths:[...gpuPaths],userAgent,dom,explicitSurfaces};
}
await mkdir(OUTPUT,{recursive:true});
const temp=await pinnedAssets();let report={schema:1,source:{artifactId:PIN.id,sha256:PIN.sha256,files:temp.manifest.files},viewport:VIEWPORT,dpr:DPR};
try{
 await withPreview(temp.dir,chromium,async({browser,url})=>{
  const context=await browser.newContext({viewport:VIEWPORT,deviceScaleFactor:DPR}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const query='?view=candidate&commandStyle=field&fieldArt=before&interfaceArt=command-hud&battlefield=alder-reach&surface=relief&compositionReview=1';
  await page.goto(url+query);await page.waitForFunction(()=>window.integratedQA?.ready===true);
  await page.locator('#seed').fill('Alder Reach');await page.locator('#front').selectOption('field');await page.locator('#landscape').selectOption('alder-reach');await page.locator('#objective').selectOption('time');await page.locator('#duration').selectOption('360');await page.locator('#visibility').selectOption('open');
  for(const side of [0,1]){await page.locator('#army-side').selectOption(String(side));await page.locator('#compact').click()}
  await page.locator('#army-side').selectOption('0');await page.locator('#start').click();await page.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy');await settle(page);
  await page.locator('#confirm').click();await page.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');await page.locator('#fit').click();
  const initial=await settle(page),initialSave=await saved(page),authority=await page.evaluate(()=>window.integratedQA.compositionFrame());
  assert.equal(initial.stats.fieldStyle,'alder-relief');assert.equal(initial.stats.terrain.backend,'relief-cache');
  assert.equal(initialSave.state.units.reduce((n,u)=>n+u.n,0),816,'Alder Reach soldier population changed');
  assert.equal(initial.stats.represented,816,'Rendered soldier population changed');assert.equal(initial.stats.environment.trees,3198,'Alder Reach tree population changed');
  const layout=await page.locator('#map').boundingBox();assert(layout&&layout.width===1440&&layout.height===900&&layout.x===0&&layout.y===0);
  report.scenario={units:816,trees:3198,armyStateSha256:sha(JSON.stringify(initialSave)),authoritySha256:sha(JSON.stringify(authority)),camera:initial.camera,layout};
  await assertOpaqueMap(page);
  await settlePlanHint(page);
  const baseMemory=await memorySnapshot(page,'baseline');
  report.baseline={memory:baseMemory};
  const baselineMotion=await measureViewportPan(page,'baseline');
  report.baseline.motion=baselineMotion;
  const baselineViews=await captureFive(page,'baseline',OUTPUT);
  report.baseline.positions=baselineViews.images.map((item,index)=>({position:index+1,camera:item.camera,hint:item.hint,saveSha256:sha(JSON.stringify(item.save)),authoritySha256:sha(JSON.stringify(item.authority))}));
  report.baseline.finalCamera=baselineViews.final.camera;
  report.baseline.saveSha256=sha(JSON.stringify(baselineViews.save));
  report.baseline.authoritySha256=sha(JSON.stringify(baselineViews.authority));
  assert.deepEqual(await saved(page),initialSave,'Baseline pan changed authoritative save');assert.deepEqual(await page.evaluate(()=>window.integratedQA.compositionFrame()),authority,'Baseline pan changed authoritative frame');
  const baselineBytes=baselineViews.images.map(x=>x.png);
  await page.goto(url+query+'&compositor=opaque-blit');await page.waitForFunction(()=>window.integratedQA?.ready===true);
  await page.locator('#resume').waitFor({state:'visible',timeout:20000});await page.locator('#resume').click();await page.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');await page.locator('#fit').click();
  const candidateInitial=await settle(page,true),candidateSave=await saved(page),candidateAuthority=await page.evaluate(()=>window.integratedQA.compositionFrame());
  assert.deepEqual(candidateSave,initialSave,'Candidate resumed a different saved state');assert.deepEqual(candidateAuthority,authority,'Candidate authoritative frame differs');
  assert.equal(candidateInitial.stats.represented,816);assert.equal(candidateInitial.stats.environment.trees,3198);
  const prepared=candidateInitial.stats.compositor.preparedDetail;
  assert.deepEqual([prepared.width,prepared.height,prepared.dpr],[1560,960,DPR],'Candidate native overscan dimensions differ');
  assert(Math.abs(candidateInitial.camera.o.x-initial.camera.o.x)<.1&&Math.abs(candidateInitial.camera.o.y-initial.camera.o.y)<.1,'A/B initial camera mismatch');
  await assertOpaqueMap(page);
  await settlePlanHint(page);
  const candidateMemory=await memorySnapshot(page,'candidate');
  report.candidate={initial:candidateInitial.stats.compositor,memory:candidateMemory};
  const candidateMotion=await measureViewportPan(page,'candidate');
  report.candidate.motion=candidateMotion;
  const candidateViews=await captureFive(page,'candidate',OUTPUT);
  report.candidate.positions=candidateViews.images.map((item,index)=>({position:index+1,camera:item.camera,hint:item.hint}));
  assert.deepEqual(await saved(page),initialSave,'Candidate pan changed authoritative save');assert.deepEqual(await page.evaluate(()=>window.integratedQA.compositionFrame()),authority,'Candidate pan changed authoritative frame');
  const parity=[];
  report.candidate.pixelParity=parity;
  for(let i=0;i<5;i++){
   assert.deepEqual(candidateViews.images[i].hint,baselineViews.images[i].hint,'Unmatched native plan hint at position '+(i+1));
   const p=await comparePng(page,baselineBytes[i],candidateViews.images[i].png);
   parity.push({position:i+1,...p});
  }
  let hitTest=null;const candidates=candidateViews.final.units.filter(u=>u.side===0&&!u.rout&&!u.escaped);
  for(const unit of candidates){if(await clickUnit(page,unit)){hitTest={passed:true,unitId:unit.id};break}}
  report.candidate.hitTesting=hitTest;
  assert.deepEqual(await saved(page),initialSave,'Hit-testing changed authoritative save');
  if(await page.locator('#clear').isEnabled())await page.locator('#clear').click();
  const baselineSurfaces=baseMemory.explicitSurfaces,afterSurfaces=candidateMemory.explicitSurfaces;
  const surfaceBytes=x=>x.terrainBytes+x.vegetationBytes+x.miniatureBytes+x.staticCanvasBytes;
  const explicitDelta=surfaceBytes(afterSurfaces)-surfaceBytes(baselineSurfaces);
  const durationDelta=Math.abs(baselineMotion.input.elapsedMs-candidateMotion.input.elapsedMs)/Math.max(baselineMotion.input.elapsedMs,candidateMotion.input.elapsedMs);
  const fpsImprovement=candidateMotion.viewport.fps/Math.max(.001,baselineMotion.viewport.fps)-1;
  report.results={baseline:{motion:baselineMotion,memory:baseMemory},candidate:{motion:candidateMotion,memory:candidateMemory},pixelParity:parity,hitTesting:hitTest,explicitSurfaceMemoryDeltaBytes:explicitDelta,explicitSurfaceMemoryDeltaMB:explicitDelta/1e6,inputDurationRelativeDelta:durationDelta,fpsImprovement,errors};
  for(const p of parity)assert.equal(p.changedPixels,0,'Pixel parity failed at camera position '+p.position);
  assert(hitTest?.passed,'Native regiment hit-testing failed after compositor Pan');
  assert(candidateMotion.staticPan.builds===1&&candidateMotion.staticPan.stable,'Candidate rebuilt or lost its static layer during Pan');
  assert(candidateMotion.staticPan.viewportBlits>0&&candidateMotion.staticPan.viewportBlits===candidateMotion.staticPan.paintedFrames&&candidateMotion.staticPan.oneBlitPerPaint,'Expected exactly one static viewport blit per Pan paint');
  assert.equal(candidateMotion.staticPan.terrainDraws,0,'Terrain drew during compositor Pan');
  assert(durationDelta<=.05,'Matched Pan duration differs by more than 5%');
  assert(candidateMotion.viewport.fps>=30,'Whole-viewport candidate below 30 FPS');
  assert(candidateMotion.viewport.fps>=33.01,'Whole-viewport candidate below Decision 043 floor of 33.01 FPS');
  assert(candidateMotion.viewport.fps/28.7028-1>=.15,'Candidate improvement below 15% against Decision 041 baseline');
  assert(fpsImprovement>=.15,'Whole-viewport improvement below 15%');
  assert(explicitDelta<=12_000_000,'Explicit additional surface memory exceeds 12 MB');
  assert(candidateMotion.compositor?.staticBuilds===1&&candidateMotion.compositor.painterOrderVerified,'Static painter-order contract failed');
  assert.equal(errors.length,0,'Browser page errors: '+JSON.stringify(errors));
  report.passed=true;await context.close();
 });
}catch(error){report.passed=false;report.failure=error?.stack||String(error);throw error}
finally{await writeFile(join(OUTPUT,'strategic-compositor-report.json'),JSON.stringify(report,null,2));await rm(temp.dir,{recursive:true,force:true})}
