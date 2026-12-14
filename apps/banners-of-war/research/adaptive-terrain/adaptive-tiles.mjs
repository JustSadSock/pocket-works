// Isolated research prototype. Production app does not import this module.
export const TILE=512,GUTTER=4;
export function pickLevel(density,previous=1,limit=16){
 let l=previous;
 while(l>limit)l/=2;
 while(l<limit&&density>l*1.15)l*=2;
 while(l>1&&density<l*.45)l/=2;
 return l;
}

export function tilesFor(rect,width,height,level,pad=0){
 const size=TILE/level,nx=Math.ceil(width/size),ny=Math.ceil(height/size);
 const x0=Math.max(0,Math.floor(rect.sx/size)-pad),y0=Math.max(0,Math.floor(rect.sy/size)-pad);
 const x1=Math.min(nx-1,Math.ceil(rect.ex/size)-1+pad),y1=Math.min(ny-1,Math.ceil(rect.ey/size)-1+pad);
 const out=[];if(rect.ex<=rect.sx||rect.ey<=rect.sy)return out;
 for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
  const x=i*size,y=j*size,w=Math.min(size,width-x),h=Math.min(size,height-y);
  if(w>0&&h>0)out.push({id:level+"/"+i+"/"+j,level,i,j,x,y,w,h,bytes:(Math.round(w*level)+2*GUTTER)*(Math.round(h*level)+2*GUTTER)*4});
 }
 return out;
}

export function planTiles(rect,width,height,level,budget){
 let visible=[];
 while(level>1){
  const span=TILE/level,cols=Math.max(0,Math.ceil(Math.min(rect.ex,width)/span)-Math.floor(Math.max(0,rect.sx)/span)),rows=Math.max(0,Math.ceil(Math.min(rect.ey,height)/span)-Math.floor(Math.max(0,rect.sy)/span));
  if(cols*rows>Math.max(16,Math.ceil(budget/(TILE*TILE*4))*4)){level/=2;continue}
  visible=tilesFor(rect,width,height,level);
  if(visible.reduce((s,t)=>s+t.bytes,0)<=budget*.65)break;
  level/=2;
 }
 if(level===1)return {level,visible:[],queue:[]};
 const cx=(rect.sx+rect.ex)/2,cy=(rect.sy+rect.ey)/2;
 const order=(a,b)=>Math.hypot(a.x+a.w/2-cx,a.y+a.h/2-cy)-Math.hypot(b.x+b.w/2-cx,b.y+b.h/2-cy)||a.j-b.j||a.i-b.i;
 visible.sort(order);const keys=new Set(visible.map(t=>t.id));
 return {level,visible,queue:[...visible,...tilesFor(rect,width,height,level,1).filter(t=>!keys.has(t.id)).sort(order)]};
}

// Experimental look-ahead, disabled by default. No visible request may be delayed.
export function motionTiles(previous,rect,now,width,height,level,max=12){
 const w=rect.ex-rect.sx,h=rect.ey-rect.sy,cx=(rect.ex+rect.sx)/2,cy=(rect.ey+rect.sy)/2;
 const next={w,h,cx,cy,now};
 if(!previous||level<2||w<=0||h<=0)return {next,tiles:[]};
 const dt=now-previous.now;
 if(dt<4||dt>100||Math.abs(w-previous.w)>w*.12||Math.abs(h-previous.h)>h*.12)return {next,tiles:[]};
 const vx=(cx-previous.cx)/dt,vy=(cy-previous.cy)/dt;
 if(Math.hypot(vx,vy)<.035)return {next,tiles:[]};
 const distance=Math.hypot(vx,vy)*220,cap=Math.min(256,Math.max(w,h)*1.75),f=Math.min(1,cap/distance),dx=vx*220*f,dy=vy*220*f;
 const future={sx:Math.max(0,rect.sx+dx),sy:Math.max(0,rect.sy+dy),ex:Math.min(width,rect.ex+dx),ey:Math.min(height,rect.ey+dy)};
 const visible=new Set(tilesFor(rect,width,height,level).map(t=>t.id));
 const a=tilesFor(future,width,height,level).filter(t=>!visible.has(t.id));
 a.sort((a,b)=>Math.hypot(a.x+a.w/2-(cx+dx),a.y+a.h/2-(cy+dy))-Math.hypot(b.x+b.w/2-(cx+dx),b.y+b.h/2-(cy+dy)));
 return {next,tiles:a.slice(0,max)};
}

export function ancestorTile(t,l,width,height){
 const span=TILE/l,i=Math.floor(t.x/span),j=Math.floor(t.y/span),x=i*span,y=j*span,w=Math.min(span,width-x),h=Math.min(span,height-y);
 return {id:l+"/"+i+"/"+j,level:l,i,j,x,y,w,h,bytes:(Math.round(w*l)+2*GUTTER)*(Math.round(h*l)+2*GUTTER)*4};
}
// Each target core can resolve to a lower-density asset in a partial manifest.
// Visible requests always beat the prefetch ring; parents are deduplicated.
// Choose shared parents for uncovered native cores. Do not generate another
// parent when a resident ancestor already provides a fallback.
export function coverageParents(plan,width,height,resident){
 const missing=new Set(),parents=new Map(),result=[];
 for(const t of plan.visible){
  if(resident.has(t.id))continue;
  let covered=false;
  for(let l=t.level/2;l>=2;l/=2)if(resident.has(ancestorTile(t,l,width,height).id)){covered=true;break}
  if(covered)continue;
  missing.add(t.id);
  for(let l=t.level/2;l>=2;l/=2){
   const p=ancestorTile(t,l,width,height);let v=parents.get(p.id);
   if(!v){v={tile:p,cores:[]};parents.set(p.id,v)}v.cores.push(t.id);
  }
 }
 // Reward multiple covered cores, but prefer a higher-resolution fallback
 // when coverage is comparable. This is a heuristic, not a timing estimate.
 while(missing.size){
  let best=null,score=0;
  for(const p of parents.values()){
   const n=p.cores.reduce((sum,id)=>sum+Number(missing.has(id)),0);
   const value=n*Math.sqrt(p.tile.level/plan.level);
   if(value>score||(value===score&&best&&p.tile.level>best.tile.level)){score=value;best=p}
  }
  if(!best)break;
  result.push(best.tile);parents.delete(best.tile.id);
  for(const id of best.cores)missing.delete(id);
 }
 return result;
}

export function resolveTiles(plan,width,height,available,resident,budget,coarseFirst=false,coverageFirst=false){
 const visible=new Map(),under=new Map(),wanted=new Map(),prefetch=new Map();
 const permitted=t=>!available||available.has(t.id);
 const chain=t=>{const out=[];for(let l=t.level;l>=2;l/=2){const v=ancestorTile(t,l,width,height);if(permitted(v))out.push(v)}return out};
 for(const t of plan.visible){
  const a=chain(t);if(!a.length)continue;const top=a[0];visible.set(top.id,top);
  if(!resident.has(top.id)){const parent=a.slice(1).find(v=>resident.has(v.id))??(coarseFirst?(a.slice(1).find(v=>v.level<=4)??a[1]):a[1]);if(parent)under.set(parent.id,parent)}
 }
 if(coverageFirst&&!available){
  under.clear();for(const t of coverageParents(plan,width,height,resident))under.set(t.id,t);
 }
 let bytes=[...visible.values()].reduce((s,t)=>s+t.bytes,0);
 // Parent budget may never starve the target working set.
 for(const t of under.values())if(!visible.has(t.id)&&bytes+t.bytes<=budget*.88){wanted.set(t.id,t);bytes+=t.bytes}
 for(const t of visible.values())wanted.set(t.id,t);
 for(const t of plan.queue){const top=chain(t)[0];if(top&&!wanted.has(top.id))prefetch.set(top.id,top)}
 return {visible,under,wanted,queue:[...wanted.values(),...prefetch.values()]};
}

// Adjacent cores must share the exact device-pixel boundary. Preserve the
// gutter as a sampling margin, without antialiased clip cracks.
export function clipCore(ctx,t){
 const m=ctx.getTransform(),{x,y,w,h}=t;
 if((Math.abs(m.b)<1e-8&&Math.abs(m.c)<1e-8)||(Math.abs(m.a)<1e-8&&Math.abs(m.d)<1e-8)){
  const x0=m.a*x+m.c*y+m.e,x1=m.a*(x+w)+m.c*(y+h)+m.e;
  const y0=m.b*x+m.d*y+m.f,y1=m.b*(x+w)+m.d*(y+h)+m.f;
  const l=Math.round(Math.min(x0,x1)),r=Math.round(Math.max(x0,x1)),top=Math.round(Math.min(y0,y1)),bottom=Math.round(Math.max(y0,y1));
  ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(l,top,r-l,bottom-top);ctx.clip();ctx.setTransform(m);
 }else{ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()}
}
// Batch only disjoint core clips of a single opaque ancestor. Integer device
// boundaries are identical to clipCore; arbitrary rotations retain old draws.
export function axisAligned(m){return (Math.abs(m.b)<1e-8&&Math.abs(m.c)<1e-8)||(Math.abs(m.a)<1e-8&&Math.abs(m.d)<1e-8)}
export function clipCores(ctx,tiles,m=ctx.getTransform()){
 ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();
 for(const {x,y,w,h} of tiles){
  const x0=m.a*x+m.c*y+m.e,x1=m.a*(x+w)+m.c*(y+h)+m.e;
  const y0=m.b*x+m.d*y+m.f,y1=m.b*(x+w)+m.d*(y+h)+m.f;
  const l=Math.round(Math.min(x0,x1)),r=Math.round(Math.max(x0,x1)),top=Math.round(Math.min(y0,y1)),bottom=Math.round(Math.max(y0,y1));
  ctx.rect(l,top,r-l,bottom-top);
 }
 ctx.clip();ctx.setTransform(m);
}

// V23 candidate: for ordinary positive axis-aligned landscape cameras,
// perform the same guttered draw in device coordinates. One transform per
// batch rather than two transform changes and a matrix read per bitmap.
// Portrait, arbitrary rotation and nonstandard compositing keep old code.
export function canDeviceBlit(ctx,m){
 return m.b===0&&m.c===0&&m.a>0&&m.d>0&&[m.a,m.d,m.e,m.f].every(Number.isFinite)&&ctx.globalCompositeOperation==="source-over"&&(!ctx.filter||ctx.filter==="none")&&(!ctx.shadowBlur&&!ctx.shadowOffsetX&&!ctx.shadowOffsetY);
}
export function clipDeviceCores(ctx,tiles,m){
 ctx.beginPath();
 for(const {x,y,w,h} of tiles){
  const l=Math.round(m.a*x+m.e),r=Math.round(m.a*(x+w)+m.e),top=Math.round(m.d*y+m.f),bottom=Math.round(m.d*(y+h)+m.f);
  ctx.rect(l,top,r-l,bottom-top);
 }
 ctx.clip();
}
export function drawDeviceBitmap(ctx,v,m){
 const u=v.tile,g=GUTTER/u.level;
 ctx.drawImage(v.bitmap,m.a*(u.x-g)+m.e,m.d*(u.y-g)+m.f,m.a*(u.w+2*g),m.d*(u.h+2*g));
}
export function residentChildren(plan,resident,width,height){
 const ids=new Set(plan.visible.map(t=>t.id)),groups=new Map();
 for(const v of resident.values()){
  if(v.tile.level<=plan.level)continue;
  const p=ancestorTile(v.tile,plan.level,width,height);
  if(!ids.has(p.id))continue;
  if(!groups.has(p.id))groups.set(p.id,[]);groups.get(p.id).push(v);
 }
 for(const values of groups.values())values.sort((a,b)=>a.tile.level-b.tile.level);
 return groups;
}

export class TileCache{
 constructor(budget){this.budget=budget;this.bytes=0;this.items=new Map()}
 get(id){const v=this.items.get(id);if(v){this.items.delete(id);this.items.set(id,v)}return v}
 room(bytes,pinned){
  if(bytes>this.budget)return false;
  let free=this.budget-this.bytes;
  for(const [id,v] of this.items)if(!pinned.has(id))free+=v.bytes;
  return free>=bytes;
 }
 insert(tile,bitmap,pinned,now){
  const bytes=bitmap.width*bitmap.height*4;
  if(this.items.has(tile.id)||!this.room(bytes,pinned)){bitmap.close();return false}
  for(const [id,v] of this.items){if(this.bytes+bytes<=this.budget)break;if(pinned.has(id))continue;v.bitmap.close();this.items.delete(id);this.bytes-=v.bytes}
  this.items.set(tile.id,{tile,bitmap,bytes,now});this.bytes+=bytes;return true;
 }
 resize(budget,preferred=new Set()){
  this.budget=budget;
  for(const protect of [true,false])for(const [id,v] of this.items){
   if(this.bytes<=budget)break;if(protect&&preferred.has(id))continue;
   v.bitmap.close();this.items.delete(id);this.bytes-=v.bytes;
  }
 }
 clear(){for(const v of this.items.values())v.bitmap.close();this.items.clear();this.bytes=0}
}

export class AdaptiveTiles {
 constructor({wake=()=>{},budget=32*1048576,limit=16,variant='wide',manifestUrl=null,predictMotion=false,batchParents=true,coarseFirst=false,coverageFirst=false,retainStale=false,deviceBlit=false,opaqueDownshift=false}={}){
  this.deviceBlit=deviceBlit;this.opaqueDownshift=opaqueDownshift;this.coverageFirst=coverageFirst;this.retainStale=retainStale;this.batchParents=batchParents;this.coarseFirst=coarseFirst;this.predictMotion=predictMotion;this.lastCamera=null;this.manifestUrl=manifestUrl;this.available=null;this.variant=variant;this.wake=wake;this.cache=new TileCache(budget);this.limit=limit;this.level=1;this.epoch=0;this.pinned=new Set();this.queue=[];this.metrics={produced:0,discarded:0,bakeMs:[],errors:0,tileErrors:0,lastTileError:null};
 }
 reset(state){
  this.dispose();this.failed=null;this.available=null;this.level=1;this.state=state;this.width=state.bounds?.width??1400;this.height=state.bounds?.height??900;
  this.metrics={produced:0,discarded:0,bakeMs:[],errors:0,tileErrors:0,lastTileError:null};
  try{
   const w=this.worker=new Worker(new URL(this.manifestUrl?"./approved-tile-worker.mjs":"./tile-worker.mjs",import.meta.url),{type:"module"}),epoch=this.epoch;
   w.onmessage=({data:m})=>{
    if(epoch!==this.epoch||w!==this.worker){m.bitmap?.close();return}
    if(m.type==="ready"){this.available=m.available?new Set(m.available):null;this.ready=true;this.wake();this.pump();return}
    if(m.type==="error"){this.fail(m.message);return}
    // A missing or corrupt pre-baked asset is a local failure, not a failed
    // map. Remove just that key from the available pyramid and replan to its
    // nearest surviving ancestor on the next frame. Do not loop on bad bytes.
    if(m.type==="tile-error"){
     if(!this.manifestUrl||!this.available||!this.active||this.active.id!==m.id){this.fail("unexpected tile error");return}
     this.active=null;this.available.delete(m.id);this.metrics.tileErrors++;this.metrics.lastTileError={id:m.id,message:m.message};
     this.queue=this.queue.filter(t=>t.id!==m.id);this.pinned.delete(m.id);this.wake();return;
    }
    if(m.type!=="tile"){m.bitmap?.close();return}
    const job=this.active;this.active=null;
    if(!job||job.id!==m.id){m.bitmap?.close();this.fail("unexpected tile response");return}
    if(this.queue.some(t=>t.id===job.id)){
     const protectedIds=this.pinned.has(job.id)?this.pinned:new Set([...this.pinned,...this.queue.filter(t=>this.cache.items.has(t.id)).map(t=>t.id)]);
     if(this.cache.insert(job,m.bitmap,protectedIds,performance.now())){
      this.metrics.produced++;this.metrics.bakeMs.push(m.ms);if(this.metrics.bakeMs.length>256)this.metrics.bakeMs.shift();this.wake();
     }else this.metrics.discarded++;
    }else if(this.retainStale&&job.level<=this.limit&&!this.cache.items.has(job.id)&&this.cache.bytes+m.bitmap.width*m.bitmap.height*4<=this.cache.budget*.9){
     // Same map epoch, unused cache space only. Never evict a useful tile for
     // a stale completion; quality reductions and map changes still win.
     if(this.cache.insert(job,m.bitmap,this.pinned,performance.now())){
      this.metrics.produced++;this.metrics.retained=(this.metrics.retained??0)+1;this.wake();
     }else this.metrics.discarded++;
    }else{m.bitmap.close();this.metrics.discarded++}
    this.pump();
   };
   w.onerror=e=>{if(w===this.worker)this.fail(e.message||"worker failed")};
   w.onmessageerror=()=>{if(w===this.worker)this.fail("worker message failed")};
   w.postMessage({type:"init",state:{seed:state.seed,terrain:state.terrain,bounds:state.bounds},manifestUrl:this.manifestUrl?new URL(this.manifestUrl,import.meta.url).href:null});
  }catch(e){this.fail(String(e))}
 }
 setQuality({limit,budget}){
  this.limit=limit;this.cache.resize(budget,this.pinned);
  this.queue=[];this.pinned.clear();this.wake();
 }
 fail(message){this.failed=message;this.metrics.errors++;this.worker?.terminate();this.worker=null;this.active=null;this.ready=false;this.wake()}
 dispose(){this.epoch++;this.worker?.terminate();this.worker=null;this.cache.clear();this.queue=[];this.pinned.clear();this.ready=false;this.active=null;this.state=null;this.downAt=null;this.lastCamera=null}
 pump(){
  if(!this.ready||!this.worker||this.active||this.failed)return;
  const wanted=new Set([...this.pinned,...this.queue.filter(t=>this.cache.items.has(t.id)).map(t=>t.id)]);
  const t=this.queue.find(t=>(!this.available||this.available.has(t.id))&&!this.cache.items.has(t.id)&&this.cache.room(t.bytes,this.pinned)&&(this.pinned.has(t.id)||this.cache.room(t.bytes,wanted)));
  if(!t)return;
  this.active=t;this.worker.postMessage({type:"tile",tile:t,variant:this.variant});
 }
 draw(ctx,rect,density,now=performance.now()){
  if(!this.state)return {level:1,ready:0,total:0,fading:false};
  const target=pickLevel(density,this.level,this.limit),p=planTiles(rect,this.width,this.height,target,this.cache.budget);
  if(p.level<this.level)this.downAt=now;
  else if(p.level>this.level)this.downAt=null;
  this.level=p.level;
  const down=this.downAt!==null&&this.downAt!==undefined&&now-this.downAt<160;
  const children=residentChildren(p,this.cache.items,this.width,this.height);
  if(this.predictMotion&&this.manifestUrl){const m=motionTiles(this.lastCamera,rect,now,this.width,this.height,p.level);this.lastCamera=m.next;p.queue=[...p.visible,...m.tiles,...p.queue]}
  const resolved=resolveTiles(p,this.width,this.height,this.available,this.cache.items,this.cache.budget,this.coarseFirst&&!this.manifestUrl,this.coverageFirst&&!this.manifestUrl);
  this.queue=resolved.queue;this.pinned=new Set(resolved.wanted.keys());
  // Preserve resident lower LODs during promotion, within the budget reserve.
  let pinnedBytes=[...resolved.wanted.values()].reduce((sum,t)=>sum+t.bytes,0);
  for(const t of p.visible){
   const v=this.cache.items.get(t.id);if(v&&now-v.now>=160)continue;
   for(let l=t.level/2;l>=2;l/=2){const a=ancestorTile(t,l,this.width,this.height);
    if(this.cache.items.has(a.id)){
     if(!this.pinned.has(a.id)&&pinnedBytes+a.bytes<=this.cache.budget*.95){this.pinned.add(a.id);pinnedBytes+=a.bytes}
     break
    }
   }
  }
  let ready=0,fading=down,covered=0;
  const matrix=ctx.getTransform(),device=this.deviceBlit&&canDeviceBlit(ctx,matrix),batch=this.batchParents&&axisAligned(matrix),groups=new Map(),layers=[];
  const blit=(v,t,alpha)=>{
   const u=v.tile,l=u.level;ctx.save();
   try{
    ctx.globalAlpha*=alpha;
    if(device){clipDeviceCores(ctx,[t],matrix);drawDeviceBitmap(ctx,v,matrix)}
    else{const guard=GUTTER/l;clipCore(ctx,t);ctx.drawImage(v.bitmap,u.x-guard,u.y-guard,u.w+2*guard,u.h+2*guard)}
   }finally{ctx.restore()}
  };
  // Preserve the original parent/child order and exact integer core clips.
  if(device){ctx.save();ctx.setTransform(1,0,0,1,0,0)}
  try{
  for(const t of p.visible){
   const v=this.cache.get(t.id),opaque=!!(this.opaqueDownshift&&this.available&&down&&v&&now-v.now>=160&&density<=t.level);
   if(opaque)this.metrics.opaqueDownshifts=(this.metrics.opaqueDownshifts??0)+1;
   const alpha=v?Math.min(1,Math.max(0,(now-v.now)/160),down&&!opaque?Math.max(0,(now-this.downAt)/160):1):0;
   let parent=null;
   if(alpha<1)for(let l=t.level/2;l>=2;l/=2){parent=this.cache.get(ancestorTile(t,l,this.width,this.height).id);if(parent){if(batch){let group=groups.get(parent.tile.id);if(!group){group={parent,cores:[]};groups.set(parent.tile.id,group)}group.cores.push(t)}else blit(parent,t,1);break}}
   const keep=alpha<1?children.get(t.id):null;
   const detail=()=>{if(keep)for(const child of keep){const cached=this.cache.get(child.tile.id);if(cached)blit(cached,child.tile,1)}if(v)blit(v,t,alpha)};
   if(batch)layers.push(detail);else detail();
   if(v){ready++;if(alpha<1)fading=true}
   if(v||parent)covered++;
  }
  if(batch){for(const {parent,cores} of groups.values()){
   if(cores.length===1){blit(parent,cores[0],1);continue}
   const u=parent.tile,guard=GUTTER/u.level;ctx.save();
   try{
    if(device){clipDeviceCores(ctx,cores,matrix);drawDeviceBitmap(ctx,parent,matrix)}
    else{clipCores(ctx,cores,matrix);ctx.drawImage(parent.bitmap,u.x-guard,u.y-guard,u.w+2*guard,u.h+2*guard)}
   }finally{ctx.restore()}
  }for(const detail of layers)detail()}
  }finally{if(device)ctx.restore()}
  if(device)this.metrics.deviceFrames=(this.metrics.deviceFrames??0)+1;
  // Distinguish unavailable experimental 16x/32x cores from actual misses.
  // A resolved 8x fallback can be the best authored asset for this location.
  let authored=null;
  if(this.available){
   const levels={};let resident=0;
   for(const t of resolved.visible.values()){
    const v=this.cache.items.get(t.id),key=String(t.level);
    const row=levels[key]??(levels[key]={requested:0,resident:0});
    row.requested++;if(v){row.resident++;resident++}
   }
   authored={requested:resolved.visible.size,resident,levels};
  }
  this.pump();return {level:p.level,ready,covered,total:p.visible.length,fading,bytes:this.cache.bytes,active:this.active?.id??null,...(authored?{authored}:{})};
 }
}
