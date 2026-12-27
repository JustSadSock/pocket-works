import {EventLedger} from './ledger.mjs';
import {Delivery} from './delivery.mjs';
import {createSoundFamilyPlayer} from './shared/sound-family.js';
import {createSpatialMixer} from './shared/spatial-audio.js';
import {createDynamicEmitter,makeSeamlessLoop} from './shared/continuous-audio.js';
const check=(x,m)=>{if(!x)throw Error(m)},sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
const status=document.querySelector('#status'),storage='forge-runtime-journal-v1';
const makeLedger=()=>new EventLedger({read:()=>localStorage.getItem(storage),write:v=>localStorage.setItem(storage,v)});
window.result=null;window.error=null;
document.querySelector('#start').onclick=async()=>{
 let c,delivery,mixer,emitters=[],zones=[];
 try{
  document.querySelector('#start').disabled=true;status.textContent='Loading accepted source recordings';
  c=new AudioContext();await c.resume();check(c.state==='running','Audio unlock');
  const ledger=makeLedger(),prior=JSON.parse(localStorage.getItem('forge-runtime-last')||'null');
  if(prior){const result=ledger.claim(prior.last);check(result==='duplicate'||result==='expired','Reload replay');check(ledger.claim(prior.old)==='expired','Old save replay');check(ledger.claim(prior.retired)==='stale-generation','Retired generation replay');window.reloadVerified=true;await c.close();window.result={reloadVerified:true};return}
  const gen=ledger.spawn('walker'),identity=sequence=>({actor:'walker',generation:gen,sequence});
  const master=c.createGain();master.gain.value=.65;master.connect(c.destination);
  mixer=createSpatialMixer({context:c,destination:master,volume:1});
  const bed=mixer.bus('world'),local=mixer.bus('events'),ba=c.createAnalyser(),ea=c.createAnalyser(),ma=c.createAnalyser();for(const a of [ba,ea,ma])a.fftSize=2048;
  bed.connect(ba);local.connect(ea);master.connect(ma);
  const b=await c.decodeAudioData(await (await fetch('./assets/rain.wav')).arrayBuffer());
  const loop=makeSeamlessLoop(c,b,{crossfadeSeconds:.35});
  const spatial={source:{x:0,y:0},listener:{x:0,y:0},referenceDistance:5,maxDistance:30,zone:'open'};
  // Two persistent emitters, same phase, separate audio-clock gains. Never stop
  // the background at zone transitions; use existing emitter/filter nodes.
  const origin=c.currentTime,fade=.4;
  for(let i=0;i<2;i++){
   const g=c.createGain();g.gain.value=i?0:1;g.connect(bed);zones.push(g);
   const em=createDynamicEmitter({context:c,destination:g,buffer:loop,volume:.24,spatial:{...spatial,zone:i?'interior':'open',occlusion:i?.65:0}});
   check(await em.start({offsetSeconds:c.currentTime-origin,fadeInSeconds:.05}),'Bed start');emitters.push(em);
  }
  let zone=0,transition={from:0,to:0,start:c.currentTime};const at=t=>{const f=Math.max(0,Math.min(1,(t-transition.start)/fade));return transition.from+(transition.to-transition.from)*f};
  function boundary(distance){
   const next=distance>=.25?1:distance<=-.25?0:zone;
   if(next===zone)return;const t=c.currentTime,from=at(t);transition={from,to:next,start:t};zone=next;
   for(let i=0;i<2;i++){const p=zones[i].gain,curve=Float32Array.from({length:65},(_,k)=>{const x=from+(next-from)*k/64;return Math.sqrt(i?x:1-x)});p.cancelScheduledValues(t);p.setValueAtTime(curve[0],t);p.setValueCurveAtTime(curve,t,fade)}
  }
  const families={step:{variants:Array.from({length:4},(_,i)=>'./assets/step-'+i+'.wav'),pitchCents:35,gainSpread:.08},knock:{variants:['./assets/knock.wav'],pitchCents:0,gainSpread:0},open:{variants:['./assets/open.wav'],pitchCents:0,gainSpread:0}};
  let seed=571;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const general=createSoundFamilyPlayer({context:c,destination:local,families,maxVoices:3,random}),critical=createSoundFamilyPlayer({context:c,destination:local,families,maxVoices:1,random});
  check(await general.preload('step')&&await critical.preload('knock')&&await general.preload('open'),'Source preload');
  delivery=new Delivery({ledger,general,critical,clock:()=>c.currentTime,ordinarySlots:3,criticalSlots:1,maxQueue:24});
  let seq=0;const starts=[],samples=[],duration=Number(new URL(location.href).searchParams.get('seconds')||600);
  check(Number.isFinite(duration)&&duration>=12&&duration<=600,'duration');
  let nextBurst=0,nextImportant=1,nextZone=3,peakLedger=0,peakBits=0,peakVoices=0,peakDecoded=0,minBed=Infinity,maxMix=0,maxClockGap=0,stalls=0,zoneChanges=0,tailCheck=false,cancelCheck=false,importantDuringLoad=0;
  const request=(family,priority,ttl=2)=>({...identity(++seq),family,priority,ttl,gain:family==='step'?.4:.65,spatial:{...spatial,source:{x:1,y:1}}});
  delivery.onStart=r=>{starts.push({sequence:r.sequence,family:r.family,priority:r.priority,start:r.start,end:r.end,url:r.url});if(r.important&&general.stats.voices>=2)importantDuringLoad++};
  // Cancellation prior to dispatch must consume the identity.
  const cancelled=request('open',40);check(delivery.cancel(cancelled)==='cancelled-before-delivery','Cancel before delivery');check(delivery.submit(cancelled)==='duplicate','Cancelled event replay');
  const queued=request('open',50);check(delivery.submit(queued)==='queued'&&delivery.cancel(queued)==='cancelled-queued','Cancel queued');cancelCheck=true;
  const oldGen=ledger.spawn('temporary');check(ledger.claim({actor:'temporary',generation:oldGen,sequence:1})==='claimed','Initial generation');check(ledger.retire('temporary',oldGen),'Retire');const newGen=ledger.spawn('temporary');check(newGen>oldGen&&ledger.claim({actor:'temporary',generation:oldGen,sequence:1})==='stale-generation','Generation replay');ledger.retire('temporary',newGen);
  const read=a=>{const v=new Float32Array(a.fftSize);a.getFloatTimeDomainData(v);return v};
  // Separate actual cancellation trace, with no other local event that could mask the result.
  const tailEvent=request('open',70,3);
  check(delivery.submit(tailEvent)==='queued','Tail admission');
  const waitUntil=async(test,limit)=>{const end=performance.now()+limit;while(!test()){delivery.pump();await sleep(20);check(performance.now()<end,'Tail deadline')}};
  await waitUntil(()=>starts.some(s=>s.sequence===tailEvent.sequence),3000);
  const tailRow=starts.find(s=>s.sequence===tailEvent.sequence);
  await waitUntil(()=>c.currentTime>=tailRow.start+.12,2000);
  const cancelledAt=c.currentTime;
  check(general.stats.voices===1&&critical.stats.voices===0,'Tail not isolated');
  check(delivery.cancel(tailEvent)==='natural-tail'&&delivery.cancel(tailEvent)==='natural-tail','Active cancellation classification');
  check(delivery.count.activeCancellation===1&&delivery.submit(tailEvent)==='duplicate','Active cancellation idempotence');
  let tailPeakRms=0,tailSamples=0,minActive=1;
  while(c.currentTime<tailRow.end-.10){
    tailPeakRms=Math.max(tailPeakRms,rms(read(ea)));tailSamples++;minActive=Math.min(minActive,general.stats.voices);
    await sleep(40);delivery.pump();
  }
  check(tailPeakRms>1e-5&&minActive===1&&tailSamples>10,'Isolated emitted tail missing');
  await waitUntil(()=>general.stats.voices===0,2000);
  check(c.currentTime>=tailRow.end-.02,'Source released too early');
  tailCheck=true;
  const tailEvidence={cancelledAt,sourceStart:tailRow.start,sourceEnd:tailRow.end,releasedAt:c.currentTime,tailPeakRms,tailSamples,minActive};
  const started=c.currentTime,wall=performance.now();let previousClock=started,lastMetric=-1;
  while(c.currentTime-started<duration){
   const t=c.currentTime-started;
   if(t>=nextBurst&&t<duration-2){nextBurst+=.5;for(let i=0;i<8;i++)delivery.submit(request('step',i%3+1,.8))}
   if(t>=nextImportant&&t<duration-3){nextImportant+=6;delivery.submit(request('knock',95,2))}
   if(t>=nextZone){nextZone+=3;boundary(zone?-.5:.5);zoneChanges++}
   delivery.pump();const ls=ledger.stats,total=delivery.voices+emitters.filter(e=>e.active).length;
   peakLedger=Math.max(peakLedger,ls.bytes);peakBits=Math.max(peakBits,ls.retainedBits);peakVoices=Math.max(peakVoices,total);
   peakDecoded=Math.max(peakDecoded,general.stats.decodedBytes+critical.stats.decodedBytes+loop.length*loop.numberOfChannels*4+b.length*b.numberOfChannels*4);
   check(total<=6&&ls.retainedBits<=128&&delivery.queued<=24&&delivery.activeReceipts<=4,'Bound violated');
   const dt=c.currentTime-previousClock;maxClockGap=Math.max(maxClockGap,dt);if(dt===0)stalls++;previousClock=c.currentTime;
   if(Math.floor(t*4)>lastMetric){lastMetric=Math.floor(t*4);const br=rms(read(ba)),er=rms(read(ea)),mix=read(ma);if(t>.5)minBed=Math.min(minBed,br);maxMix=Math.max(maxMix,...mix.map(Math.abs));samples.push({audio:t,wall:(performance.now()-wall)/1000,bed:br,events:er,voices:total,queued:delivery.queued,ledgerBytes:ls.bytes,decodedBytes:peakDecoded});status.textContent=t.toFixed(1)+' / '+duration+' audio seconds'}
   await sleep(35);
   check(performance.now()-wall<(duration+30)*1000,'Audio clock deadline');
  }
  const audioSeconds=c.currentTime-started,wallSeconds=(performance.now()-wall)/1000;
  check(audioSeconds>=duration&&wallSeconds>=duration*.97,'Real-time duration');
  check(delivery.count.importantRequested>0&&delivery.count.importantPlayed===delivery.count.importantRequested&&delivery.count.importantMissed===0,'Important event missed');
  check(importantDuringLoad>0,'No critical event under load');
  check(tailCheck&&cancelCheck&&zoneChanges>=3,'Lifecycle scenarios missing');
  check(minBed>1e-5&&samples.some(s=>s.events>.0001)&&maxMix<1,'PCM signal/clip');
  const saved=identity(seq);check(ledger.claim(saved)==='duplicate','Final event receipt');localStorage.setItem('forge-runtime-last',JSON.stringify({last:saved,old:identity(1),retired:{actor:'temporary',generation:oldGen,sequence:1}}));
  window.result={requestedSeconds:duration,audioSeconds,wallSeconds,sampleRate:c.sampleRate,peakVoices,peakLedger,peakBits,peakDecoded,minBed,maxMix,maxClockGap,stalls,zoneChanges,tailCheck,tailEvidence,cancelCheck,importantDuringLoad,counts:delivery.count,starts,samples,liveContext:true};
  delivery.close();for(const e of emitters)e.destroy();for(const g of zones)g.disconnect();mixer.destroy();await c.close();window.result.closed=true;
  status.textContent='Qualified';document.querySelector('#report').textContent=JSON.stringify({...window.result,starts:undefined,samples:undefined},null,2);
 }catch(e){window.error=String(e.stack||e);status.textContent=window.error;try{delivery?.close();for(const em of emitters)em.destroy();mixer?.destroy();await c?.close()}catch{}}
};
