// One bounded worker queue, no alpha generation on the UI thread.
// A coverage is published atomically, only once all matching tiles are ready.
import {maskCoverage,LEVELS,BUDGET} from './battlefield-authored-mask-tiles.mjs';
export class AuthoredMaskCache{
 constructor(registry,{budget=BUDGET,wake=()=>{},makeWorker=()=>new Worker(new URL('./battlefield-authored-mask-worker.mjs',import.meta.url),{type:'module'})}={}){
  if(registry.source!=='approved-alder-authored'||!Number.isSafeInteger(budget)||budget<4096||budget>BUDGET)throw Error('Invalid mask cache');
  this.registry=registry;this.budget=budget;this.wake=wake;this.cache=new Map();this.wanted=[];this.keys=new Set();this.bytes=0;this.generation=0;this.serial=0;this.inflight=null;this.ready=false;this.closed=false;this.error=null;this.level=null;
  this.builds=0;this.hits=0;this.evictions=0;this.stale=0;this.workerMs=0;this.empty=0;this.requests=0;
  this.worker=makeWorker();this.worker.onmessage=e=>this.receive(e.data);this.worker.onerror=e=>this.fail(e.message||'Mask worker failure');
  this.worker.postMessage({type:'init',registry});
 }
 fail(message){if(this.closed)return;this.error=String(message);this.inflight=null;this.ready=false;this.worker.terminate();this.wake()}
 request(box,level){
  if(this.closed||this.error)return false;
  // Worst-case bytes, not guessed forest occupancy, determine usable LOD.
  const index=LEVELS.indexOf(level);if(index<0)throw Error('Invalid mask LOD');
  let tiles=null;
  for(let l=index;l>=0;l--){
   const next=maskCoverage(this.registry,box,LEVELS[l]);
   if(next.reduce((sum,t)=>sum+t.bytes,0)<=this.budget){tiles=next;level=LEVELS[l];break}
  }
  if(!tiles){this.wanted=[];this.keys.clear();this.level=null;return false}
  const nextKeys=new Set(tiles.map(t=>t.key));
  const same=this.level===level&&nextKeys.size===this.keys.size&&tiles.every(t=>this.keys.has(t.key));
  if(same){this.hits++;return this.snapshot()!==null}
  this.generation++;this.requests++;this.level=level;this.wanted=tiles;this.keys=nextKeys;
  for(const t of tiles){const old=this.cache.get(t.key);if(old){this.cache.delete(t.key);this.cache.set(t.key,old)}}
  this.pump();return this.snapshot()!==null;
 }
 receive(m){
  if(this.closed||this.error)return;
  if(m.type==='ready'){this.ready=true;this.pump();this.wake();return}
  if(m.type==='error'){this.fail(m.message);return}
  const job=this.inflight;if(m.type!=='tile'||!job||job.id!==m.id)return;
  this.inflight=null;const t=m.tile;
  if(t.key!==job.tile.key||t.width!==job.tile.w*job.tile.level||t.height!==job.tile.h*job.tile.level||t.data&&t.data.byteLength!==job.tile.bytes){this.fail('Invalid worker result');return}
  this.builds++;this.workerMs+=m.ms;
  if(!this.keys.has(t.key)){this.stale++;this.pump();this.wake();return}
  const bytes=t.data?.byteLength??0;
  if(!bytes)this.empty++;
  // Evict off-view tiles first. Desired set fits by construction even
  // assuming every alpha pixel is nonempty.
  while(this.bytes+bytes>this.budget||this.cache.size>=2048){
   const victim=[...this.cache.keys()].find(k=>!this.keys.has(k));
   if(victim===undefined){this.fail('Pinned mask budget exceeded');return}
   this.bytes-=this.cache.get(victim).data?.byteLength??0;this.cache.delete(victim);this.evictions++;
  }
  this.cache.set(t.key,t);this.bytes+=bytes;this.pump();this.wake();
 }
 pump(){
  if(this.closed||this.error||!this.ready||this.inflight)return;
  const tile=this.wanted.find(t=>!this.cache.has(t.key));if(!tile)return;
  const id=++this.serial;this.inflight={id,tile};this.worker.postMessage({type:'tile',id,tile});
 }
 snapshot(){
  if(this.closed||this.error||this.level===null||this.wanted.some(t=>!this.cache.has(t.key)))return null;
  return {generation:this.generation,level:this.level,tiles:this.wanted.map(t=>this.cache.get(t.key))};
 }
 get status(){return {level:this.level,generation:this.generation,bytes:this.bytes,budget:this.budget,requested:this.wanted.length,resident:this.wanted.filter(t=>this.cache.has(t.key)).length,queued:this.wanted.filter(t=>!this.cache.has(t.key)).length-(this.inflight&&this.keys.has(this.inflight.tile.key)?1:0),inflight:!!this.inflight,builds:this.builds,hits:this.hits,evictions:this.evictions,stale:this.stale,empty:this.empty,workerMs:this.workerMs,requests:this.requests,error:this.error}}
 dispose(){if(this.closed)return;this.closed=true;this.worker.terminate();this.cache.clear();this.keys.clear();this.wanted=[];this.bytes=0;this.inflight=null}
}
