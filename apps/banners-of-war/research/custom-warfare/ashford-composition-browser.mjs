// One actual Ashford session; original / optional atlas pairs on the exact
// same native authoritative frame and projection. No injection of units, orders
// or camera, no renderer benchmark or audio experiment.
import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {withPreview,saved,receipt,command,clearSelection} from './browser-helpers.mjs';
const engine=process.env.BOW_BROWSER||'chromium',layout=process.env.BOW_LAYOUT||'desktop',mobile=layout!=='desktop',out=resolve(process.env.BOW_INTEGRATED_OUTPUT,'ashford-atlas');
const viewport=layout==='portrait'?{width:390,height:844}:layout==='landscape'?{width:844,height:390}:{width:1440,height:900};
const records=[],rounds=[],errors=[],details={engine,layout,viewport,records,rounds,errors};
await mkdir(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
try{await withPreview(process.env.BOW_ART_OUTPUT,engine==='webkit'?webkit:chromium,async({browser,url})=>{
 const c=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 const tap=async sel=>{let el=p.locator(sel);await el.scrollIntoViewIfNeeded();assert(await el.isVisible()&&await el.isEnabled(),sel);if(mobile)await el.tap();else await el.click()};
 const tick=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
 const phase=v=>p.waitForFunction(v=>window.integratedQA.receipt()?.phase===v,v,{timeout:120000});
 async function settle(profile='ashford-atlas'){
  await tick();
  // Existing 90-second preparation criterion; no acceptance of low-res
  // placeholder, missing tiles, or schematic fallback as Candidate art.
  await p.waitForFunction(profile=>{const r=window.integratedQA.receipt();return r?.art&&r.immutable&&r.composition===profile&&r.stats?.terrain?.uncovered===0&&r.stats?.terrain?.miss===0},profile,{timeout:90000});
  const r=await receipt(p);assert(r.roundTripMax<.01);return r;
 }
 function sameCamera(a,b){assert.equal(a.portrait,b.portrait);assert.equal(a.tactical,b.tactical);assert(Math.abs(a.k-b.k)<1e-7,'Camera scale changed');assert(Math.hypot(a.o.x-b.o.x,a.o.y-b.o.y)<.1,'Camera origin changed')}
 async function shot(name){const file=resolve(out,name+'.png');await p.screenshot({path:file});const b=await readFile(file);return {file:name+'.png',sha256:sha(b),bytes:b.length}}
 async function pair(name){
  assert(!mobile);const a=await settle(),snapshot=await saved(p);assert(!a.playing,'Pair requires paused authority');
  await tap('#review-composition');const before=await settle('original');sameCamera(a.camera,before.camera);assert.equal(before.signature,a.signature);assert.equal(before.frame,a.frame);assert.equal(before.terrainHash,a.terrainHash);assert.deepEqual(before.units,a.units);assert.deepEqual(await saved(p),snapshot);
  const old=await shot(name+'-before');
  await tap('#review-composition');const after=await settle();sameCamera(before.camera,after.camera);assert.equal(after.signature,before.signature);assert.equal(after.frame,before.frame);assert.equal(after.terrainHash,before.terrainHash);assert.deepEqual(after.units,before.units);assert.deepEqual(await saved(p),snapshot);
  const next=await shot(name+'-after');records.push({name,phase:after.phase,time:after.time,frame:after.frame,signature:after.signature,terrainHash:after.terrainHash,camera:after.camera,oldStats:before.stats.terrain,newStats:after.stats.terrain,before:old,after:next});
 }
 async function roster(ids){await tap('#regiment-panel');await tap('[data-role-pick="none"]');for(const id of ids)await tap('#command-roster [data-unit="'+id+'"]');await tap('#command-roster-apply');await p.waitForFunction(ids=>{let s=window.integratedQA.receipt()?.selected;return s?.length===ids.length&&ids.every(id=>s.includes(id))},ids)}
 async function fit(){await tap('#fit');await settle()}
 async function route(ids,target){await roster(ids);await fit();await tap('#orders [data-kind="move"]');await tick();
  const point=await p.evaluate(target=>{let el=document.getElementById('map'),cam=el.paintedCamera,b=el.getBoundingClientRect(),x=b.left+cam.o.x+(cam.portrait?cam.H-target.y:target.x)*cam.k,y=b.top+cam.o.y+(cam.portrait?target.x:target.y)*cam.k;return {x,y,clear:document.elementFromPoint(x,y)===el}},target);
  assert(point.clear,'Native route endpoint occluded');if(mobile)await p.touchscreen.tap(point.x,point.y);else await p.mouse.click(point.x,point.y);
  const savedOrders=(await saved(p)).orders;assert(ids.every(id=>savedOrders[id]?.kind==='move'&&savedOrders[id].path?.length));assert(Math.hypot(savedOrders[ids[0]].path.at(-1).x-target.x,savedOrders[ids[0]].path.at(-1).y-target.y)<5);
  return savedOrders;
 }
 async function startRound(){
  const before=await saved(p),camera=(await settle()).camera;
  if(await p.locator('#continue-plan').isVisible())await tap('#continue-plan');else{await tap('#confirm');await tap('#confirm')}
  await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('4');
  await phase('play');const after=await receipt(p);sameCamera(camera,after.camera);return {before,camera};
 }
 async function pauseAt(n){if((await receipt(p)).playing)await tap('#pause');await p.locator('#scrub').fill(String(n));await p.waitForFunction(n=>{let r=window.integratedQA.receipt();return r?.frame===n&&!r.playing},n);return settle()}
 async function finishRound(start){
  if(!(await receipt(p)).playing&&(await receipt(p)).frame<(await receipt(p)).lastFrame)await tap('#pause');
  await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});const end=await settle();
  return end;
 }
 async function commitResult(start){const end=await receipt(p);await tap('#skip');await p.locator('#playback').waitFor({state:'hidden'});const after=await saved(p);const r=await settle();sameCamera(start.camera,r.camera);assert(after.state.time>start.before.state.time);rounds.push({round:start.before.state.round,before:start.before.state,orders:start.before.orders,after:after.state,frameSignature:end.signature,camera:r.camera});return after}
 async function beginVideo(){await p.evaluate(()=>{const stream=document.querySelector('#map').captureStream(20),mime='video/webm;codecs=vp8',rec=new MediaRecorder(stream,{mimeType:mime}),chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};window.__ashfordClip={stream,rec,chunks};rec.start(200)})}
 async function finishVideo(){const v=await p.evaluate(async()=>{const {rec,stream,chunks}=window.__ashfordClip;await new Promise((ok,fail)=>{rec.onstop=ok;rec.onerror=fail;rec.stop()});stream.getTracks().forEach(t=>t.stop());const b=new Uint8Array(await new Blob(chunks,{type:rec.mimeType}).arrayBuffer());let binary='';for(let i=0;i<b.length;i+=32768)binary+=String.fromCharCode(...b.subarray(i,i+32768));const digest=await crypto.subtle.digest('SHA-256',b);return {bytes:b.length,data:btoa(binary),sha:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')}});const file=resolve(out,'ashford-execution.webm');await writeFile(file,Buffer.from(v.data,'base64'));const actual=await readFile(file);assert.equal(actual.length,v.bytes);assert.equal(sha(actual),v.sha);
  const ff=spawnSync('ffprobe',['-v','error','-show_streams','-of','json',file]);assert.equal(ff.status,0,ff.stderr?.toString());const streams=JSON.parse(ff.stdout.toString()).streams;assert(streams.some(s=>s.codec_type==='video'&&s.codec_name==='vp8'));assert(!streams.some(s=>s.codec_type==='audio'));const decode=spawnSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',file,'-map','0:v:0','-f','null','-']);assert.equal(decode.status,0,decode.stderr?.toString());details.video={file:'ashford-execution.webm',bytes:actual.length,sha256:v.sha,streams,capture:'actual game canvas, no audio; full UI in PNGs'};
 }
 try{
  await p.goto(url+'?view=candidate&fieldArt=ashford-atlas&commandStyle=field'+(mobile?'':'&review=1&compositionReview=1'));await p.waitForFunction(()=>window.integratedQA?.ready===true);
  await p.locator('#seed').fill('Ashford muster');await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption('plain');await p.locator('#objective').selectOption('time');await p.locator('#duration').selectOption('360');await p.locator('#visibility').selectOption('open');
  for(const side of [0,1]){await p.locator('#army-side').selectOption(String(side));await tap('#compact')}await p.locator('#army-side').selectOption('0');await tap('#start');await phase('deploy');await settle();
  if(!mobile)await pair('01-deployment');
  const initial=(await saved(p)).state;assert.equal(initial.bounds.width,1200);assert.equal(initial.bounds.height,900);details.initial=initial;
  await tap('#confirm');await phase('plan');await fit();
  if(!mobile){
   await pair('02-strategic');
   await tap('#integrated-camera');await settle();await tap('#plus');await settle();await pair('03-tactical');
   await tap('#integrated-camera');await settle();await fit();
  }
  const foot=initial.units.find(u=>u.side===0&&u.type==='spear'),horse=initial.units.find(u=>u.side===0&&u.type==='lightHorse');assert(foot&&horse);
  if(!mobile){await roster([foot.id]);await tap('#focus');await settle();await pair('04-close');await clearSelection(p)}
  await route([foot.id,horse.id],{x:foot.x+100,y:foot.y+15});
  if(!mobile){await pair('05-group-plan');await p.locator('#review-style').selectOption('ledger');await tick();const ledger=await shot('05-ledger');details.ledger=ledger;await p.locator('#review-style').selectOption('field');await fit();await command(p);await fit()}
  else{details.mobilePlan=await shot(layout+'-group-plan');details.mobileHit=await p.evaluate(()=>{const m=document.getElementById('map'),b=m.getBoundingClientRect(),step=12;let n=0,ok=0;for(let x=b.left+6;x<b.right;x+=step)for(let y=b.top+6;y<b.bottom;y+=step){n++;if(document.elementFromPoint(x,y)===m)ok++}return {ratio:ok/n,horizontalOverflow:document.documentElement.scrollWidth>innerWidth}});assert(!details.mobileHit.horizontalOverflow&&details.mobileHit.ratio>.40)}
  let contact=false;
  for(let i=0;i<(mobile?1:12);i++){
   if(i>0)await command(p);
   const start=await startRound();
   if(i===0&&!mobile){await pauseAt(8);await pair('06-execution');await beginVideo();await finishRound(start);await finishVideo()}
   const end=await finishRound(start);
   if(!mobile&&!contact&&(end.markers?.infantry!=null||end.units.some(u=>u.contact>0))){
    await pauseAt(end.markers?.infantry??end.frame);const combat=await receipt(p);
    if(combat.units.some(u=>u.contact>0)){await pair('07-combat-contact');contact=true}
    await finishRound(start);
   }
   const after=await commitResult(start);
   if(mobile){details.mobileExecution=await shot(layout+'-settled');break}
   if(after.state.result)break;
  }
  if(!mobile){assert(contact,'No actual contact during the single battle');assert.equal(records.length,7);assert((await saved(p)).state.result,'Battle not complete')}
  assert.equal(errors.length,0,JSON.stringify(errors));details.passed=true;
 }catch(e){details.failure=e.stack;await p.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});details.last=await receipt(p).catch(()=>null);throw e}finally{await c.close()}
})}finally{await writeFile(resolve(out,'composition-receipt.json'),JSON.stringify(details,null,2))}
