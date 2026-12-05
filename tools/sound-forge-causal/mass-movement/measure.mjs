// Read-only diagnostics. Native mix.mjs produces the deliverable; this measures raw PCM independently.
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {renderRecipe} from '../../audio-forge/programmable.mjs';
import {createCatalog} from '../../audio-forge/sample-library.mjs';
const root=path.resolve(process.argv[2]),read=p=>JSON.parse(readFileSync(p,'utf8'));
const plan=read(path.join(root,'plan.json')), receipt=read(path.join(root,'mix-receipt.json'));
const raw=new Float64Array(plan.frames*2);let contacts=0;const ids=new Set();
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
for(const op of plan.operations){
 const base=path.join(root,'operations',op.id),m=read(path.join(base,'manifest.json')),recipe=m.jobs[0].recipe,cat=createCatalog(m.samples,base),samples=Object.create(null);
 assert(op.gain===1,'operation normalization');
 for(const l of recipe.layers){
  if(!samples[l.source]){const b=readFileSync(cat.resolve(l.source).file);samples[l.source]=Float64Array.from({length:(b.length-44)/2},(_,i)=>b.readInt16LE(44+2*i)/32768)}
  assert(!ids.has(l.id),'duplicate contact');ids.add(l.id);
  const start=Math.round(l.at*48000),duration=Math.round(l.duration*48000),delay=Math.round((l.delay?.seconds??0)*48000),end=start+duration+delay;
  assert(duration<=samples[l.source].length&&end<=Math.round(recipe.duration*48000)&&op.atFrame+end<=plan.frames,'truncated contact');
  const r=renderRecipe({...recipe,duration:(duration+delay+2)/48000,layers:[{...l,at:0}]},{samples,unscaled:true});
  assert(r.samples.every(Number.isFinite)&&r.metrics.peak>0,'invalid contact');
  assert(r.samples.slice((duration+delay)*2).every(v=>v===0),'contact beyond tail');contacts++;
 }
 const r=renderRecipe(recipe,{samples,unscaled:true});for(let i=0;i<r.samples.length;i++)raw[op.atFrame*2+i]+=r.samples[i];
}
let peak=0,energy=0,nonfinite=0,clipping=0;
const wav=readFileSync(path.join(root,'master.wav'));
assert(contacts===150,'contact count');
for(let i=0;i<raw.length;i++){
 const v=raw[i];if(!Number.isFinite(v))nonfinite++;peak=Math.max(peak,Math.abs(v));energy+=v*v;
 const q=Math.round(v*receipt.scale*32767);if(Math.abs(q)>=32767)clipping++;
 assert(q===wav.readInt16LE(44+2*i),'independent quantization mismatch');
}
assert(peak===receipt.rawPeak&&receipt.scale===Math.min(1,.88/peak)&&nonfinite===0&&clipping===0,'invalid gain or sample');
writeFileSync(path.join(root,'measurement.json'),JSON.stringify({contacts,rawPeak:peak,rawRms:Math.sqrt(energy/raw.length),scale:receipt.scale,nonfinite,clipping,truncated:0,independentQuantization:true},null,2)+'\n');
