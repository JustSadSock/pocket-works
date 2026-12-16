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
   w.onerror=e=>fail(e.message);w.onmessageerror=()=>fail('Tile transfer failed');
   w.onmessage=({data:m})=>{
    if(m.type==='ready')return;
    if(m.type!=='tile'||m.id!==tile.id){m.bitmap?.close?.();m.foliage?.close?.();return fail(m.message||'Unexpected tile')}
    try{
     if(m.hit)this.stats.hits=(this.stats.hits||0)+1;
     const bundle=m.pixels?{ground:materialize(m.bitmap),foliage:materialize(m.foliage)}:{ground:m.bitmap,foliage:m.foliage};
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
export class TerrainPipeline{
 constructor({wake=()=>{},quality="auto",persist=true,workers=terrainLanes(),busy=()=>false,clock=()=>performance.now(),paint=paintAtlasLandscape}={}){
  this.persist=persist;this.lanes=()=>busy()?1:workers;this.clock=clock;this.paint=paint;
  this.wake=wake;this.quality=new TerrainQuality(quality);this.revision=0;this.source='stock';
 }
 sync(s,{width,height,mode='normal',scope=null,startedAt=null}={}){
  const source=selectTerrainSource(s,width,height,mode);
  if(source==='stock'){this.dispose();return source}
  const key=JSON.stringify([source,scope,s.seed,width,height]);
  if(this.key===key){
   if(this.terrain===s.terrain)return source;
   if(this.serial===JSON.stringify(s.terrain)){this.terrain=s.terrain;return source}
  }
  const now=this.clock(),entry=this.scope!==scope&&Number.isFinite(startedAt)&&startedAt<=now?startedAt:now;
  this.dispose();this.preparation=new TerrainPreparation(entry);this.key=key;this.scope=scope;this.terrain=s.terrain;this.serial=JSON.stringify(s.terrain);
  this.source=source;this.revision++;
  const {budget,limit}=this.quality.profile,wake=this.wake;
  if(source==='approved'){
   this.pilot=new LayeredBattlePilot({persist:this.persist,concurrency:this.lanes,budget,limit,wake,dynamic:true});
   this.pilot.ensure(scope);
  }else{
   const scene={seed:s.seed,terrain:s.terrain,bounds:{...s.bounds,width,height}};
   const runtime=this.runtime=new TilePool(()=>new NativeSource(scene,this.persist));
   const cache=this.native=new LayeredTerrain({concurrency:this.lanes,width,height,budget,limit,wake,warmBase:true,
    generatedRecord:()=>({generated:true,ground:true,foliage:true,buildings:false}),
    load:(...args)=>runtime.load(...args)});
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
  if(t){t.limit=q.limit;t.budget=Math.max(q.budget,t.baseBytes+12*1048576);t.evict(0)}
  this.wake();return q;
 }
 setQuality(mode){this.quality.select(mode);return this.configure()}
 observe(dt,active){if(!this.quality.observe(dt,active&&!!this.key))return false;this.configure();return true}
 get status(){
  const s=this.pilot?.status??this.native?.status();
  return {...s,runtime:this.runtime?.stats??s?.runtime,preparation:this.preparation?.snapshot(this.clock())??null,state:s?.state??(this.native?'ready':'idle'),source:this.source,revision:this.revision,quality:this.quality.mode,profile:this.quality.profile.id,error:s?.error??(s?.errors?'Tile unavailable':null),bytes:s?.bytes??0,targetLevel:s?.level??null};
 }
 dispose(){
  this.pilot?.dispose();this.native?.reset();this.runtime?.dispose();
  this.scope=this.preparation=this.upper=this.native=this.pilot=this.runtime=this.key=this.serial=this.terrain=null;
  this.source='stock';this.quality.resetSamples();
 }
}
