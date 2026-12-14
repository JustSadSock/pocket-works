// Reuse only plans whose actual inputs and entire authorized environment match.
// Bounded per-state store, separate from existing legacy town plans.
export class SemanticTownBank{
 constructor(limit=96){this.limit=limit;this.entries=new Map();this.hits=0;this.misses=0;this.resets=0;this.evictions=0;}
 scope({map,geography,identity,count,known,fresh}){
  const mask=new Uint8Array(count);for(let i=0;i<count;i++)if(known(i))mask[i]=fresh(i)?3:1;
  if(this.map!==map||this.geography!==geography||this.identity!==identity||this.mask?.length!==count||!mask.every((v,i)=>v===this.mask[i])){
   this.entries.clear();this.map=map;this.geography=geography;this.identity=identity;this.mask=mask;this.resets++;
  }
 }
 get(key,build,tracker=null){
  const v=this.entries.get(key);
  if(v&&(!tracker||v.dependencies)){this.hits++;this.entries.delete(key);this.entries.set(key,v);if(tracker)tracker.replay(v.dependencies);return {plan:v.plan,hit:true};}
  this.misses++;const entry=tracker?tracker.capture(build):{plan:build(),dependencies:null};
  if(v)this.entries.delete(key);
  if(this.entries.size>=this.limit){this.entries.delete(this.entries.keys().next().value);this.evictions++;}this.entries.set(key,entry);return {plan:entry.plan,hit:false};
 }
 report(){return {hits:this.hits,misses:this.misses,resets:this.resets,evictions:this.evictions,entries:this.entries.size,limit:this.limit,maskBytes:this.mask?.byteLength??0};}
}
