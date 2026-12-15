import {prepareLayeredTiles} from './v71-layered.mjs';
let engine=null,revision=null;
self.onmessage=({data})=>{const {id,type}=data??{};try{
 if(!Number.isSafeInteger(id)||typeof data.revision!=='string'||!data.revision)throw Error('Invalid layered tile job');
 if(type==='init'){const next=prepareLayeredTiles(data.scene,data.objects,data.visual);engine=next;revision=data.revision;self.postMessage({id,ok:true,revision});return}
 if(type==='reset'){engine=null;revision=null;self.postMessage({id,ok:true,revision:data.revision});return}
 if(type!=='render'||!engine||revision!==data.revision)throw Error('Missing or stale layered revision');
 const start=performance.now(),result=engine.render(data.key);self.postMessage({id,ok:true,revision,ms:performance.now()-start,result},[result.ground.buffer,result.foliage.buffer,result.buildings.buffer]);
}catch(e){self.postMessage({id,ok:false,revision:data?.revision,error:String(e)})}};
