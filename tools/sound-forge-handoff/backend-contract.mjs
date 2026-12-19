// Existing-engine adapter and mixer. No backend is selected by this module.
import assert from 'node:assert/strict';
import {renderEnsembleRoom} from './engine/ensemble-room.mjs';
const SR=48000;
export function selectBackends(plan,contract,decision){
 assert.equal(contract.productionAdmission,false);assert.equal(plan.scoreSha256,contract.scoreSha256);
 assert.equal(decision.scoreSha256,plan.scoreSha256);assert.equal(decision.productionAdmission,false);
 assert(typeof decision.directorReference==='string'&&decision.directorReference.trim().length>0,'Explicit director decision required');
 assert.equal(Object.keys(decision.tracks).length,plan.tracks.length);
 return plan.tracks.map(t=>{
  const c=contract.tracks.find(x=>x.id===t.id),d=decision.tracks[t.id];assert(c&&d&&c.allowed.includes(d.backend));
  assert(Number.isFinite(d.trim)&&d.trim>0&&d.trim<=4,'Explicit backend trim required');
  const params=d.backend==='recorded'?{instrument:t.instrument,notes:t.notes,phrases:t.phrases,mode:c.recorded.mode}:{program:c.soundfont.program,fontSha256:c.soundfont.sha256,reverb:false,events:t.notes.map(n=>({part:t.id,beat:n.start/.75,duration:n.duration/.75,midi:n.midi,velocity:Math.round(35+65*Math.max(...n.curve.map(p=>p.value)))}))};
  return {id:t.id,backend:d.backend,trim:d.trim,scoreGain:t.gain,pan:t.pan,params,rights:d.backend==='recorded'?'CC0-source-declaration/research-only':'TimGM-research-only'};
 });
}
// Adapter supplies dry stereo after pan/scoreGain and before backend trim.
export function mixSelectedStems(selection,contract,stems){
 assert.equal(contract.productionAdmission,false);assert.equal(Object.keys(stems).length,selection.length);
 const frames=Math.round(contract.seconds*SR),dry={},sources={};
 for(const t of selection){const s=stems[t.id];assert(s&&s.backend===t.backend&&s.sampleRate===SR&&s.channels===2&&s.scoreGain===t.scoreGain&&s.dry===true&&s.appliedTrim===1&&s.pcm instanceof Float32Array&&s.pcm.length===frames*2);assert(Array.isArray(s.sourceHashes)&&s.sourceHashes.length&&s.sourceHashes.every(h=>/^[a-f0-9]{64}$/.test(h)));if(t.backend==='soundfont-research')assert.deepEqual(s.sourceHashes,[t.params.fontSha256]);
  dry[t.id]=Float32Array.from(s.pcm,v=>{const x=v*t.trim;assert(Number.isFinite(x)&&Math.abs(x)<=1);return x});sources[t.id]={backend:t.backend,trim:t.trim,scoreGain:t.scoreGain,sourceHashes:s.sourceHashes,rights:t.rights};}
 const room=renderEnsembleRoom({stems:dry,...contract.room}),dryMix=new Float32Array(frames*2);for(const a of Object.values(dry))for(let i=0;i<a.length;i++)dryMix[i]+=a[i];
 let peak=0;for(const a of [...Object.values(dry),dryMix,room.direct,room.wet,room.mix])for(const x of a)peak=Math.max(peak,Math.abs(x));assert(peak>0);const gain=Math.min(1,.78/peak);
 function integer(stems){const q={},master=new Int32Array(Object.values(stems)[0].length);for(const [k,a] of Object.entries(stems)){q[k]=Int32Array.from(a,v=>Math.round(v*gain*32767));for(let i=0;i<a.length;i++)master[i]+=q[k][i];}for(const a of [master,...Object.values(q)])for(const x of a)assert(Math.abs(x)<32768);return {stems:q,master}}
 return {dry:integer(dry),hall:integer({direct:room.direct,wet:room.wet}),gain,sources,productionAdmission:false};
}
