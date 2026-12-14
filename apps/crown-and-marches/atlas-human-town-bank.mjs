// Reuse only plans whose actual inputs and entire authorized environment match.
// Bounded per-state store, separate from existing legacy town plans.
export class SemanticTownBank{
 constructor(limit=96){this.limit=limit;this.entries=new Map();this.hits=0;this.misses=0;this.resets=0;this.evictions=0;this.permissionChecks=0;this.permissionMisses=0;}
 scope({map,geography,identity,count,known,fresh,infrastructureFresh=fresh,local=false}){
  if(this.local!==local||this.map!==map||this.geography!==geography||this.identity!==identity||this.count!==count){
   this.entries.clear();this.mask=null;this.map=map;this.geography=geography;this.identity=identity;this.count=count;this.local=local;this.resets++;
  }
  if(local){this.permission=i=>(+!!known(i))|((+!!fresh(i))<<1)|((+!!infrastructureFresh(i))<<2);return;}
  this.permission=null;
  const mask=new Uint8Array(count);for(let i=0;i<count;i++)if(known(i))mask[i]=fresh(i)?3:1;
  if(this.mask&&(!mask.every((v,i)=>v===this.mask[i]))){this.entries.clear();this.resets++;}
  this.mask=mask;
 }
 get(key,build,tracker=null){
  if(this.local&&!tracker)throw Error('Local town permission tracking required');
  const v=this.entries.get(key);
  let valid=!!v&&(!tracker||!!v.dependencies);
  if(valid&&this.local){this.permissionChecks+=v.dependencies.length;valid=!!v.permissions&&v.dependencies.every((i,k)=>this.permission(i)===v.permissions[k]);if(!valid)this.permissionMisses++;}
  if(valid){this.hits++;this.entries.delete(key);this.entries.set(key,v);if(tracker)tracker.replay(v.dependencies);return {plan:v.plan,hit:true};}
  this.misses++;const entry=tracker?tracker.capture(build):{plan:build(),dependencies:null};
  if(this.local)entry.permissions=Uint8Array.from(entry.dependencies,this.permission);
  if(v)this.entries.delete(key);
  if(this.entries.size>=this.limit){this.entries.delete(this.entries.keys().next().value);this.evictions++;}this.entries.set(key,entry);return {plan:entry.plan,hit:false};
 }
 report(){return {hits:this.hits,misses:this.misses,resets:this.resets,evictions:this.evictions,entries:this.entries.size,limit:this.limit,maskBytes:this.mask?.byteLength??0,local:!!this.local,permissionChecks:this.permissionChecks,permissionMisses:this.permissionMisses,dependencyCells:[...this.entries.values()].reduce((n,v)=>n+(v.dependencies?.length??0),0)};}
}
