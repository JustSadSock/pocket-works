import {prepareRuntimeTiles} from './v72-layered.mjs';
import {sceneKey,readTile,saveTile} from './tile-store.mjs';
let namespace,engine=null,revision=null;const planes=['ground','foliage','buildings'];
self.onmessage=async({data})=>{const {id,type}=data??{};try{
 if(!Number.isSafeInteger(id)||typeof data.revision!=='string'||!data.revision)throw Error('Invalid runtime tile job');
 if(type==='init'){const next=prepareRuntimeTiles(data.scene,data.objects,data.visual);namespace=data.persist?sceneKey(['alder',data.revision,data.scene,data.objects,data.visual]):null;engine=next;revision=data.revision;self.postMessage({id,ok:true,revision});return}
 if(type!=='render'||!engine||revision!==data.revision)throw Error('Missing or stale runtime revision');
 const start=performance.now(),prefix=namespace?await namespace:null,key=prefix&&prefix+data.key;
 const stored=key?await readTile(key):null;
 const hit=stored?.key===data.key&&stored.ground instanceof Uint8Array&&stored.width<=520&&stored.height<=520;
 const r=hit?stored:engine.render(data.key),transfer=[];
 for(const p of planes){const a=r[p];if(!a)continue;let present=p==='ground';for(let i=3;!present&&i<a.length;i+=4)present=a[i]!==0;if(present)transfer.push(a.buffer);else r[p]=null;}
 if(key&&!hit)await saveTile(key,r);
 self.postMessage({id,ok:true,revision,hit:!!hit,result:r,ms:performance.now()-start},transfer);
}catch(e){self.postMessage({id,ok:false,revision:data?.revision,error:String(e)})}};
