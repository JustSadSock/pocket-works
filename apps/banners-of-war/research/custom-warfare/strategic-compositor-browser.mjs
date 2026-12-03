// Focused Chromium-only Strategic Compositor Separation probe.
// Uses the pinned Alder Reach art artifact and the ordinary battle input path.
// No camera/state injection; all viewport timing comes from CDP screencast frames.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {inflateRawSync} from 'node:zlib';
import {withPreview,saved,receipt,clickUnit,key} from './browser-helpers.mjs';

const PIN={id:15244108584,sha256:'0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04'};
const VIEWPORT={width:1440,height:900},DPR=1,INPUTS=240,INPUT_MS=4000;
const OUTPUT=resolve(process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/strategic-compositor');
const sha=b=>createHash('sha256').update(b).digest('hex');
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0});
function crc32(b){let c=0xffffffff;for(const x of b)c=(c>>>8)^crcTable[(c^x)&255];return (c^0xffffffff)>>>0}
function unzipEntries(zip){
 let eocd=-1;for(let i=zip.length-22;i>=Math.max(0,zip.length-65557);i--)if(zip.readUInt32LE(i)===0x06054b50){eocd=i;break}
 if(eocd<0)throw Error('Candidate ZIP has no EOCD');
 const count=zip.readUInt16LE(eocd+10);let at=zip.readUInt32LE(eocd+16);const entries=[];
 for(let i=0;i<count;i++){
  if(zip.readUInt32LE(at)!==0x02014b50)throw Error('Invalid ZIP central directory');
  const method=zip.readUInt16LE(at+10),crc=zip.readUInt32LE(at+16),compressed=zip.readUInt32LE(at+20),size=zip.readUInt32LE(at+24),nameLen=zip.readUInt16LE(at+28),extraLen=zip.readUInt16LE(at+30),commentLen=zip.readUInt16LE(at+32),local=zip.readUInt32LE(at+42);
  const name=zip.toString('utf8',at+46,at+46+nameLen);at+=46+nameLen+extraLen+commentLen;
  if(name.endsWith('/'))continue;
  if(zip.readUInt32LE(local)!==0x04034b50)throw Error('Invalid ZIP local header: '+name);
  const localName=zip.readUInt16LE(local+26),localExtra=zip.readUInt16LE(local+28),offset=local+30+localName+localExtra,packed=zip.subarray(offset,offset+compressed);
  const data=method===0?Buffer.from(packed):method===8?inflateRawSync(packed):null;
  if(!data)throw Error('Unsupported ZIP compression '+method+' for '+name);
  if(data.length!==size||crc32(data)!==crc)throw Error('ZIP entry checksum mismatch: '+name);
  entries.push({name,data});
 }
 return entries;
}
async function pinnedAssets(){
 const url='https://api.github.com/repos/JustSadSock/pocket-works/actions/artifacts/'+PIN.id+'/zip';
 const response=await fetch(url,{headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'PocketWorks-Strategic-Compositor-QA'}});
 if(!response.ok)throw Error('Pinned Candidate Artifact download failed without credentials: HTTP '+response.status);
 const zip=Buffer.from(await response.arrayBuffer());assert.equal(sha(zip),PIN.sha256,'Pinned Candidate Artifact ZIP SHA-256 mismatch');
 const entries=unzipEntries(zip),atlases=entries.filter(x=>x.name.split('/').at(-1)==='mixed-atlas.json');
 assert.equal(atlases.length,1,'Expected exactly one mixed-atlas.json');
 const prefix=atlases[0].name.slice(0,-'mixed-atlas.json'.length),meta=JSON.parse(atlases[0].data.toString('utf8'));
 const pages=Array.isArray(meta.pages)?meta.pages.map((_,i)=>i):Object.keys(meta.pages);
 const required=['mixed-atlas.json',...pages.map(i=>'page-'+i+'.png'),...['grass','sparse','road','stone'].map(k=>k+'.png'),...['tree1','tree2','tree3','bush'].flatMap(k=>[k+'.png',k+'.json'])];
 const byName=new Map(entries.filter(x=>x.name.startsWith(prefix)).map(x=>[x.name.slice(prefix.length),x.data]));
 const dir=await mkdtemp(join(tmpdir(),'bow-compositor-art-'));
 const manifest={artifactId:PIN.id,zipSha256:PIN.sha256,files:{}};
 for(const name of required){
  const data=byName.get(name);if(!data)throw Error('Pinned Candidate missing '+name);
  if(name.endsWith('.json'))JSON.parse(data.toString('utf8'));
  const target=join(dir,name);await mkdir(join(target,'..'),{recursive:true});await writeFile(target,data);manifest.files[name]=sha(data);
 }
 await writeFile(join(dir,'verified-artifact.json'),JSON.stringify(manifest,null,2));
 return {dir,manifest};
}
function summary(values){
 const a=values.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return {count:0,p50:null,p95:null,max:null,mean:null};
 const q=p=>a[Math.min(a.length-1,Math.max(0,Math.ceil(p*a.length)-1))];
 return {count:a.length,p50:q(.5),p95:q(.95),max:a.at(-1),mean:a.reduce((n,x)=>n+x,0)/a.length};
}
async function settle(page,compositor=false){
 await page.waitForFunction(()=>{const r=window.integratedQA?.receipt();return r?.art&&r.immutable&&r.stats?.fieldStyle==='alder-relief'&&r.stats?.terrain?.backend==='relief-cache'&&r.stats?.terrain?.uncovered===0&&r.stats?.terrain?.miss===0&&r.stats?.terrain?.detailReady===true},{},{timeout:90000});
 if(compositor)await page.waitForFunction(()=>window.integratedQA?.compositorSample()?.ready===true,{},{timeout:90000});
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
   assert.equal(c.staticBuilds,1,'Static layer rebuilt during Pan');assert(Math.abs(c.transform.x-x)<.1&&Math.abs(c.transform.y-y)<.1,'Static compositor transform diverged from camera');
  }
  const file=resolve(out,label+'-position-'+(i+1)+'.png'),png=await page.screenshot({path:file,animations:'disabled'});images.push({file,png,camera:r.camera,save:await saved(page),authority:await page.evaluate(()=>window.integratedQA.compositionFrame())});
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
 const events=await page.evaluate(()=>window.__compositorInputEvents),cpu=await page.evaluate(()=>window.__compositorCpu),after=await receipt(page),compositor=await page.evaluate(()=>window.integratedQA.compositorSample());
 const synthetic=events.filter(e=>e.type==='pointermove'&&!e.trusted),pointerDown=events.find(e=>e.type==='pointerdown'),pointerUp=events.findLast(e=>e.type==='pointerup');
 assert.equal(input.sent,INPUTS);assert.equal(synthetic.length,INPUTS,'Input trace did not contain exactly 240 synthetic moves');
 assert(pointerDown?.trusted&&pointerUp?.trusted,'Pan path lacked trusted pointerdown/up');
 assert(synthetic.every(e=>e.pointerId===pointerDown.pointerId),'Synthetic moves changed pointer ID');
 assert(Math.abs(after.camera.o.x-startCamera.o.x)<.1&&Math.abs(after.camera.o.y-startCamera.o.y)<.1,'Pan trajectory did not return to its initial camera');
 const stamps=frames.map(f=>f.timestamp).filter((v,i,a)=>i===0||v>a[i-1]),intervals=stamps.slice(1).map((v,i)=>(v-stamps[i])*1000);
 assert(stamps.length>=20,'Insufficient whole-viewport Chromium compositor screencast frames');
 const activeCpu=cpu.map(x=>x.fullFrameCpuMs).filter(Number.isFinite);
 assert(activeCpu.length>=20,'Insufficient full-frame CPU samples');
 if(label==='candidate'){assert(compositor?.ready&&compositor.staticBuilds===1,'Candidate rebuilt or lost its static layer during Pan');assert(compositor.transformUpdates>0,'No compositor transform updates observed')}
 await cdp.detach();
 return {label,input:{events:events.length,syntheticMoves:synthetic.length,nativePointerDown:pointerDown,nativePointerUp:pointerUp,elapsedMs:input.elapsedMs},viewport:{width:1440,height:900,dpr:1,frameSource:'CDP Page.screencastFrame full viewport compositor output',timestamps:stamps.length,fps:(stamps.length-1)/((stamps.at(-1)-stamps[0])||1),intervalsMs:summary(intervals)},cpu:{fullFrameMs:summary(activeCpu),drawMs:summary(cpu.map(x=>x.drawMs)),groundMs:summary(cpu.map(x=>x.groundMs))},compositor:compositor||null,camera:{before:startCamera,after:after.camera},frames:frames.length};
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
 const sample=await page.evaluate(()=>window.integratedQA.compositionSample());
 await cdp.detach();
 return {label,request:dump,traceError,memoryDumpEvents:memoryEvents.length,gpuAllocatorPaths:[...gpuPaths],userAgent,dom,explicitSurfaces:{terrainBytes:sample?.terrainSurfaceBytes||0,vegetationBytes:sample?.vegetationSurfaceBytes||0,miniatureBytes:sample?.miniatureSurfaceBytes||0,staticCanvasBytes:sample?.compositor?.staticCanvasBytes||0}};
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
  const baseMemory=await memorySnapshot(page,'baseline');
  const baselineMotion=await measureViewportPan(page,'baseline');
  const baselineViews=await captureFive(page,'baseline',OUTPUT);
  assert.deepEqual(await saved(page),initialSave,'Baseline pan changed authoritative save');assert.deepEqual(await page.evaluate(()=>window.integratedQA.compositionFrame()),authority,'Baseline pan changed authoritative frame');
  const baselineBytes=baselineViews.images.map(x=>x.png);
  await page.goto(url+query+'&compositor=separation');await page.waitForFunction(()=>window.integratedQA?.ready===true);
  await page.locator('#resume').waitFor({state:'visible',timeout:20000});await page.locator('#resume').click();await page.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');await page.locator('#fit').click();
  const candidateInitial=await settle(page,true),candidateSave=await saved(page),candidateAuthority=await page.evaluate(()=>window.integratedQA.compositionFrame());
  assert.deepEqual(candidateSave,initialSave,'Candidate resumed a different saved state');assert.deepEqual(candidateAuthority,authority,'Candidate authoritative frame differs');
  assert.equal(candidateInitial.stats.represented,816);assert.equal(candidateInitial.stats.environment.trees,3198);
  assert(Math.abs(candidateInitial.camera.o.x-initial.camera.o.x)<.1&&Math.abs(candidateInitial.camera.o.y-initial.camera.o.y)<.1,'A/B initial camera mismatch');
  const candidateMemory=await memorySnapshot(page,'candidate');
  const candidateMotion=await measureViewportPan(page,'candidate');
  const candidateViews=await captureFive(page,'candidate',OUTPUT);
  assert.deepEqual(await saved(page),initialSave,'Candidate pan changed authoritative save');assert.deepEqual(await page.evaluate(()=>window.integratedQA.compositionFrame()),authority,'Candidate pan changed authoritative frame');
  const parity=[];for(let i=0;i<5;i++){const p=await comparePng(page,baselineBytes[i],candidateViews.images[i].png);parity.push({position:i+1,...p});assert.equal(p.changedPixels,0,'Pixel parity failed at camera position '+(i+1))}
  let hitTest=null;const candidates=candidateViews.final.units.filter(u=>u.side===0&&!u.rout&&!u.escaped);
  for(const unit of candidates){if(await clickUnit(page,unit)){hitTest={passed:true,unitId:unit.id};break}}
  assert(hitTest?.passed,'Native regiment hit-testing failed after compositor Pan');
  assert.deepEqual(await saved(page),initialSave,'Hit-testing changed authoritative save');
  if(await page.locator('#clear').isEnabled())await page.locator('#clear').click();
  const baselineSurfaces=baseMemory.explicitSurfaces,afterSurfaces=candidateMemory.explicitSurfaces;
  const surfaceBytes=x=>x.terrainBytes+x.vegetationBytes+x.miniatureBytes+x.staticCanvasBytes;
  const explicitDelta=surfaceBytes(afterSurfaces)-surfaceBytes(baselineSurfaces);
  const durationDelta=Math.abs(baselineMotion.input.elapsedMs-candidateMotion.input.elapsedMs)/Math.max(baselineMotion.input.elapsedMs,candidateMotion.input.elapsedMs);
  const fpsImprovement=candidateMotion.viewport.fps/Math.max(.001,baselineMotion.viewport.fps)-1;
  report.results={baseline:{motion:baselineMotion,memory:baseMemory},candidate:{motion:candidateMotion,memory:candidateMemory},pixelParity:parity,hitTesting:hitTest,explicitSurfaceMemoryDeltaBytes:explicitDelta,explicitSurfaceMemoryDeltaMB:explicitDelta/1e6,inputDurationRelativeDelta:durationDelta,fpsImprovement,errors};
  assert(durationDelta<=.05,'Matched Pan duration differs by more than 5%');
  assert(candidateMotion.viewport.fps>=30,'Whole-viewport candidate below 30 FPS');
  assert(fpsImprovement>=.15,'Whole-viewport improvement below 15%');
  assert(explicitDelta<=12_000_000,'Explicit additional surface memory exceeds 12 MB');
  assert(candidateMotion.compositor?.staticBuilds===1&&candidateMotion.compositor.painterOrderVerified,'Static painter-order contract failed');
  assert.equal(errors.length,0,'Browser page errors: '+JSON.stringify(errors));
  report.passed=true;await context.close();
 });
}catch(error){report.passed=false;report.failure=error?.stack||String(error);throw error}
finally{await writeFile(join(OUTPUT,'strategic-compositor-report.json'),JSON.stringify(report,null,2));await rm(temp.dir,{recursive:true,force:true})}
