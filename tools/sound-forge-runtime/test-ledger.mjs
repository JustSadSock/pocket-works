import assert from 'node:assert/strict';import {EventLedger} from './ledger.mjs';
let raw=null;const make=()=>new EventLedger({read:()=>raw,write:v=>{raw=v},maxActors:2});let l=make(),g=l.spawn('long-lived');const e=s=>({actor:'long-lived',generation:g,sequence:s});
for(let i=1;i<=86400;i++)assert.equal(l.claim(e(i)),'claimed');
assert.equal(l.stats.retainedBits,128);assert.ok(l.stats.bytes<256);assert.equal(l.claim(e(86400)),'duplicate');assert.equal(l.claim(e(1)),'expired');
l=make();assert.equal(l.claim(e(86400)),'duplicate');assert.equal(l.claim(e(1)),'expired');assert.equal(l.claim(e(86403)),'claimed');assert.equal(l.claim(e(86402)),'claimed');assert.equal(l.claim(e(86402)),'duplicate');
assert.ok(l.retire('long-lived',g));const next=l.spawn('long-lived');assert.ok(next>g);assert.equal(l.claim(e(86404)),'stale-generation');assert.equal(l.claim({...e(1),generation:next}),'claimed');
console.log('86400 long-lived events; 128 retained bits; reload, reorder, generation checks passed');
