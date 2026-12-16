// Pure bounded quadtree scheduler. One immutable source/knowledge identity per instance.
import {tilePlan,covers} from './atlas-projected-tiles.mjs';
const finiteRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]<r[2]&&r[1]<r[3];
export class ProjectedHierarchy {
 constructor({domain,baseScale,core=128,gutter=2,levels=3,budget,identity}){
  if(!finiteRect(domain)||!Number.isFinite(baseScale)||baseScale<=0||![128,256,512].includes(core)||!Number.isInteger(gutter)||gutter<1||!Number.isInteger(levels)||levels<1||levels>4||!Number.isFinite(budget)||typeof identity!=='string'||!identity)throw Error('Invalid hierarchy');
  Object.assign(this,{domain:domain.slice(),baseScale,core,gutter,levels,budget,identity});
  const side=core+2*gutter;this.slotBytes=side*side*4;this.depthBytes=levels*side*side*2;this.maxSlots=Math.floor((budget-this.depthBytes)/this.slotBytes);
  this.resident=new Map();this.pending=null;this.clock=0;this.evictions=0;this.peakBytes=this.depthBytes;this.root=this.tiles(domain,0);this.rootKeys=new Set(this.root.map(t=>t.id));
  if(this.maxSlots<this.root.length)throw Error('Budget cannot cover base domain');
 }
 scale(level){return this.baseScale*2**level;}
 tiles(rect,level){if(!Number.isInteger(level)||level<0||level>=this.levels)throw Error('Invalid level');return tilePlan(rect,this.scale(level),this.core).map(t=>({...t,level,id:level+'/'+t.key}));}
 assertIdentity(identity){if(identity!==this.identity)throw Error('Projected hierarchy identity mismatch');}
 bytes(){return this.depthBytes+this.slotBytes*(this.resident.size+(this.pending?1:0));}
 target(scale){if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid scale');return Math.min(this.levels-1,Math.max(0,Math.ceil(Math.log2(scale/this.baseScale)-1e-10)));}
 prime(t){if(!this.rootKeys.has(t.id)||this.pending||this.resident.has(t.id)||this.resident.size>=this.maxSlots)throw Error('Invalid root admission');this.resident.set(t.id,{tile:t,used:++this.clock});this.peakBytes=Math.max(this.peakBytes,this.bytes());}
 ready(){return this.root.every(t=>this.resident.has(t.id));}
 plan(rect,scale,identity){
  this.assertIdentity(identity);if(!finiteRect(rect)||!covers(this.domain,rect))throw Error('View outside primed domain');if(!this.ready())throw Error('Base coverage not ready');
  const target=this.target(scale),layers=[],missing=[],protect=new Set(this.rootKeys),cx=(rect[0]+rect[2])/2,cy=(rect[1]+rect[3])/2;
  for(let level=0;level<=target;level++){
   const ready=[];for(const t of this.tiles(rect,level)){
    const r=this.resident.get(t.id);if(r){ready.push(t);protect.add(t.id);r.used=++this.clock;}
    else if(level>0&&this.pending?.id!==t.id)missing.push(t);
   }layers.push(ready);
  }
  const dist=t=>Math.hypot((t.rect[0]+t.rect[2])/2-cx,(t.rect[1]+t.rect[3])/2-cy);
  missing.sort((a,b)=>a.level-b.level||dist(a)-dist(b)||a.id.localeCompare(b.id));
  // Root coverage is always drawn first. Refinement overlays only ready tiles.
  const goal=this.tiles(rect,target),refined=goal.filter(t=>this.resident.has(t.id)).length;
  return {target,layers,missing,protect,refined,total:goal.length};
 }
 reserve(plan){
  if(this.pending||!plan.missing.length)return null;const tile=plan.missing[0];if(this.resident.has(tile.id)||this.rootKeys.has(tile.id))throw Error('Invalid refinement request');
  let evict=null;if(this.resident.size>=this.maxSlots){const choices=[...this.resident.values()].filter(x=>!plan.protect.has(x.tile.id)).sort((a,b)=>a.used-b.used||a.tile.id.localeCompare(b.tile.id));if(!choices.length)return null;evict=choices[0].tile;this.resident.delete(evict.id);this.evictions++;}
  this.pending=tile;this.peakBytes=Math.max(this.peakBytes,this.bytes());return {tile,evict};
 }
 complete(tile,identity){this.assertIdentity(identity);if(this.pending?.id!==tile.id)throw Error('Unexpected tile completion');this.pending=null;this.resident.set(tile.id,{tile,used:++this.clock});}
 abort(tile){if(this.pending?.id!==tile.id)throw Error('Unexpected tile cancellation');this.pending=null;}
 report(){return {identity:this.identity,baseReady:this.ready(),resident:this.resident.size,pending:this.pending?.id??null,bytes:this.bytes(),peakBytes:this.peakBytes,budget:this.budget,maxSlots:this.maxSlots,rootTiles:this.root.length,evictions:this.evictions};}
}
