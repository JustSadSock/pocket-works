// Recovered authored geometry. No collision or occlusion authority is inferred.
// Bind to the exact approved terrain signature, not merely to a map name.
import {selectsApprovedTerrain,terrainSignature} from './approved-terrain.js';
const ROOT=new URL('./assets/alder-object-registry-v1/',import.meta.url);
const TERRAIN='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b';
export const ALDER_GEOMETRY_SHA='e1ac2d25fe368f68e2675e427b9bb5e2f625b247bbfd92185cfcdba92fe4f9d8';
const FILES=Object.freeze(Array.from({length:6},(_,i)=>'layout-'+i*1000+'.json'));
const COUNTS=Object.freeze({woods:5221,rural:19,houses:14,edgeCenters:16});
const frozen=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))frozen(v);Object.freeze(o)}return o};
async function json(url){const r=await fetch(url);if(!r.ok)throw Error('Alder registry asset unavailable');return r.json()}
const validCenter=(x,y)=>[x,y].every(Number.isFinite)&&x>=-5&&x<=1205&&y>=-5&&y<=905;
export async function decodeAuthoredAlder(manifest,rows,subtle=globalThis.crypto?.subtle){
 if(!subtle||manifest.schema!==1||manifest.seed!=='alder-season-15'||manifest.bounds?.width!==1200||manifest.bounds?.height!==900||manifest.packedGeometrySha256!==ALDER_GEOMETRY_SHA||JSON.stringify(manifest.files)!==JSON.stringify(FILES)||Object.keys(COUNTS).some(k=>manifest.counts?.[k]!==COUNTS[k])||rows.length!==5254)throw Error('Invalid approved layout manifest');
 const bytes=new Uint8Array(5240*37+14*47),v=new DataView(bytes.buffer),objects=[];let off=0,edge=0;
 for(const [i,row] of rows.entries()){
  if(!Array.isArray(row)||row.length!==6)throw Error('Invalid authored row');
  const [x,y,a,b,c,d]=row;
  if(!validCenter(x,y)||!Number.isFinite(a)||a<=0||!Number.isFinite(b)||!Number.isFinite(c))throw Error('Invalid authored geometry');
  if(x<0||x>1200||y<0||y>900)edge++;
  for(const n of [x,y,a,b]){v.setFloat64(off,n,true);off+=8}
  if(i<5240){
   if(b<0||b>1||!Number.isInteger(c)||c<0||c>4294967295||!['A','B','C'].includes(d))throw Error('Invalid tree');
   v.setUint32(off,c,true);off+=4;bytes[off++]=d.charCodeAt(0);
   const source=i<5221?'woods':'rural',index=i<5221?i:i-5221;
   objects.push({id:'alder:'+source+':'+index,kind:'tree',x,y,components:{visual:{asset:'alder-authored-crown',radius:a,grade:b,salt:c,variant:d},provenance:{source,sourceIndex:index}}});
  }else{
   if(b<=0||typeof d!=='string'||!/^#[0-9a-f]{6}$/i.test(d))throw Error('Invalid house');
   v.setFloat64(off,c,true);off+=8;for(const char of d)bytes[off++]=char.charCodeAt(0);
   objects.push({id:'alder:house:'+(i-5240),kind:'house',x,y,components:{visual:{asset:'alder-authored-house',length:a,width:b,angle:c,color:d},provenance:{source:'homes',sourceIndex:i-5240}}});
  }
 }
 if(off!==bytes.length||edge!==COUNTS.edgeCenters)throw Error('Layout extent mismatch');
 const hash=Array.from(new Uint8Array(await subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 if(hash!==ALDER_GEOMETRY_SHA)throw Error('Approved geometry digest mismatch');
 return frozen({schema:2,source:'approved-alder-authored',seed:manifest.seed,bounds:{width:1200,height:900},counts:{...COUNTS},objects,qualification:{visual:'authored-geometry',collision:false,occlusion:false},geometrySha256:hash});
}
export function createAuthoredAlderProvider({load=json,subtle=globalThis.crypto?.subtle}={}){
 let promise=null;const verified=new WeakMap();
 return async(state,profile,mode='normal')=>{
  if(!selectsApprovedTerrain(state,profile.W,profile.H,mode)||!subtle)return null;
  let check=verified.get(state.terrain);if(!check){check=terrainSignature(state.terrain,subtle);verified.set(state.terrain,check)}
  if(await check!==TERRAIN)return null;
  if(!promise)promise=(async()=>{const m=await load(new URL('manifest.json',ROOT));const rows=(await Promise.all(FILES.map(f=>load(new URL(f,ROOT))))).flat();return decodeAuthoredAlder(m,rows,subtle)})().catch(e=>{promise=null;throw e});
  return promise;
 };
}
