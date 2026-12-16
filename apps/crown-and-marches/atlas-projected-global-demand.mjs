// Global demand planning: root coverage is immutable; fine tiles use a bounded LRU.
// No source or texture from a different knowledge scope may enter this inventory.
import {tilePlan,tileFootprint,covers} from './atlas-projected-tiles.mjs';
export function planFineRegion({rect,scale,core=256,gutter=2,tilt,datum=0,range,world,detail=8,halo=2,maxSamples=500000}){
 if(!Number.isFinite(scale)||scale<=0||![128,256].includes(core)||!Number.isInteger(halo)||halo<0||![4,8].includes(detail))throw Error('Invalid fine region');
 const tiles=tilePlan(rect,scale,core).filter(t=>{const b=tileFootprint(t,scale,gutter,tilt,datum,range,world);return b[0]<b[2]&&b[1]<b[3];});
 if(!tiles.length)return {tiles,bounds:null,samples:0};
 const footprints=tiles.map(t=>tileFootprint(t,scale,gutter,tilt,datum,range,world));
 const bounds=[Math.max(world[0],Math.floor(Math.min(...footprints.map(b=>b[0])))-halo),Math.max(world[1],Math.floor(Math.min(...footprints.map(b=>b[1])))-halo),Math.min(world[2],Math.ceil(Math.max(...footprints.map(b=>b[2])))+halo),Math.min(world[3],Math.ceil(Math.max(...footprints.map(b=>b[3])))+halo)];
 const samples=((bounds[2]-bounds[0])*detail+1)*((bounds[3]-bounds[1])*detail+1);
 if(samples>maxSamples||!footprints.every(b=>covers(bounds,b)))throw Error('Fine regional source exceeds cap');
 return {tiles,bounds,samples};
}
export class ScopedFineInventory{
 constructor({identity,maxSlots}){
  if(typeof identity!=='string'||!identity||!Number.isSafeInteger(maxSlots)||maxSlots<1)throw Error('Invalid scoped inventory');
  this.identity=identity;this.maxSlots=maxSlots;this.tiles=new Map();this.clock=0;this.evictions=0;this.hits=0;this.misses=0;
 }
 check(identity){if(identity!==this.identity)throw Error('Fine inventory scope mismatch');}
 plan(tiles,identity){
  this.check(identity);const requested=new Set(tiles.map(t=>t.key));if(requested.size!==tiles.length||tiles.length>this.maxSlots)throw Error('Fine view exceeds capacity');
  const missing=tiles.filter(t=>!this.tiles.has(t.key)),resident=tiles.filter(t=>this.tiles.has(t.key)),needed=Math.max(0,this.tiles.size+missing.length-this.maxSlots),evict=[...this.tiles.values()].filter(e=>!requested.has(e.tile.key)).sort((a,b)=>a.used-b.used).slice(0,needed).map(e=>e.tile);
  if(evict.length!==needed)throw Error('Cannot reserve fine view');
  return {missing,resident,evict};
 }
 remove(tile,identity){this.check(identity);if(!this.tiles.delete(tile.key))throw Error('Fine eviction diverged');this.evictions++;}
 commit(tile,identity){this.check(identity);if(this.tiles.has(tile.key)||this.tiles.size>=this.maxSlots)throw Error('Fine admission diverged');this.tiles.set(tile.key,{tile,used:++this.clock});this.misses++;}
 touch(tile,identity){this.check(identity);const e=this.tiles.get(tile.key);if(!e)throw Error('Fine tile not admitted');e.used=++this.clock;this.hits++;}
 report(){return {resident:this.tiles.size,maxSlots:this.maxSlots,evictions:this.evictions,hits:this.hits,misses:this.misses};}
}
