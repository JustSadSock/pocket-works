// Generated assets are bound to the exact approved scene, not merely the name.
import {planeMask} from './v74-presence.mjs';
export const SIGNATURE='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b';
export const SEED='alder-season-15';
const planes=['ground','foliage','buildings'],close=b=>{for(const p of planes)b?.[p]?.close?.()};
const dataFiles=[['v70-authored-fixture.txt','bdfcdff7fed6b6b289a71c448b1ff4d867bd099826446bf1852c0d916423107c'],['v71-visual-fixture.txt','d922ef6d2a6947abc570d60c81ede092684956993f18b7140e76bcf774935bae']];
const basePresence={"2/0/0":3,"2/0/1":7,"2/0/2":3,"2/0/3":3,"2/1/0":3,"2/1/1":7,"2/1/2":3,"2/1/3":3,"2/2/0":3,"2/2/1":3,"2/2/2":3,"2/2/3":3,"2/3/0":7,"2/3/1":3,"2/3/2":3,"2/3/3":3,"2/4/0":3,"2/4/1":3,"2/4/2":3,"2/4/3":3};
export function generatedRecord(t,pack){
 if(pack?.seed!==SEED||pack.signature!==SIGNATURE||![2,4,8,16,32,64,128].includes(t.level))return null;
 const mask=t.level===2?basePresence[t.id]:planeMask(t);if(!mask)return null;
 return {generated:true,ground:true,foliage:!!(mask&2),buildings:!!(mask&4)};
}
export function runtimePack(){return {revision:'alder-v16-runtime-v72',seed:SEED,signature:SIGNATURE,width:1200,height:900,core:512,gutter:4,tiles:{}};}
async function sceneData(fetcher,signal){
 const rows=await Promise.all(dataFiles.map(async ([file,digest])=>{const r=await fetcher(new URL(file,import.meta.url),{signal});if(!r.ok)throw Error('Runtime geometry HTTP '+r.status);const t=(await r.text()).trim();if(t.length>1000000||!/^[A-Za-z0-9+/=]+$/.test(t))throw Error('Invalid geometry archive');const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==digest)throw Error('Runtime geometry digest mismatch');const bytes=Uint8Array.from(atob(t),c=>c.charCodeAt(0));signal.throwIfAborted();const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();signal.throwIfAborted();return decoded;}));
 const [f,visual]=rows;if(f.scene?.seed!==2044351509||f.objects?.trees?.length!==5240||visual.trees?.length!==5240||visual.houses?.length!==14)throw Error('Runtime scene mismatch');return {scene:f.scene,objects:f.objects,visual};
}
// A pool shares one verified geometry load. Cancelling a superseded tile
// must not abort initialization for the remaining workers.
export function sharedScene(fetcher){
 let scene,controller;
 return {
  load(){
   if(!scene){
    const current=controller=new AbortController();
    scene=sceneData(fetcher,current.signal).catch(e=>{if(current===controller)scene=null;throw e});
   }
   return scene;
  },
  dispose(){controller?.abort();scene=null;controller=null}
 };
}
const abortError=()=>new DOMException('Tile generation cancelled','AbortError');
export class RuntimeTileSource {
 constructor({persist=false,fetcher=(...a)=>globalThis.fetch(...a),workerFactory=()=>new Worker(new URL('./v72-worker.mjs',import.meta.url),{type:'module'}),decode=(a,w,h)=>createImageBitmap(new ImageData(new Uint8ClampedArray(a.buffer,a.byteOffset,a.byteLength),w,h),{premultiplyAlpha:'none'}),loadScene=sceneData}={}){this.persist=persist;this.fetcher=fetcher;this.workerFactory=workerFactory;this.decode=decode;this.loadScene=loadScene;this.worker=null;this.revision=null;this.seq=0;this.pending=null;this.scene=null;this.stats={completed:0,cancelled:0,workerStarts:0,errors:0};}
 stop(error=abortError()){const w=this.worker;this.worker=null;this.revision=null;if(w)w.terminate();const p=this.pending;this.pending=null;p?.reject(error);}
 dispose(){this.stop();this.scene=null;}
 request(type,data,signal){signal.throwIfAborted();if(!this.worker||this.pending)throw Error('Worker unavailable or busy');const worker=this.worker,id=++this.seq;return new Promise((resolve,reject)=>{this.pending={id,resolve,reject};try{worker.postMessage({id,type,revision:this.revision,...data})}catch(e){this.stop(e)}});}
 async load(t,record,pack,signal){
  const expected=generatedRecord(t,pack);if(!expected||!record?.generated)throw Error('Untrusted runtime tile');signal.throwIfAborted();
  const abort=()=>{this.stats.cancelled++;this.stop(abortError())};signal.addEventListener('abort',abort,{once:true});const bundle={};
  try{
   if(!this.scene){const s=await this.loadScene(this.fetcher,signal);signal.throwIfAborted();this.scene=s;}
   if(!this.worker||this.revision!==pack.revision){this.stop();const worker=this.worker=this.workerFactory();this.revision=pack.revision;this.stats.workerStarts++;
    worker.onmessage=e=>{if(this.worker!==worker)return;const m=e.data,p=this.pending;if(!p||m?.id!==p.id||m.revision!==this.revision){this.stop(Error('Unexpected worker response'));return;}this.pending=null;if(m.ok)p.resolve(m);else p.reject(Error(m.error));};
    worker.onerror=e=>{if(this.worker===worker)this.stop(Error(e.message||'Runtime worker failed'))};worker.onmessageerror=()=>{if(this.worker===worker)this.stop(Error('Runtime worker message failed'))};
    await this.request('init',{...this.scene,persist:this.persist},signal);
   }
   const reply=await this.request('render',{key:t.id},signal),r=reply.result;if(reply.hit)this.stats.hits=(this.stats.hits||0)+1;signal.throwIfAborted();const w=t.w*t.level+8,h=t.h*t.level+8;if(!r||r.key!==t.id||r.width!==w||r.height!==h||!r.ground)throw Error('Invalid generated tile');
   for(const p of planes){const a=r[p];if(!a){bundle[p]=null;continue;}if(!record[p]||!(a instanceof Uint8Array)||a.byteLength!==w*h*4)throw Error('Invalid generated plane '+p);bundle[p]=await this.decode(a,w,h);signal.throwIfAborted();if(bundle[p].width!==w||bundle[p].height!==h)throw Error('Invalid generated bitmap');}
   this.stats.completed++;return bundle;
  }catch(e){close(bundle);if(!signal.aborted){this.stats.errors++;this.stop(e);}throw e}finally{signal.removeEventListener('abort',abort)}
 }
}
