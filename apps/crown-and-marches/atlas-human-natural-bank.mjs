// Cache only immutable, exact-coordinate physical samples. Every read must
// pass the current authorization predicate, including cache hits.
// Never retain permission results or river distances across draws.
export class NaturalSampleBank {
 constructor(limit=48000){if(!Number.isInteger(limit)||limit<1)throw Error('Invalid sample limit');this.limit=limit;this.entries=new Map();this.hits=0;this.misses=0;this.denied=0;this.resets=0;this.evictions=0;}
 scope(map,geography,revision){
  if(this.map!==map||this.geography!==geography||this.revision!==revision){this.entries.clear();this.map=map;this.geography=geography;this.revision=revision;this.resets++;}
 }
 get(x,y,permit,sample){
  if(!permit(x,y)){this.denied++;return null;}
  if(!Number.isFinite(x)||!Number.isFinite(y))return sample(x,y);
  const key=x+':'+y;
  if(this.entries.has(key)){this.hits++;return this.entries.get(key);}
  this.misses++;const value=sample(x,y);
  if(this.entries.size>=this.limit){this.entries.delete(this.entries.keys().next().value);this.evictions++;}
  this.entries.set(key,value);return value;
 }
 report(){return {entries:this.entries.size,limit:this.limit,hits:this.hits,misses:this.misses,denied:this.denied,resets:this.resets,evictions:this.evictions};}
}
// River candidates with no renderable flow contribute nothing to the distance.
// Their permissions therefore need not be read. All actual segments still
// require authorization of BOTH endpoints before any distance is used.
export function riverCandidate(g,i,r){return g.down[i]>=0&&g.flow[i]/(r*r)>=25&&!!g.land[i];}
