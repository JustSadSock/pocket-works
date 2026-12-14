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
