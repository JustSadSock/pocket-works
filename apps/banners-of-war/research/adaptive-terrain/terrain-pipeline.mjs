import {sceneKey,readTile} from './tile-store.mjs';
import {TerrainPreparation} from './terrain-preparation.mjs';
import {selectsApprovedTerrain} from "../../approved-terrain.js";
import {TerrainQuality} from "./terrain-quality.mjs";
import {paintAtlasLandscape} from "./painter-grain.mjs";
import {LayeredBattlePilot,paintLayer} from "./v54-battle-pilot.mjs";
import {LayeredTerrain,TilePool,terrainLanes} from "./layered-terrain-v52.mjs";

export function selectTerrainSource(s,width,height,mode){
 const t=s?.terrain;
 if(!t||!(width>0&&height>0)||mode==="height"||mode==="pass")return "stock";
 if(t.approvedAlder)return selectsApprovedTerrain(s,width,height,mode)?"approved":"stock";
 return t.height?.length||t.historical?"native":"stock";
}
// The worker returns both planes in one message. Never show a partly baked
// view. The immediate full-field canvas stays usable while the cache warms.
// WebKit can acknowledge a transferred bitmap whose backing store is blank.
// Materialize its pixels before releasing the worker canvas on that engine.
function materialize(pixels){
 if(!pixels)return null;
 const canvas=document.createElement('canvas');
 canvas.width=pixels.width;canvas.height=pixels.height;
 canvas.getContext('2d').putImageData(pixels,0,0);
 canvas.close=()=>{canvas.width=canvas.height=1};
 return canvas;
}
// A restored WebKit page can come entirely from the service worker while
// new module workers still require the origin. HEAD bypasses the GET cache.
// Reuse stored pixels offline and leave gaps to the complete map canvas.
async function restoredSource(scene){
 const url=new URL('./tile-worker.mjs',import.meta.url);
 try{
  const response=await fetch(url,{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(2500)});
  if(response.ok||response.status===405)return null;
 }catch{}
 const prefix=await sceneKey(['native-alder-v2',scene]);
 return async(tile,signal)=>{
  signal.throwIfAborted();
  const hit=prefix&&await readTile(prefix+tile.id);
  signal.throwIfAborted();
  const valid=p=>p instanceof ImageData&&p.width===tile.w*tile.level+8&&p.height===tile.h*tile.level+8;
  if(!valid(hit?.bitmap)||hit.foliage&&!valid(hit.foliage))throw Error('Terrain tile unavailable offline');
  return {ground:materialize(hit.bitmap),foliage:materialize(hit.foliage)};
 };
}
class NativeSource{
 constructor(state,persist){this.persist=persist;this.state=state;this.stats={completed:0,errors:0};this.worker=null}
 load(tile,record,pack,signal){
  return new Promise((resolve,reject)=>{
   if(signal.aborted)return reject(signal.reason);
   if(!this.worker){
    this.worker=new Worker(new URL('./tile-worker.mjs',import.meta.url),{type:'module'});
    this.worker.postMessage({type:'init',persist:this.persist,state:this.state});
   }
   const w=this.worker;
   const clean=()=>{signal.removeEventListener('abort',abort);w.onmessage=w.onerror=w.onmessageerror=null};
   const abort=()=>{clean();this.dispose();reject(signal.reason)};
   const fail=reason=>{clean();this.dispose();this.stats.errors++;reject(Error(reason))};
   signal.addEventListener('abort',abort,{once:true});
   // A failed module load (notably after losing the network in WebKit)
   // is handled here. Reject this tile so the atlas keeps its parent or
   // the full-field canvas, and record the error in the runtime counters.
   w.onerror=e=>{e.preventDefault();fail(e.message||'Terrain worker unavailable')};w.onmessageerror=()=>fail('Tile transfer failed');
   w.onmessage=({data:m})=>{
    if(m.type==='ready')return;
    if(m.type!=='tile'||m.id!==tile.id){m.bitmap?.close?.();m.foliage?.close?.();return fail(m.message||'Unexpected tile')}
    try{
     if(m.hit)this.stats.hits=(this.stats.hits||0)+1;
     const bundle=m.pixels?{ground:materialize(m.bitmap),foliage:materialize(m.foliage)}:{ground:m.bitmap,foliage:m.foliage};
     if(m.key)bundle.persistKey=m.key;
     clean();this.stats.completed++;resolve(bundle);
    }catch(error){fail(error)}
   };
   const ua=globalThis.navigator?.userAgent??'';
   const pixels=/AppleWebKit/.test(ua)&&!/(Chrome|Chromium)\//.test(ua);
   w.postMessage({type:'tile',variant:'grain',layers:true,pixels,tile});
  });
 }
 dispose(){this.worker?.terminate();this.worker=null}
}
// No second in-memory texture queue. Take one still-resident bundle per
// idle interval. Superseded jobs and evicted bitmaps require no cleanup here.
function idleWriter(cache,pool,busy){
 let timer=null,stopped=false;
 function schedule(){
  if(stopped||timer!==null)return;
  timer=setTimeout(flush,40);
 }
 function flush(){
  timer=null;
  if(stopped||!cache.pack)return;
  if(busy()||cache.jobs.size){schedule();return}
  const worker=pool.entries.find(e=>!e.busy&&e.source.worker)?.source.worker;
  if(!worker)return;
  for(const {bundle} of cache.cache.values()){
   if(!bundle.persistKey)continue;
   const copy=b=>b?.getContext?b.getContext('2d').getImageData(0,0,b.width,b.height):b;
   try{
    worker.postMessage({type:'cache',key:bundle.persistKey,ground:copy(bundle.ground),foliage:copy(bundle.foliage)});
    cache.stats.queuedWrites=(cache.stats.queuedWrites??0)+1;
   }catch{}
   delete bundle.persistKey;schedule();return;
  }
 }
 return {schedule,stop(){stopped=true;clearTimeout(timer)}};
}
export class TerrainPipeline{
 constructor({wake=()=>{},quality="auto",persist=true,workers=terrainLanes(),busy=()=>false,prewarm=()=>false,clock=()=>performance.now(),paint=paintAtlasLandscape}={}){
  this.busy=busy;this.prewarm=prewarm;this.persist=persist;this.lanes=()=>busy()?1:workers;this.clock=clock;this.paint=paint;
  this.wake=wake;this.quality=new TerrainQuality(quality);this.revision=0;this.source='stock';
 }
 budget(q){
  const d=globalThis.navigator;
  if(d?.deviceMemory>=8&&terrainLanes(d)>=5&&q.budget>=112*1048576)return (q.id==='maximum'?384:256)*1048576;
  return q.budget;
 }
 sync(s,{width,height,mode='normal',scope=null,startedAt=null}={}){
  const source=selectTerrainSource(s,width,height,mode);
  if(source==='stock'){
   if(scope!==this.scope||!(mode==='height'||mode==='pass'))this.dispose();
   return source;
  }
  const key=JSON.stringify([source,scope,s.seed,width,height]);
  if(this.key===key){
   if(this.terrain===s.terrain)return source;
   if(this.serial===JSON.stringify(s.terrain)){this.terrain=s.terrain;return source}
  }
  const now=this.clock(),entry=this.scope!==scope&&Number.isFinite(startedAt)&&startedAt<=now?startedAt:now;
  this.dispose();this.preparation=new TerrainPreparation(entry);this.key=key;this.scope=scope;this.terrain=s.terrain;this.serial=JSON.stringify(s.terrain);
  this.source=source;this.revision++;
  const {limit}=this.quality.profile,wake=this.wake,budget=this.budget(this.quality.profile);
  if(source==='approved'){
   this.pilot=new LayeredBattlePilot({paused:this.busy,prewarm:this.prewarm,persist:this.persist,concurrency:this.lanes,budget,limit,wake,dynamic:true});
   this.pilot.ensure(scope);
  }else{
   const scene={seed:s.seed,terrain:s.terrain,bounds:{...s.bounds,width,height}};
   const ua=globalThis.navigator?.userAgent??'';
   const restored=(s.astra?.packed||s.round>1)&&globalThis.navigator?.serviceWorker?.controller
    &&/AppleWebKit/.test(ua)&&!/(Chrome|Chromium)\//.test(ua);
   const fallback=restored?restoredSource(scene):null;
   const runtime=this.runtime=new TilePool(()=>new NativeSource(scene,this.persist));
   const cache=this.native=new LayeredTerrain({paused:this.busy,prewarm:this.prewarm,concurrency:this.lanes,width,height,budget,limit,wake:()=>{wake();this.writer?.schedule()},warmBase:true,
    generatedRecord:()=>({generated:true,ground:true,foliage:true,buildings:false}),
    load:async(...args)=>{const local=fallback&&await fallback;return local?local(args[0],args[3]):runtime.load(...args)}});
   if(this.persist)this.writer=idleWriter(cache,runtime,this.busy);
   cache.setPack({revision:'atlas-'+this.revision,width,height,core:512,gutter:4,tiles:{}});
  }
  return source;
 }
 paintBase(s,F){
  this.upper=null;
  const start=this.clock(),base=this.paint(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,editorMasks:!!s.terrain.lab,grainMode:'grain',split:canvas=>this.upper=canvas});
  this.preparation?.basePaint(this.clock()-start);return base;
 }
 begin(ctx,rect,density){
  const frame=this.draw(ctx,rect,density);
  const stats=this.native?.status(frame??undefined)??this.pilot?.status;
  this.preparation?.observe(stats,this.clock());
  return frame;
 }
 draw(ctx,rect,density){
  if(this.pilot)return this.pilot.begin(ctx,{scope:this.scope,rect,density});
  if(!this.native)return null;
  this.native.update(rect,density);
  const frame=this.native.snapshot();
  if(!frame.length||!frame[0].entry)return null;
  paintLayer(ctx,frame,'ground');return frame;
 }
 finish(ctx,frame,rect){
  if(this.pilot){this.pilot.finish(ctx,frame);return}
  if(frame)paintLayer(ctx,frame,'foliage');
  else if(this.upper){const {sx,sy,ex,ey}=rect;ctx.drawImage(this.upper,sx,sy,ex-sx,ey-sy,sx,sy,ex-sx,ey-sy)}
 }
 configure(){
  const t=this.native??this.pilot?.terrain,q=this.quality.profile;
  // Never discard a warm atlas for an automatic quality transition.
  if(t){t.limit=q.limit;t.budget=Math.max(this.budget(q),t.baseBytes+12*1048576);t.evict(0)}
  this.wake();return q;
 }
 setQuality(mode){this.quality.select(mode);return this.configure()}
 observe(dt,active){if(!this.quality.observe(dt,active&&!!this.key))return false;this.configure();return true}
 get status(){
  const s=this.pilot?.status??this.native?.status();
  return {...s,runtime:this.runtime?.stats??s?.runtime,preparation:this.preparation?.snapshot(this.clock())??null,state:s?.state??(this.native?'ready':'idle'),source:this.source,revision:this.revision,quality:this.quality.mode,profile:this.quality.profile.id,error:s?.error??(s?.errors?'Tile unavailable':null),bytes:s?.bytes??0,targetLevel:s?.level??null};
 }
 dispose(){
  this.writer?.stop();this.writer=null;this.pilot?.dispose();this.native?.reset();this.runtime?.dispose();
  this.scope=this.preparation=this.upper=this.native=this.pilot=this.runtime=this.key=this.serial=this.terrain=null;
  this.source='stock';this.quality.resetSamples();
 }
}
