// Bounded actual game journey. No direct audio cue calls or state injection.
import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {mkdir,mkdtemp,cp,writeFile,readFile,stat,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {startPreview} from '../integrated-agincourt/server.mjs';
import {importSound,verifySound,SOUND_FILES} from './audio-cache.mjs';
import {saved,receipt,command,clearSelection,waitReceipt} from './browser-helpers.mjs';
const engine=process.env.BOW_BROWSER||'chromium',out=resolve(process.env.BOW_INTEGRATED_OUTPUT,'audio'),work=await mkdtemp(join(tmpdir(),'bow-audio-'));
const sound=await importSound(process.env.BOW_SOUND_ZIP,join(work,'sound')),empty=join(work,'empty'),records=[],failures=[];
await mkdir(out,{recursive:true});await mkdir(empty);await verifySound(sound);
const browser=await (engine==='webkit'?webkit:chromium).launch();
const close=s=>new Promise((ok,fail)=>s.close(e=>e?fail(e):ok()));
const phase=(p,v)=>p.waitForFunction(v=>window.integratedQA.receipt()?.phase===v,v,{timeout:120000});
const stats=p=>p.evaluate(()=>window.integratedQA.audioReceipt());
const tap=async(p,s)=>{let el=p.locator(s);await el.scrollIntoViewIfNeeded();assert(await el.isVisible()&&await el.isEnabled(),s+' unavailable');await el.click()};
const events=(s,id)=>s.entries.filter(e=>e.id===id&&e.outcome==='played').length;
const waitPlayed=async(p,id,n)=>{try{await p.waitForFunction(({id,n})=>window.integratedQA.audioReceipt().entries.filter(e=>e.id===id&&e.outcome==='played').length>=n,{id,n},{timeout:10000})}catch(error){const evidence=await p.evaluate(()=>({phase:window.integratedQA.receipt()?.phase,audio:window.integratedQA.audioReceipt()})).catch(()=>null);throw new Error('Audio cue '+id+' did not reach played count '+n+'; evidence='+JSON.stringify(evidence),{cause:error})}};
async function setup(p,url,view='schematic'){
 await p.goto(url+'?view='+view+'&commandStyle=field&fieldArt=crafted-battlefield&audioTrial=1');await p.waitForFunction(()=>window.integratedQA?.ready===true);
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
 const a=await stats(p);assert.equal(a.volume,.7,'Fresh browser profile must default to 0.7');assert.equal(a.player.decodes,4);assert.equal(a.player.buffers,4);assert.equal(a.player.accepted,0);
 await tap(p,'#close');return a;
}
async function restartAudio(p){
 await tap(p,'#menu');await tap(p,'#bow-audio-toggle');
 await p.waitForFunction(()=>{const a=window.integratedQA.audioReceipt();return !a.enabled&&!a.busy&&!a.player},{},{timeout:20000});
 await p.waitForTimeout(300);await tap(p,'#bow-audio-toggle');
 await p.waitForFunction(()=>{const a=window.integratedQA.audioReceipt();return a.enabled&&a.player?.decodes===4&&a.player?.buffers===4},{},{timeout:20000});
 const restored=await stats(p);assert.equal(restored.volume,.7,'Saved volume must survive a fresh AudioContext');await tap(p,'#close');return restored;
}
// Observe real Web Audio nodes. Forward native calls unmodified; connect an
// additional analyser and, in Chromium, capture the actual output bus.
async function observe(context){
 const cueHashes=Object.fromEntries(Object.entries(SOUND_FILES).filter(([path])=>path.endsWith('.wav')).map(([path,hash])=>[hash,path.split('/').at(-1).replace(/\.wav$/,'')]));
 await context.addInitScript(cueHashes=>{
  const probe=window.__bowSoundProbe={starts:0,active:0,peak:0,signalPeak:0,bus:null,stream:null,rec:null,tracks:0,sourceEvents:[],decoded:[]};
  const C=window.AudioContext||window.webkitAudioContext,decode=C.prototype.decodeAudioData,decoded=new WeakMap(),links=new WeakMap();
  // Copy original input before native decoder detaches it. Hash binds each
  // native AudioBuffer to exactly one already verified WAV, not its duration.
  C.prototype.decodeAudioData=function(data,...callbacks){
   if(callbacks.length)return decode.call(this,data,...callbacks);
   const digest=crypto.subtle.digest('SHA-256',data.slice(0));const result=decode.call(this,data);
   return Promise.all([result,digest]).then(([buffer,bytes])=>{
    const hash=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');let pcmPeak=0;
    for(let ch=0;ch<buffer.numberOfChannels;ch++){const data=buffer.getChannelData(ch);for(let i=0;i<data.length;i++)pcmPeak=Math.max(pcmPeak,Math.abs(data[i]))}
    const meta={id:cueHashes[hash]||null,hash,pcmPeak,length:buffer.length,rate:buffer.sampleRate,channels:buffer.numberOfChannels};decoded.set(buffer,meta);probe.decoded.push(meta);return buffer;
   });
  };
  const route=(node,visited=new Set())=>{if(node===probe.bus)return [node];if(visited.has(node))return null;visited.add(node);for(const next of links.get(node)||[]){const tail=route(next,visited);if(tail)return [node,...tail]}return null};
  const original=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop,started=new WeakSet(),ended=new WeakSet();
  const release=node=>{if(started.has(node)&&!ended.has(node)){ended.add(node);probe.active--}};
  AudioBufferSourceNode.prototype.start=function(...args){
   const v=original.apply(this,args);if(!started.has(this)){
    started.add(this);probe.starts++;probe.active++;probe.peak=Math.max(probe.peak,probe.active);
    const path=route(this),meta=decoded.get(this.buffer),r=window.integratedQA?.receipt?.(),event={...meta,connected:!!path,running:this.context.state==='running',gain:path?.filter(n=>n instanceof GainNode).reduce((g,n)=>g*n.gain.value,1)??0,startedAt:performance.now(),audioTime:this.context.currentTime,phase:r?.phase,round:r?.round,time:r?.time,signalPeak:0,ended:false};
    probe.sourceEvents.push(event);let analyser;
    // Observe actual post-event gain signal, without modifying its playback
    // route. No synthetic PCM or replay of a sample outside the game.
    if(path?.[1] instanceof GainNode){analyser=this.context.createAnalyser();analyser.fftSize=512;connect.call(path[1],analyser);
     const data=new Float32Array(analyser.fftSize),tick=()=>{if(event.ended||this.context.state==='closed')return;analyser.getFloatTimeDomainData(data);for(let i=0;i<data.length;i++)event.signalPeak=Math.max(event.signalPeak,Math.abs(data[i]));requestAnimationFrame(tick)};requestAnimationFrame(tick)
    }
    this.addEventListener('ended',()=>{release(this);event.ended=true;if(analyser)try{path[1].disconnect(analyser)}catch{}},{once:true})
   }return v
  };
  AudioBufferSourceNode.prototype.stop=function(...args){const v=stop.apply(this,args);release(this);return v};
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(...args){const v=connect.apply(this,args);if(args[0] instanceof AudioNode){let set=links.get(this);if(!set){set=new Set();links.set(this,set)}set.add(args[0])}if(this instanceof GainNode&&args[0]===this.context.destination&&this!==probe.bus){
    probe.bus=this;let analyser=this.context.createAnalyser();analyser.fftSize=1024;connect.call(this,analyser);
    const data=new Float32Array(analyser.fftSize);
    const tick=()=>{if(this.context.state==='closed')return;analyser.getFloatTimeDomainData(data);for(let i=0;i<data.length;i++)probe.signalPeak=Math.max(probe.signalPeak,Math.abs(data[i]));requestAnimationFrame(tick)};requestAnimationFrame(tick);
    if(typeof this.context.createMediaStreamDestination==='function'){const dest=this.context.createMediaStreamDestination();connect.call(this,dest);probe.stream=dest.stream}
   }return v};
 },cueHashes);
}
const nativeReceipt=p=>p.evaluate(()=>{const q=window.__bowSoundProbe;return {starts:q.starts,active:q.active,peak:q.peak,signalPeak:q.signalPeak,decoded:q.decoded,sourceEvents:q.sourceEvents}});
async function waitCueSignal(p,id){await p.waitForFunction(id=>window.__bowSoundProbe.sourceEvents.some(e=>e.id===id&&e.signalPeak>0),id,{timeout:10000})}
function verifyCues(native,audio,required,acceptedOffset=0){
 assert.equal(native.decoded.length,4);assert.deepEqual(native.decoded.map(e=>e.id).sort(),['field-order','field-select','operation-result','refusal']);
 assert.equal(native.starts,acceptedOffset+audio.player.accepted);assert.equal(native.starts,native.sourceEvents.length);assert(native.peak<=4);
 for(const e of native.sourceEvents){assert(e.id&&e.hash&&e.connected&&e.running&&e.pcmPeak>0&&e.gain>0,'Invalid actual source receipt '+JSON.stringify(e))}
 for(const id of ['field-select','field-order','refusal','operation-result']){const starts=native.sourceEvents.filter(e=>e.id===id);assert.equal(starts.length,events(audio,id));if(required.includes(id)){assert(starts.length>0,id+' did not start');assert(starts.some(e=>e.signalPeak>0),id+' had no per-source measured signal')}}
 assert(native.sourceEvents.every((e,i)=>!i||e.startedAt>=native.sourceEvents[i-1].startedAt));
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
  // Encode actual Blob bytes, not the data-URL header (the VP8,Opus MIME
  // parameter contains a comma). Hash before transfer for independent equality.
  const bytes=new Uint8Array(await blob.arrayBuffer()),digest=await crypto.subtle.digest('SHA-256',bytes);
  let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return {data:btoa(binary),bytes:blob.size,browserSha256:Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join(''),mimeType:r.recorder.mimeType,durationMs:performance.now()-r.started,audioTracks:r.audioTracks,signalPeak:q.signalPeak};
 });
 assert(clip.bytes>1000);const file=join(out,name+'.webm'),payload=Buffer.from(clip.data,'base64');delete clip.data;
 assert.equal(payload.byteLength,clip.bytes,'Decoded transport differs from Blob size');
 await writeFile(file,payload);
 const actual=await readFile(file);assert.equal((await stat(file)).size,clip.bytes);assert.equal(actual.byteLength,clip.bytes);
 const sha256=createHash('sha256').update(actual).digest('hex');assert.equal(sha256,clip.browserSha256,'Saved bytes differ from original browser Blob');
 // Fail closed on the actual saved file, including silent or malformed
 // audio. Keep the original MediaRecorder bytes; never mux or re-encode.
 const check=(program,args)=>{const res=spawnSync(program,args,{maxBuffer:32*1024*1024,timeout:90000});assert(!res.error,program+': '+res.error);assert.equal(res.status,0,program+' failed: '+res.stderr?.toString());return res.stdout};
 const metadata=JSON.parse(check('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]).toString());
 assert(metadata.format.format_name.includes('webm'));const video=metadata.streams.filter(v=>v.codec_type==='video'),audio=metadata.streams.filter(v=>v.codec_type==='audio');
 assert.equal(video.length,1);assert.equal(video[0].codec_name,'vp8');assert(video[0].width>0&&video[0].height>0);
 assert.equal(audio.length,clip.audioTracks);if(clip.audioTracks)assert.equal(audio[0].codec_name,'opus');
 check('ffmpeg',['-nostdin','-v','error','-xerror','-i',file,'-map','0:v:0','-f','null','-']);
 let decodedAudio=null;
 if(clip.audioTracks){
  const pcm=check('ffmpeg',['-nostdin','-v','error','-xerror','-i',file,'-map','0:a:0','-c:a','pcm_f32le','-f','f32le','pipe:1']);assert(pcm.length>0&&pcm.length%4===0);
  let peak=0,squares=0,nonzero=0;for(let i=0;i<pcm.length;i+=4){const v=pcm.readFloatLE(i);assert(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));squares+=v*v;if(v!==0)nonzero++}
  assert(nonzero>0&&peak>0&&squares>0,'Saved Opus track decoded to silence');
  decodedAudio={samples:pcm.length/4,nonzero,peak,rms:Math.sqrt(squares/(pcm.length/4)),channels:audio[0].channels,sampleRate:Number(audio[0].sample_rate)};
 }
 const evidence={...clip,file:name+'.webm',fileBytes:actual.byteLength,sha256,video:{codec:video[0].codec_name,width:video[0].width,height:video[0].height,decoded:true},audioCodec:audio[0]?.codec_name??null,decodedAudio};
 await writeFile(join(out,name+'.media.json'),JSON.stringify(evidence,null,2));
 console.log('BOW_MEDIA_VERIFIED '+JSON.stringify(evidence));return evidence;
}
async function playback(p){
 await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('8');
 await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});
 await tap(p,'#skip');await p.locator('#playback').waitFor({state:'hidden'});
}
async function journey(url,on,reference){
 const context=await browser.newContext({viewport:{width:1440,height:900}});await observe(context);const p=await context.newPage(),errors=[],requests=[],rounds=[],actions=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',q=>{if(q.url().includes('/audio-evidence/'))requests.push(q.url())});
 let result,acceptedBeforeAudioRestart=0;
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
  await roster(p,u.id);if(on){await waitPlayed(p,'field-select',1);await waitCueSignal(p,'field-select')}
  // Reapplying an unchanged roster is silent.
  const priorSelection=(await stats(p)).entries.length;await roster(p,u.id);await p.waitForTimeout(160);assert.equal((await stats(p)).entries.length,priorSelection);
  const beforeRefusal=await saved(p);
  await tap(p,'#program');await p.locator('#condition').selectOption('groupReady');await tap(p,'#addStage');
  assert.deepEqual(await saved(p),beforeRefusal,'Explicit refusal must preserve the save');
  if(on){await waitPlayed(p,'refusal',1);await waitCueSignal(p,'refusal')}actions.push('single-regiment groupReady refused');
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
   if(on){await waitPlayed(p,'field-order',commitCount+1);if(i===0)await waitCueSignal(p,'field-order')}
   await playback(p);const after=await saved(p);rounds.push({before:before.state,orders:before.orders,executed,state:after.state,signature:(await receipt(p)).signature});
   if(reference){assert.deepEqual(before.state,reference.rounds[i].before);assert.deepEqual(before.orders,reference.rounds[i].orders);assert.deepEqual(after.state,reference.rounds[i].state)}
   if(i===0){const clip=await endClip(p,on?'opening-sound-on':'opening-sound-off');if(clip){if(on){assert.equal(clip.audioTracks,1);assert(clip.signalPeak>0)}else assert.equal(clip.audioTracks,0);actions.push({opening:clip})}}
   if(i===1){
    await tap(p,'#menu');await p.locator('#bow-audio-volume').press('Home');assert.equal((await stats(p)).volume,0);if(on)assert.equal((await stats(p)).player.voices,0);await tap(p,'#close');
    await clearSelection(p);const current=(await stats(p)).player?.accepted??0;const own=(await saved(p)).state.units.find(u=>u.side===0&&u.n>=1&&!u.rout&&u.type!=='guard');assert(own);await roster(p,own.id);await p.waitForTimeout(180);assert.equal((await stats(p)).player?.accepted??0,current);
    await tap(p,'#menu');await p.locator('#bow-audio-volume').press('End');for(let n=0;n<6;n++)await p.locator('#bow-audio-volume').press('ArrowLeft');assert.equal((await stats(p)).volume,.7);await tap(p,'#close');await clearSelection(p);
    if(on){acceptedBeforeAudioRestart=(await stats(p)).player.accepted;await restartAudio(p)}
   }
   if(after.state.result){result=after;break}
  }
  assert(result?.state.result,'Battle must reach actual result');
  if(on){await waitPlayed(p,'operation-result',1);await waitCueSignal(p,'operation-result');await p.waitForTimeout(850)}
  const finalClip=await p.evaluate(()=>!!window.__bowSoundProbe.rec)?await endClip(p,on?'result-sound-on':'result-sound-off'):null;
  if(finalClip)actions.push({resultClip:finalClip});
  const finalAudio=await stats(p),native=await nativeReceipt(p);
  if(on){verifyCues(native,finalAudio,['field-select','field-order','refusal','operation-result'],acceptedBeforeAudioRestart);assert.equal(events(finalAudio,'operation-result'),1);assert.equal(native.starts,acceptedBeforeAudioRestart+finalAudio.player.accepted);assert(native.starts>0&&native.peak<=4&&native.signalPeak>0);assert(finalAudio.player.voices<=4);assert.equal(finalAudio.player.decodes,4);assert.equal(requests.filter(x=>x.endsWith('.wav')).length,4)}
  else{assert.equal(native.starts,0);assert.equal(requests.length,0)}
  // Normal report and native replay, no new result or order sounds.
  if(await p.locator('#dialog').evaluate(e=>e.open))await tap(p,'#close');
  await tap(p,'#confirm');await tap(p,'#close');await tap(p,'#replay');await playback(p);
  if(await p.locator('#dialog').evaluate(e=>e.open))await tap(p,'#close');
  const afterReplay=await stats(p);assert.equal((await nativeReceipt(p)).starts,native.starts);assert.equal(events(afterReplay,'operation-result'),events(finalAudio,'operation-result'));assert.equal(events(afterReplay,'field-order'),events(finalAudio,'field-order'));
  assert.deepEqual(await saved(p),result);
  if(on){await tap(p,'#menu');await tap(p,'#bow-audio-toggle');await p.waitForFunction(()=>!window.integratedQA.audioReceipt().enabled&&!window.integratedQA.audioReceipt().player);await tap(p,'#close');assert.equal((await nativeReceipt(p)).active,0)}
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
async function candidateClip(){
 // Single real Candidate opening in the same Chromium job; reuse its
 // already downloaded atlas and the same game/capture path, not a new matrix.
 assert(process.env.BOW_ART_OUTPUT,'Candidate atlas required');const host=await startPreview(process.env.BOW_ART_OUTPUT,0,sound),context=await browser.newContext({viewport:{width:1440,height:900}});await observe(context);const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await setup(p,host.url,'candidate');const initial=await waitReceipt(p,true),before=await saved(p);assert(initial.art&&initial.immutable);await enable(p);await waitReceipt(p,true);
  await beginClip(p,true);const u=before.state.units.find(u=>u.side===0&&u.type==='spear');await roster(p,u.id);await waitPlayed(p,'field-select',1);await waitCueSignal(p,'field-select');
  await tap(p,'#orders [data-kind="brace"]');const authored=await command(p);assert(authored.executed.length);const plan=await saved(p);assert((await waitReceipt(p,true)).art);
  await p.screenshot({path:join(out,'candidate-command-context.png')});
  await tap(p,'#confirm');assert.equal(events(await stats(p),'field-order'),0);await tap(p,'#confirm');await waitPlayed(p,'field-order',1);await waitCueSignal(p,'field-order');
  await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('4');await waitReceipt(p,true);await p.screenshot({path:join(out,'candidate-execution-context.png')});
  await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});await waitReceipt(p,true);await tap(p,'#skip');await phase(p,'plan');const settled=await waitReceipt(p,true),after=await saved(p);assert(after.state.time>before.state.time&&settled.art&&settled.immutable);
  const clip=await endClip(p,'candidate-sound-on');const audio=await stats(p),native=await nativeReceipt(p);verifyCues(native,audio,['field-select','field-order']);assert.equal(clip.audioTracks,1);assert(clip.signalPeak>0);assert.equal(errors.length,0,JSON.stringify(errors));
  return {case:'candidate',view:'candidate',fieldArt:'crafted-battlefield',capture:'actual map canvas and actual browser master; DOM not in video, original command/execution screenshots supplied',initial,settled,orders:plan.orders,after:after.state,clip,audio,native};
 }catch(e){await p.screenshot({path:join(out,'candidate-failure.png')}).catch(()=>{});failures.push({case:'candidate',error:e.stack,errors,receipt:await receipt(p).catch(()=>null)});throw e}finally{await context.close();await close(host.server)}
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
 if(engine==='chromium')records.push(await candidateClip());
}finally{await writeFile(join(out,'audio-native.json'),JSON.stringify({engine,records,failures},null,2));if(host)await close(host.server);await browser.close();await rm(work,{recursive:true,force:true})}
