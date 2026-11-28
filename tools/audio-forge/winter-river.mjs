import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {findSustainLoop} from './recorded-sustain.mjs';
import {renderRecordedEnsemble} from './recorded-ensemble.mjs';
import {renderEnsembleRoom} from './ensemble-room.mjs';
const [base,out,scoreFile='tools/audio-forge/scores/beyond-the-winter-river.json']=process.argv.slice(2),sr=48000,t0=performance.now(),sha=b=>createHash('sha256').update(b).digest('hex');
const source=readFileSync(path.join(base,'metrics.json')),manifest=JSON.parse(source);
assert.equal(manifest.zones.length,39);
mkdirSync(out,{recursive:true});

const scoreBytes=readFileSync(scoreFile),score=JSON.parse(scoreBytes);
assert.equal(score.version,1);assert.equal(score.bars,32);assert.equal(score.meter[0],3);
const beat=60/score.bpm,seconds=score.bars*3*beat+score.tailSeconds;
assert(seconds>=60&&seconds<=90);
writeFileSync(path.join(out,'score.json'),scoreBytes);
const zones=manifest.zones.map(z=>{
 const f=path.join(base,'library/objects',z.sourceSha256+'.wav');assert.equal(sha(readFileSync(f)),z.sourceSha256);
 const raw=execFileSync('sox',['-R','-v','.8',f,'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','12'],{maxBuffer:4*1024*1024});
 const a=Float32Array.from({length:raw.length/4},(_,i)=>raw.readFloatLE(i*4));
 const v={...z,samples:a.slice(z.offsetFrames)};
 try{v.loop=findSustainLoop(v)}catch(e){if(!/No qualified sustain loop|Invalid sustain source/.test(String(e)))throw e;delete v.loop;}
 return v;
});

const usable=[];
const sectionCrests={violin:[.53,.68,.83,.48],cello:[.50,.67,.78,.49],clarinet:[.44,.59,.70,.43],flute:[.30,.51,.65,.33],horn:[.34,.49,.89,.40],trumpet:[.30,.56,.92,.32]};
const tracks=score.parts.map(p=>{
 const list=zones.filter(z=>z.instrument===p.instrument&&z.articulation===p.articulation&&z.loop);
 const roots=[...new Set(list.map(z=>z.expectedMidi))].filter(m=>new Set(list.filter(z=>z.expectedMidi===m).map(z=>z.velocity)).size>=(p.instrument==='flute'?1:2));
 assert(roots.length>=2,p.id);
 usable.push(...list.filter(z=>roots.includes(z.expectedMidi)));
 const notes=[];
 assert.equal(p.bars.length,score.bars);
 for(const [bar,row] of p.bars.entries()){
  let pos=0;
  for(const cell of row.split(' ')){
   const [midi,d]=cell.split(':').map(Number);
   assert(Number.isInteger(midi)&&d>=.5&&d<=3);
   if(midi){
    assert(Math.min(...roots.map(x=>Math.abs(x-midi)))<=5,p.id+' '+midi);
    const start=Math.round((bar*3+pos)*beat*sr)/sr;
    const next= Math.round((bar*3+pos+d)*beat*sr)/sr;
    const short=d<=.5||p.id==='cello'&&bar>=8&&bar<24;
    const phraseEnd=(bar%4===3&&pos+d===3)||bar===31;
    const gap=short?.045:phraseEnd?.11:0;
    const duration=next-start-gap,prev=notes.at(-1);
    const connected=!!prev&&Math.round((prev.start+prev.duration)*sr)===Math.round(start*sr)&&pos!==0;
    const section=Math.floor(bar/8),arc=[.82,.92,1,.85, .88,1.05,1.10,.76][bar%8];
    const crest=Math.min(.96,sectionCrests[p.id][section]*arc*(pos===0?1.04:.98));
    const entry=Math.max(.14,crest*(p.group==='brass'?.48:.68)),end=Math.max(.12,crest*(phraseEnd?.34:.68));
    notes.push({midi,start,duration,articulation:p.articulation,connected,sustain:true,morph:p.instrument!=='flute',
      curve:[{at:0,value:entry},{at:p.group==='brass'?.65:.37,value:crest},{at:1,value:end}]});
   }
   pos+=d;
  }
  assert.equal(pos,3,p.id+' bar '+bar);
 }
 return {id:p.id,instrument:p.instrument,group:p.group,pan:p.pan,gain:p.gain,notes};
});
const dedup=[...new Map(usable.map(z=>[z.id,z])).values()];
const stage={violin:{x:-2.5,y:5.2,z:1.3,width:.62},cello:{x:.4,y:6.7,z:1.2,width:.7},clarinet:{x:-.6,y:8,z:1.5,width:.4},flute:{x:2.5,y:7.1,z:1.6,width:.45},horn:{x:-2,y:11.2,z:1.6,width:.65},trumpet:{x:2,y:12.1,z:1.6,width:.58}};
const tRender=performance.now();
const rendered=renderRecordedEnsemble({zones:dedup,tracks,seconds,includeTrackStems:true});
const hall=renderEnsembleRoom({stems:rendered.trackStems,stage,preset:'hall',tailSeconds:2.5});
const renderMs=globalThis.performance.now()-tRender;
const metrics={};
function write(name,a){
 const b=Buffer.alloc(44+a.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(a.length*2,40);
 let peak=0,e=0;for(let i=0;i<a.length;i++){assert(Number.isInteger(a[i])&&Math.abs(a[i])<32768);peak=Math.max(peak,Math.abs(a[i]));e+=(a[i]/32767)**2;b.writeInt16LE(a[i],44+2*i);}
 assert(peak>0);writeFileSync(path.join(out,name+'.wav'),b);metrics[name]={sha256:sha(b),peak:peak/32767,rms:Math.sqrt(e/a.length),frames:a.length/2};
}
function peak(a){let p=0;for(const x of a)p=Math.max(p,Math.abs(x));return p}
const outputGain=.78/Math.max(peak(hall.mix),peak(rendered.mix),...Object.values(rendered.trackStems).map(peak),peak(hall.direct),peak(hall.wet));
function integerMix(prefix,stems){
 const sum=new Int32Array(Object.values(stems)[0].length);
 for(const [id,a] of Object.entries(stems)){
  const q=Int32Array.from(a,v=>Math.round(v*outputGain*32767));write(prefix+'-'+id,q);
  for(let i=0;i<sum.length;i++)sum[i]+=q[i];
 }
 write(prefix+'-master',sum);
}
integerMix('dry',rendered.trackStems);
integerMix('hall',{direct:hall.direct,wet:hall.wet});
const repeated=renderRecordedEnsemble({zones:dedup,tracks,seconds,includeTrackStems:true});
const repeatedHall=renderEnsembleRoom({stems:repeated.trackStems,stage,preset:'hall',tailSeconds:2.5});
for(const [a,b] of [[rendered.mix,repeated.mix],[hall.mix,repeatedHall.mix],...Object.keys(rendered.trackStems).map(k=>[rendered.trackStems[k],repeated.trackStems[k]])]){
 assert.equal(a.length,b.length);assert.equal(sha(Buffer.from(a.buffer,a.byteOffset,a.byteLength)),sha(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),'Nondeterministic render');
}
const index=JSON.parse(readFileSync(path.join(base,'library/index.json'),'utf8'));
const used=new Set(Object.values(rendered.choices).flat().flatMap(c=>c.sourceHashes));
const all=new Set(manifest.zones.map(z=>z.sourceSha256));
mkdirSync(path.join(out,'dependencies','library','objects'),{recursive:true});
for(const hash of all){
 assert(index.entries.some(e=>e.sha256===hash&&e.license==='CC0-1.0'),'Missing rights receipt');
 copyFileSync(path.join(base,'library/objects',hash+'.wav'),path.join(out,'dependencies','library','objects',hash+'.wav'));
}
writeFileSync(path.join(out,'dependencies','library','index.json'),JSON.stringify({...index,entries:index.entries.filter(e=>all.has(e.sha256))},null,2)+'\n');
writeFileSync(path.join(out,'dependencies','metrics.json'),source);
const sections=score.sections.map(s=>{const a=hall.mix.subarray(Math.round((s.bars[0]-1)*3*beat*sr)*2,Math.round(s.bars[1]*3*beat*sr)*2);return {...s,rms:Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length)*outputGain}});
writeFileSync(path.join(out,'performance.json'),JSON.stringify({scoreSha256:sha(scoreBytes),tracks,stage,choices:rendered.choices,sourceManifestSha256:sha(source),used:[...used],dependencies:[...all],metrics,sections,
 outputGain,renderMs,wallMs:globalThis.performance.now()-t0,nodeMaxRssKiB:process.resourceUsage().maxRSS,deterministic:true,room:{layout:hall.layout,nominalRt60:hall.nominalRt60,wetRms:hall.wetRms},
 rights:'Recorded VSCO bank source declarations CC0; original score; research-only; no blanket production clearance or TimGM use.',
 scope:'Original complete composition; existing sampled sustains and modeled room, not genuine recorded transitions or measured IR. Human assessment pending.'},null,2)+'\n');
const engineDir=path.dirname(new URL(import.meta.url).pathname);
const engineFiles=['winter-river.mjs','recorded-sustain.mjs','recorded-ensemble.mjs','ensemble-room.mjs','recorded-performance.mjs','recorded-expression.mjs','recorded-phrasing.mjs','recorded-release.mjs'];
mkdirSync(path.join(out,'engine'),{recursive:true});
for(const name of engineFiles)copyFileSync(path.join(engineDir,name),path.join(out,'engine',name));
function audit(prefix,ids){
 const master=readFileSync(path.join(out,prefix+'-master.wav')),stems=ids.map(id=>readFileSync(path.join(out,prefix+'-'+id+'.wav')));
 assert(stems.every(b=>b.length===master.length));
 for(let i=44;i<master.length;i+=2){let sum=0;for(const b of stems)sum+=b.readInt16LE(i);assert.equal(sum,master.readInt16LE(i));}
}
audit('dry',Object.keys(rendered.trackStems));audit('hall',['direct','wet']);
const archive={};function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else archive[path.relative(out,f)]=sha(readFileSync(f));}}
walk(out);writeFileSync(path.join(out,'archive-sha256.json'),JSON.stringify(archive,null,2)+'\n');

