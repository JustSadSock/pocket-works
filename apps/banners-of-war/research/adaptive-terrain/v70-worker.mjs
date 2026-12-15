import {prepareGround} from './v70-ground.mjs';
let engine=null,revision=null;
self.onmessage=({data})=>{const {id,type}=data??{};try{
 if(!Number.isSafeInteger(id)||typeof data.revision!=='string'||!data.revision)throw Error('Invalid ground job');
 if(type==='init'){const next=prepareGround(data.scene,data.objects);engine=next;revision=data.revision;self.postMessage({id,ok:true,revision});return}
 if(type==='reset'){engine=null;revision=null;self.postMessage({id,ok:true,revision:data.revision});return}
 if(type!=='render'||!engine||revision!==data.revision)throw Error('Missing or stale ground revision');
 const t=performance.now(),result=engine.render(data.grid);self.postMessage({id,ok:true,revision,ms:performance.now()-t,result},[result.rgb.buffer]);
}catch(e){self.postMessage({id,ok:false,revision:data?.revision,error:String(e)})}};
