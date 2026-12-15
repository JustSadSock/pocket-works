import {resolveAstra} from './resolve.js';

self.onmessage=({data:{id,before,orders,observer,quiet}})=>{
 try{
  const start=performance.now(),profile={clock:()=>performance.now(),livingFormations:'extraction',humanFactor:'defensivePanic',physiology:'reserveRelief',measureHumanTimeline:true,measureMelee:true};
  const result=resolveAstra(before,orders,observer,profile,quiet);
  delete profile.clock;
  self.postMessage({id,result,profile,computeMs:performance.now()-start},[result.trace.data.buffer,...(result.trace.horses?[result.trace.horses.data.buffer]:[])]);
 }catch(error){self.postMessage({id,error:String(error)})}
};
