// Immutable broad-phase snapshot contract for Astra. Only existing authoritative
// croft footprints enter the physical channel; art-only trees/houses do not.
import {ObjectIndex,object} from './battlefield-components.mjs';
export function physicalSnapshot(registry){
 if(registry.schema!==2)throw Error('Expected component registry v2');
 const rows=registry.objects.filter(o=>o.components.physical?.authority==='existing-croft').map(o=>{
  const p=o.components.physical;
  return {id:o.id,kind:o.kind,x:o.x,y:o.y,shape:p.shape,length:p.length,width:p.width,angle:p.angle,authority:p.authority};
 });
 return {schema:1,source:registry.source,seed:registry.seed??null,units:'metres',bounds:registry.bounds??null,objects:rows};
}
function segmentRect(a,b,o,padding){
 const c=Math.cos(o.angle),s=Math.sin(o.angle);
 const local=p=>[(p.x-o.x)*c+(p.y-o.y)*s,-(p.x-o.x)*s+(p.y-o.y)*c];
 const u=local(a),v=local(b),half=[o.length/2+padding,o.width/2+padding];
 let lo=0,hi=1;
 for(let i=0;i<2;i++){
  const delta=v[i]-u[i];
  if(Math.abs(delta)<1e-12){if(Math.abs(u[i])>half[i])return null;continue}
  let x=(-half[i]-u[i])/delta,y=(half[i]-u[i])/delta;if(x>y)[x,y]=[y,x];
  lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return null;
 }
 return lo;
}
export function createPhysicalQuery(snapshot){
 if(snapshot.schema!==1||snapshot.units!=='metres')throw Error('Unsupported physical snapshot');
 const byId=new Map(snapshot.objects.map(o=>[o.id,o]));
 const index=new ObjectIndex(snapshot.objects.map(o=>{
  if(o.shape!=='rect'||o.authority!=='existing-croft')throw Error('Unqualified contour');
  return object(o.id,o.kind,o.x,o.y,{physical:{shape:'rect',length:o.length,width:o.width,angle:o.angle}});
 }));
 return {segment(a,b,padding=0){
  if(![a.x,a.y,b.x,b.y,padding].every(Number.isFinite)||padding<0)throw Error('Invalid segment');
  // Padding is an oriented-box expansion, not an exact disk sweep.
  const pad=padding*Math.SQRT2;
  const candidates=index.query([Math.min(a.x,b.x)-pad,Math.min(a.y,b.y)-pad,Math.max(a.x,b.x)+pad,Math.max(a.y,b.y)+pad],'physical');
  const hits=[];for(const c of candidates){const o=byId.get(c.id),t=segmentRect(a,b,o,padding);if(t!==null)hits.push({id:o.id,t})}
  return hits.sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id));
 }};
}
