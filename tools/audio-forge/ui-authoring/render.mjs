// Agent-authored normalized timing controls compiled to existing renderRecipe primitives.
import {renderRecipe} from '../programmable.mjs';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const out=process.argv[2];fs.mkdirSync(out,{recursive:false});const sha=b=>createHash('sha256').update(b).digest('hex');
const designs=[
 {id:'select',intent:'quiet selection of a regiment or settlement',duration:.12,impact:.12,intensity:.42,frequency:620,layers:[{type:'impulse',width:.0018,at:0,len:.85,gain:.09,modes:[[710,.018,.8],[1420,.012,.25]],env:[[0,0],[.015,1],[.2,.36],[1,0]]},{type:'noise',band:[900,3600],at:0,len:.30,gain:.045,env:[[0,0],[.05,1],[1,0]]}]},
 {id:'confirm',intent:'committed order, treaty or construction',duration:.24,impact:.35,intensity:.65,frequency:440,layers:[{type:'oscillator',frequency:440,endFrequency:440,harmonics:[1,.16,.05],at:0,len:.64,gain:.13,env:[[0,0],[.08,1],[.5,.58],[1,0]]},{type:'oscillator',frequency:660,endFrequency:660,harmonics:[1,.18],at:.30,len:.7,gain:.12,env:[[0,0],[.06,1],[.35,.8],[1,0]]}]},
 {id:'denied',intent:'insufficient resources or invalid command',duration:.23,impact:.08,intensity:.56,frequency:240,layers:[{type:'oscillator',frequency:294,endFrequency:210,harmonics:[1,.34,.11],at:0,len:.86,gain:.14,env:[[0,0],[.04,1],[.4,.63],[1,0]]},{type:'noise',band:[250,1100],at:0,len:.45,gain:.07,env:[[0,0],[.08,1],[1,0]]}]},
 {id:'drawer',intent:'panel opening, acceleration then physical settling',duration:.38,impact:.78,intensity:.52,frequency:380,layers:[{type:'noise',band:[400,3200],at:0,len:.78,gain:.19,env:[[0,0],[.25,.45],[.58,1],[.82,.45],[1,0]]},{type:'impulse',width:.003,at:.78,len:.22,gain:.10,modes:[[390,.024,.9],[870,.012,.35]],env:[[0,0],[.04,1],[1,0]]}]}
];
function recipe(d,{duration=d.duration,intensity=d.intensity,timbre=1,impact=d.impact}={}){
 assert(duration>=.08&&duration<=1&&intensity>0&&intensity<=1&&timbre>=.6&&timbre<=1.5&&impact>=.05&&impact<=.9);
 return {version:1,intent:d.intent,duration,seed:1729,peak:.70,layers:d.layers.map((x,i)=>{
  const {at,len,env,...p}=x,offset=d.id==='drawer'&&i===1?impact:at,seconds=duration*Math.min(len,1-offset);
  if(p.frequency)p.frequency*=timbre;if(p.endFrequency)p.endFrequency*=timbre;if(p.band)p.band=p.band.map(v=>v*timbre);if(p.modes)p.modes=p.modes.map(([f,t,g])=>[f*timbre,t,g]);
  return {...p,id:'layer-'+i,at:duration*offset,duration:seconds,gain:p.gain*intensity,envelope:env.map(([t,v])=>[t*seconds,v])};})};
}
function wav(n,a){const b=Buffer.alloc(44+a.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(192000,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(a.length*2,40);for(let i=0;i<a.length;i++)b.writeInt16LE(a[i],44+i*2);fs.writeFileSync(path.join(out,n+'.wav'),b);return sha(b);}
const receipts={};for(const d of designs){const q=recipe(d),a=renderRecipe(q),b=renderRecipe(q);assert.deepEqual(a.pcm,b.pcm);const h=wav(d.id,a.pcm);for(let i=0;i<a.pcm.length;i++)assert.equal(a.pcm[i],Object.values(a.stems).reduce((s,x)=>s+x[i],0));const changed=recipe(d,{duration:d.duration*1.25,intensity:d.intensity*.7,timbre:1.15,impact:.68}),c=renderRecipe(changed);assert(c.pcm.length>a.pcm.length);assert(c.metrics.peak<.95);receipts[d.id]={recipe:q,sha256:h,metrics:a.metrics,control:{recipe:changed,sha256:wav(d.id+'-control',c.pcm),metrics:c.metrics}};}
fs.writeFileSync(path.join(out,'recipes.json'),JSON.stringify(receipts,null,2)+'\n');
fs.copyFileSync(new URL('index.html',import.meta.url),path.join(out,'index.html'));
for(const name of ['virtual-audio.js','spatial-audio.js','continuous-audio.js','sound-family.js','score-director.js','music-ducking.js'])fs.copyFileSync(new URL('../../../shared/capabilities/'+name,import.meta.url),path.join(out,name));
const hashes={};for(const n of fs.readdirSync(out))hashes[n]=sha(fs.readFileSync(path.join(out,n)));fs.writeFileSync(path.join(out,'archive-sha256.json'),JSON.stringify(hashes,null,2)+'\n');
