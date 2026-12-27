import {EventLedger} from './ledger.mjs';
import {Delivery} from './delivery.mjs';
import {createSoundFamilyPlayer} from './shared/sound-family.js';
import {createDynamicEmitter,makeSeamlessLoop} from './shared/continuous-audio.js';
import {createZoneTransition} from './zone-transition.mjs';
const check=(c,m)=>{if(!c)throw Error(m)},sleep=ms=>new Promise(r=>setTimeout(r,ms)),key='forge-admission-authority-v1',saveKey='forge-admission-old-save';
const make=()=>new EventLedger({read:()=>localStorage.getItem(key),write:v=>localStorage.setItem(key,v)});
const rms=a=>{const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);return Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)};
window.result=null;window.error=null;
document.querySelector('#start').onclick=async()=>{
 let c,d,emitters=[];
 try{
  const ledger=make(),old=JSON.parse(localStorage.getItem(saveKey)||'null');
  if(old){const pre=localStorage.getItem(key);check(ledger.claim(old.early)==='expired','Old save expired after reload');check(ledger.claim(old.recent)==='duplicate','Recent duplicate after reload');check(ledger.claim(old.retired)==='stale-generation','Retired replay after reload');check(pre===localStorage.getItem(key),'Replay altered authority');window.result={reload:true};return}
  c=new AudioContext();await c.resume();check(c.state==='running','audio unlock');
  const start=c.currentTime,wall=performance.now(),gen=ledger.spawn('pilot'),id=sequence=>({actor:'pilot',generation:gen,sequence});
  const oldSave={early:id(1),recent:id(1),retired:null};check(ledger.claim(id(1))==='claimed','seed receipt');
  localStorage.setItem(saveKey,JSON.stringify(oldSave)); // deliberately old game save
  for(let n=2;n<=140;n++)check(ledger.claim(id(n))==='claimed','advance authority');
  const restored=JSON.parse(localStorage.getItem(saveKey));check(ledger.claim(restored.early)==='expired','rewind replay');
  const g=ledger.spawn('reuse');ledger.claim({actor:'reuse',generation:g,sequence:1});ledger.retire('reuse',g);const g2=ledger.spawn('reuse');check(g2>g,'generation');oldSave.retired={actor:'reuse',generation:g,sequence:1};check(ledger.claim(oldSave.retired)==='stale-generation','retired');
  const families=Object.fromEntries(['field-select','field-order','refusal','operation-result'].map(id=>[id,{variants:['./assets/'+id+'.wav'],pitchCents:0,gainSpread:0}]));
  const master=c.createGain();master.gain.value=.6;master.connect(c.destination);
  const local=c.createGain(),bed=c.createGain(),la=c.createAnalyser(),ba=c.createAnalyser();la.fftSize=2048;ba.fftSize=2048;local.connect(master);local.connect(la);bed.connect(master);bed.connect(ba);
  const general=createSoundFamilyPlayer({context:c,destination:local,families,maxVoices:3,random:()=>.5}),critical=createSoundFamilyPlayer({context:c,destination:local,families,maxVoices:1,random:()=>.5});
  for(const p of [general,critical])for(const id of Object.keys(families))check(await p.preload(id),'preload '+id);
  d=new Delivery({ledger,general,critical,clock:()=>c.currentTime,maxQueue:24});
  let seq=140;const starts=[],samples=[];d.onStart=r=>starts.push({sequence:r.sequence,priority:r.priority,family:r.family,start:r.start,end:r.end,ordinaryVoices:general.stats.voices});
  const request=(family,priority,ttl=3)=>({...id(++seq),family,priority,ttl,gain:.75});
  const wait=async(test,limit=5000,pump=true)=>{const end=performance.now()+limit;while(!test()){if(pump)d.pump();samples.push({audio:c.currentTime,local:rms(la),bed:rms(ba),voices:d.voices,queue:d.queued});check(d.voices<=4&&d.activeReceipts<=4&&d.queued<=24,'budget');check(performance.now()<end,'deadline');await sleep(15)}};
  const raw=await c.decodeAudioData(await (await fetch('./assets/test-rain.wav')).arrayBuffer()),loop=makeSeamlessLoop(c,raw,{crossfadeSeconds:.35});
  const gains=[],origin=c.currentTime;
  for(let i=0;i<2;i++){const g=c.createGain();g.gain.value=i?0:1;g.connect(bed);gains.push(g);const e=createDynamicEmitter({context:c,destination:g,buffer:loop,volume:.4,spatial:{source:{x:0,y:0},listener:{x:0,y:0},referenceDistance:5,maxDistance:30,zone:i?'interior':'open',occlusion:i?.65:0}});check(await e.start({offsetSeconds:c.currentTime-origin,fadeInSeconds:.02}),'bed start');emitters.push(e)}
  const zones=createZoneTransition(c,gains);await sleep(200);
  const reversal=[];for(const distance of [.5,-.5,.5,-.5]){const x=zones.boundary(distance);check(x.changed,'zone transition');const error=Math.max(...x.before.map((v,i)=>Math.abs(v-x.after[i])));check(error<1e-8,'reversal jump');reversal.push({audio:c.currentTime,scheduledAt:x.at,distance,before:x.before,after:x.after,error,bedRms:rms(ba)});await sleep(90)}
  await sleep(500);check(zones.values()[0]>.999&&zones.values()[1]<.001&&emitters.every(e=>e.active),'zone settle');
  // Occupy ordinary slots first; three important requests arrive before the next pump.
  for(let i=0;i<3;i++)d.submit(request('refusal',40));d.pump();await wait(()=>general.stats.voices===3);
  const burst=[request('field-order',85),request('operation-result',95),request('field-order',90)];
  for(const e of burst)check(d.submit(e)==='queued','critical admission');
  const burstSeq=new Set(burst.map(e=>e.sequence));await wait(()=>starts.filter(r=>burstSeq.has(r.sequence)).length===3,6000);
  const ordered=starts.filter(r=>burstSeq.has(r.sequence));check(ordered.map(r=>r.priority).join(',')==='95,90,85','priority order');check(ordered[0].ordinaryVoices>0,'Critical start not under ordinary load');
  check(ordered.slice(1).every((r,i)=>r.start>=ordered[i].end-.015),'critical tail cut');check(d.count.importantMissed===0,'important missed');
  await wait(()=>d.voices===0);
  // Queue a real event, suspend without pumping, then resume from explicit call.
  const delayed=request('operation-result',95,3);check(d.submit(delayed)==='queued','suspend queued');
  await c.suspend();check(c.state==='suspended','suspend state');const frozen=c.currentTime,wall0=performance.now();await sleep(450);
  const frozenDelta=c.currentTime-frozen,suspendWallMs=performance.now()-wall0;check(frozenDelta<.03&&!starts.some(r=>r.sequence===delayed.sequence),'clock or event advanced while suspended');
  await c.resume();check(c.state==='running','resume state');await wait(()=>starts.some(r=>r.sequence===delayed.sequence));await wait(()=>d.voices===0);
  check(ledger.claim(delayed)==='duplicate','post resume duplicate');oldSave.recent=id(seq);localStorage.setItem(saveKey,JSON.stringify(oldSave));
  check(ledger.claim(oldSave.early)==='expired'&&ledger.claim(oldSave.retired)==='stale-generation','old game save unchanged authority');
  const report={audioSeconds:c.currentTime-start,wallSeconds:(performance.now()-wall)/1000,sampleRate:c.sampleRate,burst:ordered,criticalRequested:d.count.importantRequested,criticalPlayed:d.count.importantPlayed,criticalMissed:d.count.importantMissed,reversal,suspendWallMs,frozenDelta,postResumeStart:starts.find(r=>r.sequence===delayed.sequence),ledger:ledger.stats,peakVoices:d.count.peakVoices,peakQueue:d.count.peakQueue,peakActiveReceipts:d.count.peakActiveReceipts,starts,samples,actualLocalRms:Math.max(...samples.map(s=>s.local)),actualBedRms:Math.max(...samples.map(s=>s.bed)),productionAdmission:false};
  check(report.actualLocalRms>1e-5&&report.actualBedRms>1e-6,'silent actual signal');check(report.criticalRequested===4&&report.criticalPlayed===4,'critical conservation');
  d.close();emitters.forEach(e=>e.destroy());await c.close();report.closed=c.state==='closed';window.result=report;document.querySelector('#status').textContent=JSON.stringify(report,null,2);
 }catch(e){window.error=String(e.message||e)+'\n'+String(e.stack||'');document.querySelector('#status').textContent=window.error;try{d?.close();emitters.forEach(e=>e.destroy());await c?.close()}catch{}}
};
