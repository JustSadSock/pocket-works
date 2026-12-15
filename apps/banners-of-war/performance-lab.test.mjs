import assert from 'node:assert/strict';
import {FrameStats,LabRecorder} from './performance-lab.mjs';
let now=0,calls=0;const rec=new LabRecorder({capacity:3,clock:()=>now,context:()=>({phase:'plan',map:'test',index:++calls})});
assert.equal(rec.report(),null);assert.equal(rec.frame(0,true,true),null);rec.start({platform:'test'});
for(let i=0;i<=260;i++){now=i*20;rec.frame(now,true,i%2===0);if(i%10===0)rec.measure('render',5);}
rec.measure('unknown',42);rec.action('wheel');rec.action('unknown');rec.error('error','https://private.example/path');
const before=rec.total.count;rec.frame(now,false,false);now+=10000;rec.frame(now,true,true);assert.equal(rec.total.count,before);
now+=40;rec.frame(now,true,true);rec.stop();const r=rec.report('test device');
assert.equal(r.recording,false);assert.equal(r.device.model,'test device');assert.equal(r.samples.length,3);assert(r.droppedSamples>=2);assert.equal(r.summary.frames,261);assert.equal(r.summary.visibleMs,5240);assert.equal(r.summary.p95Ms,22);assert.equal(r.actions.wheel,1);assert.equal(r.measures.render.count,27);assert(!r.measures.unknown);assert.equal(r.errors[0].message,'[url]');assert(r.samples.every((s,i,a)=>i===0||s.atMs>=a[i-1].atMs));assert(calls<10);
const f=new FrameStats();for(let i=0;i<98;i++)f.add(16,true);f.add(250,false);f.add(4000,false);assert.equal(f.summary().p95Ms,18);assert.equal(f.summary().p99Ms,252);assert.equal(f.summary().maxMs,4000);assert.equal(f.summary().stalls,2);
rec.start({});assert.equal(rec.report().summary.frames,0);assert.equal(rec.report().errors.length,0);console.log('PASS performance lab bounded buffer, quantiles, hidden pause, opt-in and report schema');
