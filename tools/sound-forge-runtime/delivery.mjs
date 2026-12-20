// Consumer-level admission over the existing sound-family players. No source nodes
// created here. Fixed critical/general pools never steal from each other. Requests
// are durably consumed before queue admission; no implicit retries on reload.
import {eventKey} from './ledger.mjs';
export class Delivery{
 constructor({ledger,general,critical,clock,ordinarySlots=3,criticalSlots=1,maxQueue=24}){
  if(!Number.isInteger(maxQueue)||maxQueue<2||!Number.isInteger(ordinarySlots)||ordinarySlots<1||!Number.isInteger(criticalSlots)||criticalSlots<1)throw Error('delivery config');
  this.ledger=ledger;this.clock=clock;this.maxQueue=maxQueue;this.lanes=[{player:general,cap:ordinarySlots,q:[]},{player:critical,cap:criticalSlots,q:[]}];this.pending=new Map();this.active=new Map();this.order=0;
  this.count={claimed:0,duplicate:0,expired:0,staleGeneration:0,queued:0,displaced:0,overflow:0,deadline:0,cancelled:0,played:0,failed:0,importantRequested:0,importantPlayed:0,importantMissed:0,activeCancellation:0,peakActiveReceipts:0,peakQueue:0,peakVoices:0,maxImportantLatency:0};this.closed=false;
 }
 submit(e){
  if(this.closed)throw Error('Closed delivery');
  if(typeof e.family!=='string'||!Number.isFinite(e.priority)||e.priority<0||e.priority>100||!Number.isFinite(e.ttl)||e.ttl<=0||e.ttl>60)throw Error('Invalid request');
  const c=this.ledger.claim(e);
  if(c!=='claimed'){this.count[{'duplicate':'duplicate','expired':'expired','stale-generation':'staleGeneration'}[c]]++;return c}
  this.count.claimed++;const important=e.priority>=80;if(important)this.count.importantRequested++;
  const t=this.clock(),r={...e,key:eventKey(e),important,arrival:t,until:t+e.ttl,order:++this.order,controller:new AbortController()};
  const lane=this.lanes[important?1:0];
  // Separate bounded queues also reserve capacity for important pending work.
  const cap=important?Math.max(1,Math.floor(this.maxQueue/4)):this.maxQueue-Math.max(1,Math.floor(this.maxQueue/4));
  const rank=(a,b)=>b.priority-a.priority||a.order-b.order;
  if(lane.q.length>=cap){
   lane.q.sort(rank);const worst=lane.q.at(-1);
   if(rank(r,worst)>=0){this.count.overflow++;if(important)this.count.importantMissed++;return 'overflow'}
   lane.q.pop();this.count.displaced++;if(worst.important)this.count.importantMissed++;
  }
  lane.q.push(r);lane.q.sort(rank);this.count.queued++;
  this.count.peakQueue=Math.max(this.count.peakQueue,this.lanes.reduce((n,l)=>n+l.q.length,0));
  return 'queued';
 }
 pruneActive(){const now=this.clock();for(const [k,r] of this.active)if(r.end<=now)this.active.delete(k)}
 cancel(e){
  const c=this.ledger.claim(e),key=eventKey(e);this.pruneActive();
  const emitted=this.active.get(key);
  if(emitted){if(!emitted.cancelledAfterStart){emitted.cancelledAfterStart=true;this.count.activeCancellation++}return 'natural-tail'}
  for(const l of this.lanes){const i=l.q.findIndex(r=>r.key===key);if(i>=0){l.q.splice(i,1);this.count.cancelled++;return 'cancelled-queued'}}
  const r=this.pending.get(key);
  if(r&&!r.started){r.controller.abort();return 'cancelled-pending'}
  // A cancellation after physical start does not stop the recorded gesture.
  // After the source duration, its reflection may still drain in the player;
  // it is never interrupted here, and the durable ID remains consumed.
  return c==='claimed'?'cancelled-before-delivery':c;
 }
 retire(actor,generation){
  if(!this.ledger.retire(actor,generation))return false;
  for(const l of this.lanes){l.q=l.q.filter(r=>{if(r.actor!==actor||r.generation!==generation)return true;this.count.cancelled++;return false})}
  for(const r of this.pending.values())if(r.actor===actor&&r.generation===generation&&!r.started)r.controller.abort();
  return true;
 }
 pump(){
  if(this.closed)return;
  const now=this.clock();this.pruneActive();
  for(const l of this.lanes){
   l.q=l.q.filter(r=>{if(r.until>now&&this.ledger.live(r.actor,r.generation))return true;this.count.deadline++;if(r.important)this.count.importantMissed++;return false});
   // Reserve in-flight slots as well as actual voices. The underlying player
   // never reaches its immediate-steal path under this single-owner contract.
   while(l.q.length&&l.player.stats.voices+l.player.stats.pending<l.cap){
    const r=l.q.shift();this.pending.set(r.key,r);
    const canStart=()=>!this.closed&&!r.controller.signal.aborted&&this.clock()<r.until&&this.ledger.live(r.actor,r.generation);
    // play synchronously increments pending before its first await.
    const p=l.player.play(r.family,{gain:r.gain??1,priority:r.priority,spatial:r.spatial,signal:r.controller.signal,canStart,onStart:({time,duration,url})=>{
      r.started=true;r.start=time;r.end=time+duration;r.url=url;this.pruneActive();this.active.set(r.key,r);this.count.peakActiveReceipts=Math.max(this.count.peakActiveReceipts,this.active.size);this.count.played++;
      if(r.important){this.count.importantPlayed++;this.count.maxImportantLatency=Math.max(this.count.maxImportantLatency,time-r.arrival)}
      this.onStart?.(r);
    }});
    Promise.resolve(p).then(ok=>{if(!ok){if(r.controller.signal.aborted)this.count.cancelled++;else{this.count.failed++;if(r.important)this.count.importantMissed++}}}).catch(()=>{this.count.failed++;if(r.important)this.count.importantMissed++}).finally(()=>this.pending.delete(r.key));
   }
  }
  this.count.peakVoices=Math.max(this.count.peakVoices,this.voices);
 }
 get activeReceipts(){this.pruneActive();return this.active.size}
 get voices(){return this.lanes.reduce((n,l)=>n+l.player.stats.voices,0)}
 get queued(){return this.lanes.reduce((n,l)=>n+l.q.length,0)}
 close(){this.closed=true;for(const l of this.lanes){l.q=[];l.player.destroy()}for(const r of this.pending.values())r.controller.abort();this.active.clear()}
}
