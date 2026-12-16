import {visibilityMasks} from './cluster-navigation.js';
import {createTerrainPhysics,prepareTerrainIndex,rememberVisibility} from './terrain-physics.js';
import {ATLAS_PROFILE,atlasSnapshot} from '../battlefield-physical.mjs';
import {resolveAstra,resolveParallel} from './resolve.js';
import {E} from '../engine.js';
import {createAlderAdmission,ALDER_ENGINE_PROFILE} from './alder-integration.js';
import {integratedAstraProfile} from './integration-profile.js';
const admit=createAlderAdmission();

let warm=null;
// A prepared worker keeps its private, validated terrain index. Only
// numeric probe arguments cross the thread boundary during each tick.
const lanes=new Set();
function retain(worker,snapshot){
 let lane;
 let pending=null;
 function close(){
  worker.terminate();
  lanes.delete(lane);
  if(pending){clearTimeout(pending.timer);pending.resolve(null);pending=null}
 }
 worker.onerror=e=>{e.preventDefault();close()};
 worker.onmessageerror=close;
 worker.onmessage=({data})=>{
  if(!pending)return;
  if(!(data?.xy instanceof Float64Array)||data.xy.length!==2*pending.count){close();return}
  const routes=[];
  for(let i=0;i<data.xy.length;i+=2)routes.push({x:data.xy[i],y:data.xy[i+1]});
  clearTimeout(pending.timer);pending.resolve({routes,stats:data.stats});pending=null;
 };
 function dispatch(rows){
  if(pending||!lanes.has(lane))return null;
  const batch=new Float64Array(rows.length*9);
  for(let i=0;i<rows.length;i++){
   const row=rows[i],k=i*9;
   for(let j=0;j<7;j++)batch[k+j]=row[j];
   batch[k+7]=row[7]?.x??NaN;batch[k+8]=row[7]?.y??NaN;
  }
  return new Promise(resolve=>{
   pending={resolve,count:rows.length,timer:setTimeout(close,1000)};
   try{worker.postMessage({batch},[batch.buffer])}catch{close()}
  });
 }
 lane={worker,snapshot,dispatch,close};
 lanes.add(lane);
}
function serve(physics){
 self.onmessage=({data:{batch}})=>{
  try{
   const xy=new Float64Array(batch.length/9*2);
   for(let i=0,j=0;i<batch.length;i+=9){
    const goal=Number.isNaN(batch[i+7])?null:{x:batch[i+7],y:batch[i+8]};
    const v=physics.steer(batch[i],batch[i+1],batch[i+2],batch[i+3],batch[i+4],batch[i+5],!!batch[i+6],goal);
    xy[j++]=v.x;xy[j++]=v.y;
   }
   const stats={};
   for(const [k,v] of Object.entries(physics.stats)){
    if(k==='objects'||typeof v!=='number'||!v)continue;
    stats[k]=v;physics.stats[k]=0;
   }
   self.postMessage({xy,stats},[xy.buffer]);
  }catch{self.postMessage(null)}
 };
}
const helpers=new Set();
function stopHelpers(){
 for(const worker of helpers)worker.terminate();
 helpers.clear();
}
// No barrier on the first tick. If a job is unfinished or unavailable,
// the router evaluates those exact same segments on demand.
function prepareVisibility(field,snapshot){
 for(const lane of lanes)lane.close();
 stopHelpers();
 const device=globalThis.navigator;
 if(typeof Worker==='undefined'||!(device?.hardwareConcurrency>=8)||device.deviceMemory<6||
    device.maxTouchPoints>1||snapshot.objects.length<256)return;
 for(const radius of [Math.fround(.47),Math.fround(1.04)]){
  let worker;
  try{
   worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
   helpers.add(worker);
   const finish=()=>{helpers.delete(worker);worker.terminate()};
   worker.onerror=e=>{e.preventDefault();finish()};
   worker.onmessageerror=finish;
   worker.onmessage=({data})=>{
    if(helpers.has(worker)&&data?.count===snapshot.objects.length){
     rememberVisibility(snapshot,radius,data.masks);
     if(data.ready&&lanes.size<2){helpers.delete(worker);retain(worker,snapshot);return}
    }
    finish();
   };
   worker.postMessage({visibilityField:field,radius});
  }catch{if(worker){helpers.delete(worker);worker.terminate()}}
 }
}
function sameTerrain(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;
 if(Array.isArray(a)&&a.length!==b.length)return false;
 if(!Array.isArray(a)&&Object.getPrototypeOf(a)!==Object.prototype&&!ArrayBuffer.isView(a))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameTerrain(a[k],b[k]));
}
self.onmessage=async({data:{id,before,orders,observer,quiet,physicalSnapshot,prepareField,visibilityField,radius}})=>{
 if(visibilityField){
  try{
   const F=E.forState(visibilityField);
   const snapshot=visibilityField.astraEngineProfile===ATLAS_PROFILE?
    atlasSnapshot(visibilityField,F):await admit(visibilityField,F);
   const masks=visibilityMasks(snapshot,prepareTerrainIndex(snapshot),radius);
   // Keep the masks in the helper as well as the owner.
   rememberVisibility(snapshot,radius,{vertices:masks.vertices.slice(),edges:masks.edges.slice()});
   serve(createTerrainPhysics(visibilityField,F,'individualPassage',snapshot));
   self.postMessage({ready:true,count:snapshot.objects.length,masks},[masks.vertices.buffer,masks.edges.buffer]);
  }catch{self.postMessage(null)}
  return;
 }
 if(prepareField){
  try{
   const F=E.forState(prepareField);
   if(prepareField.astraEngineProfile===ATLAS_PROFILE){
    const snapshot=atlasSnapshot(prepareField,F);
    prepareTerrainIndex(snapshot);prepareVisibility(prepareField,snapshot);
    warm=prepareField;
   }else if(prepareField.astraEngineProfile===ALDER_ENGINE_PROFILE){
    const geometry=await admit(prepareField,F);
    if(geometry){prepareTerrainIndex(geometry);prepareVisibility(prepareField,geometry)}
   }
  }catch{warm=null} // Optional preparation never prevents a normal dispatch.
  return;
 }
 try{
  stopHelpers();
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
  const field=authored?profile.physicalSnapshot:profile.reusedTerrain?atlasSnapshot(before,E.forState(before)):null;
  const active=[...lanes].filter(l=>l.snapshot===field);
  const result=active.length
   ?await resolveParallel(active.map(l=>l.dispatch),before,orders,observer,profile,quiet)
   :resolveAstra(before,orders,observer,profile,quiet);
  delete profile.clock;delete profile.physicalSnapshot;
  self.postMessage({id,result,profile,computeMs:performance.now()-start},[result.trace.data.buffer,...(result.trace.horses?[result.trace.horses.data.buffer]:[])]);
 }catch(error){self.postMessage({id,error:String(error)})}
};
