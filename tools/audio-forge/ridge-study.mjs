// Original short instrumental study, independently authored score then recorded performance.
// No change to any accepted master. Existing pinned CC0 recorded dynamics bank.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {findSustainLoop} from './recorded-sustain.mjs';
import {renderRecordedEnsemble} from './recorded-ensemble.mjs';
import {renderEnsembleRoom} from './ensemble-room.mjs';
const [base,out]=process.argv.slice(2),sr=48000,t0=performance.now(),sha=b=>createHash('sha256').update(b).digest('hex');
const source=readFileSync(path.join(base,'metrics.json')),manifest=JSON.parse(source);
assert.equal(manifest.zones.length,39);
mkdirSync(out,{recursive:true});mkdirSync(path.join(out,'dependencies','objects'),{recursive:true});
const score={
 title:'The Last Light on the Ridge',intent:'A quiet D-minor summons builds into a broad answered brass call, then releases into a low string cadence. Independent dynamics and foreground handoff, not unison doubling.',
 bpm:100,meter:[4,4],bars:8,seconds:20.4,
 harmony:['Dm','Bb','Gm','A','Dm','F','Bb','Dm'],
 parts:[
 {id:'bass',instrument:'cello-section',articulation:'arco-vib',group:'strings',pan:-.22,gain:.36,rows:[[50,57],[46,53],[55,50],[45,52],[50,57],[53,48],[46,53],[50]],crests:[.52,.56,.59,.63,.70,.76,.62,.40]},
 {id:'melody',instrument:'violin',articulation:'arco-vib',group:'strings',pan:-.48,gain:.32,rows:[[69,72],[70,69],[67,70],[69,73],[74,72],[69,72],[70,67],[69,66]],crests:[.62,.73,.78,.60,.74,.65,.52,.42]},
 {id:'reply',instrument:'clarinet',articulation:'sustain',group:'woodwind',pan:.18,gain:.25,rows:[[],[65,62],[67,65],[64,61],[65,69],[65,60],[62,65],[62]],crests:[.35,.64,.61,.55,.73,.69,.52,.38]},
 {id:'glint',instrument:'flute',articulation:'non-vibrato',group:'woodwind',pan:.48,gain:.16,rows:[[],[],[],[],[81,77],[81,77],[77,79],[78,74]],crests:[.35,.35,.35,.35,.56,.69,.57,.36]},
 {id:'horizon',instrument:'horn',articulation:'sustain',group:'brass',pan:-.06,gain:.28,rows:[[53],[53],[50],[52],[57],[58],[57],[54]],crests:[.33,.39,.48,.60,.82,.89,.65,.42]},
 {id:'signal',instrument:'trumpet',articulation:'sustain',group:'brass',pan:.28,gain:.18,rows:[[],[],[],[76,73],[74,81],[77,79],[],[74]],crests:[.35,.35,.35,.62,.83,.91,.35,.48]}
 ]};
writeFileSync(path.join(out,'score.json'),JSON.stringify(score,null,2)+'\n');
const zones=manifest.zones.map(z=>{
 const f=path.join(base,'library/objects',z.sourceSha256+'.wav');assert.equal(sha(readFileSync(f)),z.sourceSha256);
 const raw=execFileSync('sox',['-R','-v','.8',f,'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','12'],{maxBuffer:4*1024*1024});
 const a=Float32Array.from({length:raw.length/4},(_,i)=>raw.readFloatLE(i*4));
 const v={...z,samples:a.slice(z.offsetFrames)};
 try{v.loop=findSustainLoop(v)}catch(e){if(!/No qualified sustain loop|Invalid sustain source/.test(String(e)))throw e;delete v.loop;}
 return v;
});
const usable=[];
const tracks=score.parts.map(p=>{
 const list=zones.filter(z=>z.instrument===p.instrument&&z.articulation===p.articulation&&z.loop);
 const roots=[...new Set(list.map(z=>z.expectedMidi))].filter(m=>new Set(list.filter(z=>z.expectedMidi===m).map(z=>z.velocity)).size>=(p.instrument==='flute'?1:2));
 assert(roots.length>=2);
 usable.push(...list.filter(z=>roots.includes(z.expectedMidi)));
 const notes=[];
 for(const [bar,row] of p.rows.entries())for(const [j,midi] of row.entries()){
  assert(Math.min(...roots.map(x=>Math.abs(x-midi)))<=5,p.id+' '+midi);
  const start=bar*2.4+j*2.4/row.length,duration=2.4/row.length-(bar===3||bar===7?.12:0);
  const prev=notes.at(-1),connected=!!prev&&Math.round((prev.start+prev.duration)*sr)===Math.round(start*sr)&&bar!==4;
  const crest=p.crests[bar],entry=Math.max(.18,crest*.65),end=Math.max(.16,crest*.55);
  notes.push({midi,start,duration,articulation:p.articulation,connected,sustain:true,morph:p.instrument!=='flute',
    curve:[{at:0,value:entry},{at:p.group==='brass'?.63:.42,value:crest},{at:1,value:end}]});
 }
 return {id:p.id,instrument:p.instrument,group:p.group,pan:p.pan,gain:p.gain,notes};
});
const dedup=[...new Map(usable.map(z=>[z.id,z])).values()],flat=tracks.map(t=>({...t,notes:t.notes.map(n=>({...n,curve:[{at:0,value:.55},{at:1,value:.55}]}))}));
const shaped=renderRecordedEnsemble({zones:dedup,tracks,seconds:score.seconds,includeTrackStems:true});
const control=renderRecordedEnsemble({zones:dedup,tracks:flat,seconds:score.seconds,includeTrackStems:true});
assert.notDeepEqual(shaped.mix,control.mix);
const stage={
 bass:{x:-3.5,y:8.1,z:1.2,width:.65},melody:{x:-2.1,y:5.2,z:1.3,width:.65},
 reply:{x:-.4,y:8,z:1.5,width:.4},glint:{x:2.5,y:7.1,z:1.6,width:.45},
 horizon:{x:-2,y:11.8,z:1.6,width:.65},signal:{x:2,y:12.4,z:1.6,width:.58}
};
const hall=renderEnsembleRoom({stems:shaped.trackStems,stage,preset:'hall',tailSeconds:2.5});
const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
const metrics={};
function write(name,a){
 const b=Buffer.alloc(44+a.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(a.length*2,40);
 let peak=0,e=0;for(let i=0;i<a.length;i++){assert(Number.isInteger(a[i])&&Math.abs(a[i])<32768);peak=Math.max(peak,Math.abs(a[i]));e+=(a[i]/32767)**2;b.writeInt16LE(a[i],44+i*2);}
 assert(peak>0);writeFileSync(path.join(out,name+'.wav'),b);metrics[name]={sha256:sha(b),peak:peak/32767,rms:Math.sqrt(e/a.length),frames:a.length/2};
}
function integerMix(prefix,stems){
 const sum=new Int32Array(Object.values(stems)[0].length);
 for(const [id,a] of Object.entries(stems)){
  const q=Int32Array.from(a,v=>Math.round(v*32767));write(prefix+'-'+id,q);
  for(let i=0;i<sum.length;i++)sum[i]+=q[i];
 }
 write(prefix+'-master',sum);
}
integerMix('shaped',shaped.trackStems);
integerMix('flat',control.trackStems);
integerMix('hall',{direct:hall.direct,wet:hall.wet});
const active=shaped.mix.length,matched=[control.mix,shaped.mix,hall.mix],levels=matched.map(a=>rms(a.subarray(0,active))),target=Math.min(...levels);
for(const [i,a] of matched.entries())write(['flat','shaped','hall'][i]+'-matched',Int32Array.from(a,v=>Math.round(v*target/levels[i]*32767)));
const index=JSON.parse(readFileSync(path.join(base,'library/index.json'),'utf8')),used=new Set([...Object.values(shaped.choices).flat(),...Object.values(control.choices).flat()].flatMap(c=>c.sourceHashes));
for(const hash of used){
 assert(index.entries.some(e=>e.sha256===hash&&e.license==='CC0-1.0'),'Missing rights receipt');
 copyFileSync(path.join(base,'library/objects',hash+'.wav'),path.join(out,'dependencies','objects',hash+'.wav'));
}
writeFileSync(path.join(out,'dependencies','index.json'),JSON.stringify({...index,entries:index.entries.filter(e=>used.has(e.sha256))},null,2)+'\n');
writeFileSync(path.join(out,'dependencies','dynamics-metrics.json'),source);
writeFileSync(path.join(out,'performance.json'),JSON.stringify({tracks,flat,choices:{shaped:shaped.choices,flat:control.choices},sourceManifestSha256:sha(source),used:[...used],
 metrics,levels,target,masterGain:{shaped:shaped.master,flat:control.master,hall:hall.master},room:{layout:hall.layout,nominalRt60:hall.nominalRt60,wetRms:hall.wetRms},
 wallMs:performance.now()-t0,nodeMaxRssKiB:process.resourceUsage().maxRSS,
 scope:'New original score, same notes and timing for pressure-curve controls; independent recorded tracks and modeled hall. No authentic hall IR or recorded transition claim. Human review pending.'},null,2)+'\n');
copyFileSync('tools/audio-forge/ridge-study.mjs',path.join(out,'ridge-study.mjs'));
