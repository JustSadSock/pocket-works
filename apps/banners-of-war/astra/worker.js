import {resolveAstra} from './resolve.js';
import {E} from '../engine.js';
import {createAlderAdmission} from './alder-integration.js';
import {integratedAstraProfile} from './integration-profile.js';
const admit=createAlderAdmission();

self.onmessage=async({data:{id,before,orders,observer,quiet,physicalSnapshot}})=>{
 try{
  const start=performance.now();
  let profile={clock:()=>performance.now()};
  // Explicit research dispatch only; ordinary game rounds and replays
  // continue through the unchanged profile until release qualification.
  if(physicalSnapshot!==undefined){
   const canonical=await admit(before,E.forState(before),physicalSnapshot);
   if(!canonical||physicalSnapshot?.schema!==2)throw Error('Unapproved authored battlefield');
   profile={...integratedAstraProfile(canonical),clock:profile.clock};
  }
  const result=resolveAstra(before,orders,observer,profile,quiet);
  delete profile.clock;delete profile.physicalSnapshot;
  self.postMessage({id,result,profile,computeMs:performance.now()-start},[result.trace.data.buffer,...(result.trace.horses?[result.trace.horses.data.buffer]:[])]);
 }catch(error){self.postMessage({id,error:String(error)})}
};
