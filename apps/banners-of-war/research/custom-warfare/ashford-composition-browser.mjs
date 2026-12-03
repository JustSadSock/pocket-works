// One actual Ashford session; original / optional atlas pairs on the exact
// same native authoritative frame and projection. No injection of units, orders
// or camera, no renderer benchmark or audio experiment.
import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {withPreview,saved,receipt,clearSelection,key} from './browser-helpers.mjs';
import {E} from '../../engine.js';
import {project as tacticalProject} from '../integrated-agincourt/tactical-camera.js';
const engine=process.env.BOW_BROWSER||'chromium',layout=process.env.BOW_LAYOUT||'desktop',mobile=layout!=='desktop',out=resolve(process.env.BOW_INTEGRATED_OUTPUT,'ashford-atlas');
const viewport=layout==='portrait'?{width:390,height:844}:layout==='landscape'?{width:844,height:390}:{width:1440,height:900};
const hud=process.env.BOW_LEGACY_ART!=='1',profile=hud?'command-hud':'living-tactical-atlas',fieldStyle=hud?'control':'living-tactical-atlas';
const geography=hud&&(!mobile||engine==='webkit'&&layout==='landscape'),prototype=geography;
let surfaceProfile=prototype?'alder-relief':fieldStyle,pipelineProfile='relief-cache';
const records=[],rounds=[],errors=[],details={engine,layout,viewport,records,rounds,errors,variant:profile,layoutEvidence:[],performance:[]};
await mkdir(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
try{await withPreview(process.env.BOW_ART_OUTPUT,engine==='webkit'?webkit:chromium,async({browser,url})=>{
 const c=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 const tap=async sel=>{let el=p.locator(sel);await el.scrollIntoViewIfNeeded();assert(await el.isVisible()&&await el.isEnabled(),sel);
  if(mobile&&sel.startsWith('#orders ')){
   const evidence=await layoutEvidence(sel);details.layoutEvidence.push({stage:'before-native-command-tap',...evidence});
   assert(evidence.target.centerHit,'Command occluded after ordinary scroll: '+JSON.stringify(evidence));
   assert(evidence.target.rect.height>=44&&evidence.target.rect.width>=44,'Command touch target below 44px');
  }
  if(mobile)await el.tap();else await el.click()
 };
 async function layoutEvidence(selector='#orders [data-kind="move"]'){
  return p.evaluate(selector=>{
   const desc=el=>{if(!el)return null;const r=el.getBoundingClientRect(),c=getComputedStyle(el),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id:el.id,rect:r.toJSON(),clientHeight:el.clientHeight,scrollHeight:el.scrollHeight,scrollTop:el.scrollTop,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,display:c.display,flex:c.flex,overflowX:c.overflowX,overflowY:c.overflowY,minHeight:c.minHeight,centerHit:!!hit&&el.contains(hit),hit:hit?.id||hit?.className||hit?.tagName}};
   const m=document.getElementById('map'),b=m.getBoundingClientRect(),step=8;let n=0,ok=0;
   for(let x=b.left+4;x<b.right;x+=step)for(let y=b.top+4;y<b.bottom;y+=step){n++;if(document.elementFromPoint(x,y)===m)ok++}
   return {target:desc(document.querySelector(selector)),desk:desc(document.getElementById('desk')),planning:desc(document.getElementById('planning')),unitline:desc(document.querySelector('#desk .unitline')),actionline:desc(document.querySelector('#desk .actionline')),orders:desc(document.getElementById('orders')),sheet:desc(document.getElementById('sheet')),summary:desc(document.getElementById('plan-summary')),map:{rect:b.toJSON(),backing:{width:m.width,height:m.height},deviceDpr:devicePixelRatio,effectiveDpr:m.width/Math.max(1,b.width),hitPixels:ok*step*step,hitFraction:ok/Math.max(1,n),area:m.paintedCamera?.area},horizontalOverflow:document.documentElement.scrollWidth>innerWidth};
  },selector)
 }
 const tick=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
 const phase=v=>p.waitForFunction(v=>window.integratedQA.receipt()?.phase===v,v,{timeout:120000});
 async function settle(expected=profile){
  await tick();
  // Existing 90-second preparation criterion; no acceptance of low-res
  // placeholder, missing tiles, or schematic fallback as Candidate art.
  await p.waitForFunction(profile=>{const r=window.integratedQA.receipt();return r?.art&&r.immutable&&r.composition===profile.composition&&r.stats?.terrain?.uncovered===0&&r.stats?.terrain?.miss===0&&r.stats?.terrain?.detailReady!==false&&r.stats?.fieldStyle===profile.style&&(!profile.style.startsWith('alder-relief')||r.stats?.terrain?.backend===profile.backend)}, {style:surfaceProfile,composition:expected,backend:pipelineProfile},{timeout:90000});
  const r=await receipt(p);assert(r.roundTripMax<.01);assert.equal(r.stats.fieldStyle,surfaceProfile);return r;
 }
 function sameCamera(a,b){assert.equal(a.dpr,b.dpr);assert.equal(a.portrait,b.portrait);assert.equal(a.tactical,b.tactical);assert(Math.abs(a.k-b.k)<1e-7,'Camera scale changed');const dx=b.o.x-a.o.x,dy=b.o.y-a.o.y,delta=Math.hypot(dx,dy);assert(delta<.1,`Camera origin changed: (${a.o.x}, ${a.o.y}) -> (${b.o.x}, ${b.o.y}); delta=${delta}px`)}
 async function shot(name){const file=resolve(out,name+'.png');await p.screenshot({path:file});const b=await readFile(file);return {file:name+'.png',sha256:sha(b),bytes:b.length}}
 function sameUnits(a,b){
  const strip=({projected,...physical})=>physical;assert.deepEqual(a.map(strip),b.map(strip));
  let maxPx=0;for(let i=0;i<a.length;i++){const x=a[i].projected,y=b[i].projected;assert(x&&y&&[x.x,x.y,y.x,y.y].every(Number.isFinite));maxPx=Math.max(maxPx,Math.hypot(x.x-y.x,x.y-y.y))}
  assert(maxPx<=1e-6,'Projected coordinate divergence: '+maxPx+'px');return maxPx;
 }
 const exactFrame=()=>p.evaluate(()=>window.integratedQA.compositionFrame());
 async function compareFrame(a,b,authority,snapshot){
  sameCamera(a.camera,b.camera);for(const key of ['phase','time','round','frame','lastFrame','result','signature','terrainHash','playing'])assert.deepEqual(a[key],b[key],key);
  for(const key of ['selected','commandable','orders','fallback','covered'])assert.deepEqual(a[key],b[key],key);
  const maxPx=sameUnits(a.units,b.units);assert.deepEqual(await exactFrame(),authority,'Exact authoritative frame changed');assert.deepEqual(await saved(p),snapshot,'Exact save changed');return maxPx;
 }
 async function pair(name){
  assert(!mobile);const before=await settle(),snapshot=await saved(p),authority=await exactFrame();assert(authority&&!before.playing,'Capture requires paused authority');
  const original=await shot(name);const after=await settle(),px=await compareFrame(before,after,authority,snapshot);
  const baseline=prototype?await matchedReference(name,after,authority,snapshot):null;
  records.push({name,baseline,phase:after.phase,time:after.time,frame:after.frame,signature:after.signature,terrainHash:after.terrainHash,camera:after.camera,authoritySHA256:sha(JSON.stringify(authority)),saveSHA256:sha(JSON.stringify(snapshot)),maxProjectionPx:px,stats:after.stats,layout:await layoutEvidence(),original});
 }
 async function comparePixels(a,b){
  const images=await Promise.all([a,b].map(async o=>'data:image/png;base64,'+(await readFile(resolve(out,o.file))).toString('base64')));
  return p.evaluate(async sources=>{const imgs=await Promise.all(sources.map(src=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=fail;im.src=src})));const [a,b]=imgs;if(a.width!==b.width||a.height!==b.height)throw Error('Matched screenshot dimensions differ');const c=document.createElement('canvas');c.width=a.width;c.height=a.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(a,0,0);const x=ctx.getImageData(0,0,c.width,c.height).data;ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(b,0,0);const y=ctx.getImageData(0,0,c.width,c.height).data;let changed=0,sum=0,maximum=0;for(let i=0;i<x.length;i+=4){const d=[Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2])],m=Math.max(...d);if(m>12)changed++;sum+=d[0]+d[1]+d[2];maximum=Math.max(maximum,m)}return {width:c.width,height:c.height,changedFraction:changed/(c.width*c.height),meanAbsoluteChannelError:sum/(c.width*c.height*3),maximum,threshold:12,scope:'decoded original browser PNGs, outside all timing samples; no GL readback'}} ,images)
 }
 async function matchedReference(name,candidate,authority,snapshot){
  const started=Date.now();await p.evaluate(()=>window.integratedQA.setReliefPipeline('direct'));pipelineProfile='relief-direct';const control=await settle();await compareFrame(candidate,control,authority,snapshot);const original=await shot(name+'-direct'),wallMs=Date.now()-started;
  assert(wallMs<=90000,'Matched reference preparation exceeded 90 seconds');await p.evaluate(()=>window.integratedQA.setReliefPipeline('cache'));pipelineProfile='relief-cache';const restored=await settle();await compareFrame(candidate,restored,authority,snapshot);const optimized=await shot(name+'-cache-settled'),pixels=await comparePixels(original,optimized);assert(pixels.changedFraction<=.05,'Settled cache diverges from same-art direct pixels');return {original,optimized,pixels,stats:control.stats,camera:control.camera,wallMs};
 }
 // Camera-only review of the same real paused battle. No unit/state injection.
 async function contactViews(){
  const original=await settle(),authority=await exactFrame(),snapshot=await saved(p);
  const F=E.forState(authority),visible=new Set(original.units.map(u=>u.id));
  const live=authority.units.filter(u=>visible.has(u.id)&&F.alive(u)&&!u.rout);
  const pairs=live.filter(u=>u.side===0&&u.contact>0).flatMap(a=>live.filter(b=>b.side===1&&b.contact>0).map(b=>({a,b,d:F.dist(a,b)})));
  pairs.sort((x,y)=>x.d-y.d||x.a.id-y.a.id||x.b.id-y.b.id);
  assert(pairs.length,'No opposing physical contact pair in the paused frame');
  const {a,b}=pairs[0],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const cluster=live.filter(u=>u.contact>0&&F.dist(u,mid)<140);
  const bounds=units=>{
   const pts=units.flatMap(u=>F.bodies(u).flatMap(body=>[-1,1].flatMap(dx=>[-1,1].map(dy=>{
    const x=dx*body.geometry.d/2,y=dy*body.geometry.w/2;
    return tacticalProject(authority,{x:body.x+x*Math.cos(body.a)-y*Math.sin(body.a),y:body.y+x*Math.sin(body.a)+y*Math.cos(body.a)},{x:0,y:0},1)
   }))));
   assert(pts.length);return {minX:Math.min(...pts.map(p=>p.x)),maxX:Math.max(...pts.map(p=>p.x)),minY:Math.min(...pts.map(p=>p.y)),maxY:Math.max(...pts.map(p=>p.y))};
  };
  const center=await p.evaluate(()=>{const m=document.getElementById('map');for(const [x,y] of [[.5,.46],[.6,.44],[.4,.46],[.55,.57]]){const a=innerWidth*x,b=innerHeight*y;if(document.elementFromPoint(a,b)===m)return {x:a,y:b}}return null});assert(center,'No unobstructed contact camera anchor');
  async function contactZoom(want,current){const delta=-1000*Math.log(want/current);if(mobile)await p.evaluate(({delta,center})=>document.getElementById('map').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:delta,clientX:center.x,clientY:center.y})),{delta,center});else{await p.mouse.move(center.x,center.y);await p.mouse.wheel(0,delta)}await tick()}
  async function recenter(box){
   const r=await receipt(p),cam=r.camera;
   const dx=center.x-(cam.o.x+(box.minX+box.maxX)*cam.k/2),dy=center.y-(cam.o.y+(box.minY+box.maxY)*cam.k/2);
   // A real pointer drag on unobstructed canvas, with pointer capture.
   const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/180));
   for(let i=0;i<n;i++){
    if(Math.hypot(dx/n,dy/n)<.1)break;
    const at=await p.evaluate(({x,y,dx,dy})=>{const map=document.getElementById('map');for(const [a,b] of [[x,y],[x+80,y],[x-80,y],[x,y+80],[x,y-80]])if(document.elementFromPoint(a,b)===map&&a+dx>1&&a+dx<innerWidth-1&&b+dy>1&&b+dy<innerHeight-1)return {x:a,y:b};return null},{...center,dx:dx/n,dy:dy/n});
    assert(at,'No unobstructed native pan origin');await p.mouse.move(at.x,at.y);await p.mouse.down();await p.mouse.move(at.x+dx/n,at.y+dy/n,{steps:5});await p.mouse.up();await tick();
   }
  }
  if(!original.camera.tactical){await tap('#integrated-camera');await settle()}
  const views=[];
  for(const [name,units,max,margin] of [['08-contact-tactical',cluster,3.2,38],['09-contact-close',[a,b],14,7]]){
   const box=bounds(units),want=Math.min(max,viewport.width*.73/(box.maxX-box.minX+margin*2),viewport.height*.64/(box.maxY-box.minY+margin*2));
   const before=await receipt(p),started=Date.now();assert(before.camera.tactical);
   await recenter(box);await tick();
   const r=await receipt(p);
   const clear=await p.evaluate(({x,y})=>document.elementFromPoint(x,y)===document.getElementById('map'),center);assert(clear,'Zoom anchor occluded');
   await contactZoom(want,r.camera.k);await recenter(box);
   const settled=await settle();assert(settled.camera.tactical&&Math.abs(settled.camera.k-want)<.03,'Native camera did not reach contact scale');
   assert.deepEqual(await exactFrame(),authority);assert.deepEqual(await saved(p),snapshot);
   for(const id of [a.id,b.id]){const u=settled.units.find(u=>u.id===id);assert(u&&u.projected.x>0&&u.projected.x<viewport.width&&u.projected.y>0&&u.projected.y<viewport.height,'Opposing contact outside frame');assert.equal(settled.stats.regiments.find(v=>v.id===id)?.represented,Math.round(u.n));}
   const originalPNG=await shot(name),after=await settle();await compareFrame(settled,after,authority,snapshot);
   const baseline=prototype?await matchedReference(name,after,authority,snapshot):null;
   views.push({name,original:originalPNG,baseline,contactPair:[a.id,b.id],cluster:units.map(u=>u.id),time:after.time,round:after.round,frame:after.frame,signature:after.signature,terrainHash:after.terrainHash,authoritySHA256:sha(JSON.stringify(authority)),camera:after.camera,projectedBounds:box,stats:after.stats,preparationWallMs:Date.now()-started,layout:await layoutEvidence(),materialMip:{sourceMax:512,metres:{grass:8,sparse:8,road:8,stone:10},tilePixels:256,tileLevel:after.stats.terrain.level,effectiveTilePixelsPerScreenPixel:after.stats.terrain.level/(after.camera.k*after.camera.dpr)}});
  }
  if(prototype){
   const playback=await settle(),at=Math.max(0,Math.min(playback.frame,playback.lastFrame-5));
   await measurePlayback(profile,at,true);
   if(!mobile&&engine==='chromium'){
    await beginVideo();
    await tap('#pause');await p.waitForTimeout(3400);
    details.gameplayVideo=(await finishVideo('alder-contact-playback.webm')).video;
    assert(details.gameplayVideo.samples.some(x=>x.playing&&x.contact),'Gameplay video missed physical contact');
   }
   await pauseAt(playback.frame);await compareFrame(playback,await settle(),authority,snapshot);
   await p.locator('#speed').selectOption('4');
  }
  if(prototype){details.landmarks=[];for(const [name,world,want] of [['10-forest-relief',{x:190,y:755},4.0],['11-river-ford',{x:598,y:460},5.0],['12-ridge',{x:260,y:245},3.5]]){
   const q=tacticalProject(authority,world,{x:0,y:0},1),box={minX:q.x,maxX:q.x,minY:q.y,maxY:q.y};await recenter(box);const r=await receipt(p);assert(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)===document.getElementById('map'),center));await contactZoom(want,r.camera.k);await recenter(box);
   const view=await settle();assert(Math.abs(view.camera.k-want)<.03);const original=await shot(name);const baseline=await matchedReference(name,view,authority,snapshot);details.landmarks.push({name,world,original,baseline,camera:view.camera,stats:view.stats,authoritySHA256:sha(JSON.stringify(authority))});
  }}
  if(!original.camera.tactical)await tap('#integrated-camera');await fit();
  const restored=await settle();await compareFrame(original,restored,authority,snapshot);
  details.contactViews=views;
 }
 async function roster(ids){await tap('#regiment-panel');await tap('[data-role-pick="none"]');for(const id of ids)await tap('#command-roster [data-unit="'+id+'"]');await tap('#command-roster-apply');await p.waitForFunction(ids=>{let s=window.integratedQA.receipt()?.selected;return s?.length===ids.length&&ids.every(id=>s.includes(id))},ids)}
 async function collapseDeskForCamera(){const expanded=mobile&&await p.locator('#desk').getAttribute('data-expanded')==='true';if(expanded){await tap('#sheet');await p.waitForFunction(()=>document.getElementById('desk')?.dataset.expanded==='false',null,{timeout:5000})}return expanded}
 async function restoreDeskAfterCamera(expanded){if(expanded){await tap('#sheet');await p.waitForFunction(()=>document.getElementById('desk')?.dataset.expanded==='true',null,{timeout:5000})}}
 async function fit(){const expanded=await collapseDeskForCamera();await tap('#fit');await settle();await restoreDeskAfterCamera(expanded)}
 async function route(ids,target,kind='move'){await roster(ids);await fit();details.layoutEvidence.push({stage:'group-selected',...await layoutEvidence()});await tap('#orders [data-kind="'+kind+'"]');await tick();
  const point=await p.evaluate(target=>{let el=document.getElementById('map'),cam=el.paintedCamera,b=el.getBoundingClientRect(),x=b.left+cam.o.x+(cam.portrait?cam.H-target.y:target.x)*cam.k,y=b.top+cam.o.y+(cam.portrait?target.x:target.y)*cam.k;return {x,y,clear:document.elementFromPoint(x,y)===el}},target);
  assert(point.clear,'Native route endpoint occluded');if(mobile)await p.touchscreen.tap(point.x,point.y);else await p.mouse.click(point.x,point.y);
  const savedOrders=(await saved(p)).orders;assert(ids.every(id=>savedOrders[id]?.kind===kind&&savedOrders[id].path?.length));assert(Math.hypot(savedOrders[ids[0]].path.at(-1).x-target.x,savedOrders[ids[0]].path.at(-1).y-target.y)<5);
  return savedOrders;
 }
 async function startRound(){
  const before=await saved(p),camera=(await settle()).camera,planning=await layoutEvidence();if(hud)assert(planning.map.hitFraction>.40,'Planning HUD obscures field');
  if(await p.locator('#continue-plan').isVisible())await tap('#continue-plan');else{await tap('#confirm');await tap('#confirm')}
  await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('4');
  await phase('play');await tick();const after=await receipt(p);sameCamera(camera,after.camera);const execution=await layoutEvidence();details.layoutEvidence.push({stage:'phase-transition',round:before.state.round,planning,execution,cameraBefore:camera,cameraAfter:after.camera});assert(!planning.horizontalOverflow&&!execution.horizontalOverflow);if(hud){assert(execution.map.hitFraction>.40,'Execution HUD obscures field');assert.deepEqual(execution.map.area,planning.map.area,'Viewport area changed across phase')}return {before,camera};
 }
 async function pauseAt(n,expected=profile){if((await receipt(p)).playing)await tap('#pause');await p.locator('#scrub').fill(String(n));await p.waitForFunction(n=>{let r=window.integratedQA.receipt();return r?.frame===n&&!r.playing},n);return settle(expected)}
 async function finishRound(start){
  if(!(await receipt(p)).playing&&(await receipt(p)).frame<(await receipt(p)).lastFrame)await tap('#pause');
  await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});const end=await settle();
  return end;
 }
 async function commitResult(start){const end=await receipt(p);await tap('#skip');await p.locator('#playback').waitFor({state:'hidden'});const after=await saved(p);const r=await settle();sameCamera(start.camera,r.camera);assert(after.state.time>start.before.state.time);rounds.push({round:start.before.state.round,before:start.before.state,orders:start.before.orders,after:after.state,frameSignature:end.signature,camera:r.camera});return after}
 // A short native playback sample of the same already-resolved round,
 // same camera and frame range, only at the existing overview scale where
 // the earlier tree threshold applies. No new simulations or synthetic paint.
 async function measurePlayback(profile,at=8,contact=false){
  const start=await pauseAt(at,profile),frameState=await exactFrame();
  await p.locator('#speed').selectOption('1');await tap('#pause');
  const measurement=await p.evaluate(async()=>{
   const samples=[],first=performance.now();let prev=-1,lastAt=first;
   await new Promise(ok=>{function next(now){let r=window.integratedQA.compositionSample();if(r&&r.sequence!==prev){samples.push({at:now,dt:now-lastAt,...r});prev=r.sequence;lastAt=now}if(now-first>=4000)ok();else requestAnimationFrame(next)}requestAnimationFrame(next)});
   const elapsed=samples.at(-1).at-samples[0].at;return {elapsed,samples,fps:(samples.length-1)*1000/elapsed};
  });
  if((await receipt(p)).playing)await tap('#pause');
  const restored=await pauseAt(at,profile);sameCamera(start.camera,restored.camera);assert.deepEqual(await exactFrame(),frameState);
  assert(measurement.samples.length>1&&measurement.samples.every(x=>x.art&&x.playing&&x.style===surfaceProfile&&x.miss===0&&(!prototype||x.backend===pipelineProfile&&x.detailReady===true)),'Not continuous qualified Candidate playback');
  const list=contact?(details.contactPerformance??=[]):details.performance;
  list.push({profile,style:start.stats.fieldStyle,backend:start.stats.terrain.backend,frame:at,camera:start.camera,trees:start.stats.environment.trees,represented:start.stats.regiments,elapsedMs:measurement.elapsed,fps:measurement.fps,samples:measurement.samples});
 }
 async function returnMouse(down){
  for(const [x,y] of [[down.x+8,down.y+4],[down.x,down.y]]){
   const after=await p.evaluate(()=>window.integratedQA.cameraInputTrace('count'));
   await p.mouse.move(x,y);
   await p.waitForFunction(({x,y,after})=>window.integratedQA.cameraInputTrace('last')?.some(e=>
    e.ordinal>after&&e.processed&&e.trusted&&e.type==='pointermove'&&Math.hypot(e.client.x-x,e.client.y-y)<.1),{x,y,after},{timeout:10000});
  }
 }
 async function saveBytes(){return p.evaluate(key=>localStorage.getItem(key),key)}
 function verifyPointerTrace(trace){
  assert.deepEqual(trace.captured.map(e=>e.id),trace.handled.map(e=>e.id),'Capture/application delivery mismatch');
  const down=trace.handled.find(e=>e.type==='pointerdown'&&e.processed),up=trace.handled.find(e=>e.type==='pointerup'&&e.processed);
  assert(down?.trusted&&up?.trusted,'Missing application receipt for native mouse gesture');
  assert(Math.hypot(trace.dx-(up.client.x-down.client.x),trace.dy-(up.client.y-down.client.y))<.1,'Processed pan deltas diverged from client displacement');
 }
 async function verifyCameraBytes(original,restored,authority,raw){
  sameCamera(original.camera,restored.camera);
  assert.equal(JSON.stringify(await exactFrame()),JSON.stringify(authority),'Authoritative state bytes changed');
  assert.equal(await saveBytes(),raw,'Persisted save bytes changed');
 }
 async function cameraMotion(kind){
  await clearSelection(p);const restoreDesk=await collapseDeskForCamera(),start=await settle(),authority=await exactFrame(),snapshot=await saved(p);
  const raw=await saveBytes();
  await p.evaluate(()=>window.integratedQA.cameraInputTrace(true));
  const at=await p.evaluate(()=>{const m=document.getElementById('map'),b=m.getBoundingClientRect();for(const [x,y] of [[.5,.46],[.6,.44],[.4,.46],[.55,.57]]){const px=b.left+b.width*x,py=b.top+b.height*y;if(document.elementFromPoint(px,py)===m)return {x:px,y:py}}return null});assert(at,'No unobstructed native camera anchor');
  await p.evaluate(()=>{const map=document.getElementById('map'),trace={events:[],active:true};for(const type of ['pointerdown','pointermove','pointerup','wheel'])map.addEventListener(type,e=>{if(trace.active)trace.events.push({type,at:performance.now(),sequence:window.integratedQA.compositionSample()?.sequence??-1,clientX:e.clientX,clientY:e.clientY,buttons:e.buttons,pointerId:e.pointerId??null,pointerType:e.pointerType??null,isTrusted:e.isTrusted,deltaY:e.deltaY??null})},true);document.addEventListener('click',e=>{const target=e.target instanceof Element?e.target.closest('#plus,#minus,#focus'):null;if(trace.active&&target)trace.events.push({type:'click',control:target.id,at:performance.now(),sequence:window.integratedQA.compositionSample()?.sequence??-1,isTrusted:e.isTrusted})},true);window.__reliefNativeInput=trace;const paint={samples:[],prev:-1,active:true};window.__reliefMotion=paint;function next(now){if(!paint.active)return;const r=window.integratedQA.compositionSample();if(r&&r.sequence!==paint.prev){paint.samples.push({at:now,...r});paint.prev=r.sequence}requestAnimationFrame(next)}requestAnimationFrame(next)});
  let inputs=0,nativeDown=null,mouseDown=false;const started=Date.now(),record=!mobile&&engine==='chromium';
  if(record)await beginVideo();
  try{
   if(kind==='pan'){
    await p.mouse.move(at.x,at.y);await p.mouse.down();mouseDown=true;
    nativeDown=await p.evaluate(()=>window.__reliefNativeInput.events.find(e=>e.type==='pointerdown'));
    assert(nativeDown?.isTrusted,'Native pointerdown was not delivered');
    await p.mouse.move(nativeDown.clientX+3,nativeDown.clientY+2);
    await p.mouse.move(nativeDown.clientX+14,nativeDown.clientY+7);
    while(Date.now()-started<4000){const t=(Date.now()-started)/1000;await p.mouse.move(nativeDown.clientX+Math.sin(t*2.8)*28,nativeDown.clientY+Math.sin(t*1.9)*20);inputs++}
    await returnMouse({x:nativeDown.clientX,y:nativeDown.clientY});await p.mouse.up();mouseDown=false;
   }else if(mobile&&engine==='webkit'){
    await p.mouse.move(at.x,at.y);
    while(Date.now()-started<4000){await tap(inputs%2===0?'#plus':'#minus');inputs++}
    if(inputs%2){await tap(inputs%2===0?'#plus':'#minus');inputs++}
   }else{
    await p.mouse.move(at.x,at.y);
    do{await p.mouse.wheel(0,inputs%24<12?-55:55);inputs++}while(Date.now()-started<4000||inputs%24);
   }
  }finally{if(mouseDown){if(nativeDown)await p.mouse.move(nativeDown.clientX,nativeDown.clientY,{steps:3});await p.mouse.up()}}
  await p.waitForFunction(kind=>{const t=window.__reliefNativeInput,r=window.integratedQA.compositionSample(),events=t?.events||[],active=kind==='pan'?events.filter(e=>e.type==='pointerup'):events.filter(e=>e.type==='wheel'||(e.type==='click'&&['plus','minus'].includes(e.control))),last=active.at(-1);return !!last&&!!r&&r.sequence>last.sequence},kind,{timeout:10000});
  const measured=await p.evaluate(kind=>{const t=window.__reliefMotion,n=window.__reliefNativeInput;t.active=n.active=false;const events=n?.events||[],moves=events.filter(e=>e.type==='pointermove'&&e.buttons===1),wheels=events.filter(e=>e.type==='wheel'),buttons=events.filter(e=>e.type==='click'&&['plus','minus'].includes(e.control)),active=kind==='zoom'&&buttons.length?buttons:kind==='zoom'?wheels:moves,elapsed=active.length>1?active.at(-1).at-active[0].at:0,down=events.find(e=>e.type==='pointerdown'),up=events.findLast(e=>e.type==='pointerup'),lastMove=moves.at(-1)||null;return {samples:t?.samples||[],input:{events:active.length,kind:buttons.length?'zoom-buttons':wheels.length?'wheel':'pointermove',elapsedMs:elapsed,fps:elapsed>0?(active.length-1)*1000/elapsed:0,trusted:active.every(e=>e.isTrusted),pointerdown:down||null,pointerup:up||null,pointerMoves:moves.length,firstMove:moves[0]||null,lastMove,finalMoveToUpPx:lastMove&&up?Math.hypot(lastMove.clientX-up.clientX,lastMove.clientY-up.clientY):null,pointerClosurePx:down&&up?Math.hypot(down.clientX-up.clientX,down.clientY-up.clientY):null,wheelEvents:wheels.length,zoomButtonClicks:buttons.length,allEvents:events.length}}},kind);
  const samples=measured.samples,elapsed=samples.length>1?samples.at(-1).at-samples[0].at:0,redraws=samples.filter(x=>x.reused===false),intervals=samples.slice(1).map((x,i)=>x.at-samples[i].at),fps=elapsed>0?(samples.length-1)*1000/elapsed:0;
  const result={kind,inputs,startCamera:start.camera,inputDelivery:measured.input,elapsedMs:elapsed,paintedFps:fps,redrawCount:redraws.length,cachedCount:samples.filter(x=>x.reused===true).length,intervals,samples,scope:'trusted native Playwright input; pointer coordinates and camera restoration are measured independently; input delivery cadence is not conflated with sustained RAF renderer stress; no camera-state mutation'};
  details.cameraMotion??=[];details.cameraMotion.push(result);
  assert(inputs>4&&redraws.length>4,'Insufficient active native camera redraw evidence');assert(measured.input.events>4&&measured.input.trusted,'Native input events were not delivered as trusted events');assert(samples.every(x=>x.art&&x.style==='alder-relief'&&x.miss===0),'Camera fell back from Relief');
  if(kind==='pan')assert(measured.input.pointerdown?.isTrusted&&measured.input.pointerup?.isTrusted&&measured.input.pointerClosurePx<.1&&measured.input.finalMoveToUpPx<.1,'Native pointerdown/move/up coordinates did not close within 0.1px');
  if(kind==='zoom')assert(inputs%2===0,'Zoom input sequence must contain complete inverse pairs');
  const beforeDetail=await p.evaluate(()=>window.integratedQA.compositionSample());
  result.beforeDetail={camera:beforeDetail.camera,quality:beforeDetail.quality};
  const restored=await settle();
  result.pointerTrace=await p.evaluate(()=>window.integratedQA.cameraInputTrace(false));
  if(kind==='pan')verifyPointerTrace(result.pointerTrace);
  await verifyCameraBytes(start,beforeDetail,authority,raw);
  await verifyCameraBytes(start,restored,authority,raw);
  if(record)result.video=(await finishVideo('relief-native-'+kind+'.webm')).video;
  result.restoredCamera=restored.camera;result.cameraOriginDeltaPx=Math.hypot(restored.camera.o.x-start.camera.o.x,restored.camera.o.y-start.camera.o.y);result.cameraScaleDelta=Math.abs(restored.camera.k-start.camera.k);
  await compareFrame(start,restored,authority,snapshot);await restoreDeskAfterCamera(restoreDesk);await settle();
 }
 function motionSummary(samples){
  const elapsed=samples.length>1?samples.at(-1).at-samples[0].at:0,intervals=samples.slice(1).map((x,i)=>x.at-samples[i].at),fps=elapsed>0?(samples.length-1)*1000/elapsed:0;
  const keys=['gpuSubmitMs','glCallMs','glResizeMs','glValidationMs','transferMs','terrainComposeMs','vegetationBuildMs','vegetationDrawMs','groundMs','drawMs','fullFrameCpuMs'];
  const timings={};for(const key of keys){const values=samples.map(x=>x[key]).filter(Number.isFinite).sort((a,b)=>a-b);timings[key]=values.length?{mean:values.reduce((a,b)=>a+b,0)/values.length,p95:values[Math.floor((values.length-1)*.95)],max:values.at(-1)}:null}
  const gpu=new Map();for(const s of samples)for(const g of s.gpuTimer?.samples||[])gpu.set(g.draw+':'+g.kind,g);
  return {elapsedMs:elapsed,fps,intervals,timings,gpu:{statuses:[...new Set(samples.map(x=>x.gpuTimer?.status).filter(Boolean))],samples:[...gpu.values()]},changed:samples.filter(x=>x.reused===false).length,transfers:samples.reduce((a,x)=>a+(x.transfers||0),0),gpuRedraws:samples.reduce((a,x)=>a+(x.gpuRedrawn||0),0)}
 }

 function percentile(values,p){const q=values.filter(Number.isFinite).sort((a,b)=>a-b);return q.length?q[Math.min(q.length-1,Math.ceil(p*q.length)-1)]:null}
 function metricSummary(values){const q=values.filter(Number.isFinite).sort((a,b)=>a-b);return q.length?{mean:q.reduce((a,b)=>a+b,0)/q.length,p50:percentile(q,.5),p95:percentile(q,.95),max:q.at(-1)}:null}
 async function runMotionLayerDiagnostic(kind,variant,mask,pattern='cyclic'){
  await p.evaluate(mask=>window.integratedQA.setMotionLayers(mask),mask);
  await fit();const start=await settle(),authority=await exactFrame(),snapshot=await saved(p);
  const beforeCamera=start.camera,box=await p.locator('#map').boundingBox(),anchor={x:box.x+box.width*.5,y:box.y+box.height*.46};
  assert(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)===document.getElementById('map'),anchor),'Motion diagnostic anchor is occluded');
  await p.evaluate(()=>{
   const map=document.getElementById('map'),events=[],listeners=[];
   for(const type of ['pointerdown','pointermove','pointerup','wheel']){
    const listener=e=>events.push({type,at:performance.now(),trusted:e.isTrusted,buttons:e.buttons??0,clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId??null,pointerType:e.pointerType??null,deltaY:e.deltaY??null});
    map.addEventListener(type,listener,true);listeners.push([type,listener])
   }
   window.__bowNativeMotionEvents={events,listeners,map}
  });
  await p.evaluate(async()=>{
   const map=document.getElementById('map'),stream=map.captureStream(60),video=document.createElement('video');
   if(typeof video.requestVideoFrameCallback!=='function')throw Error('Chromium requestVideoFrameCallback unavailable');
   video.muted=true;video.playsInline=true;video.srcObject=stream;video.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01;pointer-events:none;z-index:-1';
   document.body.append(video);video.play().catch(()=>{});
   const trace={active:false,rafIntervals:[],rafFrames:[],painted:[],videoFrames:[],lastRaf:null,lastSequence:-1,video,stream};
   function raf(now){
    if(!trace.active)return;
    if(trace.lastRaf!==null)trace.rafIntervals.push(now-trace.lastRaf);
    trace.lastRaf=now;trace.rafFrames.push(now);
    const sample=window.integratedQA.compositionSample();
    if(sample&&sample.sequence!==trace.lastSequence){trace.lastSequence=sample.sequence;trace.painted.push({at:now,...sample})}
    requestAnimationFrame(raf)
   }
   function videoFrame(now,metadata){
    if(!trace.active)return;
    const sample=window.integratedQA.compositionSample();
    trace.videoFrames.push({at:now,expectedDisplayTime:metadata.expectedDisplayTime,mediaTime:metadata.mediaTime,presentedFrames:metadata.presentedFrames,sequence:sample?.sequence??null});
    video.requestVideoFrameCallback(videoFrame)
   }
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   trace.lastSequence=window.integratedQA.compositionSample()?.sequence??-1;
   trace.active=true;trace.start=performance.now();window.__bowMotionLayerTrace=trace;requestAnimationFrame(raf);video.requestVideoFrameCallback(videoFrame)
  });
  if(kind==='pan'){
   await p.evaluate(()=>{const map=document.getElementById('map');map.addEventListener('pointerdown',e=>{window.__bowMotionPointer={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,trusted:e.isTrusted}},{once:true,capture:true})});
   await p.mouse.move(anchor.x,anchor.y);await p.mouse.down();
   const down=await p.evaluate(()=>window.__bowMotionPointer);assert(down?.trusted,'Missing trusted native pointerdown');
   await p.mouse.move(down.x+22,down.y);
   await p.evaluate(async({down,pattern})=>{
    const map=document.getElementById('map'),move=(x,y)=>map.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,pointerId:down.id,pointerType:down.type,buttons:1,clientX:x,clientY:y}));
    await new Promise(resolve=>{let i=0;function frame(){if(i===240){resolve(i);return}const t=i/240*Math.PI*4;move(down.x+(pattern==='continuous'?88*Math.sin(t):i%2?22:-22),down.y+(pattern==='continuous'?48*Math.sin(t*2):i%2?12:-12));i++;requestAnimationFrame(frame)}requestAnimationFrame(frame)})
   },{down,pattern});
   await p.mouse.move(down.x,down.y);await p.mouse.up()
  }else{
   await p.mouse.move(anchor.x,anchor.y);
   await p.evaluate(async({anchor,pattern})=>{
    const map=document.getElementById('map'),wheel=delta=>map.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:delta,clientX:anchor.x,clientY:anchor.y}));
    await new Promise(resolve=>{let i=0;function frame(){if(i===240){resolve(i);return}wheel(pattern==='continuous'?(i%8<4?10:-10):i%2?-40:40);i++;requestAnimationFrame(frame)}requestAnimationFrame(frame)})
   },{anchor,pattern})
  }
  const stopped=await p.evaluate(()=>{
   const t=window.__bowMotionLayerTrace;t.end=performance.now();t.active=false;
   const capture=window.__bowNativeMotionEvents;
   for(const [type,listener] of capture.listeners)capture.map.removeEventListener(type,listener,true);
   const video=t.video,stream=t.stream;video.pause();stream.getTracks().forEach(track=>track.stop());video.remove();
   return {start:t.start,end:t.end,rafIntervals:t.rafIntervals,rafFrames:t.rafFrames,painted:t.painted,videoFrames:t.videoFrames,input:capture.events}
  });
  const active=stopped.painted.filter(x=>x.at>=stopped.start&&x.at<=stopped.end),raf=stopped.rafIntervals.filter((x,i)=>stopped.rafFrames[i+1]>=stopped.start&&stopped.rafFrames[i+1]<=stopped.end);
  const paintIntervals=active.slice(1).map((x,i)=>x.at-active[i].at),video=stopped.videoFrames.filter(x=>x.expectedDisplayTime>=stopped.start&&x.expectedDisplayTime<=stopped.end),uniqueVideo=video.filter((x,i)=>i===0||x.sequence!==video[i-1].sequence),videoIntervals=uniqueVideo.slice(1).map((x,i)=>x.expectedDisplayTime-uniqueVideo[i].expectedDisplayTime);
  const cpu=active.map(x=>x.fullFrameCpuMs),draw=active.map(x=>x.drawMs),ground=active.map(x=>x.groundMs),drawImages=active.map(x=>x.drawImageCalls),miniImages=active.map(x=>x.miniatureDrawImageCalls),vegImages=active.map(x=>x.vegetationDrawImageCalls),terrainImages=active.map(x=>x.terrainDrawImageCalls);
  const last=await settle(),cameraDeltaPx=Math.hypot(last.camera.o.x-beforeCamera.o.x,last.camera.o.y-beforeCamera.o.y),scaleDelta=Math.abs(last.camera.k-beforeCamera.k);
  await compareFrame(start,last,authority,snapshot);
  const pointerDown=stopped.input.find(x=>x.type==='pointerdown'),pointerUp=stopped.input.findLast(x=>x.type==='pointerup');
  const moves=stopped.input.filter(x=>x.type==='pointermove'&&x.buttons===1),nativeMoves=moves.filter(x=>x.trusted),syntheticMoves=moves.filter(x=>!x.trusted),wheels=stopped.input.filter(x=>x.type==='wheel');
  const trusted=kind==='pan'
   ?!!pointerDown?.trusted&&!!pointerUp?.trusted&&nativeMoves.length>=2&&syntheticMoves.length>=150&&syntheticMoves.every(x=>x.pointerId===pointerDown.pointerId)
   :wheels.length>=150&&wheels.every(x=>!x.trusted);
  assert(trusted,'Motion diagnostic diverged from the existing sustainedMotion input path: '+JSON.stringify({kind,pointerDown,pointerUp,nativeMoves:nativeMoves.length,syntheticMoves:syntheticMoves.length,syntheticPointerIds:[...new Set(syntheticMoves.map(x=>x.pointerId))],wheels:wheels.length}));
  assert(stopped.input.length>=160,'Insufficient sustained motion input events');
  assert(active.length>=20&&uniqueVideo.length>=20,'Insufficient actual painted/captured frame evidence');
  assert(cameraDeltaPx<.1&&scaleDelta<1e-7,'Camera did not return to its exact initial state');
  const first=active[0]||{};
  return {
   variant,kind,pattern,mask,methodology:'240 RAF-synchronized synthetic events; equal input count, variable duration; FPS uses actual timestamps',elapsedMs:stopped.end-stopped.start,sparse:{activePaints:active.filter(x=>x.vegetationSparseActive===1).length,rectangles:Math.max(0,...active.map(x=>x.vegetationSparseRectangles||0)),metadataNumericBytes:Math.max(0,...active.map(x=>x.vegetationSparseMetadataBytes||0))},
   input:{events:stopped.input.length,matchesBaselineEventPath:trusted,kind:kind==='pan'?'RAF-synchronized synthetic pointermove':'RAF-synchronized synthetic wheel',nativePointerDown:!!pointerDown?.trusted,nativePointerUp:!!pointerUp?.trusted,nativeMoves:nativeMoves.length,syntheticMoves:syntheticMoves.length,syntheticWheels:wheels.filter(x=>!x.trusted).length},
   painted:{fps:paintIntervals.length?(active.length-1)*1000/(active.at(-1).at-active[0].at):0,frames:active.length,intervalsMs:metricSummary(paintIntervals)},
   browserPresented:{fps:videoIntervals.length?(uniqueVideo.length-1)*1000/(uniqueVideo.at(-1).expectedDisplayTime-uniqueVideo[0].expectedDisplayTime):0,frames:uniqueVideo.length,captureCallbacks:video.length,intervalsMs:metricSummary(videoIntervals),presentedFrames:video.at(-1)?.presentedFrames??0},
   raf:{callbacks:raf.length+1,intervalsMs:metricSummary(raf)},
   cpu:{fullFrameMs:metricSummary(cpu),drawMs:metricSummary(draw),groundMs:metricSummary(ground),terrainComposeMs:metricSummary(active.map(x=>x.terrainComposeMs)),vegetationDrawMs:metricSummary(active.map(x=>x.vegetationDrawMs)),vegetationBuildMs:metricSummary(active.map(x=>x.vegetationBuildMs))},
   drawImage:{total:metricSummary(drawImages),miniatures:metricSummary(miniImages),vegetation:metricSummary(vegImages),terrain:metricSummary(terrainImages)},
   surfaces:{vegetation:{count:first.vegetationSurfaceCount,bytes:first.vegetationSurfaceBytes,pixels:first.vegetationSurfacePixels,maxWidth:first.vegetationSurfaceMaxWidth,maxHeight:first.vegetationSurfaceMaxHeight,sourceBlitPixels:metricSummary(active.map(x=>x.vegetationBlitSourcePixels)),destinationBlitPixels:metricSummary(active.map(x=>x.vegetationBlitDestinationPixels)),visibleTrees:first.vegetationVisibleCount},miniatures:{count:first.miniatureCount,surfaceCount:first.miniatureSurfaceCount,bytes:first.miniatureSurfaceBytes,maxWidth:first.miniatureSurfaceMaxWidth,maxHeight:first.miniatureSurfaceMaxHeight,sourcePixels:metricSummary(active.map(x=>x.miniatureSourcePixels)),destinationPixels:metricSummary(active.map(x=>x.miniatureDestinationPixels))},terrain:{count:first.terrainSurfaceCount,bytes:first.terrainSurfaceBytes,pixels:first.terrainSurfacePixels,maxWidth:first.terrainSurfaceMaxWidth,maxHeight:first.terrainSurfaceMaxHeight,sourceBlitPixels:metricSummary(active.map(x=>x.terrainBlitSourcePixels)),destinationBlitPixels:metricSummary(active.map(x=>x.terrainBlitDestinationPixels))}},
   camera:{before:beforeCamera,after:last.camera,deltaPx:cameraDeltaPx,scaleDelta},sampleCount:active.length
  }
 }
 async function runStrategicMotionDiagnostic(){
  await fit();const initial=await settle(),authority=await exactFrame(),snapshot=await saved(p),layout=await layoutEvidence();
  assert.equal(layout.map.rect.width,viewport.width);assert.equal(layout.map.rect.height,viewport.height);
  assert.equal(layout.map.deviceDpr,1);assert.equal(layout.map.effectiveDpr,1);
  assert.equal(initial.stats.terrain.backend,'relief-cache');assert.equal(initial.stats.fieldStyle,'alder-relief');
  const baselineState={authoritySHA256:sha(JSON.stringify(authority)),saveSHA256:sha(JSON.stringify(snapshot)),armyCount:initial.units.length,represented:initial.stats.represented,trees:initial.stats.environment.trees,viewport,dpr:layout.map.deviceDpr,backing:layout.map.backing,camera:initial.camera};
  await p.evaluate(mask=>window.integratedQA.setMotionLayers(mask),{vegetation:true,miniatures:true});
  await fit();
  for(const kind of ['pan','zoom']){
   const box=await p.locator('#map').boundingBox(),at={x:box.x+box.width*.5,y:box.y+box.height*.46};
   if(kind==='pan'){
    await p.mouse.move(at.x,at.y);await p.mouse.down();
    for(let i=0;i<60;i++){const t=i/60*Math.PI*4;await p.mouse.move(at.x+Math.sin(t*1.4)*28,at.y+Math.sin(t*.95)*20);await p.waitForTimeout(16)}
    await p.mouse.move(at.x,at.y);await p.mouse.up()
   }else{
    await p.mouse.move(at.x,at.y);for(let i=0;i<60;i++){await p.mouse.wheel(0,i%2===0?-40:40);await p.waitForTimeout(16)}
   }
   await fit()
  }
  await settle();
  const variants=[
   {name:'A-full-relief',mask:{vegetation:true,miniatures:true}},
   {name:'B-no-vegetation',mask:{vegetation:false,miniatures:true}},
   {name:'C-no-miniatures',mask:{vegetation:true,miniatures:false}}
  ],results=[];
  for(const variant of variants)for(const kind of ['pan','zoom'])results.push(await runMotionLayerDiagnostic(kind,variant.name,variant.mask));
  await p.evaluate(mask=>window.integratedQA.setMotionLayers(mask),{vegetation:true,miniatures:true});await fit();
  const restored=await settle();await compareFrame(initial,restored,authority,snapshot);
  return {baselineState,layout,results,methodology:{syntheticEventsPerDiagnostic:240,diagnosticDuration:'Variable wall time; equal input event count, not equal duration; FPS uses actual timestamps',inputs:'same RAF-synchronized DOM-handler stress as the original sustainedMotion qualification: trusted pointerdown/up for pan and high-rate synthetic pointermove/wheel events through existing camera handlers; no direct camera mutation',warmup:'one matched 1-second pan and zoom with full Relief',browserPresentation:'canvas.captureStream(60) plus requestVideoFrameCallback; unique canvas paint sequences counted',raf:'requestAnimationFrame callback timestamps',painted:'compositionSample paint sequence changes',layers:'B disables only Relief vegetation drawImage composition; C disables only miniature sprite composition; source geometry, tree population, regiment representation, terrain, camera and authority remain unchanged'}};
 }

 async function captureSparsePair(variants,kind){
  const frames=[];
  for(const {name,mask} of variants){
   await p.evaluate(mask=>window.integratedQA.setMotionLayers(mask),mask);await fit();const original=await settle(),authority=await exactFrame(),snapshot=await saved(p);
   const box=await p.locator('#map').boundingBox(),at={x:box.x+box.width*.5,y:box.y+box.height*.46};
   await p.mouse.move(at.x,at.y);
   if(kind==='pan'){await p.evaluate(()=>document.querySelector('#map').addEventListener('pointerdown',e=>{window.__bowSparsePointer={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY}},{once:true,capture:true}));await p.mouse.down()}
   try{
    const result=await p.evaluate(async({kind,at})=>{
     const map=document.querySelector('#map'),down=window.__bowSparsePointer;
     const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const output=[],moves=kind==='pan'?[[22,0],[-22,-12],[22,12],[-88,48],[88,-48]]:[[40,0],[-40,0],[10,0],[10,0],[-20,0]];
     for(const [x,y] of moves){
      if(kind==='pan')map.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,buttons:1,pointerId:down.id,pointerType:down.type,clientX:down.x+x,clientY:down.y+y}));
      else map.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:x,clientX:at.x,clientY:at.y}));
      await paint();const sample=window.integratedQA.compositionSample();
      if(!sample||sample.detailReady)throw Error('Parity probe did not sample motion composition');
      output.push({png:map.toDataURL('image/png').split(',')[1],sample});
     }return output
    },{kind,at});
    for(let i=0;i<result.length;i++){const frame=result[i],file=name+'-'+kind+'-'+i+'.png',bytes=Buffer.from(frame.png,'base64');await writeFile(resolve(out,file),bytes);frames.push({name,kind,index:i,file,sha256:sha(bytes),sample:frame.sample})}
   }finally{if(kind==='pan'){const down=await p.evaluate(()=>window.__bowSparsePointer);await p.mouse.move(down.x,down.y);await p.mouse.up()}}
   await fit();await compareFrame(original,await settle(),authority,snapshot)
  }
  const pairs=[];
  for(let i=0;i<5;i++){const a=frames[i],b=frames[i+5];assert.deepEqual(a.sample.camera,b.sample.camera);assert(b.sample.vegetationSparseActive===1,'Parity did not sample sparse composition');pairs.push({baseline:a,candidate:b,pixels:await comparePixels(a,b)})}
  return pairs
 }
 async function runSparseComparison(){
  await fit();const initial=await settle(),authority=await exactFrame(),snapshot=await saved(p);
  const baselineState={camera:initial.camera,viewport,trees:initial.stats.environment.trees,represented:initial.stats.represented,authoritySHA256:sha(JSON.stringify(authority)),saveSHA256:sha(JSON.stringify(snapshot))};
  // Reconstruct the already admitted plan once, outside timing, on the same original sources.
  const preflight=await p.evaluate(()=>window.integratedQA.inspectSparseVegetation());assert(preflight.gate.passed,'Sparse preflight gate failed on comparison build');
  const variants=[{name:'baseline',mask:{vegetation:true,miniatures:true}},{name:'candidate',mask:{vegetation:true,miniatures:true,sparseVegetation:true}}];
  const results=[],originalQualification=[],parity=[];
  details.sparseComparison={baselineState,plan:{gate:preflight.gate,rectangles:preflight.bands.reduce((n,b)=>n+b.regions.length,0),occupancy:preflight.occupancy},results,originalQualification,parity};
  for(const variant of variants){
   await p.evaluate(mask=>window.integratedQA.setMotionLayers(mask),variant.mask);await fit();
   for(const kind of ['pan','zoom']){
    await fit();const q=await sustainedMotion(kind,'strategic');originalQualification.push({variant:variant.name,kind,fps:q.fps,inputs:q.inputs,changed:q.changed,transfers:q.transfers,gpuRedraws:q.gpuRedraws,intervals:q.intervals,timings:q.timings});
   }
   for(const pattern of ['cyclic','continuous'])for(const kind of ['pan','zoom']){
    results.push(await runMotionLayerDiagnostic(kind,variant.name,variant.mask,pattern));
    await writeFile(resolve(out,'sparse-comparison.json'),JSON.stringify(details.sparseComparison,null,2));
   }
  }
  for(const kind of ['pan','zoom'])parity.push(...await captureSparsePair(variants,kind));
  await p.evaluate(mask=>window.integratedQA.setMotionLayers(mask),variants[0].mask);await fit();await compareFrame(initial,await settle(),authority,snapshot);
  assert.equal(errors.length,0,JSON.stringify(errors));await writeFile(resolve(out,'sparse-comparison.json'),JSON.stringify(details.sparseComparison,null,2));
  assert(originalQualification.filter(x=>x.variant==='candidate').every(x=>x.fps>=30),'Original 30 FPS qualification failed');
  assert(results.filter(x=>x.variant==='candidate').every(x=>x.sparse.activePaints>0&&x.browserPresented.fps>=30),'Candidate capture FPS below 30 or sparse path inactive');
  assert(parity.every(x=>x.pixels.changedFraction<=.05),'Sparse motion pixel parity failed');
 }

 async function sustainedMotion(kind,scaleName,backend='relief-cache'){
  const original=await settle(),authority=await exactFrame(),snapshot=await saved(p),raw=await saveBytes();
  await p.evaluate(()=>window.integratedQA.cameraInputTrace(true));
  assert(!original.playing&&authority);const at=await p.evaluate(()=>{const m=document.getElementById('map'),b=m.getBoundingClientRect();for(const [x,y] of [[.5,.46],[.6,.44],[.4,.46],[.55,.57]]){const px=b.left+b.width*x,py=b.top+b.height*y;if(document.elementFromPoint(px,py)===m)return {x:px,y:py}}return null});assert(at,'Sustained motion anchor obscured');
  if(kind==='pan')await p.evaluate(()=>{const m=document.getElementById('map');m.addEventListener('pointerdown',e=>{window.__reliefPointer={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY}},{once:true,capture:true})});
  await p.evaluate(()=>{const m=document.getElementById('map'),trace={samples:[],events:[],prev:-1,active:true};for(const type of ['pointerdown','pointermove','pointerup','wheel'])m.addEventListener(type,e=>{if(trace.active)trace.events.push({type,at:performance.now(),sequence:window.integratedQA.compositionSample()?.sequence??-1,clientX:e.clientX,clientY:e.clientY,buttons:e.buttons,pointerId:e.pointerId??null,pointerType:e.pointerType??null,isTrusted:e.isTrusted,deltaY:e.deltaY??null})},true);function frame(now){if(!trace.active)return;const r=window.integratedQA.compositionSample();if(r&&r.sequence!==trace.prev){trace.samples.push({at:now,...r});trace.prev=r.sequence}requestAnimationFrame(frame)}window.__reliefMotion=trace;requestAnimationFrame(frame)});
  let nativeDown=null,mouseDown=false,measured;
  try{
   if(kind==='pan'){await p.mouse.move(at.x,at.y);await p.mouse.down();mouseDown=true;nativeDown=await p.evaluate(()=>window.__reliefPointer);assert(nativeDown,'Missing actual native pointerdown');await p.mouse.move(nativeDown.x+22,nativeDown.y)}
   measured=await p.evaluate(async({kind,at,down})=>{const m=document.getElementById('map'),pointer=window.__reliefPointer;let i=0;const pan=(x,y)=>m.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,pointerId:pointer.id,pointerType:pointer.type,buttons:1,clientX:x,clientY:y}));const zoom=delta=>m.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:delta,clientX:at.x,clientY:at.y}));if(kind==='pan'&&!down)throw Error('Missing captured native pointerdown');await new Promise(ok=>{const started=performance.now();function frame(now){if(now-started>=4000&&i%2===0){ok();return}if(kind==='pan')pan(down.x+(i%2?22:-22),down.y+(i%2?12:-12));else zoom(i%2?-40:40);i++;requestAnimationFrame(frame)}requestAnimationFrame(frame)});return {inputs:i}},{kind,at,down:nativeDown});
     if(mouseDown)await returnMouse(nativeDown);
  }finally{if(mouseDown)await p.mouse.up()}
  await p.waitForFunction(kind=>{const t=window.__reliefMotion,r=window.integratedQA.compositionSample(),events=t?.events||[],last=kind==='pan'?events.findLast(e=>e.type==='pointerup'):events.findLast(e=>e.type==='wheel');return !!last&&!!r&&r.sequence>last.sequence},kind,{timeout:10000});
  const observed=await p.evaluate(()=>{const t=window.__reliefMotion;t.active=false;const e=t.events,down=e.find(x=>x.type==='pointerdown'),up=e.findLast(x=>x.type==='pointerup'),moves=e.filter(x=>x.type==='pointermove'&&x.buttons===1),wheels=e.filter(x=>x.type==='wheel'),lastMove=moves.at(-1)||null;return {samples:t.samples,events:e.length,down,up,nativeMoves:moves.filter(x=>x.isTrusted).length,syntheticMoves:moves.filter(x=>!x.isTrusted).length,wheels:wheels.length,trustedWheels:wheels.filter(x=>x.isTrusted).length,pointerClosurePx:down&&up?Math.hypot(down.clientX-up.clientX,down.clientY-up.clientY):null,lastMove,returnFromDownPx:down&&lastMove?Math.hypot(down.clientX-lastMove.clientX,down.clientY-lastMove.clientY):null,lastMoveToUpPx:lastMove&&up?Math.hypot(lastMove.clientX-up.clientX,lastMove.clientY-up.clientY):null,moveTrusted:moves.filter(x=>x.pointerId===down?.pointerId).length===moves.length}});
  const result={kind,scale:scaleName,backend,inputs:measured.inputs,...motionSummary(observed.samples),samples:observed.samples,inputEvidence:{events:observed.events,pointerdown:observed.down,pointerup:observed.up,nativePointerMoves:observed.nativeMoves,syntheticPointerMoves:observed.syntheticMoves,wheelEvents:observed.wheels,trustedWheelEvents:observed.trustedWheels,pointerClosurePx:observed.pointerClosurePx,returnFromDownPx:observed.returnFromDownPx,lastMoveToUpPx:observed.lastMoveToUpPx,firstMove:observed.down?observed.lastMove:null,lastMove:observed.lastMove},scope:'RAF-synchronized DOM-handler stress; real pointerdown and pointerup, synthetic high-rate pointermove/wheel events dispatched through the existing native DOM handlers; all pointer coordinates anchored to the browser-reported pointerdown; separate native input cadence test; no direct camera mutation'};
  details.motionProfiles??=[];details.motionProfiles.push(result);
  assert(result.inputs>=2&&result.samples.length>=2&&result.changed>=2,'Insufficient continuously changing camera evidence');assert(result.samples.every(x=>x.art&&x.backend===backend&&x.style==='alder-relief'&&x.miss===0),'Relief motion fell back or lost coverage');
  if(kind==='pan'){assert(observed.down?.isTrusted&&observed.up?.isTrusted&&observed.pointerClosurePx<.1,'Native pointerdown/up coordinates did not close within 0.1px');assert(observed.lastMove?.isTrusted&&observed.returnFromDownPx<.1&&observed.lastMoveToUpPx<.1,'Final native pointermove did not return to the actual pointerdown coordinate');assert(observed.moveTrusted,'Pointer identity changed during captured movement')}
  if(backend==='relief-cache'){assert(result.changed>=result.samples.length-3,'Continuous camera handler stress did not change camera on each painted frame');assert(result.samples.slice(2,-1).every(x=>x.transfers===0),'Repeated GPU-to-Canvas transfer during active movement')}
  const beforeDetail=await p.evaluate(()=>window.integratedQA.compositionSample());
  const restored=await settle();
  result.pointerTrace=await p.evaluate(()=>window.integratedQA.cameraInputTrace(false));
  result.beforeDetail={camera:beforeDetail.camera,quality:beforeDetail.quality};
  if(kind==='pan')verifyPointerTrace(result.pointerTrace);
  await verifyCameraBytes(original,beforeDetail,authority,raw);
  await verifyCameraBytes(original,restored,authority,raw);
  result.restoredCamera=restored.camera;result.cameraOriginDeltaPx=Math.hypot(restored.camera.o.x-original.camera.o.x,restored.camera.o.y-original.camera.o.y);await compareFrame(original,restored,authority,snapshot);return result
 }
 async function qualifyMotionScale(name){
  const original=await settle(),authority=await exactFrame(),snapshot=await saved(p);
  for(const kind of ['pan','zoom'])await sustainedMotion(kind,name);
  // Same art and camera, instrument old pipeline on both overview and a
  // non-overview scale, including a close/usually treeless viewport.
  await p.evaluate(()=>window.integratedQA.setReliefPipeline('direct'));pipelineProfile='relief-direct';
  await settle();for(const kind of ['pan','zoom'])await sustainedMotion(kind,name,'relief-direct');
  await p.evaluate(()=>window.integratedQA.setReliefPipeline('cache'));pipelineProfile='relief-cache';
  await compareFrame(original,await settle(),authority,snapshot);
 }
 async function resourceLifecycle(){
  await fit();const original=await settle(),authority=await exactFrame(),snapshot=await saved(p),before=await p.evaluate(()=>window.integratedQA.reliefResources());assert.equal(before.created,before.released+1);
  const supported=await p.evaluate(()=>window.integratedQA.loseRelief());assert(supported,'Chromium WEBGL_lose_context unavailable');await p.locator('#relief-retry').waitFor({state:'visible',timeout:15000});surfaceProfile='control';const fallback=await settle();await compareFrame(original,fallback,authority,snapshot);const lost=await p.evaluate(()=>window.integratedQA.reliefResources());assert(!lost.active&&lost.created===lost.released);
  // Emulate a device without WebGL2 at the real canvas boundary only.
  await p.evaluate(()=>{const proto=HTMLCanvasElement.prototype,original=proto.getContext;window.__reliefRestoreContext=()=>{proto.getContext=original};proto.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)}});
  try{await tap('#relief-retry');await p.waitForFunction(()=>document.querySelector('#integrated-status')?.textContent.includes('requires WebGL2'));await settle()}finally{await p.evaluate(()=>window.__reliefRestoreContext())}
  await tap('#relief-retry');surfaceProfile='alder-relief';const recovered=await settle();await compareFrame(original,recovered,authority,snapshot);const after=await p.evaluate(()=>window.integratedQA.reliefResources());assert(after.active&&after.created===after.released+1&&after.created===before.created+1);details.resourceLifecycle={before,lost,after,unavailableEmulated:true,actualContextLoss:true,cameraAndAuthorityUnchanged:true};
 }
 async function verifyFireEditing(){
  const initial=await saved(p),u=initial.state.units.find(v=>v.side===0&&v.type==='archer'&&v.n>0&&!v.rout);assert(u);
  await roster([u.id]);await tap('#intent-advanced > summary');assert(await p.locator('#intent-fire').isVisible());
  const before=(await saved(p)).orders;await tap('#intent-fire');const off=(await saved(p)).orders;assert.equal(off[u.id].fireAllowed,false);assert.deepEqual(off[u.id].path,before[u.id].path);
  await tap('#undo');assert.deepEqual((await saved(p)).orders,before);await tap('#redo');assert.deepEqual((await saved(p)).orders,off);
  await tap('#intent-fire');assert.equal((await saved(p)).orders[u.id].fireAllowed,true);await tap('#undo');assert.deepEqual((await saved(p)).orders,off);await tap('#undo');assert.deepEqual((await saved(p)).orders,before);
  await p.reload();await p.waitForFunction(()=>window.integratedQA?.ready===true);await tap('#resume');await phase('plan');await settle();const reloaded=await saved(p);assert.deepEqual(reloaded.orders,before);if(prototype)assert.deepEqual(reloaded.state.terrain,initial.state.terrain,'Alder geography changed during restoration');details.intentPersistence={unit:u.id,undoRedo:true,reloaded:true,firePolicy:true};
 }
 async function pairedPlayback(){await measurePlayback(profile);if(prototype){const before=await settle(),authority=await exactFrame(),snapshot=await saved(p);await p.evaluate(()=>window.integratedQA.setReliefPipeline('direct'));pipelineProfile='relief-direct';const control=await settle();await compareFrame(before,control,authority,snapshot);await measurePlayback(profile);await p.evaluate(()=>window.integratedQA.setReliefPipeline('cache'));pipelineProfile='relief-cache';const restored=await settle();await compareFrame(before,restored,authority,snapshot)}await p.locator('#speed').selectOption('4')}
 async function intentAttack(){
  const state=(await saved(p)).state;
  const friends=state.units.filter(u=>u.side===0&&u.n>0&&!u.rout&&u.type!=='guard');
  const enemies=state.units.filter(u=>u.side===1&&u.n>0&&!u.rout);
  let issued=0;
  for(const u of friends){
   const target=[...enemies].sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];if(!target)break;
   await roster([u.id]);await fit();await tap('#orders [data-kind="attack"]');await tick();
   const pt=await p.evaluate(({x,y})=>{const el=document.getElementById('map'),cam=el.paintedCamera,b=el.getBoundingClientRect(),px=b.left+cam.o.x+(cam.portrait?cam.H-y:x)*cam.k,py=b.top+cam.o.y+(cam.portrait?x:y)*cam.k;return {x:px,y:py,clear:document.elementFromPoint(px,py)===el}},{x:target.x,y:target.y});
   if(!pt.clear){await clearSelection(p);continue}
   if(mobile)await p.touchscreen.tap(pt.x,pt.y);else await p.mouse.click(pt.x,pt.y);
   const order=(await saved(p)).orders[u.id];assert(order?.intentVersion===2&&['attack','shoot','advance'].includes(order.kind),'Native intent not saved');issued++;
  }
  return issued;
 }
 async function beginVideo(){
  await p.evaluate(()=>{
   const map=document.querySelector('#map'),copy=document.createElement('canvas');
   copy.width=map.width;copy.height=map.height;
   const ctx=copy.getContext('2d',{alpha:false}),stream=copy.captureStream(0),[track]=stream.getVideoTracks();
   const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'}),chunks=[],startedAt=performance.now(),samples=[];
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   const sample=()=>{
    const r=window.integratedQA.compositionSample();
    track.requestFrame();ctx.drawImage(map,0,0,copy.width,copy.height);
    samples.push({at:performance.now()-startedAt,sequence:r?.sequence,quality:r?.quality,frame:r?.frame,playing:r?.playing,contact:r?.physicalContact})
   };
   rec.start(200);sample();
   window.__ashfordClip={stream,rec,chunks,startedAt,samples,timer:setInterval(sample,50)}
  })
 }
 async function recordReliefTransition(){
  const start=await settle(),authority=await exactFrame(),raw=await saveBytes();
  const map=p.locator('#map'),box=await map.boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.46;
  const record=!mobile&&engine==='chromium';
  await p.evaluate(()=>{
   const trace={active:true,frames:[],samples:[],stages:[],previous:0,previousStage:window.integratedQA.reliefDetailStep()?.serial};
   window.__detailTrace=trace;
   function read(now){
    if(!trace.active)return;
    trace.frames.push(now);
    const stage=window.integratedQA.reliefDetailStep();
    if(stage&&trace.previousStage!==stage.serial){
     trace.previousStage=stage.serial;trace.stages.push(stage)
    }
    const sample=window.integratedQA.compositionSample();
    if(sample&&sample.sequence!==trace.previous){
     trace.previous=sample.sequence;trace.samples.push({at:now,...sample})
    }
    requestAnimationFrame(read)
   }
   requestAnimationFrame(read)
  });
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+35,y+17);await p.mouse.up();
  const stop=await p.evaluate(()=>performance.now());
  await p.waitForFunction(seq=>{const r=window.integratedQA.compositionSample();return r.sequence>seq&&r.quality==='motion-preview'},start.paintSequence);
  const beforeDetail=await p.evaluate(()=>window.integratedQA.compositionSample());
  const settled=await settle();
  const duration=await p.evaluate(()=>performance.now()-window.__detailTrace.frames[0]);
  const trace=await p.evaluate(()=>{const t=window.__detailTrace;t.active=false;return t});
  const native=trace.samples.find(r=>r.at>=stop&&r.detailReady&&r.camera.o.x===settled.camera.o.x&&r.camera.o.y===settled.camera.o.y);
  assert(native,'Missing settled frame on the restoration timeline');
  const frames=trace.frames.filter(at=>at>=stop&&at<=native.at),intervals=frames.slice(1).map((t,i)=>t-frames[i]);
  const nativePNG=await shot('relief-transition-settled');
  async function pan(from,to){await p.mouse.move(...from);await p.mouse.down();await p.mouse.move(...to);await p.mouse.up()}
  const from=[x,y],to=[x+35,y+17];
  await pan(to,from);await settle();
  if(record){await beginVideo();await p.waitForTimeout(250)}
  await pan(from,to);
  await p.waitForFunction(()=>window.integratedQA.compositionSample()?.quality==='motion-preview');
  const preview=await p.evaluate(()=>window.integratedQA.compositionSample());
  sameCamera(preview.camera,settled.camera);
  const previewPNG=await shot('relief-transition-preview');
  await settle();
  if(record)await p.waitForTimeout(400);
  const video=record?(await finishVideo('relief-motion-transition.webm')).video:null;
  if(video){
   const preview=video.samples.findIndex(x=>x.quality==='motion-preview');
   assert(preview>0&&video.samples.slice(preview+1).some(x=>x.quality==='native-density'),'Video sampling missed the change from preview to native density')
  }
  details.motionTransition={beforeDetail,settledCamera:settled.camera,previewPNG,nativePNG,totalCaptureMs:duration,
   restoreMs:native.at-stop,intervals,samples:trace.samples,stages:trace.stages,video};
  await verifyCameraBytes(beforeDetail,settled,authority,raw);
  await pan(to,from);
  await verifyCameraBytes(start,await settle(),authority,raw);
 }
 async function finishVideo(name='ashford-execution.webm',frameRequests=[]){
  const v=await p.evaluate(async()=>{const {rec,stream,chunks,startedAt,timer,samples}=window.__ashfordClip;clearInterval(timer);await new Promise((ok,fail)=>{rec.onstop=ok;rec.onerror=fail;rec.stop()});stream.getTracks().forEach(t=>t.stop());const b=new Uint8Array(await new Blob(chunks,{type:rec.mimeType}).arrayBuffer());let binary='';for(let i=0;i<b.length;i+=32768)binary+=String.fromCharCode(...b.subarray(i,i+32768));const digest=await crypto.subtle.digest('SHA-256',b);return {bytes:b.length,data:btoa(binary),sha:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join(''),startedAt,samples}});
  const file=resolve(out,name);await writeFile(file,Buffer.from(v.data,'base64'));const actual=await readFile(file);assert.equal(actual.length,v.bytes);assert.equal(sha(actual),v.sha);
  const ff=spawnSync('ffprobe',['-v','error','-show_streams','-of','json',file]);assert.equal(ff.status,0,ff.stderr?.toString());const streams=JSON.parse(ff.stdout.toString()).streams;assert(streams.some(s=>s.codec_type==='video'&&s.codec_name==='vp8'));assert(!streams.some(s=>s.codec_type==='audio'));const decode=spawnSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',file,'-map','0:v:0','-f','null','-']);assert.equal(decode.status,0,decode.stderr?.toString());
  const hashes=spawnSync('ffmpeg',['-nostdin','-v','error','-i',file,'-map','0:v:0','-f','framemd5','-'],{encoding:'utf8'});
  assert.equal(hashes.status,0,hashes.stderr);
  const decoded=hashes.stdout.split('\n').filter(line=>line&&!line.startsWith('#')).map(line=>line.split(',').at(-1).trim());
  const distinct=new Set(decoded).size;
  assert(decoded.length>=8&&distinct>=2,`Insufficient video evidence in ${name}: ${decoded.length} frames, ${distinct} distinct`);
  const video={file:name,bytes:actual.length,sha256:v.sha,streams,decodedFrames:decoded.length,distinctFrames:distinct,samples:v.samples,capture:'live game canvas sampled at 20 Hz; full interface in original PNGs'};
  const frames=[];for(const request of frameRequests){const path=resolve(out,request.file),extract=spawnSync('ffmpeg',['-nostdin','-v','error','-ss',String(Math.max(0,request.seconds)),'-i',file,'-frames:v','1','-y',path]);assert.equal(extract.status,0,extract.stderr?.toString());const bytes=await readFile(path);frames.push({file:request.file,seconds:request.seconds,bytes:bytes.length,sha256:sha(bytes)})}
  if(name==='ashford-execution.webm')details.video=video;
  return {video,frames,startedAt:v.startedAt}
 }
 try{
  await p.goto(url+'?view=candidate&commandStyle=field'+(hud?'&fieldArt=before&interfaceArt=command-hud'+(geography?'&battlefield=alder-reach&surface=relief':''):'&fieldArt=living-tactical-atlas')+(mobile&&!prototype?'':'&review=1&compositionReview=1'));await p.waitForFunction(()=>window.integratedQA?.ready===true);
  await p.locator('#seed').fill(geography?'Alder Reach':'Ashford muster');await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption(geography?'alder-reach':'plain');await p.locator('#objective').selectOption('time');await p.locator('#duration').selectOption('360');await p.locator('#visibility').selectOption('open');
  for(const side of [0,1]){await p.locator('#army-side').selectOption(String(side));await tap('#compact')}await p.locator('#army-side').selectOption('0');details.army=await shot('army');const coldStart=Date.now();await tap('#start');await phase('deploy');const cold=await settle();details.coldPreparation={wallMs:Date.now()-coldStart,terrain:cold.stats.terrain};if(geography)assert(details.coldPreparation.wallMs<=90000,'Complete cold surface preparation exceeded 90 seconds');
  if(!mobile&&process.env.BOW_MOTION_DIAGNOSTIC!=='1')await pair('01-deployment');
  if(hud){const box=await layoutEvidence();assert(Math.abs(box.map.rect.width-viewport.width)<1&&Math.abs(box.map.rect.height-viewport.height)<1,'Map does not fill viewport');assert.equal(box.map.rect.x,0);assert.equal(box.map.rect.y,0);details.fullViewport=box.map.rect}const initial=(await saved(p)).state;assert.equal(initial.bounds.width,1200);assert.equal(initial.bounds.height,900);details.initial=initial;if(geography){assert.equal(initial.terrain.geography,'alder-reach-v1');assert(initial.terrain.lab);const F=E.forState(initial),t=initial.terrain;assert.equal(F.sample(t,F.riverX(t,t.ford),t.ford).move,.76);assert.equal(F.sample(t,F.riverX(t,t.ford),t.ford).water,false);assert.equal(initial.units.reduce((n,u)=>n+u.n,0),816);}
  const designUnit=initial.units.find(u=>u.side===0&&u.type==='spear');assert(designUnit);const camBefore=(await settle()).camera;await roster([designUnit.id]);if(hud){sameCamera(camBefore,(await settle()).camera);const chosen=await layoutEvidence();assert(chosen.map.hitFraction>.40&&!chosen.horizontalOverflow,'Selected HUD obscures field');await tap('#sheet');sameCamera(camBefore,(await settle()).camera);await tap('#sheet');sameCamera(camBefore,(await settle()).camera);details.selection=await shot('selected-regiment');details.selectedLayout=chosen;}await tap('#intent-formation > summary');await tap('#intent-square');const formed=(await saved(p)).state.units.find(u=>u.id===designUnit.id);assert.equal(formed.n,designUnit.n);assert.equal(formed.form,'block');assert.equal(formed.cols,11);details.formation=await shot('formation');await tap('#intent-formation > summary');await clearSelection(p);if(hud)sameCamera(camBefore,(await settle()).camera);
  await tap('#confirm');await phase('plan');await fit();
  if(prototype&&process.env.BOW_MOTION_DIAGNOSTIC==='1'){
   await runSparseComparison();details.passed=true;return
  }
  if(prototype){await cameraMotion('pan');await cameraMotion('zoom');await qualifyMotionScale('strategic');await resourceLifecycle();await tap('#integrated-camera');await settle();await tap('#plus');await settle();await qualifyMotionScale('tactical');await recordReliefTransition();if(mobile)details.mobileTactical=await shot('mobile-tactical');await tap('#integrated-camera');await settle();await fit()}
  if(!mobile){
   await pair('02-strategic');
   await tap('#integrated-camera');await settle();await tap('#plus');await settle();await pair('03-tactical');
   await tap('#integrated-camera');await settle();await fit();
  }
  const foot=initial.units.find(u=>u.side===0&&u.type==='spear'),horse=initial.units.find(u=>u.side===0&&u.type==='lightHorse');assert(foot&&horse);
  if(!mobile){if(prototype){await tap('#integrated-camera');await settle()}await roster([foot.id]);await tap('#focus');const focused=await settle();if(prototype)assert(Math.abs(focused.camera.k-14)<.03,'Native close focus did not reach 14px/m');await pair('04-close');await clearSelection(p);if(prototype){await roster([horse.id]);await tap('#focus');const cavalry=await settle(),authority=await exactFrame(),snapshot=await saved(p);details.cavalry={original:await shot('13-cavalry'),baseline:await matchedReference('13-cavalry',cavalry,authority,snapshot),stats:cavalry.stats,camera:cavalry.camera};await clearSelection(p);await tap('#integrated-camera');await settle();await fit()}}
  if(prototype){await tap('#integrated-camera');await settle();await roster([foot.id]);await tap('#focus');const close=await settle();assert(Math.abs(close.camera.k-14)<.03,'Native focus did not reach 14px/m');await clearSelection(p);await settle();await qualifyMotionScale('close-14');if(mobile)details.mobileClose=await shot('mobile-close-14');await tap('#integrated-camera');await settle();await fit()}
  await route([foot.id,horse.id],{x:foot.x+100,y:foot.y+15});
  if(!mobile){await pair('05-group-plan');if(!hud){await p.locator('#review-style').selectOption('ledger');await tick();const ledger=await shot('05-ledger');details.ledger=ledger;await p.locator('#review-style').selectOption('field')}await fit();await intentAttack();await fit();await verifyFireEditing();await fit()}
  else{details.mobilePlan=await shot(layout+'-group-plan');details.mobileHit=await p.evaluate(()=>{const m=document.getElementById('map'),b=m.getBoundingClientRect(),step=12;let n=0,ok=0;for(let x=b.left+6;x<b.right;x+=step)for(let y=b.top+6;y<b.bottom;y+=step){n++;if(document.elementFromPoint(x,y)===m)ok++}return {ratio:ok/n,horizontalOverflow:document.documentElement.scrollWidth>innerWidth}});assert(!details.mobileHit.horizontalOverflow&&details.mobileHit.ratio>.40)}
  let contact=false;
  for(let i=0;i<(mobile&&!prototype?1:12);i++){
   if(i>0){await intentAttack();if(i===2){const st=(await saved(p)).state,u=st.units.find(x=>x.side===0&&x.type==='spear'&&x.n>0&&!x.rout);if(u){await roster([u.id]);await tap('#orders [data-kind="hold"]');await tap('#intent-advanced > summary');await p.locator('#intent-posture').selectOption('brace');await tap('#orders [data-kind="hold"]');assert.equal((await saved(p)).orders[u.id].kind,'brace');details.defense=await shot('defense');await tap('#intent-advanced > summary');}}if(i===4){const st=(await saved(p)).state,u=st.units.find(x=>x.side===0&&x.type==='spear'&&x.n>0&&!x.rout);if(u){await route([u.id],{x:Math.max(30,u.x-60),y:u.y},'retreat');details.retreat=await shot('withdrawal')}}}
   const start=await startRound();
   if(i===0&&!mobile){await pauseAt(8);await pair('06-execution');await pairedPlayback();if(!prototype){await beginVideo();const at=await p.evaluate(()=>{const m=document.querySelector('#map');for(const [x,y] of [[innerWidth*.5,innerHeight*.46],[innerWidth*.6,innerHeight*.44]])if(document.elementFromPoint(x,y)===m)return {x,y};return null});assert(at,'Video camera anchor occluded');await p.mouse.move(at.x,at.y);await p.mouse.wheel(0,-160);await p.waitForTimeout(600);await p.mouse.down();await p.mouse.move(at.x+50,at.y+22,{steps:12});await p.mouse.up();await p.waitForTimeout(700);await fit();await finishVideo()}await finishRound(start)}
   if(i===0&&mobile&&prototype){await measurePlayback(profile);await p.locator('#speed').selectOption('4')}
   const end=await finishRound(start);
   if((!mobile||prototype)&&!contact&&(end.markers?.infantry!=null||end.units.some(u=>u.contact>0))){
    await pauseAt(end.markers?.infantry??end.frame);const combat=await receipt(p);
    if(combat.units.some(u=>u.contact>0)){if(!mobile)await pair('07-combat-contact');else details.mobileContact=await shot('mobile-contact');if(hud)await contactViews();contact=true}
    await finishRound(start);
   }
   const after=await commitResult(start);
   if(mobile&&i===0)details.mobileExecution=await shot(layout+'-settled');if(mobile&&!prototype)break
   if(after.state.result)break;
  }
  if(prototype){
   const result=await saved(p);assert(result.state.result,'Completed battle has no result');
   const report=p.locator('#dialog[open] .result-brief');
   if(!await report.isVisible())await tap('#confirm');
   await report.waitFor({state:'visible'});
   details.battleResult={outcome:result.state.result,authoritySHA256:sha(JSON.stringify(result.state)),original:await shot('14-battle-result')};
  }
  if(!mobile){assert(contact,'No actual contact during the single battle');assert.equal(records.length,7);if(hud)assert.equal(details.contactViews?.length,2);assert((await saved(p)).state.result,'Battle not complete');assert.equal(details.performance.length,prototype?2:1);assert(details.performance.every(x=>x.fps>=30),'Actual overview playback below 30 FPS');if(prototype){assert.equal(details.landmarks?.length,3);assert(details.cavalry);assert(details.resourceLifecycle?.actualContextLoss);assert.equal(details.cameraMotion?.length,2)}}
  if(prototype){assert(contact&&(await saved(p)).state.result,'Alder native battle incomplete');assert.equal(rounds.length,12,'Alder native 12-round battle incomplete');assert.equal(details.motionProfiles?.length,12);const active=details.motionProfiles.filter(x=>x.backend==='relief-cache');assert.equal(active.length,6);assert(active.every(x=>x.fps>=30),'Sustained active Relief pan/zoom below 30 FPS: '+JSON.stringify(active.map(x=>({kind:x.kind,scale:x.scale,fps:x.fps}))));assert(details.performance.every(x=>x.fps>=30),'Actual overview playback below 30 FPS');assert(details.contactPerformance?.length===1&&details.contactPerformance[0].fps>=30,'Relief close contact playback below 30 FPS');assert(details.contactPerformance[0].samples.some(x=>x.physicalContact),'Close playback sample lacks real physical contact');assert(details.resourceLifecycle?.actualContextLoss);
   const restoration=details.motionTransition;
   assert(restoration.restoreMs<=1000,'Native detail restoration exceeded 1 second');
   assert(restoration.stages.length&&restoration.stages.every(x=>x.detailStepMs<=50),'One detail preparation stage exceeded 50 ms');
   assert(restoration.intervals.length&&Math.max(...restoration.intervals)<=50,'Restoration frame interval exceeded 50 ms')}
  assert.equal(errors.length,0,JSON.stringify(errors));details.passed=true;
 }catch(e){details.failure=e.stack;details.failureLayout=await layoutEvidence().catch(()=>null);await p.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});details.last=await receipt(p).catch(()=>null);throw e}finally{await c.close()}
})}finally{await writeFile(resolve(out,'composition-receipt.json'),JSON.stringify(details,null,2))}
