// One authorized full B performance. Existing score, source bank and hall; no SoundFont.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {findSustainLoop} from './recorded-sustain.mjs';import {prepareRecordedRelease} from './recorded-release.mjs';import {renderRecordedPerformance} from './recorded-performance.mjs';import {renderEnsembleRoom} from './ensemble-room.mjs';
const [base,planDir,out]=process.argv.slice(2),SR=48000,frame=t=>Math.round(t*SR),sha=b=>createHash('sha256').update(b).digest('hex'),read=(d,n)=>JSON.parse(fs.readFileSync(path.join(d,n))),put=(n,v)=>fs.writeFileSync(path.join(out,n),JSON.stringify(v,null,2)+'\n');
const begin=performance.now();fs.mkdirSync(out,{recursive:false});
const ledger=read(base,'archive-sha256.json');assert.equal(Object.keys(ledger).length,107);for(const [n,h] of Object.entries(ledger))assert.equal(sha(fs.readFileSync(path.join(base,n))),h,n);
const plan=read(planDir,'full-performance-plan.json'),contract=read(planDir,'backend-contract.json'),audit=read(planDir,'plan-report.json'),r=read(base,'recorded-report.json'),excerpt=read(base,'excerpt-recipe.json'),manifest=read(base,'dependencies/metrics.json');
assert.equal(plan.scoreSha256,'74e0fc334ef72f952dfa7726f432c9508abcbfc0548c57217a6b77863e6bd4ca');assert.equal(sha(fs.readFileSync(path.join(base,'original-score.json'))),plan.scoreSha256);assert.equal(audit.notes,335);assert.equal(plan.seconds,74);assert.equal(contract.productionAdmission,false);
const bank=[],zones=[],releaseIds=new Set(r.qualifiedReleaseSources.map(x=>x.id));
for(const z of manifest.zones){
 const f=path.join(base,'dependencies/library/objects',z.sourceSha256+'.wav');assert.equal(sha(fs.readFileSync(f)),z.sourceSha256);
 const raw=execFileSync('sox',['-R','-v','.8',f,'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','12'],{maxBuffer:4*1024*1024,timeout:30000});
 const a=Float32Array.from({length:raw.length/4},(_,i)=>raw.readFloatLE(i*4)),v={...z,samples:a.slice(z.offsetFrames)};
 try{v.loop=findSustainLoop(v);zones.push(v)}catch(e){if(!/No qualified sustain loop|Invalid sustain source/.test(String(e)))throw e;continue;}
 if(releaseIds.has(z.id)){const q=prepareRecordedRelease(a,v),old=r.qualifiedReleaseSources.find(x=>x.id===z.id);assert.equal(q.sourceStartFrame,old.sourceStartFrame);assert.equal(q.sourceEndFrame,old.sourceEndFrame);bank.push(q);}
}
assert.equal(bank.length,26);assert.equal(zones.length,38);
function selected(t){const a=zones.filter(z=>z.instrument===t.instrument&&z.articulation===t.notes[0].articulation);return a.filter(z=>new Set(a.filter(x=>x.expectedMidi===z.expectedMidi).map(x=>x.velocity)).size>=(t.id==='flute'?1:2));}
function render(t,seconds,bowedBridge){return renderRecordedPerformance({zones:selected(t),instrument:t.instrument,notes:t.notes,phrases:t.phrases,seconds,mode:t.mode??'morph',releaseBank:bank,bowedBridge});}
function stereo(t,a){const b=new Float32Array(a.length*2),l=Math.sqrt((1-t.pan)/2)*t.gain,rr=Math.sqrt((1+t.pan)/2)*t.gain;for(let i=0;i<a.length;i++){b[i*2]=a[i]*l;b[i*2+1]=a[i]*rr;}return b;}
function wav(n,a){const b=Buffer.alloc(44+a.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(a.length*2,40);let peak=0;for(let i=0;i<a.length;i++){assert(Number.isInteger(a[i])&&Math.abs(a[i])<32768);peak=Math.max(peak,Math.abs(a[i]));b.writeInt16LE(a[i],44+2*i);}assert(peak);fs.writeFileSync(path.join(out,n+'.wav'),b);return {sha256:sha(b),peak:peak/32767,frames:a.length/2};}
function hash(a){return sha(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
const comparison={};
for(const t of excerpt.tracks.filter(t=>t.group==='strings')){
 const a=render(t,excerpt.seconds,false),b=render(t,excerpt.seconds,true),old=Int32Array.from(stereo(t,a.samples),v=>Math.round(v*r.commonOutputGain*32767)),next=Int32Array.from(stereo(t,b.samples),v=>Math.round(v*r.commonOutputGain*32767));
 const frozen=fs.readFileSync(path.join(base,'corrected-'+t.id+'.wav'));for(let i=0;i<old.length;i++)assert.equal(old[i],frozen.readInt16LE(44+i*2));
 const edges=b.choices.filter(c=>c.bowedBridge).map(c=>({midi:c.midi,startFrame:c.startFrame,interval:c.bowedBridge.interval,bridgeFrames:c.bowedBridge.frames,oldStep:a.choices.find(x=>x.startFrame===c.startFrame).boundaryStep,newStep:c.boundaryStep}));
 assert(edges.length>0);comparison[t.id]={oldHash:hash(old),newHash:hash(next),edges,oldPeak:a.peak,newPeak:b.peak,oldMaxStep:a.maxStep,newMaxStep:b.maxStep,oldPcmExact:true,scope:'Fixed gain, same notes; approximation, not natural recorded interval evidence'};
 // Archive controlled stems, not a second owner audition.
 wav('bridge-'+t.id+'-candidate',next);
}
put('bowed-transition-report.json',comparison);
const dry={},choices={},stats={},selection={};
for(const t of plan.tracks){
 const started=performance.now(),a=render(t,74,true),b=render(t,74,true);assert.equal(hash(a.samples),hash(b.samples),t.id);
 dry[t.id]=stereo(t,a.samples);choices[t.id]=a.choices;selection[t.id]={backend:'recorded',trim:1,scoreGain:t.gain,pan:t.pan};
 assert.equal(t.notes.length,a.choices.length);stats[t.id]={notes:t.notes.length,phrases:new Set(a.choices.map(x=>x.phrasing?.id).filter(Boolean)).size,connected:a.choices.filter(x=>x.connected).length,reattacks:a.choices.filter(x=>x.reattack).length,releases:a.choices.filter(x=>x.release).length,bowedBridges:a.choices.filter(x=>x.bowedBridge).length,wallMs:performance.now()-started};console.log(t.id,stats[t.id]);
}
const room=renderEnsembleRoom({stems:dry,...contract.room}),roomRepeat=renderEnsembleRoom({stems:dry,...contract.room});for(const k of ['direct','wet','mix'])assert.equal(hash(room[k]),hash(roomRepeat[k]),k);
const dryFloat=new Float32Array(frame(74)*2);for(const a of Object.values(dry))for(let i=0;i<a.length;i++)dryFloat[i]+=a[i];
let peak=0;for(const a of [...Object.values(dry),dryFloat,room.direct,room.wet,room.mix])for(const x of a)peak=Math.max(peak,Math.abs(x));const gain=Math.min(1,.78/peak),files={};
function mix(prefix,stems){const master=new Int32Array(Object.values(stems)[0].length),pcm={};for(const [id,a] of Object.entries(stems)){const q=Int32Array.from(a,v=>Math.round(v*gain*32767));files[prefix+'-'+id]=wav(prefix+'-'+id,q);pcm[id]=q;for(let i=0;i<q.length;i++)master[i]+=q[i];}files[prefix+'-master']=wav(prefix+'-master',master);return {pcm,master};}
const d=mix('dry',dry),h=mix('hall',{direct:room.direct,wet:room.wet});
function silence(a,s,e){let longest=0,run=0,sum=0;for(let i=s;i<e;i++){const l=a[i*2],r=a[i*2+1];sum+=l*l+r*r;run=l===0&&r===0?run+1:0;longest=Math.max(longest,run);}return {longestZeroMs:longest/SR*1000,rms:Math.sqrt(sum/(2*(e-s)))/32767};}
for(const t of plan.tracks)for(const [i,n] of t.notes.entries()){const c=choices[t.id][i],s=frame(n.start),e=frame(n.start+n.duration);assert.equal(c.midi,n.midi);assert.equal(c.startFrame,s);assert.equal(c.frames,e-s);const q=silence(d.pcm[t.id],s,e);assert(q.rms>0&&q.longestZeroMs<10,t.id+' note '+i+' '+JSON.stringify(q));}
const gaps=audit.gaps.map(g=>({...g,...silence(d.master,frame(g.start),frame(g.end))}));for(const g of gaps.slice(0,7))assert(g.rms>0&&g.longestZeroMs<10,JSON.stringify(g));assert.equal(silence(d.master,frame(plan.closingRestStart),frame(74)).rms,0,'Final rest not protected');
assert.equal(Object.values(stats).reduce((s,t)=>s+t.notes,0),335);
put('performance-report.json',{scope:'One authorized full Recorded B candidate, artistic acceptance pending',decision:'owner B; director comment 7246612012',scoreSha256:plan.scoreSha256,selection,stats,gaps,gain,files,choices,room:{preset:contract.room.preset,tailSeconds:contract.room.tailSeconds,layout:room.layout},wallMs:performance.now()-begin,maxRssKiB:process.resourceUsage().maxRSS,deterministic:true,productionAdmission:false});
for(const n of ['full-performance-plan.json','backend-contract.json','plan-report.json'])fs.copyFileSync(path.join(planDir,n),path.join(out,n));
for(const n of ['original-score.json','upstream-rights-receipt.json','VSCO-LICENSE.txt'])fs.copyFileSync(path.join(base,n),path.join(out,n));
fs.cpSync(path.join(base,'dependencies'),path.join(out,'dependencies'),{recursive:true});fs.mkdirSync(path.join(out,'engine'));
for(const n of ['winter-final.mjs','recorded-performance.mjs','recorded-sustain.mjs','recorded-release.mjs','recorded-expression.mjs','recorded-phrasing.mjs','ensemble-room.mjs'])fs.copyFileSync(new URL(n,import.meta.url),path.join(out,'engine',n));
const hashes={};function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else hashes[path.relative(out,f)]=sha(fs.readFileSync(f));}}walk(out);put('archive-sha256.json',hashes);
console.log('Final B exact stem masters, 335 notes and seven internal gaps verified',performance.now()-begin);
