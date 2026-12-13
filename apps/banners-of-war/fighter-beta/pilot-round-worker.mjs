import {E} from '../engine.js';
import {runPilotRound} from './pilot-round.mjs';
self.onmessage=async({data:{id,packet,optIn,booleanSpatial,enableContinuation,continuation,approvedArt}})=>{
 try{
  const timings=await fetch(new URL('./worker-assets/fighter-times.json',import.meta.url)).then(r=>{
   if(!r.ok)throw Error('Pilot animation metadata unavailable');
   return r.json();
  });
  const start=performance.now();
  const round=runPilotRound(packet,E,timings,{optIn,booleanSpatial,enableContinuation,continuation,approvedArt});
  self.postMessage({id,round,computeMs:performance.now()-start});
 }catch(error){self.postMessage({id,error:String(error)});}
};
