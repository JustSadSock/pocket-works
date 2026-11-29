// Bounded actual game journey. No direct audio cue calls or state injection.
import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {mkdir,mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {startPreview} from '../integrated-agincourt/server.mjs';
import {importSound,verifySound} from './audio-cache.mjs';
import {saved,receipt,command,clearSelection} from './browser-helpers.mjs';
const engine=process.env.BOW_BROWSER||'chromium',out=resolve(process.env.BOW_INTEGRATED_OUTPUT,'audio'),work=await mkdtemp(join(tmpdir(),'bow-audio-'));
const sound=await importSound(process.env.BOW_SOUND_ZIP,join(work,'sound')),empty=join(work,'empty'),records=[],failures=[];
await mkdir(out,{recursive:true});await mkdir(empty);await verifySound(sound);
const browser=await (engine==='webkit'?webkit:chromium).launch();
const close=s=>new Promise((ok,fail)=>s.close(e=>e?fail(e):ok()));
const phase=(p,v)=>p.waitForFunction(v=>window.integratedQA.receipt()?.phase===v,v,{timeout:120000});
const stats=p=>p.evaluate(()=>window.integratedQA.audioReceipt());
const tap=async(p,s)=>{let el=p.locator(s);await el.scrollIntoViewIfNeeded();assert(await el.isVisible()&&await el.isEnabled(),s+' unavailable');await el.click()};
const events=(s,id)=>s.entries.filter(e=>e.id===id&&e.outcome==='played').length;
const waitPlayed=(p,id,n)=>p.waitForFunction(({id,n})=>window.integratedQA.audioReceipt().entries.filter(e=>e.id===id&&e.outcome==='played').length>=n,{id,n},{timeout:10000});
async function setup(p,url){
 await p.goto(url+'?view=schematic&audioTrial=1');await p.waitForFunction(()=>window.integratedQA?.ready===true);
 await p.locator('#seed').fill('Ashford muster');await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption('plain');await p.locator('#objective').selectOption('time');await p.locator('#duration').selectOption('360');
 for(const side of [0,1]){await p.locator('#army-side').selectOption(String(side));await tap(p,'#compact')}
 await p.locator('#army-side').selectOption('0');await tap(p,'#start');await phase(p,'deploy');await tap(p,'#confirm');await phase(p,'plan');
}
async function roster(p,id){
 await tap(p,'#regiment-panel');await tap(p,'[data-role-pick="none"]');await p.locator('#command-roster [data-unit="'+id+'"]').check();await tap(p,'#command-roster-apply');
}
async function enable(p){
 await tap(p,'#menu');assert.equal(await p.locator('#bow-audio-toggle').getAttribute('aria-pressed'),'false');
 await tap(p,'#bow-audio-toggle');await p.waitForFunction(()=>window.integratedQA.audioReceipt().enabled,{},{timeout:20000});
 const a=await stats(p);assert.equal(a.player.decodes,4);assert.equal(a.player.buffers,4);assert.equal(a.player.accepted,0);
 await tap(p,'#close');return a;
}
// Observe real Web Audio nodes. Forward native calls unmodified; connect an
// additional analyser and, in Chromium, capture the actual output bus.
async function observe(context){
 await context.addInitScript(()=>{
  const probe=window.__bowSoundProbe={starts:0,active:0,peak:0,signalPeak:0,bus:null,stream:null,rec:null,tracks:0};
  const original=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop,started=new WeakSet(),ended=new WeakSet();
  const release=node=>{if(started.has(node)&&!ended.has(node)){ended.add(node);probe.active--}};
  AudioBufferSourceNode.prototype.start=function(...args){const v=original.apply(this,args);if(!started.has(this)){started.add(this);probe.starts++;probe.active++;probe.peak=Math.max(probe.peak,probe.active);this.addEventListener('ended',()=>release(this),{once:true})}return v};
  AudioBufferSourceNode.prototype.stop=function(...args){const v=stop.apply(this,args);release(this);return v};
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(...args){const v=connect.apply(this,args);if(this instanceof GainNode&&args[0]===this.context.destination&&this!==probe.bus){
    probe.bus=this;let analyser=this.context.createAnalyser();analyser.fftSize=1024;connect.call(this,analyser);
    const data=new Float32Array(analyser.fftSize);
    const tick=()=>{if(this.context.state==='closed')return;analyser.getFloatTimeDomainData(data);for(let i=0;i<data.length;i++)probe.signalPeak=Math.max(probe.signalPeak,Math.abs(data[i]));requestAnimationFrame(tick)};requestAnimationFrame(tick);
    if(typeof this.context.createMediaStreamDestination==='function'){const dest=this.context.createMediaStreamDestination();connect.call(this,dest);probe.stream=dest.stream}
   }return v};
 });
}
async function beginClip(p,enabled){
 if(engine!=='chromium')return;
 await p.evaluate(enabled=>{
  const q=window.__bowSoundProbe,video=document.querySelector('#map').captureStream(20),tracks=[...video.getVideoTracks(),...(enabled?q.stream.getAudioTracks():[])];
  const mime=enabled?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8';if(!MediaRecorder.isTypeSupported(mime))throw Error('Native recording format unavailable');
  const recorder=new MediaRecorder(new MediaStream(tracks),{mimeType:mime});const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  q.rec={recorder,chunks,video,started:performance.now(),audioTracks:tracks.filter(t=>t.kind==='audio').length};recorder.start(200);
 },enabled);
}
async function endClip(p,name){
 if(engine!=='chromium')return null;
 const clip=await p.evaluate(async()=>{
  const q=window.__bowSoundProbe,r=q.rec;if(!r)throw Error('No game recording');
  await new Promise((ok,fail)=>{r.recorder.onstop=ok;r.recorder.onerror=fail;r.recorder.stop()});
  const blob=new Blob(r.chunks,{type:r.recorder.mimeType});r.video.getVideoTracks().forEach(t=>t.stop());q.rec=null;
  const data=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(',')[1]);reader.onerror=fail;reader.readAsDataURL(blob)});
  return {data,bytes:blob.size,durationMs:performance.now()-r.started,audioTracks:r.audioTracks,signalPeak:q.signalPeak};
 });assert(clip.bytes>1000);await writeFile(join(out,name+'.webm'),Buffer.from(clip.data,'base64'));delete clip.data;return clip;
}
async function playback(p){
 await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('8');
 await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});
 await tap(p,'#skip');await p.locator('#playback').waitFor({state:'hidden'});
}
async function journey(url,on,reference){
 const context=await browser.newContext({viewport:{width:1440,height:900}});await observe(context);const p=await context.newPage(),errors=[],requests=[],rounds=[],actions=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',q=>{if(q.url().includes('/audio-evidence/'))requests.push(q.url())});
 let result;
 try{
  await setup(p,url);assert.equal((await stats(p)).enabled,false);assert.equal(requests.length,0);
  const initial=await saved(p),u=initial.state.units.find(u=>u.side===0&&u.type==='spear');assert(u);
  if(on)await enable(p);
  const initialAudio=await stats(p);assert.equal(initialAudio.enabled,on);
  await beginClip(p,on);
  // Enemy inspection is not a command-selection cue. Use the painted map, not a synthetic DOM event.
  await tap(p,'#fit');await p.waitForTimeout(160);
  const enemy=(await receipt(p)).units.filter(v=>v.side===1&&!v.rout&&!v.escaped);
  const inspect=await p.evaluate(list=>{const el=document.getElementById('map'),b=el.getBoundingClientRect();return list.find(v=>v.projected&&v.projected.x>12&&v.projected.y>12&&v.projected.x<b.width-12&&v.projected.y<b.height-12&&document.elementFromPoint(b.left+v.projected.x,b.top+v.projected.y)===el)},enemy);
  assert(inspect,'No visible opponent for native inspection');const inspectionCount=(await stats(p)).entries.length;
  await p.locator('#map').click({position:inspect.projected});await p.waitForFunction(id=>window.integratedQA.receipt()?.selected?.includes(id),inspect.id);await p.waitForTimeout(160);
  assert.equal((await stats(p)).entries.length,inspectionCount,'Opponent inspection must be silent');await clearSelection(p);
  await roster(p,u.id);if(on)await waitPlayed(p,'field-select',1);
  // Reapplying an unchanged roster is silent.
  const priorSelection=(await stats(p)).entries.length;await roster(p,u.id);await p.waitForTimeout(160);assert.equal((await stats(p)).entries.length,priorSelection);
  const beforeRefusal=await saved(p);
  await tap(p,'#program');await p.locator('#condition').selectOption('groupReady');await tap(p,'#addStage');
  assert.deepEqual(await saved(p),beforeRefusal,'Explicit refusal must preserve the save');
  if(on)await waitPlayed(p,'refusal',1);actions.push('single-regiment groupReady refused');
  await tap(p,'#orders [data-kind="brace"]');
  // Native attack/shoot target selection on the same field; only one fixed policy.
  const orders=await command(p,reference?.rounds[0].executed);
  assert(orders.executed.length);actions.push('real initial battle orders');
  for(let i=0;i<12;i++){
   const nextOrders=i>0&&[3,6,9].includes(i)?await command(p,reference?.rounds[i].executed):null;
   const before=await saved(p),old=(await stats(p)),commitCount=events(old,'field-order');
   const executed=i===0?orders.executed:nextOrders?.executed??[];
   if(i===11)await beginClip(p,on);
   if(await p.locator('#continue-plan').isVisible())await tap(p,'#continue-plan');else{
    await tap(p,'#confirm');assert.equal(events(await stats(p),'field-order'),commitCount,'Arming is silent');await tap(p,'#confirm');
   }
   if(on)await waitPlayed(p,'field-order',commitCount+1);
   await playback(p);const after=await saved(p);rounds.push({before:before.state,orders:before.orders,executed,state:after.state,signature:(await receipt(p)).signature});
   if(reference){assert.deepEqual(before.state,reference.rounds[i].before);assert.deepEqual(before.orders,reference.rounds[i].orders);assert.deepEqual(after.state,reference.rounds[i].state)}
   if(i===0){const clip=await endClip(p,on?'opening-sound-on':'opening-sound-off');if(clip){if(on){assert.equal(clip.audioTracks,1);assert(clip.signalPeak>0)}else assert.equal(clip.audioTracks,0);actions.push({opening:clip})}}
   if(i===1){
    await tap(p,'#menu');await p.locator('#bow-audio-volume').press('Home');assert.equal((await stats(p)).volume,0);if(on)assert.equal((await stats(p)).player.voices,0);await tap(p,'#close');
    await clearSelection(p);const current=(await stats(p)).player?.accepted??0;const own=(await saved(p)).state.units.find(u=>u.side===0&&u.n>=1&&!u.rout&&u.type!=='guard');assert(own);await roster(p,own.id);await p.waitForTimeout(180);assert.equal((await stats(p)).player?.accepted??0,current);
    await tap(p,'#menu');await p.locator('#bow-audio-volume').press('End');for(let n=0;n<6;n++)await p.locator('#bow-audio-volume').press('ArrowLeft');assert.equal((await stats(p)).volume,.7);await tap(p,'#close');await clearSelection(p);
   }
   if(after.state.result){result=after;break}
  }
  assert(result?.state.result,'Battle must reach actual result');
  if(on){await waitPlayed(p,'operation-result',1);await p.waitForTimeout(850)}
  const finalClip=await p.evaluate(()=>!!window.__bowSoundProbe.rec)?await endClip(p,on?'result-sound-on':'result-sound-off'):null;
  if(finalClip)actions.push({resultClip:finalClip});
  const finalAudio=await stats(p),native=await p.evaluate(()=>{const q=window.__bowSoundProbe;return {starts:q.starts,peak:q.peak,signalPeak:q.signalPeak}});
  if(on){assert.equal(events(finalAudio,'operation-result'),1);assert.equal(native.starts,finalAudio.player.accepted);assert(native.starts>0&&native.peak<=4&&native.signalPeak>0);assert(finalAudio.player.voices<=4);assert.equal(finalAudio.player.decodes,4);assert.equal(requests.filter(x=>x.endsWith('.wav')).length,4)}
  else{assert.equal(native.starts,0);assert.equal(requests.length,0)}
  // Normal report and native replay, no new result or order sounds.
  if(await p.locator('#dialog').evaluate(e=>e.open))await tap(p,'#close');
  await tap(p,'#confirm');await tap(p,'#close');await tap(p,'#replay');await playback(p);
  if(await p.locator('#dialog').evaluate(e=>e.open))await tap(p,'#close');
  const afterReplay=await stats(p);assert.equal(events(afterReplay,'operation-result'),events(finalAudio,'operation-result'));assert.equal(events(afterReplay,'field-order'),events(finalAudio,'field-order'));
  assert.deepEqual(await saved(p),result);
  if(on){await tap(p,'#menu');await tap(p,'#bow-audio-toggle');await p.waitForFunction(()=>!window.integratedQA.audioReceipt().enabled&&!window.integratedQA.audioReceipt().player);await tap(p,'#close')}
  const requestCount=requests.length;await p.reload();await p.waitForFunction(()=>window.integratedQA?.ready===true);await tap(p,'#resume');await phase(p,'result');assert.deepEqual(await saved(p),result);
  assert.equal((await stats(p)).enabled,false);assert.equal((await stats(p)).entries.length,0);assert.equal(requests.length,requestCount);
  assert.equal(errors.length,0,JSON.stringify(errors));return {on,initial:initial.state,rounds,actions,finalAudio,native,requests,result:result.state.result,reason:result.state.resultReason,restored:true};
 }catch(e){await p.screenshot({path:join(out,(on?'on':'off')+'-failure.png')}).catch(()=>{});failures.push({on,error:e.stack,errors,actions,rounds,requests,audio:await stats(p).catch(()=>null)});throw e}finally{await context.close()}
}
async function unavailable(folder,label){
 const host=await startPreview(empty,0,folder),c=await browser.newContext({viewport:{width:1440,height:900}}),p=await c.newPage();
 try{await setup(p,host.url);const before=await saved(p);await tap(p,'#menu');await tap(p,'#bow-audio-toggle');
  await p.waitForFunction(()=>window.integratedQA.audioReceipt().status.includes('недоступен'),{},{timeout:20000});
  let a=await stats(p);assert(!a.enabled&&!a.player);await tap(p,'#close');assert.deepEqual(await saved(p),before);
  await tap(p,'#continue-plan');await playback(p);assert((await saved(p)).state.time>before.state.time);return {label,disabled:true,gameContinues:true};
 }finally{await c.close();await close(host.server)}
}
let host;
try{
 host=await startPreview(empty,0,sound);
 const off=await journey(host.url,false,null);records.push(off);
 const on=await journey(host.url,true,off);records.push(on);assert.deepEqual(on.initial,off.initial);assert.equal(on.rounds.length,off.rounds.length);
 await close(host.server);host=null;
 records.push(await unavailable(null,'missing original resources'));
 const broken=join(work,'corrupt');await cp(sound,broken,{recursive:true});await writeFile(join(broken,'frozen','field-select.wav'),'invalid WAV');
 await assert.rejects(()=>verifySound(broken),/hash mismatch/);
 records.push(await unavailable(broken,'malformed WAV in isolated defensive server'));
}finally{await writeFile(join(out,'audio-native.json'),JSON.stringify({engine,records,failures},null,2));if(host)await close(host.server);await browser.close();await rm(work,{recursive:true,force:true})}
