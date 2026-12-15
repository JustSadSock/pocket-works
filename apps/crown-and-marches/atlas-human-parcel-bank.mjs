// Independent immutable world-space field and ground plans. Bounded by entries.
import {SemanticTownBank} from './atlas-human-town-bank.mjs';
export class ParcelBank {
 constructor(limit=512){this.bank=new SemanticTownBank(limit);this.ids=new WeakMap();this.next=1;}
 scope(options){this.bank.scope({...options,local:true});}
 occupancy(towns){return towns.map(t=>{if(!this.ids.has(t))this.ids.set(t,this.next++);return this.ids.get(t);});}
 get({part,candidate,cell,dev,resource,adjacent,occupancy},build,tracker){
  if(!['fields','ground'].includes(part))throw Error('Invalid parcel part');
  const key=JSON.stringify([part,candidate,cell,part==='fields'?dev:null,resource,adjacent,occupancy]);
  return this.bank.get(key,build,tracker);
 }
 report(){return this.bank.report();}
}

// Both parcel planners ask only about the four immediate neighbors.
// Capture their complete effective input before opening the plan trace. The
// outer raster tracker still observes all authorization checks. Geometry
// entries need the resolved booleans, not the redundant raw predicate reads.
export function resolvedParcelAdjacency(x,y,adjacent){
 const flags=[adjacent(x+1,y),adjacent(x-1,y),adjacent(x,y+1),adjacent(x,y-1)].map(Boolean);
 const read=(X,Y)=>{
  if(X===x+1&&Y===y)return flags[0];
  if(X===x-1&&Y===y)return flags[1];
  if(X===x&&Y===y+1)return flags[2];
  if(X===x&&Y===y-1)return flags[3];
  throw Error('Unexpected parcel adjacency dependency');
 };
 return {flags,read};
}
