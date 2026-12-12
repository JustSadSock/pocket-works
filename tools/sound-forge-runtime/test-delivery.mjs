import assert from 'node:assert/strict';import {EventLedger} from './ledger.mjs';import {Delivery} from './delivery.mjs';
let data=null,t=0;const ledger=new EventLedger({read:()=>data,write:v=>data=v});const generation=ledger.spawn('walker');
class Player{
 constructor(){this.stats={voices:0,pending:0};this.started=[];this.wait=[]}
 async play(id,o){
  this.stats.pending++;await Promise.resolve();this.stats.pending--;
  if(o.signal.aborted||!o.canStart())return false;
  this.stats.voices++;this.started.push(id);o.onStart({time:t,duration:1,url:id});return true;
 }
 finish(){this.stats.voices=0}
 destroy(){this.stats.voices=0}
}
const general=new Player(),critical=new Player(),d=new Delivery({ledger,general,critical,clock:()=>t,ordinarySlots:1,criticalSlots:1,maxQueue:4});
const e=(sequence,priority,family)=>({actor:'walker',generation,sequence,priority,family,ttl:10});
const flush=async()=>{await new Promise(r=>setImmediate(r))};
assert.equal(d.submit(e(1,1,'first')),'queued');d.pump();await flush();assert.deepEqual(general.started,['first']);
d.submit(e(2,1,'low'));d.submit(e(3,1,'low2'));d.submit(e(4,2,'middle'));d.submit(e(5,70,'high'));assert.equal(d.count.displaced,1);
assert.equal(d.submit(e(6,95,'important')),'queued');d.pump();await flush();assert.deepEqual(critical.started,['important']);assert.equal(general.stats.voices,1);
assert.equal(d.cancel(e(1,1,'first')),'natural-tail');assert.equal(d.cancel(e(1,1,'first')),'natural-tail');assert.equal(d.count.activeCancellation,1);assert.equal(general.stats.voices,1);
t=1;general.finish();critical.finish();d.pump();await flush();assert.deepEqual(general.started,['first','high']);
assert.equal(d.submit(e(2,1,'low')),'duplicate');
const n=e(7,100,'cancelled');assert.equal(d.submit(n),'queued');d.pump();assert.equal(d.cancel(n),'cancelled-pending');await flush();assert.deepEqual(critical.started,['important']);
assert.ok(d.retire('walker',generation));assert.equal(d.submit(e(8,95,'old')),'stale-generation');
assert.ok(d.activeReceipts<=2);d.close();assert.equal(d.activeReceipts,0);
console.log('Sequential queue priority, reserved important lane, active tail/cancel idempotence, pending abort, generation retirement passed');
