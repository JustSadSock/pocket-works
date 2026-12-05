// Offline score-domain recovery. Original composition and native WAV are immutable.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {findSustainLoop} from './recorded-sustain.mjs';
import {renderRecordedPerformance} from './recorded-performance.mjs';
import {prepareRecordedRelease} from './recorded-release.mjs';
const SR=48000,sha=b=>createHash('sha256').update(b).digest('hex'),read=f=>JSON.parse(readFileSync(f,'utf8'));
const frame=x=>Math.round(x*SR),sec=x=>x/SR;
const timings=[];
function timed(stage,fn){
 const t=performance.now();console.log(new Date().toISOString(),'BEGIN',stage);
 try{const result=fn();const ms=performance.now()-t;timings.push({stage,ms});console.log(new Date().toISOString(),'END',stage,ms.toFixed(2)+'ms');return result;}
 catch(e){console.error(new Date().toISOString(),'FAILED',stage,String(e));throw e;}
}
const trace=(stage,meta)=>console.log(new Date().toISOString(),'NOTE',stage,JSON.stringify(meta));
const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
function put(dir,name,x){writeFileSync(path.join(dir,name),JSON.stringify(x,null,2)+'\n')}
function wav(dir,name,a){
 const b=Buffer.alloc(44+a.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(a.length*2,40);
 let peak=0;for(let i=0;i<a.length;i++){assert(Number.isInteger(a[i])&&Math.abs(a[i])<32768);peak=Math.max(peak,Math.abs(a[i]));b.writeInt16LE(a[i],44+i*2);}
 assert(peak>0,name+' silent');writeFileSync(path.join(dir,name+'.wav'),b);return {sha256:sha(b),peak:peak/32767,rms:rms(a)/32767,frames:a.length/2};
}
function nativeSlice(f,from,to){
 const b=readFileSync(f);assert.equal(b.toString('ascii',36,40),'data');assert.equal(b.readUInt16LE(22),2);assert.equal(b.readUInt32LE(24),SR);assert.equal(b.readUInt16LE(34),16);
 return Int32Array.from({length:(to-from)*2},(_,i)=>b.readInt16LE(44+(from*2+i)*2));
}
// Portable single-track phrase recipe, with independent gesture boundaries.
// Agents can pass authored phrases directly to the existing renderer.
export function renderAuthoredTrack(zones,track,seconds,releaseBank=[]){
 return renderRecordedPerformance({zones,instrument:track.instrument,notes:track.notes,phrases:track.phrases??[],seconds,mode:track.mode??'morph',releaseBank,diagnostic:track.diagnostic});
}
function revise(score,baseline){
 const log=[],tracks=score.parts.map(p=>{
  const prev=baseline.tracks.find(t=>t.id===p.id),notes=[];let ix=0;
  for(let bar=0;bar<score.bars;bar++){
   let pos=0;
   for(const cell of p.bars[bar].split(' ')){
    const [midi,d]=cell.split(':').map(Number),start=(bar*3+pos)*.75;
    if(midi){
     const old=prev.notes[ix++];assert.equal(old.midi,midi);assert.equal(frame(old.start),frame(start));
     let duration=d*.75;
     // Hold the already sounding harmonic voice through a single collective rest,
     // but keep the other musicians' breath. Never add a new pitch or blanket pad.
     const hold=(bar===7&&p.id==='cello'||bar===15&&p.id==='clarinet'||bar===23&&p.id==='horn')&&pos+d===2;
     if(hold)duration+=.75;
     // The closing silence is deliberate. Other independent breath/bow marks are local.
     let gap=0;
     if(!hold&&p.id==='cello'&&bar>=8&&bar<24&&d<=.5)gap=.035;
     if(!hold&&p.group!=='strings'&&pos+d===3&&((p.id==='clarinet'&&bar%4===1)||(p.id==='flute'&&bar%4===2)||(p.id==='horn'&&bar%4===0)||(p.id==='trumpet'&&bar%4===3)))gap=.10;
     if(bar===31&&pos+d>=2.5)gap=.11;
     duration-=gap;
     const crest=Math.max(...old.curve.map(c=>c.value));
     const n={...old,start,duration,connected:false,curve:[{at:0,value:Math.max(.14,crest*.78)},{at:p.group==='brass'?.58:.42,value:crest},{at:1,value:Math.max(.14,crest*(hold?.70:.78))}]};
     if(frame(duration)!==frame(old.duration))log.push({track:p.id,bar:bar+1,midi,start,oldDuration:old.duration,duration,reason:hold?'sustain existing harmonic voice across collective rest':gap?'independent articulation/breath':'restore written note duration'});
     notes.push(n);
    }
    pos+=d;
   }
  }
  assert.equal(ix,prev.notes.length);
  return {...prev,notes};
 });
 return {tracks,log};
}
function phrasesFor(track,seconds){
 const notes=track.notes,phrases=[];let group=[];
 function finish(){
  if(group.length>=2){
   const id=track.id+'-phrase-'+phrases.length,technique=track.group==='strings'?'bowed':'breath';
   const start=group[0].start,end=group.at(-1).start+group.at(-1).duration;
   phrases.push({id,technique,start,end,curve:[{at:0,value:.86},{at:.33,value:1.04},{at:.67,value:1.10},{at:1,value:.84}]});
   for(let i=0;i<group.length;i++){const n=group[i];n.phraseId=id;if(i&&n.midi===group[i-1].midi&&n.connected)n.reattack={kind:technique==='bowed'?'bow-change':'breath',strength:technique==='bowed'?.23:.30,durationSeconds:.065};}
  }
  group=[];
 }
 for(const n of notes){
  const prev=group.at(-1),contiguous=prev&&frame(prev.start+prev.duration)===frame(n.start);
  // Phrase spans at most ~4.5s for winds, 6.75 for bowed instruments.
  // Cross barlines where the musical lane is contiguous.
  if(prev&&(!contiguous||n.start+n.duration-group[0].start>(track.group==='strings'?6.76:4.51)))finish();
  const before=group.at(-1);
  n.connected=!!before&&frame(before.start+before.duration)===frame(n.start);
  // Preserve natural recorded violin vibrato; don't add synthetic vibrato on top.
  // Only a gentle delayed pitch gesture for sustained non-vibrato flute.
  if(track.id==='flute'&&n.duration>=.9)n.expression={vibrato:{depthCents:6,rateHz:5.1,delaySeconds:.25,fadeInSeconds:.24,releaseSeconds:.12}};
  group.push(n);
 }
 finish();return {...track,phrases};
}
function selectZones(zones,t){
 const list=zones.filter(z=>z.instrument===t.instrument&&z.articulation===t.notes[0].articulation&&z.loop);
 const roots=[...new Set(list.map(z=>z.expectedMidi))].filter(m=>new Set(list.filter(z=>z.expectedMidi===m).map(z=>z.velocity)).size>=(t.instrument==='flute'?1:2));
 return list.filter(z=>roots.includes(z.expectedMidi));
}
function releaseRequests(t,zones,bank,seconds){
 // A recorded ending is only requested if every possible selected take at the
 // nearest root is independently qualified and even the longest tail fits.
 const notes=t.notes;
 for(let i=0;i<notes.length;i++){
  const n=notes[i],next=notes[i+1],space=frame((next?.start??seconds)-(n.start+n.duration));
  if(next?.connected||space<SR*.18||n.duration<.65)continue;
  const root=[...new Set(zones.map(z=>z.expectedMidi))].sort((a,b)=>Math.abs(a-n.midi)-Math.abs(b-n.midi)||a-b)[0];
  const possible=zones.filter(z=>z.expectedMidi===root);
  if(possible.length&&possible.every(z=>{const q=bank.find(r=>r.id===z.id);return q&&Math.floor((q.samples.length-2)/2**((n.midi-z.measuredMidi)/12))+1<=space;}))n.release='recorded';
 }
}
function zeroRuns(a,offset=0){
 const runs=[];let start=-1;
 for(let i=0;i<=a.length/2;i++){const zero=i<a.length/2&&a[i*2]===0&&a[i*2+1]===0;if(zero&&start<0)start=i;if(!zero&&start>=0){if(i-start>=480)runs.push([offset+start/SR,offset+i/SR]);start=-1;}}
 return runs;
}
function windows(a,offset){
 const out=[];for(let i=0;i<a.length;i+=9600){const e=rms(a.subarray(i,Math.min(i+9600,a.length)))/32767;out.push({at:offset+i/(2*SR),dbfs:20*Math.log10(Math.max(e,1e-12))});}return out;
}
// RMS is evaluated exactly once, not inside the per-sample callback.
export function matchRms(a,target){
 const level=rms(a);assert(Number.isFinite(level)&&level>0&&Number.isFinite(target)&&target>0&&target<=level);
 return Int32Array.from(a,v=>Math.round(v*target/level));
}
function mix(stems){const a=new Int32Array(Object.values(stems)[0].length);for(const x of Object.values(stems))for(let i=0;i<a.length;i++)a[i]+=x[i];return a}
function main(base,out){
 const started=performance.now(),ledger=read(path.join(base,'archive-sha256.json'));assert.equal(Object.keys(ledger).length,61);
 timed('verify original 61 hashes',()=>{for(const [f,h] of Object.entries(ledger))assert.equal(sha(readFileSync(path.join(base,f))),h,f);});
 const scoreBytes=readFileSync(path.join(base,'score.json'));assert.equal(sha(scoreBytes),'74e0fc334ef72f952dfa7726f432c9508abcbfc0548c57217a6b77863e6bd4ca');
 assert.equal(ledger['dry-master.wav'],'64ee1a3c8db0f843433d49df1492bedeb8911190f52fe14ad89f79492e43836f');assert.equal(ledger['hall-master.wav'],'f07cd36d88a61097542d6524ad65bff1208f72d9d6740548cffd9809324deb7a');
 const score=JSON.parse(scoreBytes),baseline=read(path.join(base,'performance.json')),dep=path.join(base,'dependencies'),manifest=read(path.join(dep,'metrics.json')),index=read(path.join(dep,'library/index.json'));
 mkdirSync(out,{recursive:true});copyFileSync(path.join(base,'score.json'),path.join(out,'original-score.json'));put(out,'original-native-ledger.json',ledger);
 const zones=[],bank=[],unavailable=[];
 for(const z of manifest.zones){
  const f=path.join(dep,'library/objects',z.sourceSha256+'.wav');assert.equal(sha(readFileSync(f)),z.sourceSha256);
  const entry=index.entries.find(e=>e.sha256===z.sourceSha256);assert(entry?.license==='CC0-1.0'&&entry.sourceUrl.includes('28092772094b2d9f1148d84cea97f4545b8c687d'));
  const raw=timed('decode '+z.id,()=>execFileSync('sox',['-R','-v','.8',f,'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','12'],{maxBuffer:4*1024*1024,timeout:30000}));
  const a=Float32Array.from({length:raw.length/4},(_,i)=>raw.readFloatLE(i*4)),v={...z,samples:a.slice(z.offsetFrames)};
  try{v.loop=timed('sustain loop '+z.id,()=>findSustainLoop(v));zones.push(v)}catch(e){if(!/No qualified sustain loop|Invalid sustain source/.test(String(e)))throw e;continue;}
  try{bank.push(timed('recorded ending '+z.id,()=>prepareRecordedRelease(a,v)))}catch(e){if(!/No qualified natural recorded ending|Silent release source|Invalid release source/.test(String(e)))throw e;unavailable.push({id:z.id,reason:String(e)});}
 }
 const revised=timed('revise score grid',()=>revise(score,baseline));put(out,'performance-edits.json',revised.log);put(out,'full-performance-plan.json',{scoreSha256:sha(scoreBytes),tracks:timed('full unrendered phrase plan',()=>revised.tracks.map(t=>phrasesFor({...t,notes:t.notes.map(n=>({...n}))},74))),approval:'unrendered-research-plan'});
 // 7 bars, includes the 17.25–18s collective hole and the ensuing phrase.
 const from=13.5,to=29.25,seconds=to-from,first=frame(from),last=frame(to);
 const original={},corrected={},raw={},choices={},recipes=[];
 for(const t of revised.tracks){
  const sliced=t.notes.filter(n=>n.start>=from&&n.start<to).map(n=>({...n,start:n.start-from,duration:Math.min(n.duration,to-n.start),connected:false}));
  assert(sliced.length,t.id);const track=timed('prepare phrases '+t.id,()=>phrasesFor({...t,notes:sliced},seconds));
  const selected=selectZones(zones,track);timed('release requests '+t.id,()=>releaseRequests(track,selected,bank,seconds));
  const render=timed('render '+t.id,()=>renderAuthoredTrack(selected,{...track,diagnostic:meta=>trace(t.id+' first',meta)},seconds,bank));
  const repeat=timed('deterministic repeat '+t.id,()=>renderAuthoredTrack(selected,{...track,diagnostic:meta=>trace(t.id+' repeat',meta)},seconds,bank));
  assert.equal(sha(Buffer.from(render.samples.buffer)),sha(Buffer.from(repeat.samples.buffer)));
  choices[t.id]=render.choices;recipes.push(track);
  const l=Math.sqrt((1-t.pan)/2)*t.gain,rr=Math.sqrt((1+t.pan)/2)*t.gain,a=new Float32Array(frame(seconds)*2);
  for(let i=0;i<render.samples.length;i++){a[i*2]=render.samples[i]*l;a[i*2+1]=render.samples[i]*rr;}
  raw[t.id]=a;original[t.id]=nativeSlice(path.join(base,'dry-'+t.id+'.wav'),first,last);
 }
 // Preserve baseline's archived output gain. Original ensemble's internal
 // master limiter was not stored; comparison also includes independent matched copies.
 const common=baseline.outputGain;
 for(const [id,a] of Object.entries(raw))corrected[id]=Int32Array.from(a,v=>Math.round(v*common*32767));
 const [orig,next,native]=timed('mix and compare exact original',()=>[mix(original),mix(corrected),nativeSlice(path.join(base,'dry-master.wav'),first,last)]);assert.deepEqual(orig,native);
 const files={};for(const [name,stems] of [['original',original],['corrected',corrected]])for(const [id,a] of Object.entries(stems))files[name+'-'+id]=timed('export '+name+'-'+id,()=>wav(out,name+'-'+id,a));
 files['original-master']=timed('export original master',()=>wav(out,'original-master',orig));files['corrected-master']=timed('export corrected master',()=>wav(out,'corrected-master',next));
 const target=Math.min(rms(orig),rms(next));
 for(const [name,a] of [['original',orig],['corrected',next]])files[name+'-matched']=timed('export '+name+' RMS matched',()=>wav(out,name+'-matched',matchRms(a,target)));
 const [oldZeros,newZeros]=timed('PCM zero-run scan',()=>[zeroRuns(orig,from),zeroRuns(next,from)]);
 assert(oldZeros.some(([a,b])=>a<=17.26&&b>=17.99),'Original collective hole missing');
 assert(!newZeros.some(([a,b])=>a<18&&b>17.25&&b-a>=.1),'Collective hole persists');
 const gap=(a)=>rms(a.subarray(frame(17.25-from)*2,frame(18-from)*2))/32767;
 assert(gap(next)>gap(orig));
 // Validate rendered choice grid, actual signal inside each note, and unexpected
 // ensemble silence only where the corrected score has active notes.
 const occupancy=new Uint8Array(frame(seconds)),perTrack={};
 for(const t of recipes){
  const c=choices[t.id],a=corrected[t.id];assert.equal(c.length,t.notes.length);
  const baseTrack=baseline.tracks.find(x=>x.id===t.id).notes.filter(n=>n.start>=from&&n.start<to);
  assert.equal(baseTrack.length,t.notes.length);
  let minNoteRms=Infinity,maxStep=0;
  for(const [i,n] of t.notes.entries()){
   const x=c[i],s=frame(n.start),e=frame(n.start+n.duration);
   assert.equal(n.midi,baseTrack[i].midi);assert.equal(s,frame(baseTrack[i].start-from));
   assert.equal(x.midi,n.midi);assert.equal(x.startFrame,s);assert.equal(x.frames,e-s);
   occupancy.fill(1,s,e);
   const note=a.subarray(s*2,e*2);const rr=rms(note)/32767;assert(rr>0,t.id+' silent note '+i);minNoteRms=Math.min(minNoteRms,rr);
   assert(!zeroRuns(note).length,t.id+' zero run inside note '+i);
   maxStep=Math.max(maxStep,x.boundaryStep);
  }
  perTrack[t.id]={notes:c.length,phraseIds:[...new Set(c.map(x=>x.phrasing?.id).filter(Boolean))],connected:c.filter(x=>x.connected).length,reattacks:c.filter(x=>x.reattack).length,recordedEndings:c.filter(x=>x.release).length,minNoteRms,maxBoundaryStep:maxStep};
 }
 for(const [a,b] of newZeros){
  const s=Math.max(0,frame(a-from)),e=Math.min(occupancy.length,frame(b-from));
  let active=0;for(let i=s;i<e;i++)active+=occupancy[i];
  assert(active<480,'Unexpected ensemble silence during written notes '+a+'–'+b);
 }
 const noteCount=recipes.reduce((n,t)=>n+t.notes.length,0),connected=recipes.reduce((n,t)=>n+t.notes.filter(x=>x.connected).length,0);
 const originalConnected=baseline.tracks.reduce((n,t)=>n+t.notes.filter(x=>x.start>=from&&x.start<to&&x.connected).length,0);
 assert.equal(noteCount,81);assert(connected>originalConnected&&recipes.some(t=>t.phrases.length),'Continuity did not improve');
 put(out,'excerpt-recipe.json',{version:1,from,to,seconds,tracks:recipes,approval:'research-only'});
 const used=[...new Set(Object.values(choices).flat().flatMap(c=>c.sourceHashes))];
 timed('check exported WAV hashes',()=>{for(const [n,m] of Object.entries(files))assert.equal(sha(readFileSync(path.join(out,n+'.wav'))),m.sha256);});
 put(out,'source-receipts.json',{used:index.entries.filter(e=>used.includes(e.sha256)),upstreamRevision:'28092772094b2d9f1148d84cea97f4545b8c687d',scope:'CC0 declaration, not independent chain of title clearance'});
 put(out,'recorded-report.json',{from,to,seconds,files,originalZeros:oldZeros,correctedZeros:newZeros,originalWindows:windows(orig,from),correctedWindows:windows(next,from),gapRms:{original:gap(orig),corrected:gap(next)},noteCount,originalConnected,connected,perTrack,timings,qualifiedReleaseSources:bank.map(({samples,...meta})=>meta),phraseCount:recipes.reduce((s,t)=>s+t.phrases.length,0),reattacks:Object.values(choices).flat().filter(c=>c.reattack).length,recordedEndings:Object.values(choices).flat().filter(c=>c.release).length,unavailable,choices,commonOutputGain:common,scope:'Dry comparison, no added reverb/pad. Original PCM exact slice. Original internal limiter not separately archived. Matched controls separate. No artistic claim.',wallMs:performance.now()-started,maxRssKiB:process.resourceUsage().maxRSS});
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname)main(...process.argv.slice(2));
