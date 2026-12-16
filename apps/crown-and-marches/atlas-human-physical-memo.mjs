// Exact-coordinate memo of physical queries, separate from per-draw rounded caches.
// Scope includes the complete authorized eligibility mask. No cached sample
// may cross a chart/faction/freshness/geography change.
export class HumanPhysicalMemo{
 constructor(limit=48000){if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid memo limit');this.limit=limit;this.entries=new Map();this.mask=null;this.identity=null;this.geography=null;this.hits=0;this.misses=0;this.resets=0;}
 scope({geography,identity,count,known,fresh}){
  if(!geography||!Number.isSafeInteger(count)||count<1||typeof known!=='function'||typeof fresh!=='function')throw Error('Invalid physical memo scope');
  const mask=new Uint8Array(count);for(let i=0;i<count;i++)if(known(i))mask[i]=fresh(i)?3:1;
  const same=this.geography===geography&&this.identity===identity&&this.mask?.length===count&&mask.every((v,i)=>v===this.mask[i]);
  if(!same){this.entries.clear();this.resets++;this.geography=geography;this.identity=identity;this.mask=mask;}
  return {known:i=>(this.mask[i]&1)!==0,fresh:i=>(this.mask[i]&2)!==0};
 }
 get(kind,x,y,compute){
  if(!this.mask||!Number.isFinite(x)||!Number.isFinite(y))return compute();
  const key=kind+':'+x+':'+y;
  if(this.entries.has(key)){this.hits++;return this.entries.get(key);}
  this.misses++;const value=compute();
  if(this.entries.size>=this.limit)this.entries.delete(this.entries.keys().next().value);
  this.entries.set(key,value);return value;
 }
 report(){return {entries:this.entries.size,limit:this.limit,maskBytes:this.mask?.byteLength??0,hits:this.hits,misses:this.misses,resets:this.resets};}
}
