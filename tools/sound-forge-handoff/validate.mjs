import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRecordedPhrasing,compileRecordedReattack} from './engine/recorded-phrasing.mjs';
import {compileRecordedExpression} from './engine/recorded-expression.mjs';
import {selectBackends,mixSelectedStems} from './backend-contract.mjs';
const json=n=>JSON.parse(readFileSync(new URL('../'+n,import.meta.url))),p=json('full-performance-plan.json'),c=json('backend-contract.json'),r=json('plan-report.json');
assert.equal(r.notes,335);assert.equal(r.durationChanges,120);
for(const t of p.tracks){const m=compileRecordedPhrasing(t.phrases,t.notes,74);for(const [i,n] of t.notes.entries()){compileRecordedExpression(n.expression,n.duration);compileRecordedReattack(n,t.notes[i-1],m.get(n.phraseId))}}
assert.throws(()=>selectBackends(p,c,{}));
const d={scoreSha256:p.scoreSha256,productionAdmission:false,directorReference:'TEST fixture only, not artistic decision',tracks:Object.fromEntries(p.tracks.map((t,i)=>[t.id,{backend:i%2?'soundfont-research':'recorded',trim:1}]))};
const s=selectBackends(p,c,d),tiny={...c,seconds:.15};
const stems=Object.fromEntries(s.map(t=>[t.id,{backend:t.backend,sampleRate:48000,channels:2,scoreGain:t.scoreGain,dry:true,appliedTrim:1,sourceHashes:[t.params.fontSha256??'a'.repeat(64)],pcm:Float32Array.from({length:14400},(_,i)=>.001*Math.sin(i*.1))}]));
const m=mixSelectedStems(s,tiny,stems);for(const a of [m.dry,m.hall])for(let i=0;i<a.master.length;i++)assert.equal(a.master[i],Object.values(a.stems).reduce((x,y)=>x+y[i],0));
assert.throws(()=>selectBackends(p,c,{...d,productionAdmission:true}));
console.log('Full plan compilers and synthetic mixed contract passed; no full musical audio produced');
