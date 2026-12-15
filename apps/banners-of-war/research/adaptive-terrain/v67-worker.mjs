import {prepareGeometry} from './v67-geometry.mjs';
let geometry=null,epoch=null;
self.onmessage=({data})=>{
 const {id,type,revision}=data??{};
 try{
  if(!Number.isSafeInteger(id)||typeof revision!=='string'||!revision)throw Error('Invalid geometry job');
  if(type==='init'){const next=prepareGeometry(data.scene);geometry=next;epoch=revision;self.postMessage({id,ok:true,revision});return}
  if(type==='reset'){geometry=null;epoch=null;self.postMessage({id,ok:true,revision});return}
  if(type!=='render'||!geometry||epoch!==revision)throw Error('Missing or stale geometry revision');
  const start=performance.now(),result=geometry.render(data.grid);
  self.postMessage({id,ok:true,revision,result,ms:performance.now()-start},Object.values(result.fields).map(a=>a.buffer));
 }catch(e){self.postMessage({id,ok:false,revision,error:String(e)})}
};
