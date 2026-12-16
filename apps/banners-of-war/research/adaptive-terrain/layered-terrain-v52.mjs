// A shared cache for entire terrain bundles, with one detail level per view.
import {TILE,GUTTER,pickLevel,tilesFor,ancestorTile,planTiles,clipCore} from './adaptive-tiles.mjs';
import {planLayered} from './v74-plan.mjs';
const planes=['ground','foliage','buildings'];
const cost=(t,record)=>t.bytes*planes.reduce((n,p)=>n+Number(Boolean(record?.[p])),0);
const close=b=>{for(const p of planes)b?.[p]?.close?.()};
const dims=t=>[t.w*t.level+2*GUTTER,t.h*t.level+2*GUTTER];
const safeBudget=b=>{if(!Number.isSafeInteger(b)||b<3*(TILE+2*GUTTER)**2*4)throw Error('Layer budget too small');return b};
// Leave headroom for the compositor, input and the simulation. Hardware
// hints are upper bounds. Worker instances are created only on demand.
export function terrainLanes(device=globalThis.navigator){
 const cores=Math.max(1,device?.hardwareConcurrency||2),ram=device?.deviceMemory;
 const mobile=/Android|iPhone|iPad|Mobi/.test(device?.userAgent||'')||device?.maxTouchPoints>1;
 const memoryCap=ram<=2?1:ram<=4?2:ram>=8?8:4;
 return Math.max(1,Math.min(memoryCap,mobile?3:8,Math.floor(cores*.75),cores-1));
}
export class TilePool{
 constructor(make){this.make=make;this.entries=[]}
 async load(...args){
  let entry=this.entries.find(e=>!e.busy);
  if(!entry){entry={source:this.make()};this.entries.push(entry)}
  entry.busy=true;
  try{return await entry.source.load(...args)}finally{entry.busy=false}
 }
 get stats(){
  const stats={instances:this.entries.length};
  for(const e of this.entries)for(const [k,v] of Object.entries(e.source.stats??{}))stats[k]=(stats[k]||0)+v;
  return stats;
 }
 dispose(){for(const e of this.entries)e.source.dispose();this.entries=[]}
}
export class LayeredTerrain {
 constructor({width=1200,height=900,limit=32,budget=128*1048576,load,wake=()=>{},warmBase=false,generatedRecord=null,paused=()=>false,prewarm=()=>false,concurrency=1,cancelObsolete=false}){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||![2,4,8,16,32,64,128].includes(limit)||typeof load!=='function')throw Error('Invalid layered configuration');
  this.generatedRecord=generatedRecord;this.cancelObsolete=cancelObsolete;this.warmBase=warmBase;this.baseTiles=[];this.baseBytes=0;this.width=width;this.height=height;this.limit=limit;this.budget=safeBudget(budget);this.load=load;this.wake=wake;
  this.cache=new Map();this.bytes=0;this.paused=paused;this.prewarm=prewarm;this.jobs=new Map();this.concurrency=concurrency;this.epoch=0;this.level=2;this.queue=[];this.pinned=new Set();this.failed=new Set();this.plan=[];this.upcoming=[];this.displayLevel=0;this.stats={loaded:0,discarded:0,errors:0,evicted:0,peakAccounted:0,generated:0,cancelled:0};
 }
 setPack(pack){
  if(!pack||typeof pack.revision!=='string'||!pack.revision||pack.width!==this.width||pack.height!==this.height||pack.core!==TILE||pack.gutter!==GUTTER||!pack.tiles||typeof pack.tiles!=='object')throw Error('Invalid layered manifest');
  for(const [id,record] of Object.entries(pack.tiles)){
   const [level,i,j]=id.split('/').map(Number),span=TILE/level;
   if(![2,4,8,16,32,64,128].includes(level)||!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0||id!==level+'/'+i+'/'+j||i*span>=this.width||j*span>=this.height||!record||!record.ground||!Object.hasOwn(record,'foliage')||!Object.hasOwn(record,'buildings'))throw Error('Invalid layered key '+id);
  }
  this.reset();this.pack=pack;
  if(this.warmBase){const base=tilesFor({sx:0,sy:0,ex:this.width,ey:this.height},this.width,this.height,2),bytes=base.reduce((n,t)=>n+cost(t,this.record(t)),0);if(base.every(t=>this.record(t))&&bytes<=this.budget*.70){this.baseTiles=base;this.baseBytes=bytes}}
 }
 reset(){
  this.prime=null;this.stableView=null;this.frame=null;this.epoch++;for(const job of this.jobs.values())job.controller.abort();this.jobs.clear();for(const v of this.cache.values())close(v.bundle);
  this.cache.clear();this.bytes=0;this.queue=[];this.plan=[];this.displayLevel=0;this.pinned.clear();this.failed.clear();this.level=2;this.pack=null;this.plannedBytes=null;this.baseTiles=[];this.baseBytes=0;this.haloKey=null;this.halo=[];this.center=null;this.focus=null;this.focusTiles=[];this.upcoming=[];
 }
 get active(){return this.jobs.values().next().value??null}
 get accounted(){let n=this.bytes;for(const job of this.jobs.values())n+=job.reserve;return n}
 get lanes(){return Math.max(1,Math.min(8,Math.floor(typeof this.concurrency==='function'?this.concurrency():this.concurrency)||1))}
 record(t){return this.pack?(this.pack.tiles[t.id]??this.generatedRecord?.(t,this.pack)??null):null}
 ancestor(t,l){return ancestorTile(t,l,this.width,this.height)}
 chain(t){const out=[];for(let l=t.level;l>=2;l/=2){const a=this.ancestor(t,l);if(this.record(a)&&!this.failed.has(a.id))out.push(a)}return out}
 resident(t){return this.chain(t).map(a=>this.cache.get(a.id)).find(Boolean)}
 evict(reserve){
  for(const [id,v] of this.cache){if(this.accounted+reserve<=this.budget)break;if(this.pinned.has(id))continue;this.frame=null;this.stableView=null;this.cache.delete(id);this.bytes-=v.bytes;close(v.bundle);this.stats.evicted++}
  return this.accounted+reserve<=this.budget;
 }
 // Front-load a bounded working set. Pay for the complete overview first,
 // then spend the remaining allowance around the centre and both armies.
 prepareField(foci=[],camera=null){
  if(!this.pack||this.prime||!this.baseTiles.length)return false;
  const mid={x:this.width/2,y:this.height/2};
  const armies=foci.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,2);
  const contact=armies.length===2?{x:(armies[0].x+armies[1].x)/2,y:(armies[0].y+armies[1].y)/2}:mid;
  const points=[contact,mid,...armies];
  const wanted=new Map(this.baseTiles.map(t=>[t.id,t]));
  // Keep 20% spare on small caches. On desktop reserve at least 40 MiB
  // for in-flight replacements, with the same hard cap enforced by dispatch.
  const headroom=this.budget>=256*1048576?Math.max(40*1048576,this.budget*.15):this.budget*.20;
  const extra=Math.max(0,this.budget-headroom-this.baseBytes);
  let free=extra;
  const field={sx:0,sy:0,ex:this.width,ey:this.height};
  // A partial level cannot be displayed. Reserve complete, nested views
  // at the actual zoom anchor before spreading spare tiles across armies.
  if(camera&&[camera.x,camera.y,camera.width,camera.height,camera.density].every(Number.isFinite)
     &&camera.width>0&&camera.height>0&&camera.density>0){
   const views=[];
   for(let z=1.3;z<64;z*=1.3){
    const level=pickLevel(camera.density*z,2,this.limit);
    if(level>16)break;
    if(level<4)continue;
    const dx=camera.width/(2*z),dy=camera.height/(2*z);
    const rect={sx:Math.floor(camera.x-dx),sy:Math.floor(camera.y-dy),
                ex:Math.ceil(camera.x+dx),ey:Math.ceil(camera.y+dy)};
    views.push({level,rect});
    if(level===this.limit)break;
   }
   // Preserve field-wide panning if a complete deep zoom still fits.
   // Otherwise keep the camera-first policy for memory-limited devices.
   const completeCost=tiles=>tiles.reduce((sum,t)=>{
    const record=this.record(t);
    return record?sum+cost(t,record):Infinity;
   },0);
   const overview=this.limit>=4?tilesFor(field,this.width,this.height,4):[];
   const overviewBytes=completeCost(overview);
   const deep=views.filter(v=>v.level===16);
   const full=overview.length&&overviewBytes<=free&&(!deep.length||deep.some(v=>{
    const tiles=tilesFor(v.rect,this.width,this.height,16);
    return tiles.length&&completeCost(tiles)<=free-overviewBytes;
   }));
   if(full){
    for(const t of overview)wanted.set(t.id,t);
    free-=overviewBytes;
   }
   for(const level of full?[16,8]:[16,8,4]){
    for(const view of views){
     if(view.level!==level)continue;
     const tiles=tilesFor(view.rect,this.width,this.height,level);
     if(!tiles.length)continue;
     const bytes=completeCost(tiles);
     // Retain space for intermediate detail even on small devices.
     const reserve=full?0:level===16?extra*.20:level===8?extra*.05:0;
     if(bytes>free-reserve)continue;
     for(const t of tiles)wanted.set(t.id,t);
     free-=bytes;break;
    }
   }
  }
  for(const level of [4,8,16]){
   if(level>this.limit||free<1048576)break;
   const step=TILE/level;
   const near=p=>tilesFor({sx:p.x-2*step,sy:p.y-2*step,ex:p.x+2*step,ey:p.y+2*step},this.width,this.height,level);
   const candidates=level===4?tilesFor(field,this.width,this.height,level):points.flatMap(near);
   const rank=t=>Math.min(...points.map(p=>(t.x+t.w/2-p.x)**2+(t.y+t.h/2-p.y)**2));
   const full=level===4&&candidates.filter(t=>!wanted.has(t.id)).reduce((n,t)=>n+cost(t,this.record(t)),0)<=free;
   const allowance=full||level===this.limit?free:free*(level===4?.68:.65);
   let spent=0;
   for(const t of candidates.sort((a,b)=>rank(a)-rank(b))){
    if(wanted.has(t.id))continue;
    const record=this.record(t);if(!record)continue;
    const size=cost(t,record);if(size>allowance-spent)continue;
    wanted.set(t.id,t);spent+=size;
   }
   free-=spent;
  }
  this.stableView=null;this.frame=null;this.plan=this.baseTiles;this.level=2;
  this.queue=Array.from(wanted.values());this.prime={total:this.queue.length,tiles:this.queue};
  this.pump();return true;
 }
 progress(){
  if(!this.prime)return null;
  const {tiles,total}=this.prime;
  let ready=0,failed=0,base=0,detail=0;
  for(const t of tiles){
   if(this.cache.has(t.id)){ready++;if(t.level===2)base++;if(t.level===4)detail++}
   else if(this.failed.has(t.id))failed++;
  }
  return {total,ready,failed,base,detail,baseTotal:this.baseTiles.length,done:ready+failed===total||!this.jobs.size};
 }
 endPreparation(){
  if(!this.prime)return;
  this.prime=null;this.queue=[];this.stableView=null;this.frame=null;
  for(const job of this.jobs.values())job.controller.abort();
 }
 // A pointer at rest or a new order predicts a zoom before any wheel input.
 anticipate(point,width,height,u=.5,v=.5){
  if(!this.pack||this.prime||!this.prewarm()||this.lanes<2||this.limit<8||
     u<0||u>1||v<0||v>1||![point?.x,point?.y,width,height,u,v].every(Number.isFinite)||width<=0||height<=0||
     point.x<0||point.y<0||point.x>this.width||point.y>this.height)return;
  this.focus={x:point.x,y:point.y,width,height,u,v};
  this.haloKey=this.stableView=null;
 }
 update(rect,density){
  if(!this.pack||this.prime)return;
  if(![rect.sx,rect.sy,rect.ex,rect.ey,density].every(Number.isFinite)||density<=0||rect.ex<rect.sx||rect.ey<rect.sy)throw Error('Invalid viewport');
  const desired=Math.max(2,pickLevel(density,this.level,this.limit));
  // Simulation frames often reuse the same camera. Keep the existing plan
  // only after all work has drained and the entire target level is resident.
  const warm=this.prewarm()&&this.lanes>1;
  const view=[rect.sx,rect.sy,rect.ex,rect.ey,desired,this.limit,this.budget,warm].join(':');
  if(this.stableView===view)return;
  this.stableView=null;this.frame=null;
  const plan=this.generatedRecord?planLayered(rect,this.width,this.height,desired,this.budget,this.baseBytes,t=>this.record(t)):planTiles(rect,this.width,this.height,desired,(desired>2?this.budget-this.baseBytes:this.budget)/3);
  this.plannedBytes=plan.reserve??null;this.level=Math.max(2,plan.level);this.plan=plan.level===1?tilesFor(rect,this.width,this.height,2):plan.visible;
  const missing=new Map(),upgrade=new Map();this.pinned.clear();
  for(const t of this.plan){
   const chain=this.chain(t),r=chain.map(a=>this.cache.get(a.id)).find(Boolean);
   if(r){this.pinned.add(r.tile.id);this.cache.delete(r.tile.id);this.cache.set(r.tile.id,r)}
   if(!chain.length)continue;
   if(!r){const a=chain[chain.length-1];missing.set(a.id,a)}
   if(!this.cache.has(chain[0].id))upgrade.set(chain[0].id,chain[0]);
  }
  for(const t of this.baseTiles)if(this.cache.has(t.id))this.pinned.add(t.id);
  const base=this.baseTiles.map(t=>[t.id,t]);this.queue=[...new Map([...missing,...base,...upgrade]).values()];
  // Idle prefetch only. Reserve the complete visible set and the full-field
  // overview first. Never evict an on-screen tile to speculate about a pan.
  const key=[warm,this.limit,this.level,this.plan.length,this.plan[0]?.id,Math.floor(rect.sx*this.level/TILE),Math.floor(rect.sy*this.level/TILE),Math.ceil(rect.ex*this.level/TILE),Math.ceil(rect.ey*this.level/TILE),this.budget].join(':');
  if(key!==this.haloKey){
   this.haloKey=key;this.halo=[];this.upcoming=[];this.focusTiles=[];
   if(warm&&this.focus&&this.level<=4){
    // Admit a whole screen at once. Keep the active view, base and
    // existing coverage intact even when switching predicted targets.
    const {x,y,width,height,u,v}=this.focus;
    for(const level of [16,8]){
     if(level>this.limit)continue;
     // Wheel zoom keeps the cursor at the same fraction of the viewport.
     const dx=width/level,dy=height/level;
     const group=tilesFor({sx:x-u*dx,sy:y-v*dy,ex:x+(1-u)*dx,ey:y+(1-v)*dy},this.width,this.height,level);
     let need=0;
     for(const t of group){
      const record=this.record(t);
      if(!record||this.failed.has(t.id)){need=Infinity;break}
      if(!this.cache.has(t.id)&&!this.jobs.has(t.id))need+=cost(t,record);
     }
     if(!Number.isFinite(need))continue;
     let deficit=need+this.accounted-this.budget*.95;
     if(deficit>0){
      // Retire only stale offscreen detail. Never break overview coverage
      // or displace part of a currently visible or incoming frame.
      if(!this.plan.every(t=>this.cache.has(t.id)))continue;
      const keep=new Set(group.map(t=>t.id)),victims=[];
      for(const [id,item] of this.cache){
       if(item.tile.level<=4||keep.has(id)||this.pinned.has(id))continue;
       victims.push([id,item]);deficit-=item.bytes;
       if(deficit<=0)break;
      }
      if(deficit>0)continue;
      for(const [id,item] of victims){
       this.cache.delete(id);this.bytes-=item.bytes;close(item.bundle);this.stats.evicted++;
      }
     }
     this.focusTiles=group;break;
    }
   }
   const cx=(rect.sx+rect.ex)/2,cy=(rect.sy+rect.ey)/2,step=TILE/this.level;
   const lead=(pos,old)=>pos+Math.max(-step,Math.min(step,(pos-(old??pos))*2));
   const prior=this.center?.level===this.level?this.center:null;
   const px=lead(cx,prior?.x),py=lead(cy,prior?.y);
   this.center={x:cx,y:cy,level:this.level};
   const distance=t=>Math.hypot(t.x+t.w/2-px,t.y+t.h/2-py);
   let spare=Math.min(16*1048576,this.budget*.9-this.baseBytes-(plan.reserve??this.budget));
   if(this.level>2&&spare>0&&this.plan.length){
    const visible=new Set(this.plan.map(t=>t.id));
    // Prefer the entire incoming edge even for wide viewports, where
    // tiles above the centre are closer than the leading corners.
    const entering=t=>t.x<rect.ex+px-cx&&t.x+t.w>rect.sx+px-cx&&
     t.y<rect.ey+py-cy&&t.y+t.h>rect.sy+py-cy;
    const order=(a,b)=>Number(entering(b))-Number(entering(a))||distance(a)-distance(b);
    for(const t of tilesFor(rect,this.width,this.height,this.level,1).filter(t=>!visible.has(t.id)).sort(order)){
     const record=this.record(t);if(!record)continue;
     const bytes=cost(t,record);if(bytes>spare)continue;
     this.halo.push(t);spare-=bytes;
    }
   }
   // After the overview, prepare the next zoom around the predicted
   // focus. Large desktops may cover the entire 4x field during deployment.
   if(warm&&this.level<=8&&this.level<this.limit&&this.plan.length){
    const overview=this.level===2,large=overview&&this.budget>=256*1048576;
    const reserve=overview?Math.max(this.baseBytes,plan.reserve??0):this.baseBytes+(plan.reserve??0);
    let free=Math.min(large?160*1048576:24*1048576,this.budget*.82-reserve-16*1048576);
    const region=large?{sx:0,sy:0,ex:this.width,ey:this.height}:{sx:px-step,sy:py-step,ex:px+step,ey:py+step};
    for(const t of tilesFor(region,this.width,this.height,2*this.level).sort((a,b)=>distance(a)-distance(b))){
     const record=this.record(t);if(!record)continue;
     const bytes=cost(t,record);if(bytes>free)continue;
     this.upcoming.push(t);free-=bytes;
    }
   }
  }
  if(this.halo?.length)this.queue.push(...this.halo);
  if(this.focusTiles.length)this.queue.push(...this.focusTiles);
  if(this.upcoming.length)this.queue.push(...this.upcoming);
  if(this.cancelObsolete)for(const job of this.jobs.values()){
   if(job.generated&&!job.controller.signal.aborted&&!this.queue.some(t=>t.id===job.tile.id)){this.stats.cancelled++;job.controller.abort()}
  }
  this.pump();
  if(!this.jobs.size&&this.plan.every(t=>this.cache.has(t.id)))this.stableView=view;
 }
 pump(){
  if(!this.pack||this.paused())return;
  const lanes=this.lanes;
  while(this.jobs.size<lanes&&this.dispatch()){}
 }
 dispatch(){
  const t=this.queue.find(t=>{
   if(this.jobs.has(t.id)||this.cache.has(t.id)||this.failed.has(t.id))return false;
   const bytes=cost(t,this.record(t));
   if(this.focusTiles.includes(t))return this.prewarm()&&this.lanes>1&&this.accounted+bytes<=this.budget*.95;
   if(this.upcoming.includes(t))return this.prewarm()&&this.lanes>1&&this.accounted+bytes<=this.budget*.82;
   return this.halo?.includes(t)?this.accounted+bytes<=this.budget*.95:this.room(bytes);
  });
  if(!t||!this.evict(cost(t,this.record(t))))return;
  const record=this.record(t);
  const job={tile:t,epoch:this.epoch,controller:new AbortController(),generated:!!record.generated,reserve:cost(t,record)};this.jobs.set(t.id,job);this.stats.peakConcurrent=Math.max(this.stats.peakConcurrent||0,this.jobs.size);this.stats.peakAccounted=Math.max(this.stats.peakAccounted,this.accounted);
  const pack=this.pack;
  Promise.resolve().then(()=>{job.controller.signal.throwIfAborted();return this.load(t,record,pack,job.controller.signal)}).then(bundle=>{
   let keep=false;
   try{
    const [w,h]=dims(t);
    if(!bundle?.ground)throw Error('Missing ground');
    for(const p of planes){
     if(record.generated?(Boolean(bundle[p])&&!record[p]):(Boolean(bundle[p])!==Boolean(record[p])))throw Error('Incomplete plane '+p);
     if(bundle[p]&&(bundle[p].width!==w||bundle[p].height!==h))throw Error('Invalid plane dimensions '+p);
    }
    if(job.epoch!==this.epoch||job.controller.signal.aborted||!this.queue.some(x=>x.id===t.id)){this.stats.discarded++;return}
    const bytes=planes.reduce((n,p)=>n+(bundle[p]?w*h*4:0),0);
    if(bytes>job.reserve||this.bytes+bytes>this.budget)throw Error('Layer budget exceeded');
    this.frame=null;this.stableView=null;job.reserve=0;this.cache.set(t.id,{tile:t,bundle,bytes});this.bytes+=bytes;keep=true;this.stats.loaded++;if(job.generated)this.stats.generated++;
   }finally{if(!keep)close(bundle)}
  }).catch(()=>{if(job.epoch===this.epoch&&!job.controller.signal.aborted){this.failed.add(t.id);this.stats.errors++}}).finally(()=>{
   if(this.jobs.get(t.id)!==job)return;
   this.jobs.delete(t.id);
   // Re-plan to a surviving parent on the next update, not an endless retry.
   // Pin each accepted visible fallback before admitting the next bundle.
   this.pinned.clear();for(const t of this.plan){const r=this.resident(t);if(r)this.pinned.add(r.tile.id)}for(const t of this.baseTiles)if(this.cache.has(t.id))this.pinned.add(t.id);
   this.wake();this.pump();
  });
  return true;
 }
 room(reserve){let free=this.budget-this.accounted;for(const [id,v] of this.cache)if(!this.pinned.has(id))free+=v.bytes;return free>=reserve}
 snapshot(){
  if(this.frame)return this.frame;
  // All visible cores switch together. Partial upgrades stay invisible.
  // Prefer a complete intermediate mip if the camera just zoomed in.
  for(let level=this.level;level>=2;level/=2){
   const frame=[];let complete=true;
   for(const core of this.plan){
    const t=level===core.level?core:this.ancestor(core,level),entry=this.cache.get(t.id);
    if(!entry){complete=false;break}
    frame.push({core,entry});
   }
   if(complete){this.displayLevel=level;this.frame=frame;return frame}
  }
  this.displayLevel=0;
  return this.plan.map(core=>({core,entry:null}));
 }
 // No independent fades or double-blending of transparent parent/child tiles.
 // The same disjoint core partition and selected bundle are used in all passes.
 // Missing fallback MUST be ground-only; do not use an old flattened map here.
 draw(ctx,{rect,density,actors=()=>{},missingGround=()=>{},missingUpper=()=>{}}){
  this.update(rect,density);const frame=this.snapshot();
  const paint=p=>{for(const {core,entry} of frame){
   ctx.save();try{clipCore(ctx,core);
    if(!entry){if(p==='ground')missingGround(ctx,core);if(p==='buildings')missingUpper(ctx,core);continue}
    const bitmap=entry.bundle[p];if(!bitmap)continue;
    const t=entry.tile,g=GUTTER/t.level;ctx.drawImage(bitmap,t.x-g,t.y-g,t.w+2*g,t.h+2*g);
   }finally{ctx.restore()}
  }};
  paint('ground');actors(ctx);paint('foliage');paint('buildings');
  return this.status(frame);
 }
 status(frame=this.snapshot()){
  return {focusTotal:this.focusTiles.length,focusReady:this.focusTiles.filter(t=>this.cache.has(t.id)).length,prefetched:this.upcoming.filter(t=>this.cache.has(t.id)).length,workers:this.lanes,inFlight:this.jobs.size,displayLevel:this.displayLevel,revision:this.pack?.revision??null,level:this.level,plannedBytes:this.plannedBytes??null,total:frame.length,covered:frame.filter(x=>x.entry).length,ready:this.plan.filter(t=>this.cache.has(t.id)).length,bytes:this.bytes,accounted:this.accounted,active:this.active?.tile.id??null,baseTotal:this.baseTiles.length,baseReady:this.baseTiles.filter(t=>this.cache.has(t.id)).length,baseBytes:this.baseBytes,...this.stats};
 }
}
// Decode only verified same-revision assets. Failed/stale bundles never publish
// even a single plane. The manifest URL is the trusted pack directory.
export function makeLayerLoader(baseUrl,{fetcher=fetch,decode=createImageBitmap}={}){
 const base=new URL(baseUrl);return async(t,record,pack,signal)=>{
  const bundle={};try{
   for(const p of planes){
    const meta=record[p];if(!meta){bundle[p]=null;continue}
    if(!/^[a-zA-Z0-9._-]+$/.test(meta.file)||!Number.isSafeInteger(meta.bytes)||meta.bytes<=0||!/^[a-f0-9]{64}$/.test(meta.sha256))throw Error('Invalid plane descriptor');
    const r=await fetcher(new URL(meta.file,base),{signal});if(!r.ok)throw Error('Plane HTTP '+r.status);
    const raw=await r.arrayBuffer();if(raw.byteLength!==meta.bytes)throw Error('Plane size mismatch');
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('');
    if(hash!==meta.sha256)throw Error('Plane hash mismatch');
    const format=meta.file.endsWith('.webp')?'image/webp':meta.file.endsWith('.png')?'image/png':null;
    if(!format)throw Error('Unsupported plane encoding');
    signal.throwIfAborted();bundle[p]=await decode(new Blob([raw],{type:format}),{premultiplyAlpha:'none'});signal.throwIfAborted();
    const [w,h]=dims(t);if(bundle[p].width!==w||bundle[p].height!==h)throw Error('Plane dimensions mismatch');
   }
   return bundle;
  }catch(e){close(bundle);throw e}
 };
}
