import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {findSustainLoop} from './engine/recorded-sustain.mjs';
import {prepareRecordedRelease} from './engine/recorded-release.mjs';
import {renderAuthoredTrack} from './engine/winter-recovery.mjs';
const root=new URL('./',import.meta.url),read=n=>readFileSync(new URL(n,root)),json=n=>JSON.parse(read(n)),sha=b=>createHash('sha256').update(b).digest('hex');
const r=json('recorded-report.json'),recipe=json('excerpt-recipe.json'),track=recipe.tracks.find(t=>t.id==='flute'),zones=[],bank=[];
for(const z of json('dependencies/metrics.json').zones.filter(z=>z.instrument==='flute')){
 const name='dependencies/library/objects/'+z.sourceSha256+'.wav';assert.equal(sha(read(name)),z.sourceSha256);
 const raw=execFileSync('sox',['-R','-v','.8',new URL(name,root).pathname,'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','12'],{maxBuffer:4*1024*1024});
 const a=Float32Array.from({length:raw.length/4},(_,i)=>raw.readFloatLE(i*4)),v={...z,samples:a.slice(z.offsetFrames)};
 try{v.loop=findSustainLoop(v);zones.push(v)}catch(e){if(!/No qualified sustain loop|Invalid sustain source/.test(String(e)))throw e;continue;}
 if(r.qualifiedReleaseSources.some(x=>x.id===z.id))bank.push(prepareRecordedRelease(a,v));
}
const a=renderAuthoredTrack(zones,track,recipe.seconds,bank).samples,original=read('corrected-flute.wav'),b=Buffer.from(original.subarray(0,44));
const pcm=Buffer.alloc(a.length*4),l=Math.sqrt((1-track.pan)/2)*track.gain,rr=Math.sqrt((1+track.pan)/2)*track.gain;
for(let i=0;i<a.length;i++){pcm.writeInt16LE(Math.round(Math.fround(a[i]*l)*r.commonOutputGain*32767),i*4);pcm.writeInt16LE(Math.round(Math.fround(a[i]*rr)*r.commonOutputGain*32767),i*4+2)}
const wav=Buffer.concat([b,pcm]);assert.equal(sha(wav),sha(original));if(process.argv[2])writeFileSync(process.argv[2],wav,{flag:'wx'});console.log('Exact qualified flute replay',sha(wav));
