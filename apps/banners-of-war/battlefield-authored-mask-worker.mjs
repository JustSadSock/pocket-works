import {renderMaskTile} from './battlefield-authored-mask-tiles.mjs';
let registry=null;
self.onmessage=e=>{
 const m=e.data;
 try{
  if(m.type==='init'){
   if(m.registry.source!=='approved-alder-authored')throw Error('Wrong geometry source');
   registry=m.registry;self.postMessage({type:'ready'});return;
  }
  if(m.type!=='tile'||!registry)throw Error('Worker not initialized');
  const t=performance.now(),tile=renderMaskTile(registry,m.tile);
  self.postMessage({type:'tile',id:m.id,tile,ms:performance.now()-t},tile.data?[tile.data.buffer]:[]);
 }catch(e){self.postMessage({type:'error',id:m.id,message:String(e?.message??e)})}
};
