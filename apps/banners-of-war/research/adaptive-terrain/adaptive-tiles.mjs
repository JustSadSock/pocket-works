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
 clear(){for(const v of this.items.values())v.bitmap.close();this.items.clear();this.bytes=0}
}

export class AdaptiveTiles {
 constructor({wake=()=>{},budget=32*1048576,limit=16,variant='wide',manifestUrl=null}={}){
  this.manifestUrl=manifestUrl;this.available=null;this.variant=variant;this.wake=wake;this.cache=new TileCache(budget);this.limit=limit;this.level=1;this.epoch=0;this.pinned=new Set();this.queue=[];this.metrics={produced:0,discarded:0,bakeMs:[],errors:0};
 }
 reset(state){
  this.dispose();this.failed=null;this.available=null;this.level=1;this.state=state;this.width=state.bounds?.width??1400;this.height=state.bounds?.height??900;
  this.metrics={produced:0,discarded:0,bakeMs:[],errors:0};
  try{
   const w=this.worker=new Worker(new URL(this.manifestUrl?"./approved-tile-worker.mjs":"./tile-worker.mjs",import.meta.url),{type:"module"}),epoch=this.epoch;
   w.onmessage=({data:m})=>{
    if(epoch!==this.epoch||w!==this.worker){m.bitmap?.close();return}
    if(m.type==="ready"){this.available=m.available?new Set(m.available):null;this.ready=true;this.wake();this.pump();return}
    if(m.type==="error"){this.fail(m.message);return}
    if(m.type!=="tile"){m.bitmap?.close();return}
    const job=this.active;this.active=null;
    if(!job||job.id!==m.id){m.bitmap?.close();this.fail("unexpected tile response");return}
    if(this.queue.some(t=>t.id===job.id)){
     const protectedIds=this.pinned.has(job.id)?this.pinned:new Set([...this.pinned,...this.queue.filter(t=>this.cache.items.has(t.id)).map(t=>t.id)]);
     if(this.cache.insert(job,m.bitmap,protectedIds,performance.now())){
      this.metrics.produced++;this.metrics.bakeMs.push(m.ms);if(this.metrics.bakeMs.length>256)this.metrics.bakeMs.shift();this.wake();
     }else this.metrics.discarded++;
    }else{m.bitmap.close();this.metrics.discarded++}
    this.pump();
   };
   w.onerror=e=>{if(w===this.worker)this.fail(e.message||"worker failed")};
   w.onmessageerror=()=>{if(w===this.worker)this.fail("worker message failed")};
   w.postMessage({type:"init",state:{seed:state.seed,terrain:state.terrain,bounds:state.bounds},manifestUrl:this.manifestUrl?new URL(this.manifestUrl,import.meta.url).href:null});
  }catch(e){this.fail(String(e))}
 }
 fail(message){this.failed=message;this.metrics.errors++;this.worker?.terminate();this.worker=null;this.active=null;this.ready=false;this.wake()}
 dispose(){this.epoch++;this.worker?.terminate();this.worker=null;this.cache.clear();this.queue=[];this.pinned.clear();this.ready=false;this.active=null;this.state=null}
 pump(){
  if(!this.ready||!this.worker||this.active||this.failed)return;
  const wanted=new Set([...this.pinned,...this.queue.filter(t=>this.cache.items.has(t.id)).map(t=>t.id)]);
  const t=this.queue.find(t=>(!this.available||this.available.has(t.id))&&!this.cache.items.has(t.id)&&this.cache.room(t.bytes,this.pinned)&&(this.pinned.has(t.id)||this.cache.room(t.bytes,wanted)));
  if(!t)return;
  this.active=t;this.worker.postMessage({type:"tile",tile:t,variant:this.variant});
 }
 draw(ctx,rect,density,now=performance.now()){
  if(!this.state||this.failed)return {level:1,ready:0,total:0,fading:false};
  const target=pickLevel(density,this.level,this.limit),p=planTiles(rect,this.width,this.height,target,this.cache.budget);
  this.level=p.level;this.queue=p.queue;this.pinned=new Set(p.visible.map(t=>t.id));
  for(const t of p.visible){const v=this.cache.items.get(t.id);if(v&&now-v.now>=160)continue;
   for(let l=t.level/2;l>=2;l/=2){const size=TILE/l,id=l+"/"+Math.floor(t.x/size)+"/"+Math.floor(t.y/size);if(this.cache.items.has(id)){this.pinned.add(id);break}}
  }
  let ready=0,fading=false;
  const blit=(v,t,alpha)=>{
   const u=v.tile,l=u.level;ctx.save();ctx.globalAlpha*=alpha;
   const guard=GUTTER/l;ctx.beginPath();ctx.rect(t.x,t.y,t.w,t.h);ctx.clip();ctx.drawImage(v.bitmap,u.x-guard,u.y-guard,u.w+2*guard,u.h+2*guard);ctx.restore();
  };
  for(const t of p.visible){
   const v=this.cache.get(t.id),alpha=v?Math.min(1,Math.max(0,(now-v.now)/160)):0;
   if(alpha<1)for(let l=t.level/2;l>=2;l/=2){const size=TILE/l,id=l+"/"+Math.floor(t.x/size)+"/"+Math.floor(t.y/size),parent=this.cache.get(id);if(parent){blit(parent,t,1);break}}
   if(v){ready++;blit(v,t,alpha);if(alpha<1)fading=true}
  }
  this.pump();return {level:p.level,ready,total:p.visible.length,fading,bytes:this.cache.bytes,active:this.active?.id??null};
 }
}
