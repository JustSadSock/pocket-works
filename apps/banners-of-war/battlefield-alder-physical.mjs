// Authored Alder physical contract v2. Visual extents never serve as obstacles.
// The trunk radius is a game-design decision, not recovered botanical data.
import {createAuthoredAlderProvider,ALDER_GEOMETRY_SHA} from './battlefield-authored-alder.mjs';
export const ALDER_COLLISION_MODEL='alder-trunk-wall-v1';
export const ALDER_TERRAIN_SHA='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
export function trunkRadius(crownRadius){
 if(!Number.isFinite(crownRadius)||crownRadius<=0||crownRadius>16)throw Error('Invalid crown radius');
 return Math.round(Math.max(.12,Math.min(.34,crownRadius*.075))*1000)/1000;
}
export function alderPhysicalSnapshot(registry){
 if(registry?.schema!==2||registry.source!=='approved-alder-authored'||registry.seed!=='alder-season-15'||registry.geometrySha256!==ALDER_GEOMETRY_SHA||registry.bounds?.width!==1200||registry.bounds?.height!==900||registry.objects?.length!==5254)throw Error('Unverified authored Alder registry');
 const objects=[],ids=new Set();let trees=0,houses=0,external=0;
 for(const o of registry.objects){
  const {id,kind,x,y}=o,v=o.components?.visual;if(ids.has(id)||![x,y].every(Number.isFinite)||!v)throw Error('Invalid authored object');ids.add(id);
  if(kind==='tree'){
   trees++;const radius=trunkRadius(v.radius);
   if(x+radius<0||y+radius<0||x-radius>1200||y-radius>900){external++;continue}
   objects.push({id,kind,x,y,shape:'circle',radius,authority:'authored-trunk-v1'});
  }else if(kind==='house'){
   houses++;const {length,width,angle}=v;if(![length,width,angle].every(Number.isFinite)||length<=0||width<=0||length>50||width>50)throw Error('Invalid house walls');
   objects.push({id,kind,x,y,shape:'rect',length,width,angle,authority:'authored-wall-v1'});
  }else throw Error('Unsupported authored object');
 }
 if(trees!==5240||houses!==14)throw Error('Authored counts changed');
 return freeze({schema:2,source:'approved-alder-authored',seed:registry.seed,units:'metres',bounds:{width:1200,height:900},geometrySha256:ALDER_GEOMETRY_SHA,terrainSignature:ALDER_TERRAIN_SHA,model:ALDER_COLLISION_MODEL,counts:{trees:trees-external,houses,external},objects});
}
export function createAlderPhysicalProvider(options={}){
 const provider=createAuthoredAlderProvider(options);let cached=null,previous=null;
 return async(state,profile)=>{const r=await provider(state,profile,'normal');if(!r)return null;if(r!==previous){cached=alderPhysicalSnapshot(r);previous=r}return cached};
}
