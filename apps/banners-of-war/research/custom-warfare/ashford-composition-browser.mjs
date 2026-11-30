// One actual Ashford session; original / optional atlas pairs on the exact
// same native authoritative frame and projection. No injection of units, orders
// or camera, no renderer benchmark or audio experiment.
import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {withPreview,saved,receipt,clearSelection} from './browser-helpers.mjs';
import {E} from '../../engine.js';
import {project as tacticalProject} from '../integrated-agincourt/tactical-camera.js';
const engine=process.env.BOW_BROWSER||'chromium',layout=process.env.BOW_LAYOUT||'desktop',mobile=layout!=='desktop',out=resolve(process.env.BOW_INTEGRATED_OUTPUT,'ashford-atlas');
const viewport=layout==='portrait'?{width:390,height:844}:layout==='landscape'?{width:844,height:390}:{width:1440,height:900};
const hud=process.env.BOW_LEGACY_ART!=='1',profile=hud?'command-hud':'living-tactical-atlas',fieldStyle=hud?'authored-surface':'living-tactical-atlas';
let surfaceProfile=fieldStyle;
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
  await p.waitForFunction(profile=>{const r=window.integratedQA.receipt();return r?.art&&r.immutable&&r.composition===profile.composition&&r.stats?.terrain?.uncovered===0&&r.stats?.terrain?.miss===0&&r.stats?.fieldStyle===profile.style}, {style:surfaceProfile,composition:expected},{timeout:90000});
  const r=await receipt(p);assert(r.roundTripMax<.01);assert.equal(r.stats.fieldStyle,surfaceProfile);return r;
 }
 function sameCamera(a,b){assert.equal(a.dpr,b.dpr);assert.equal(a.portrait,b.portrait);assert.equal(a.tactical,b.tactical);assert(Math.abs(a.k-b.k)<1e-7,'Camera scale changed');assert(Math.hypot(a.o.x-b.o.x,a.o.y-b.o.y)<.1,'Camera origin changed')}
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
  records.push({name,phase:after.phase,time:after.time,frame:after.frame,signature:after.signature,terrainHash:after.terrainHash,camera:after.camera,authoritySHA256:sha(JSON.stringify(authority)),saveSHA256:sha(JSON.stringify(snapshot)),maxProjectionPx:px,stats:after.stats,layout:await layoutEvidence(),original});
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
  const center={x:viewport.width*.50,y:viewport.height*.46};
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
  const surfacePairs=[];
  async function compareSurface(name){
   const after=await settle(),candidate=await shot(name+'-authored');
   await p.evaluate(()=>window.integratedQA.setSurface('control'));surfaceProfile='control';const before=await settle();await compareFrame(after,before,authority,snapshot);const baseline=await shot(name+'-control');
   await p.evaluate(()=>window.integratedQA.setSurface('authored-surface'));surfaceProfile='authored-surface';const restored=await settle();await compareFrame(after,restored,authority,snapshot);
   surfacePairs.push({name,baseline,candidate,camera:after.camera,before:before.stats.terrain,after:after.stats.terrain,signature:after.signature,terrainHash:after.terrainHash});
  }
  const site=original.stats.terrain.authored?.site;if(hud&&site){assert(site.wood&&site.wood.d<220,'Physical woodland missing near ford');await compareSurface('surface-01-strategic');}
  if(!original.camera.tactical){await tap('#integrated-camera');await settle()}
  if(hud&&site){
   // Same actual ford and nearest woodland across both close views. No unit moves.
   const centerWorld=site.center,q=tacticalProject(authority,centerWorld,{x:0,y:0},1),box={minX:q.x,maxX:q.x,minY:q.y,maxY:q.y};
   for(const [name,want] of [['surface-02-tactical',2.5],['surface-03-close',4.4]]){
    await recenter(box);const r=await receipt(p);assert(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)===document.getElementById('map'),center));await p.mouse.move(center.x,center.y);await p.mouse.wheel(0,-1000*Math.log(want/r.camera.k));await tick();await recenter(box);const settled=await settle();assert(Math.abs(settled.camera.k-want)<.03);await compareSurface(name);
   }
   details.surfacePairs=surfacePairs;
  }
  const views=[];
  for(const [name,units,max,margin] of [['08-contact-tactical',cluster,3.2,38],['09-contact-close',[a,b],6.4,12]]){
   const box=bounds(units),want=Math.min(max,viewport.width*.73/(box.maxX-box.minX+margin*2),viewport.height*.64/(box.maxY-box.minY+margin*2));
   const before=await receipt(p),started=Date.now();assert(before.camera.tactical);
   await recenter(box);await tick();
   const r=await receipt(p);
   const clear=await p.evaluate(({x,y})=>document.elementFromPoint(x,y)===document.getElementById('map'),center);assert(clear,'Zoom anchor occluded');
   await p.mouse.move(center.x,center.y);await p.mouse.wheel(0,-1000*Math.log(want/r.camera.k));await tick();await recenter(box);
   const settled=await settle();assert(settled.camera.tactical&&Math.abs(settled.camera.k-want)<.03,'Native camera did not reach contact scale');
   assert.deepEqual(await exactFrame(),authority);assert.deepEqual(await saved(p),snapshot);
   for(const id of [a.id,b.id]){const u=settled.units.find(u=>u.id===id);assert(u&&u.projected.x>0&&u.projected.x<viewport.width&&u.projected.y>0&&u.projected.y<viewport.height,'Opposing contact outside frame');assert.equal(settled.stats.regiments.find(v=>v.id===id)?.represented,Math.round(u.n));}
   const originalPNG=await shot(name),after=await settle();await compareFrame(settled,after,authority,snapshot);
   views.push({name,original:originalPNG,contactPair:[a.id,b.id],cluster:units.map(u=>u.id),time:after.time,round:after.round,frame:after.frame,signature:after.signature,terrainHash:after.terrainHash,authoritySHA256:sha(JSON.stringify(authority)),camera:after.camera,projectedBounds:box,stats:after.stats,preparationWallMs:Date.now()-started,layout:await layoutEvidence(),materialMip:{sourceMax:512,metres:{grass:8,sparse:8,road:8,stone:10},tilePixels:256,tileLevel:after.stats.terrain.level,effectiveTilePixelsPerScreenPixel:after.stats.terrain.level/(after.camera.k*after.camera.dpr)}});
  }
  if(!original.camera.tactical)await tap('#integrated-camera');await fit();
  const restored=await settle();await compareFrame(original,restored,authority,snapshot);
  details.contactViews=views;
 }
 async function roster(ids){await tap('#regiment-panel');await tap('[data-role-pick="none"]');for(const id of ids)await tap('#command-roster [data-unit="'+id+'"]');await tap('#command-roster-apply');await p.waitForFunction(ids=>{let s=window.integratedQA.receipt()?.selected;return s?.length===ids.length&&ids.every(id=>s.includes(id))},ids)}
 async function fit(){await tap('#fit');await settle()}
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
 async function measurePlayback(profile){
  const start=await pauseAt(8,profile),frameState=await exactFrame();
  await p.locator('#speed').selectOption('1');await tap('#pause');
  const measurement=await p.evaluate(async()=>{
   const samples=[],first=performance.now();let prev=-1,lastAt=first;
   await new Promise(ok=>{function next(now){let r=window.integratedQA.compositionSample();if(r&&r.sequence!==prev){samples.push({at:now,dt:now-lastAt,...r});prev=r.sequence;lastAt=now}if(now-first>=4000)ok();else requestAnimationFrame(next)}requestAnimationFrame(next)});
   const elapsed=samples.at(-1).at-samples[0].at;return {elapsed,samples,fps:(samples.length-1)*1000/elapsed};
  });
  if((await receipt(p)).playing)await tap('#pause');
  const restored=await pauseAt(8,profile);sameCamera(start.camera,restored.camera);assert.deepEqual(await exactFrame(),frameState);
  assert(measurement.samples.length>1&&measurement.samples.every(x=>x.art&&x.playing&&x.style===fieldStyle&&x.miss===0),'Not continuous qualified Candidate playback');
  details.performance.push({profile,style:start.stats.fieldStyle,frame:8,camera:start.camera,trees:start.stats.environment.trees,represented:start.stats.regiments,elapsedMs:measurement.elapsed,fps:measurement.fps,samples:measurement.samples});
 }
 async function verifyFireEditing(){
  const initial=await saved(p),u=initial.state.units.find(v=>v.side===0&&v.type==='archer'&&v.n>0&&!v.rout);assert(u);
  await roster([u.id]);await tap('#intent-advanced > summary');assert(await p.locator('#intent-fire').isVisible());
  const before=(await saved(p)).orders;await tap('#intent-fire');const off=(await saved(p)).orders;assert.equal(off[u.id].fireAllowed,false);assert.deepEqual(off[u.id].path,before[u.id].path);
  await tap('#undo');assert.deepEqual((await saved(p)).orders,before);await tap('#redo');assert.deepEqual((await saved(p)).orders,off);
  await tap('#intent-fire');assert.equal((await saved(p)).orders[u.id].fireAllowed,true);await tap('#undo');assert.deepEqual((await saved(p)).orders,off);await tap('#undo');assert.deepEqual((await saved(p)).orders,before);
  await p.reload();await p.waitForFunction(()=>window.integratedQA?.ready===true);await tap('#resume');await phase('plan');await settle();assert.deepEqual((await saved(p)).orders,before);details.intentPersistence={unit:u.id,undoRedo:true,reloaded:true,firePolicy:true};
 }
 async function pairedPlayback(){await measurePlayback(profile);await p.locator('#speed').selectOption('4')}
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
 async function beginVideo(){await p.evaluate(()=>{const stream=document.querySelector('#map').captureStream(20),mime='video/webm;codecs=vp8',rec=new MediaRecorder(stream,{mimeType:mime}),chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};window.__ashfordClip={stream,rec,chunks};rec.start(200)})}
 async function finishVideo(){const v=await p.evaluate(async()=>{const {rec,stream,chunks}=window.__ashfordClip;await new Promise((ok,fail)=>{rec.onstop=ok;rec.onerror=fail;rec.stop()});stream.getTracks().forEach(t=>t.stop());const b=new Uint8Array(await new Blob(chunks,{type:rec.mimeType}).arrayBuffer());let binary='';for(let i=0;i<b.length;i+=32768)binary+=String.fromCharCode(...b.subarray(i,i+32768));const digest=await crypto.subtle.digest('SHA-256',b);return {bytes:b.length,data:btoa(binary),sha:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')}});const file=resolve(out,'ashford-execution.webm');await writeFile(file,Buffer.from(v.data,'base64'));const actual=await readFile(file);assert.equal(actual.length,v.bytes);assert.equal(sha(actual),v.sha);
  const ff=spawnSync('ffprobe',['-v','error','-show_streams','-of','json',file]);assert.equal(ff.status,0,ff.stderr?.toString());const streams=JSON.parse(ff.stdout.toString()).streams;assert(streams.some(s=>s.codec_type==='video'&&s.codec_name==='vp8'));assert(!streams.some(s=>s.codec_type==='audio'));const decode=spawnSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',file,'-map','0:v:0','-f','null','-']);assert.equal(decode.status,0,decode.stderr?.toString());details.video={file:'ashford-execution.webm',bytes:actual.length,sha256:v.sha,streams,capture:'actual game canvas, no audio; full UI in PNGs'};
 }
 try{
  await p.goto(url+'?view=candidate&commandStyle=field'+(hud?'&fieldArt=before&interfaceArt=command-hud&surface=authored':'&fieldArt=living-tactical-atlas')+(mobile?'':'&review=1&compositionReview=1'));await p.waitForFunction(()=>window.integratedQA?.ready===true);
  await p.locator('#seed').fill('Ashford muster');await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption('plain');await p.locator('#objective').selectOption('time');await p.locator('#duration').selectOption('360');await p.locator('#visibility').selectOption('open');
  for(const side of [0,1]){await p.locator('#army-side').selectOption(String(side));await tap('#compact')}await p.locator('#army-side').selectOption('0');details.army=await shot('army');await tap('#start');await phase('deploy');await settle();
  if(!mobile)await pair('01-deployment');
  if(hud){const box=await layoutEvidence();assert(Math.abs(box.map.rect.width-viewport.width)<1&&Math.abs(box.map.rect.height-viewport.height)<1,'Map does not fill viewport');assert.equal(box.map.rect.x,0);assert.equal(box.map.rect.y,0);details.fullViewport=box.map.rect}const initial=(await saved(p)).state;assert.equal(initial.bounds.width,1200);assert.equal(initial.bounds.height,900);details.initial=initial;
  const designUnit=initial.units.find(u=>u.side===0&&u.type==='spear');assert(designUnit);const camBefore=(await settle()).camera;await roster([designUnit.id]);if(hud){sameCamera(camBefore,(await settle()).camera);const chosen=await layoutEvidence();assert(chosen.map.hitFraction>.40&&!chosen.horizontalOverflow,'Selected HUD obscures field');await tap('#sheet');sameCamera(camBefore,(await settle()).camera);await tap('#sheet');sameCamera(camBefore,(await settle()).camera);details.selection=await shot('selected-regiment');details.selectedLayout=chosen;}await tap('#intent-formation > summary');await tap('#intent-square');const formed=(await saved(p)).state.units.find(u=>u.id===designUnit.id);assert.equal(formed.n,designUnit.n);assert.equal(formed.form,'block');assert.equal(formed.cols,11);details.formation=await shot('formation');await tap('#intent-formation > summary');await clearSelection(p);if(hud)sameCamera(camBefore,(await settle()).camera);
  await tap('#confirm');await phase('plan');await fit();
  if(!mobile){
   await pair('02-strategic');
   await tap('#integrated-camera');await settle();await tap('#plus');await settle();await pair('03-tactical');
   await tap('#integrated-camera');await settle();await fit();
  }
  const foot=initial.units.find(u=>u.side===0&&u.type==='spear'),horse=initial.units.find(u=>u.side===0&&u.type==='lightHorse');assert(foot&&horse);
  if(!mobile){await roster([foot.id]);await tap('#focus');await settle();await pair('04-close');await clearSelection(p)}
  await route([foot.id,horse.id],{x:foot.x+100,y:foot.y+15});
  if(!mobile){await pair('05-group-plan');if(!hud){await p.locator('#review-style').selectOption('ledger');await tick();const ledger=await shot('05-ledger');details.ledger=ledger;await p.locator('#review-style').selectOption('field')}await fit();await intentAttack();await fit();await verifyFireEditing();await fit()}
  else{details.mobilePlan=await shot(layout+'-group-plan');details.mobileHit=await p.evaluate(()=>{const m=document.getElementById('map'),b=m.getBoundingClientRect(),step=12;let n=0,ok=0;for(let x=b.left+6;x<b.right;x+=step)for(let y=b.top+6;y<b.bottom;y+=step){n++;if(document.elementFromPoint(x,y)===m)ok++}return {ratio:ok/n,horizontalOverflow:document.documentElement.scrollWidth>innerWidth}});assert(!details.mobileHit.horizontalOverflow&&details.mobileHit.ratio>.40)}
  let contact=false;
  for(let i=0;i<(mobile?1:12);i++){
   if(i>0){await intentAttack();if(i===2){const st=(await saved(p)).state,u=st.units.find(x=>x.side===0&&x.type==='spear'&&x.n>0&&!x.rout);if(u){await roster([u.id]);await tap('#orders [data-kind="hold"]');await tap('#intent-advanced > summary');await p.locator('#intent-posture').selectOption('brace');await tap('#orders [data-kind="hold"]');assert.equal((await saved(p)).orders[u.id].kind,'brace');details.defense=await shot('defense');await tap('#intent-advanced > summary');}}if(i===4){const st=(await saved(p)).state,u=st.units.find(x=>x.side===0&&x.type==='spear'&&x.n>0&&!x.rout);if(u){await route([u.id],{x:Math.max(30,u.x-60),y:u.y},'retreat');details.retreat=await shot('withdrawal')}}}
   const start=await startRound();
   if(i===0&&!mobile){await pauseAt(8);await pair('06-execution');await pairedPlayback();await beginVideo();await finishRound(start);await finishVideo()}
   const end=await finishRound(start);
   if(!mobile&&!contact&&(end.markers?.infantry!=null||end.units.some(u=>u.contact>0))){
    await pauseAt(end.markers?.infantry??end.frame);const combat=await receipt(p);
    if(combat.units.some(u=>u.contact>0)){await pair('07-combat-contact');if(hud)await contactViews();contact=true}
    await finishRound(start);
   }
   const after=await commitResult(start);
   if(mobile){details.mobileExecution=await shot(layout+'-settled');break}
   if(after.state.result)break;
  }
  if(!mobile){assert(contact,'No actual contact during the single battle');assert.equal(records.length,7);if(hud){assert.equal(details.contactViews?.length,2);assert.equal(details.surfacePairs?.length,3)}assert((await saved(p)).state.result,'Battle not complete');assert.equal(details.performance.length,1);assert(details.performance.find(x=>x.profile===profile).fps>=30,'Actual overview playback below 30 FPS')}
  assert.equal(errors.length,0,JSON.stringify(errors));details.passed=true;
 }catch(e){details.failure=e.stack;details.failureLayout=await layoutEvidence().catch(()=>null);await p.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});details.last=await receipt(p).catch(()=>null);throw e}finally{await c.close()}
})}finally{await writeFile(resolve(out,'composition-receipt.json'),JSON.stringify(details,null,2))}
