import {prepareMaterial} from './v68-material.mjs';
let material=null,revision=null;
self.onmessage=({data})=>{
 const {id,type}=data??{};
 try{
  if(!Number.isSafeInteger(id)||typeof data.revision!=='string'||!data.revision)throw Error('Invalid material job');
  if(type==='init'){const next=prepareMaterial(data.scene);material=next;revision=data.revision;self.postMessage({id,ok:true,revision});return}
  if(type==='reset'){material=null;revision=null;self.postMessage({id,ok:true,revision:data.revision});return}
  if(type!=='render'||!material||revision!==data.revision)throw Error('Missing or stale material revision');
  const t=performance.now(),result=material.render(data.grid);self.postMessage({id,ok:true,revision,ms:performance.now()-t,result},[result.rgb.buffer]);
 }catch(e){self.postMessage({id,ok:false,revision:data?.revision,error:String(e)})}
};
