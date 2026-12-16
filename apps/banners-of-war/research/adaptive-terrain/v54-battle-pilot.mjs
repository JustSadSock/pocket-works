// V54 opt-in bridge to the existing approved-map and Astra passes.
// A frame is either fully layered or entirely legacy; never mix flattened
// crowns with split crowns. The app owns all tactical overlays and simulation.
import {LayeredTerrain,makeLayerLoader,TilePool} from './layered-terrain-v52.mjs';
import {clipCore,clipCores,axisAligned,GUTTER} from './adaptive-tiles.mjs';
import {highDetailRequest} from './v61-plan.mjs';
import {sharedScene,RuntimeTileSource,generatedRecord,runtimePack} from './v72-source.mjs';
export const ALDER_SIGNATURE='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b';
export const PACK_URL=new URL('../../assets/alder-layered-v1/manifest.json',import.meta.url);
export function paintLayer(ctx,frame,plane,{batch=true}={}){
 const m=ctx.getTransform(),groups=new Map(),jobs=[];
 for(const {core,entry} of frame){
  if(!entry)throw Error('Incomplete frame');
  const bitmap=entry.bundle[plane];if(!bitmap)continue;
  if(batch&&axisAligned(m)){let a=groups.get(entry.tile.id);if(!a){a={entry,cores:[]};groups.set(entry.tile.id,a);jobs.push(a)}a.cores.push(core)}
  else jobs.push({entry,cores:[core]});
 }
 for(const {entry,cores} of jobs){const t=entry.tile,g=GUTTER/t.level;
  ctx.save();try{if(cores.length===1)clipCore(ctx,cores[0]);else clipCores(ctx,cores,m);ctx.drawImage(entry.bundle[plane],t.x-g,t.y-g,t.w+2*g,t.h+2*g)}finally{ctx.restore()}
 }
}
export class LayeredBattlePilot{
 constructor({wake=()=>{},url=PACK_URL,fetcher=(...args)=>globalThis.fetch(...args),load=null,budget=64*1048576,limit=32,dynamic=false,paused=()=>false,prewarm=()=>false,persist=false,concurrency=1,runtimeSource=null}={}){
  this.wake=wake;this.url=new URL(url);this.fetcher=(...args)=>fetcher(...args);
  this.shared=dynamic&&!runtimeSource?sharedScene(this.fetcher):null;
  this.runtime=dynamic?(runtimeSource??new TilePool(()=>new RuntimeTileSource({persist,fetcher:this.fetcher,loadScene:this.shared.load}))):null;
  const staticLoad=load??makeLayerLoader(new URL('.',this.url),{fetcher:this.fetcher});
  this.terrain=new LayeredTerrain({paused,prewarm,concurrency:runtimeSource?1:concurrency,budget,limit,wake,warmBase:true,generatedRecord:dynamic?generatedRecord:null,cancelObsolete:dynamic,load:(t,r,p,s)=>r.generated&&this.runtime?this.runtime.load(t,r,p,s):staticLoad(t,r,p,s)});
  this.epoch=0;this.scope=null;this.state='idle';this.active=false;this.error=null;this.detailRequest=null;this.detailKey=null;
 }
 dispose(){
  this.epoch++;this.controller?.abort();this.controller=null;this.scope=null;this.state='idle';this.active=false;this.error=null;this.detailRequest=null;this.detailKey=null;this.terrain.reset();this.runtime?.dispose();this.shared?.dispose();
 }
 ensure(scope){
  if(this.scope===scope&&this.state!=='idle')return;
  this.dispose();this.scope=scope;this.state='loading';const epoch=this.epoch,controller=this.controller=new AbortController();
  Promise.resolve().then(async()=>{
   const response=await this.fetcher(this.url,{signal:controller.signal});
   if(!response.ok&&!(this.runtime&&response.status===404))throw Error('Layer manifest HTTP '+response.status);
   const p=response.ok?await response.json():runtimePack();
   if(p.seed!=='alder-season-15'||p.signature!==ALDER_SIGNATURE)throw Error('Layer provenance mismatch');
   if(epoch!==this.epoch)return;
   this.terrain.setPack(p);this.state='ready';
  }).catch(e=>{if(epoch===this.epoch){this.state='fallback';this.error=String(e)}}).finally(()=>{if(epoch===this.epoch)this.wake()});
 }
 // Must be invoked only inside approved-terrain's validated raster callback.
 begin(ctx,{scope,rect,density}){
  this.ensure(scope);this.active=false;
  if(this.state!=='ready')return null;
  this.terrain.update(rect,density);
  // Diagnostic export only: generation remains offline. No network service assumed.
  const key=[this.terrain.pack.revision,rect.sx,rect.sy,rect.ex,rect.ey,density].join('/');
  if(key!==this.detailKey){this.detailKey=key;try{this.detailRequest=highDetailRequest(this.terrain.pack,rect,density,{limit:this.terrain.limit})}catch{this.detailRequest=null}}
  const frame=this.terrain.snapshot();
  if(!frame.length||frame.some(x=>!x.entry))return null;
  paintLayer(ctx,frame,'ground');this.active=true;return frame;
 }
 finish(ctx,frame){if(!frame)return;paintLayer(ctx,frame,'foliage');paintLayer(ctx,frame,'buildings')}
 get status(){const t=this.terrain.status();return {...t,state:this.state,activeJob:t.active,active:this.active,error:this.error,detailRequest:this.detailRequest,runtime:this.runtime?{...this.runtime.stats}:null}}
}
