// Canonical aligned source batches. Group bounds depend only on grid/style,
 // never on the requested subset, visit order, or cache state.
import {tileFootprint,covers} from './atlas-projected-tiles.mjs';
export function canonicalFineBatches(tiles,{world,scale,core=256,tilt,datum=0,range,gutter=2,halo=2,detail=8,groupSize=2,maxSamples=180000}){
 if(![1,2].includes(groupSize)||!(scale>0)||!Number.isInteger(halo)||halo<0||![4,8].includes(detail)||!Number.isSafeInteger(maxSamples)||maxSamples<1)throw Error('Invalid fine batching options');
 const span=core/scale,groups=new Map();
 const footprint=t=>tileFootprint(t,scale,gutter,tilt,datum,range,world);
 function source(x,y,size){
  const f=footprint({rect:[x*span,y*span,(x+size)*span,(y+size)*span]});
  const bounds=[Math.max(world[0],Math.floor(f[0])-halo),Math.max(world[1],Math.floor(f[1])-halo),Math.min(world[2],Math.ceil(f[2])+halo),Math.min(world[3],Math.ceil(f[3])+halo)];
  return {bounds,samples:((bounds[2]-bounds[0])*detail+1)*((bounds[3]-bounds[1])*detail+1)};
 }
 for(const t of tiles){
  if(!Number.isInteger(t.x)||!Number.isInteger(t.y)||t.key!==t.x+':'+t.y||!t.rect.every((v,i)=>Math.abs(v-[t.x*span,t.y*span,(t.x+1)*span,(t.y+1)*span][i])<1e-7))throw Error('Noncanonical tile');
  const f=footprint(t);if(f[0]>=f[2]||f[1]>=f[3])throw Error('Empty source tile');
  let size=groupSize,x=Math.floor(t.x/size)*size,y=Math.floor(t.y/size)*size,src=source(x,y,size);
  if(src.samples>maxSamples&&size===2){size=1;x=t.x;y=t.y;src=source(x,y,size);}
  if(src.samples>maxSamples||!covers(src.bounds,f))throw Error('Canonical source exceeds cap');
  const key=size+'/'+x+':'+y;let g=groups.get(key);
  if(!g){g={key,size,...src,tiles:[]};groups.set(key,g);}
  if(g.tiles.some(a=>a.key===t.key))throw Error('Duplicate source tile');g.tiles.push(t);
 }
 return [...groups.values()];
}
