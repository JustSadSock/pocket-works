import {prepareRuntimeTiles} from './v72-layered.mjs';
let engine=null,revision=null;const planes=['ground','foliage','buildings'];
self.onmessage=({data})=>{const {id,type}=data??{};try{
 if(!Number.isSafeInteger(id)||typeof data.revision!=='string'||!data.revision)throw Error('Invalid runtime tile job');
 if(type==='init'){const next=prepareRuntimeTiles(data.scene,data.objects,data.visual);engine=next;revision=data.revision;self.postMessage({id,ok:true,revision});return}
 if(type!=='render'||!engine||revision!==data.revision)throw Error('Missing or stale runtime revision');
 const start=performance.now(),r=engine.render(data.key),transfer=[];
 for(const p of planes){const a=r[p];let present=p==='ground';for(let i=3;!present&&i<a.length;i+=4)present=a[i]!==0;if(present)transfer.push(a.buffer);else r[p]=null;}
 self.postMessage({id,ok:true,revision,result:r,ms:performance.now()-start},transfer);
}catch(e){self.postMessage({id,ok:false,revision:data?.revision,error:String(e)})}};
