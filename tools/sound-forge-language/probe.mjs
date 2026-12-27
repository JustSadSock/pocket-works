// Isolate actual layers using the unchanged production renderer. No audition output.
import fs from 'node:fs';import path from 'node:path';
import {renderRecipe} from '../audio-forge/programmable.mjs';
const root=path.resolve(process.argv[2]);const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const report=[];
for(const op of read(path.join(root,'plan.json')).operations){
 const dir=path.join(root,'operations',op.id),m=read(path.join(dir,'manifest.json')),recipe=m.jobs[0].recipe;
 for(const l of recipe.layers){
  const e=m.samples.find(x=>x.id===l.source),b=fs.readFileSync(path.join(dir,e.path));
  const x=Float64Array.from({length:(b.length-44)/2},(_,i)=>b.readInt16LE(44+2*i)/32768);
  const r=renderRecipe({...recipe,duration:l.duration,layers:[{...l,at:0}]},{samples:{[l.source]:x},unscaled:true});
  const n=Math.min(200,Math.floor(r.metrics.frames/48)),half=192,energy=new Float64Array(n*48+1);
  for(let i=0;i<n*48;i++)energy[i+1]=energy[i]+r.samples[i*2]**2+r.samples[i*2+1]**2;
  const env=Array.from({length:n},(_,i)=>Math.sqrt(Math.max(0,(energy[Math.min(n*48,i*48+half)]-energy[Math.max(0,i*48-half)])/(2*half))));
  const peak=Math.max(...env);const first=f=>{const k=env.findIndex((v,i)=>i+2<env.length&&v>=peak*f&&env[i+1]>=peak*f&&env[i+2]>=peak*f);if(k<0)throw Error('Unresolved rendered attack '+l.id);return k*48};
  report.push({id:l.id,attackFrame:first(.5),rise25Frame:first(.25),rise75Frame:first(.75)});
 }
}
fs.writeFileSync(path.join(root,'rendered-onsets.json'),JSON.stringify(report,null,2)+'\n');
