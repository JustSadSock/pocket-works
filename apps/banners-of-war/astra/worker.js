import {prepareTerrainIndex} from './terrain-physics.js';
import {ATLAS_PROFILE,atlasSnapshot} from '../battlefield-physical.mjs';
import {resolveAstra} from './resolve.js';
import {E} from '../engine.js';
import {createAlderAdmission,ALDER_ENGINE_PROFILE} from './alder-integration.js';
import {integratedAstraProfile} from './integration-profile.js';
const admit=createAlderAdmission();

let warm=null;
function sameTerrain(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;
 if(Array.isArray(a)&&a.length!==b.length)return false;
 if(!Array.isArray(a)&&Object.getPrototypeOf(a)!==Object.prototype&&!ArrayBuffer.isView(a))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameTerrain(a[k],b[k]));
}
self.onmessage=async({data:{id,before,orders,observer,quiet,physicalSnapshot,prepareField}})=>{
 if(prepareField){
  try{
   const F=E.forState(prepareField);
   if(prepareField.astraEngineProfile===ATLAS_PROFILE){
    prepareTerrainIndex(atlasSnapshot(prepareField,F));
    warm=prepareField;
   }else if(prepareField.astraEngineProfile===ALDER_ENGINE_PROFILE){
    const geometry=await admit(prepareField,F);
    if(geometry)prepareTerrainIndex(geometry);
   }
  }catch{warm=null} // Optional preparation never prevents a normal dispatch.
  return;
 }
 try{
  const start=performance.now();
  let profile={clock:()=>performance.now()};
  if(warm&&before.astraEngineProfile===ATLAS_PROFILE&&before.seed===warm.seed&&
     sameTerrain(warm.bounds,before.bounds)&&sameTerrain(warm.terrain,before.terrain)){
   before.terrain=warm.terrain;
   profile.reusedTerrain=true;
  }
  const authored=before.astraEngineProfile===ALDER_ENGINE_PROFILE;
  if(before.astraEngineProfile!==undefined&&before.astraEngineProfile!==ATLAS_PROFILE&&!authored)throw Error('Unknown Astra engine profile');
  if(authored!==(physicalSnapshot!==undefined))throw Error('Astra battle profile and physical snapshot disagree');
  if(authored){
   const canonical=await admit(before,E.forState(before),physicalSnapshot);
   if(!canonical||physicalSnapshot?.schema!==2)throw Error('Unapproved authored battlefield');
   profile={...integratedAstraProfile(canonical),clock:profile.clock};
  }
  const result=resolveAstra(before,orders,observer,profile,quiet);
  delete profile.clock;delete profile.physicalSnapshot;
  self.postMessage({id,result,profile,computeMs:performance.now()-start},[result.trace.data.buffer,...(result.trace.horses?[result.trace.horses.data.buffer]:[])]);
 }catch(error){self.postMessage({id,error:String(error)})}
};
