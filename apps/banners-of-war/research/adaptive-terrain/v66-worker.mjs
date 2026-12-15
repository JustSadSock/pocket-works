import {noiseBatch} from './v66-noise.mjs';
self.onmessage=({data})=>{const {id,request}=data??{};try{if(!Number.isSafeInteger(id))throw Error('Invalid job id');const started=performance.now(),result=noiseBatch(request);self.postMessage({id,ok:true,ms:performance.now()-started,result},result.fields.map(f=>f.values.buffer))}catch(e){self.postMessage({id,ok:false,error:String(e)})}};
