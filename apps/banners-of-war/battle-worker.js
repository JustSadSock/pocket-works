import {E} from './engine.js';
self.onmessage=({data})=>{const {id,before,orders,observer,quiet}=data;try{let t=performance.now(),profile={clock:()=>performance.now()},result=E.resolve(before,orders,observer,profile,quiet);delete profile.clock;self.postMessage({id,result,computeMs:performance.now()-t,profile})}catch(error){self.postMessage({id,error:String(error)})}};
