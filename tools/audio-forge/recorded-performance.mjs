// Offline unified recorded performance: independently advancing recorded voices,
// qualified sustain loops, pressure-driven real layers, legato and pitch expression.
import {compileRecordedExpression} from './recorded-expression.mjs';
import {compileRecordedPhrasing,compileRecordedReattack} from './recorded-phrasing.mjs';
import {compileRecordedRelease} from './recorded-release.mjs';
const SR=48000,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function read(a,p){const k=Math.floor(p),f=p-k;if(k<0||k+1>=a.length)throw Error('Recorded performance source exhausted');return a[k]*(1-f)+a[k+1]*f;}
function voice(z,midi,offset,sustain){
 if(!z||!(z.samples instanceof Float32Array)||!Number.isInteger(z.expectedMidi)||!Number.isFinite(z.measuredMidi)||Math.abs(z.measuredMidi-z.expectedMidi)>.75||Math.abs(z.expectedMidi-midi)>5||!Number.isFinite(z.peak)||z.peak<=0||!Number.isFinite(z.rms)||z.rms<=0||!/^[0-9a-f]{64}$/.test(z.sourceSha256??''))throw Error('Invalid performance source');
 const a=z.samples,rate=2**((midi-z.measuredMidi)/12),gain=Math.min(.6/z.peak,.18/z.rms),l=z.loop;
 if(sustain&&(!l||![l.start,l.end,l.fade].every(Number.isInteger)||l.start<0||l.fade<2||l.end>=a.length-1||l.end-l.start<=2*l.fade||!Number.isFinite(l.correlation)||l.correlation<.78||!Number.isFinite(l.rmsRatio)||l.rmsRatio<.65))throw Error('Unqualified performance sustain loop');
 let p=offset,wraps=0;
 return {id:z.id,hash:z.sourceSha256,rate,get wraps(){return wraps},next(rateMultiplier=1){
  if(!Number.isFinite(rateMultiplier)||rateMultiplier<.85||rateMultiplier>1.15)throw Error('Invalid expressive playback rate');
  if(sustain)while(p>=l.end){p=l.start+l.fade+p-l.end;wraps++;}
  let x=read(a,p);
  if(sustain&&p>=l.end-l.fade){const t=(p-l.end+l.fade)/l.fade,w=.5-.5*Math.cos(Math.PI*t);x=x*(1-w)+read(a,l.start+p-l.end+l.fade)*w;}
  p+=rate*rateMultiplier;return x*gain;
 }};
}
function curveFor(n){
 const c=n.curve??[{at:0,value:n.pressure},{at:1,value:n.pressure}];
 if(!Array.isArray(c)||c.length<2||c.length>64||c[0].at!==0||c.at(-1).at!==1||c.some((p,i)=>!Number.isFinite(p.at)||!Number.isFinite(p.value)||p.value<.1||p.value>1||i>0&&p.at<=c[i-1].at))throw Error('Invalid performance pressure curve');
 return c;
}
export function renderRecordedPerformance({zones,instrument,notes,seconds,mode='morph',transitionSeconds=.055,phrases=[],releaseBank=[],diagnostic,bowedBridge=false}={}){
 if(!Array.isArray(zones)||!zones.length||zones.length>256||!Array.isArray(notes)||!notes.length||notes.length>512||!Number.isFinite(seconds)||seconds<.15||seconds>90||!['morph','discrete'].includes(mode)||!Number.isFinite(transitionSeconds)||transitionSeconds<.015||transitionSeconds>.12)throw Error('Invalid recorded performance');
 const groups=new Map(),cursors=new Map(),ids=new Set(),hashes=new Set();
 for(const z of zones){
  if(z.instrument!==instrument)continue;
  if(typeof z.id!=='string'||typeof z.articulation!=='string'||!Number.isInteger(z.expectedMidi)||z.expectedMidi<36||z.expectedMidi>96||!Number.isFinite(z.velocity)||z.velocity<.1||z.velocity>1||!Number.isInteger(z.variant)||z.variant<1||ids.has(z.id)||hashes.has(z.sourceSha256))throw Error('Duplicate or invalid performance zone');
  ids.add(z.id);hashes.add(z.sourceSha256);
  const key=z.articulation+':'+z.expectedMidi;
  if(!groups.has(key))groups.set(key,{root:z.expectedMidi,articulation:z.articulation,layers:new Map()});
  const l=groups.get(key).layers;
  if(!l.has(z.velocity))l.set(z.velocity,[]);
  if(l.get(z.velocity).some(x=>x.variant===z.variant))throw Error('Duplicate performance variant');
  l.get(z.velocity).push(z);
 }
 const frames=Math.round(seconds*SR),out=new Float32Array(frames),events=[],choices=[];
 let last=0;
 for(const [i,n] of notes.entries()){
  if(!Number.isInteger(n.midi)||!Number.isFinite(n.start)||n.start<0||!Number.isFinite(n.duration)||n.duration<.15||n.duration>30||typeof n.articulation!=='string')throw Error('Invalid performance note');
  const start=Math.round(n.start*SR),end=Math.round((n.start+n.duration)*SR),curve=curveFor(n),expression=compileRecordedExpression(n.expression,n.duration);
  if(start<last||end>frames||end-start<7200||n.connected===true&&(!i||start!==last||n.articulation!==notes[i-1].articulation))throw Error('Invalid performance grid');
  const candidates=[...groups.values()].filter(g=>g.articulation===n.articulation).sort((a,b)=>Math.abs(a.root-n.midi)-Math.abs(b.root-n.midi)||a.root-b.root);
  const g=candidates[0];if(!g||Math.abs(g.root-n.midi)>5)throw Error('Unrecorded performance articulation or pitch');
  const layers=[...g.layers].sort((a,b)=>a[0]-b[0]);
  if(n.morph===true&&layers.length<2)throw Error('No paired performance layers');
  if(n.release!==undefined&&(n.release!=='recorded'||n.articulation==='pizzicato'))throw Error('Invalid recorded release request');
  if(n.articulation==='pizzicato'&&(n.connected===true||n.sustain===true||n.morph===true))throw Error('Pizzicato is a finite attack');
  const chosen=mode==='morph'&&n.morph===true?[layers[0],layers.at(-1)]:[layers.reduce((a,b)=>Math.abs(a[0]-curve[0].value)<=Math.abs(b[0]-curve[0].value)?a:b)];
  const selected=chosen.map(([v,takes])=>{
   takes.sort((a,b)=>a.variant-b.variant);
   const key=[g.articulation,g.root,v].join(':'),cursor=cursors.get(key)??0;
   const z=takes[cursor%takes.length];cursors.set(key,cursor+1);
   return {v,z};
  });
  events.push({n,start,end,curve,selected,expression});last=end;
 }
 const phraseMap=compileRecordedPhrasing(phrases,notes,seconds);
 for(const [i,e] of events.entries()){
  e.phrase=e.n.phraseId?phraseMap.get(e.n.phraseId):null;
  e.reattack=compileRecordedReattack(e.n,notes[i-1],e.phrase);
 }
 let previous=null,maxStep=0,peak=0;
 for(const [i,e] of events.entries()){
  const {n,start,end,curve,selected,expression,phrase,reattack}=e,len=end-start,connected=n.connected===true,nextConnected=events[i+1]?.n.connected===true;
  diagnostic?.({phase:'begin',note:i,midi:n.midi,startFrame:start,frames:len,connected,release:n.release??null});
  const interval=i?Math.abs(n.midi-events[i-1].n.midi):0;
  const bowed=bowedBridge&&connected&&!reattack&&phrase?.technique==='bowed'&&events[i-1]?.phrase?.id===phrase.id&&interval>0;
  // Small intervals retain more outgoing bow; large leaps avoid a prolonged double pitch.
  const bridgeSeconds=bowed?(interval<=2?.072:interval<=5?.052:.034):transitionSeconds;
  const fade=Math.min(Math.round(bridgeSeconds*SR),Math.floor(len/3)),attack=Math.min(240,Math.floor(len/4)),release=Math.min(3840,Math.floor(len/3));
  if(n.release==='recorded'&&nextConnected)throw Error('Recorded ending cannot precede a connected note');
  const offset=connected&&!reattack?Math.round((bowed?.20:.16)*SR):0;
  let alignment={correlation:0,delay:0};
  if(selected.length===2){
   const [a,b]=selected.map(x=>x.z),rates=[a,b].map(z=>2**((n.midi-z.measuredMidi)/12));
   const half=Math.ceil(SR/(440*2**((n.midi-69)/12))/2),anchor=offset+9600;
   if([a,b].every((z,k)=>(anchor+2400+half)*rates[k]+1<z.samples.length)){
    let best=-1;
    for(let d=-half;d<=half;d+=2){
     let xy=0,xx=0,yy=0;
     for(let j=0;j<2400;j+=4){const x=read(a.samples,(anchor+j+Math.max(0,-d))*rates[0]),y=read(b.samples,(anchor+j+Math.max(0,d))*rates[1]);xy+=x*y;xx+=x*x;yy+=y*y;}
     const c=xx*yy>1e-15?xy/Math.sqrt(xx*yy):-1;
     if(c>best){best=c;alignment={correlation:c,delay:d};}
    }
   }
  }
  const voices=selected.map(({z},k)=>voice(z,n.midi,(offset+(k===0?Math.max(0,-alignment.delay):Math.max(0,alignment.delay)))*2**((n.midi-z.measuredMidi)/12),n.sustain===true));
  let point=0,pressure=curve[0].value,expressionFrame=0;
  function next(p){
   const rateMultiplier=expression?expression.rateAt(expressionFrame/SR):1;expressionFrame++;
   const x=voices[0].next(rateMultiplier);
   if(voices.length===1)return x*p;
   const y=voices[1].next(rateMultiplier),t=clamp((p-selected[0].v)/(selected[1].v-selected[0].v),0,1);
   const c=clamp(alignment.correlation,0,1),correction=Math.min(1.35,1/Math.sqrt((1-t)**2+t*t+2*c*t*(1-t)));
   return (x*(1-t)+y*t)*p*correction;
  }
  const meta={midi:n.midi,articulation:n.articulation,startFrame:start,frames:len,connected,sustain:n.sustain===true,sourceIds:voices.map(v=>v.id),sourceHashes:voices.map(v=>v.hash),variants:selected.map(x=>x.z.variant),layers:selected.map(x=>x.v),boundaryStep:0,wraps:[],alignment,expression:expression?.metadata??null,sourceOffsetFrames:offset,phrasing:phrase?{id:phrase.id,technique:phrase.technique,startFrame:phrase.startFrame,endFrame:phrase.endFrame,curve:phrase.curve,firstMultiplier:phrase.valueAt(start/SR),lastMultiplier:phrase.valueAt((end-1)/SR)}:null,reattack:reattack?.metadata??null,...(bowed?{bowedBridge:{kind:'sampled-sustain-approximation',interval,frames:fade,sourceOffsetFrames:offset}}:{})};
  for(let j=0;j<len;j++){
   const u=j/(len-1);while(point+1<curve.length-1&&u>curve[point+1].at)point++;
   const l=curve[point],r=curve[point+1],notePressure=l.value+(r.value-l.value)*(u-l.at)/(r.at-l.at);
   const phraseMultiplier=phrase?phrase.valueAt((start+j)/SR):1;
   pressure=clamp(notePressure*phraseMultiplier,.1,1);
   // Preserve bow pressure through the first bridge and recover the written curve smoothly.
   if(bowed&&j<fade){const u=j/(fade-1),w=u*u*(3-2*u);pressure=previous.pressure*(1-w)+pressure*w;}
   let x=next(pressure);
   if(reattack)x*=reattack.gainAt(j/SR);
   if(connected&&j<fade){const w=.5-.5*Math.cos(Math.PI*j/(fade-1));const old=previous.next(previous.pressure);if(bowed){const a=1-w,b=w,g=1/Math.sqrt(a*a+b*b);x=(old*a+x*b)*Math.min(1.30,g);}else x=old*(1-w)+x*w;}
   else if(!connected)x*=Math.min(1,j/attack);
   if(!nextConnected&&n.release!=='recorded')x*=Math.min(1,(len-1-j)/release);
   if(!Number.isFinite(x)||Math.abs(x)>=.999)throw Error('Invalid unified performance PCM');
   out[start+j]=x;peak=Math.max(peak,Math.abs(x));if(start+j)maxStep=Math.max(maxStep,Math.abs(out[start+j]-out[start+j-1]));
  }
  if(n.release==='recorded'){
   diagnostic?.({phase:'release',note:i,midi:n.midi});
   const plan=compileRecordedRelease({selected,releaseBank,midi:n.midi,pressure,correlation:alignment.correlation,availableFrames:(events[i+1]?.start??frames)-end});
   const ending=plan.render(next);
   out.set(ending.samples,end);
   meta.release={...ending.receipt,startFrame:end,boundaryStep:Math.abs(out[end]-out[end-1])};
   for(let k=0;k<ending.samples.length;k++){const v=out[end+k];peak=Math.max(peak,Math.abs(v));maxStep=Math.max(maxStep,Math.abs(v-out[end+k-1]));}
  }
  meta.boundaryStep=start?Math.abs(out[start]-out[start-1]):0;
  choices.push(meta);previous={next,pressure,voices,meta};
  // A following connected note may extend these cursors; update their count
  // after every bridge rather than recording stale wrap counters.
  meta.wraps=voices.map(v=>v.wraps);
  if(i>0)events[i-1].meta.wraps=events[i-1].voices.map(v=>v.wraps);
  e.meta=meta;e.voices=voices;
  diagnostic?.({phase:'end',note:i,midi:n.midi,wraps:meta.wraps});
 }
 if(peak<1e-7)throw Error('Silent recorded performance');
 out[0]=out[out.length-1]=0;return {samples:out,choices,peak,maxStep,sampleRate:SR,channels:1};
}
