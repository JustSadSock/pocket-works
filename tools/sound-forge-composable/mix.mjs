// Timeline compositor: reuse Forge renderer, no per-operation gain normalization.
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {renderRecipe} from '../audio-forge/programmable.mjs';
import {createCatalog} from '../audio-forge/sample-library.mjs';
const SR=48000;
const fail=m=>{throw Error(m)};
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const root=path.resolve(process.argv[2]),plan=read(path.join(root,'plan.json'));
const frames=plan.frames;
if(!Number.isInteger(frames)||frames<3840||frames>SR*120||!Array.isArray(plan.operations)||!plan.operations.length||plan.operations.length>64)fail('Invalid timeline');
const stems=new Map(),ids=new Set(),report=[];
const allowSynthesis=process.argv.slice(3).includes('--allow-synthesis');
const attributedResearch=process.argv.slice(3).includes('--allow-attributed-research');
const maxabs=a=>{let p=0;for(const v of a){if(!Number.isFinite(v))fail('Nonfinite mix');p=Math.max(p,Math.abs(v))}return p};
function pcm(file){
  const b=readFileSync(file);
  if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,16)!=='WAVEfmt '||b.readUInt32LE(16)!==16||b.readUInt16LE(20)!==1||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==SR||b.readUInt16LE(34)!==16||b.toString('ascii',36,40)!=='data'||b.readUInt32LE(40)!==b.length-44||(b.length-44)%2)fail('Expected canonical qualified mono PCM16');
  const x=new Float64Array((b.length-44)/2);
  for(let i=0;i<x.length;i++)x[i]=b.readInt16LE(44+2*i)/32768;
  return x;
}
function wav(file,a){
  const b=Buffer.alloc(44+2*a.length);b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(a.length*2,40);
  for(let i=0;i<a.length;i++){if(Math.abs(a[i])>=32768)fail('PCM clipping');b.writeInt16LE(a[i],44+2*i)}
  writeFileSync(file,b);
}
for(const op of plan.operations){
  if(!/^[a-z][a-z0-9-]{0,40}$/.test(op.id)||ids.has(op.id)||!/^[a-z][a-z0-9-]{0,40}$/.test(op.stem)||!Number.isInteger(op.atFrame)||op.atFrame<0||!Number.isFinite(op.gain)||op.gain<0||op.gain>2)fail('Invalid operation');ids.add(op.id);
  const base=path.join(root,'operations',op.id),m=read(path.join(base,'manifest.json'));
  if(m.version!==2||m.jobs.length!==1||m.jobs[0].type!=='recipe')fail('Invalid operation manifest');
  const recipe=m.jobs[0].recipe,cat=createCatalog(m.samples,base,{attributedResearch}),samples=Object.create(null);
  for(const l of recipe.layers){
    if(l.type!=='sample'&&!(allowSynthesis&&['oscillator','noise'].includes(l.type)))fail('Only qualified recorded layers unless explicit synthesis opt-in');
    if((l.at??0)+l.duration+(l.delay?.seconds??0)>recipe.duration+1/SR)fail('Operation truncates an event tail');
    if(l.type==='sample'&&!Object.hasOwn(samples,l.source))samples[l.source]=pcm(cat.resolve(l.source).file);
  }
  const r=renderRecipe(recipe,{samples,unscaled:true});
  if(op.atFrame+r.metrics.frames>frames)fail('Timeline truncates operation');
  if(!stems.has(op.stem)){if(stems.size>=8)fail('Too many stems');stems.set(op.stem,new Float64Array(frames*2))}
  const s=stems.get(op.stem);
  for(let i=0;i<r.samples.length;i++)s[op.atFrame*2+i]+=r.samples[i]*op.gain;
  report.push({id:op.id,stem:op.stem,atFrame:op.atFrame,endFrame:op.atFrame+r.metrics.frames,layers:r.metrics.layerCount,rawPeak:r.metrics.peak,gain:op.gain});
}
const mix=new Float64Array(frames*2);let peak=0;
for(const s of stems.values()){peak=Math.max(peak,maxabs(s));for(let i=0;i<mix.length;i++)mix[i]+=s[i]}
peak=Math.max(peak,maxabs(mix));if(peak<=1e-9)fail('Silent timeline');
// One attenuation for all independent stems and master; never boost quiet operations individually.
const scale=Math.min(1,.88/peak),master=new Int32Array(frames*2);
for(const [id,s] of stems){
  const q=Int32Array.from(s,v=>Math.round(v*scale*32767));
  for(let i=0;i<q.length;i++)master[i]+=q[i];
  wav(path.join(root,'stem-'+id+'.wav'),q);
}
wav(path.join(root,'master.wav'),master);
writeFileSync(path.join(root,'mix-receipt.json'),JSON.stringify({frames,scale,rawPeak:peak,masterPeak:maxabs(master),operations:report,stems:[...stems.keys()],integerStemSum:true},null,2)+'\n');
