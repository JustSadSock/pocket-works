// Reuse only plans whose actual inputs and entire authorized environment match.
// Bounded per-state store, separate from existing legacy town plans.
export class SemanticTownBank{
 constructor(limit=96){this.limit=limit;this.entries=new Map();this.hits=0;this.misses=0;this.resets=0;this.evictions=0;this.permissionChecks=0;this.permissionMisses=0;this.permissionMissFlags=[0,0,0];this.predicateChecks=0;}
 scope({map,geography,identity,count,known,fresh,infrastructureFresh=fresh,local=false}){
  if(this.local!==local||this.map!==map||this.geography!==geography||this.identity!==identity||this.count!==count){
   this.entries.clear();this.mask=null;this.map=map;this.geography=geography;this.identity=identity;this.count=count;this.local=local;this.resets++;
  }
  if(local){this.permission=(i,flags)=>{let value=0;if(flags&1){this.predicateChecks++;if(known(i))value|=1;}if(flags&2){this.predicateChecks++;if(fresh(i))value|=2;}if(flags&4){this.predicateChecks++;if(infrastructureFresh(i))value|=4;}return value;};return;}
  this.permission=null;
  const mask=new Uint8Array(count);for(let i=0;i<count;i++)if(known(i))mask[i]=fresh(i)?3:1;
  if(this.mask&&(!mask.every((v,i)=>v===this.mask[i]))){this.entries.clear();this.resets++;}
  this.mask=mask;
 }
 get(key,build,tracker=null){
  if(this.local&&!tracker)throw Error('Local town permission tracking required');
  const v=this.entries.get(key);
  let valid=!!v&&(!tracker||!!v.dependencies);
  if(valid&&this.local){valid=!!v.permissions&&!!v.readFlags;if(valid)for(let k=0;k<v.dependencies.length;k++){this.permissionChecks++;const diff=this.permission(v.dependencies[k],v.readFlags[k])^v.permissions[k];if(diff){valid=false;for(let j=0;j<3;j++)if(diff&(1<<j))this.permissionMissFlags[j]++;break;}}if(!valid)this.permissionMisses++;}
  if(valid){this.hits++;this.entries.delete(key);this.entries.set(key,v);if(tracker)tracker.replay(v.dependencies,v.readFlags);return {plan:v.plan,hit:true};}
  this.misses++;const entry=tracker?tracker.capture(build):{plan:build(),dependencies:null};
  if(this.local){if(!entry.readFlags||entry.readFlags.some(v=>!v))throw Error('Incomplete town permission trace');entry.permissions=Uint8Array.from(entry.dependencies,(i,k)=>this.permission(i,entry.readFlags[k]));}
  if(v)this.entries.delete(key);
  if(this.entries.size>=this.limit){this.entries.delete(this.entries.keys().next().value);this.evictions++;}this.entries.set(key,entry);return {plan:entry.plan,hit:false};
 }
 report(){return {hits:this.hits,misses:this.misses,resets:this.resets,evictions:this.evictions,entries:this.entries.size,limit:this.limit,maskBytes:this.mask?.byteLength??0,local:!!this.local,permissionChecks:this.permissionChecks,permissionMisses:this.permissionMisses,permissionMissFlags:[...this.permissionMissFlags],predicateChecks:this.predicateChecks,dependencyCells:[...this.entries.values()].reduce((n,v)=>n+(v.dependencies?.length??0),0)};}
}
