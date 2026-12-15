// Research-only admission for the V75 authored collision contract.
// Admission is attached to the live terrain object and immutable canonical
// snapshot, not to a user-supplied seed, digest string or cloned flag.
import {createAlderPhysicalProvider,ALDER_TERRAIN_SHA} from '../battlefield-alder-physical.mjs';
import {selectsApprovedTerrain,terrainSignature} from '../approved-terrain.js';
const terrainKeys=['channel','height','moisture','canopy','road','roadMask','settlements','fields','ford','river','phase','cell','rows','cols'];
const terrainWitness=t=>JSON.stringify(terrainKeys.map(k=>t[k]),(_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v);
const admissions=new WeakMap();
export const ALDER_ENGINE_PROFILE='astra-vii-alder-v75';
export function createAlderAdmission(options={}){
 const provider=createAlderPhysicalProvider(options);
 const subtle=options.subtle??globalThis.crypto?.subtle;
 return async function prepare(state,F,supplied=null){
  if(!selectsApprovedTerrain(state,F.W,F.H,'normal'))return null;
  const witness=terrainWitness(state.terrain);
  if(await terrainSignature(state.terrain,subtle)!==ALDER_TERRAIN_SHA)return null;
  const canonical=await provider(state,F);
  if(!canonical||terrainWitness(state.terrain)!==witness||!selectsApprovedTerrain(state,F.W,F.H,'normal'))return null;
  // A Worker cannot trust a structured-cloned snapshot solely because its
  // metadata claims the approved digest. Independently decode the asset.
  if(supplied&&JSON.stringify(supplied)!==JSON.stringify(canonical))throw Error('Alder supplied contour mismatch');
  admissions.set(state.terrain,{canonical,witness});
  return canonical;
 };
}
export function assertAdmittedAlder(state,F,snapshot){
 const admission=admissions.get(state.terrain);
 if(!admission||admission.canonical!==snapshot||
    !selectsApprovedTerrain(state,F.W,F.H,'normal')||
    admission.witness!==terrainWitness(state.terrain))throw Error('Alder snapshot not admitted for current battlefield');
}
