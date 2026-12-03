// Projected world-space cache for the existing Alder Relief renderer.
// Material shader, terrain mesh and existing miniature pixels are unchanged.
// The GPU-to-2D transfer happens only at preparation; never per camera tick
// once the axis is prepared. At rest the exact DPR viewport is regenerated
// at the original material sampling density. No simulated camera or state.
const S=Math.sin(Math.PI/3);
export const projectionKey=(c,w,h,d)=>[c.axis,c.u,c.v,c.k,w,h,d].join('|');
export function bounds(c,w,h){return {u:c.u-w/(2*c.k),v:c.v-h/(2*c.k),r:c.u+w/(2*c.k),b:c.v+h/(2*c.k)}}
const time=()=>performance.now();
const detailDelay=180;
// Chromium amortizes larger native-density readbacks efficiently; WebKit's
// transfer path uses smaller bounded strips to cap each restoration stage.
// Unknown engines take the conservative budget; sampling density is unchanged.
const chromiumBrandNames=new Set(['chromium','googlechrome','microsoftedge','opera','brave']);
function normalizedBrand(brand){
 return typeof brand==='string'?brand.toLowerCase().replace(/[^a-z]/g,''):''
}
export function detailStripPixelBudget(navigatorLike=globalThis.navigator){
 const userAgent=String(navigatorLike?.userAgent||'');
 // Every iOS browser is WebKit, including wrappers whose product names contain
 // Chrome or Edge. Check their engine-specific tokens before consulting brands.
 if(/(?:\bCriOS\/|\bEdgiOS\/|\bFxiOS\/|\bOPiOS\/|\biPhone\b|\biPad\b|\biPod\b)/i.test(userAgent))return 98304;
 const brands=navigatorLike?.userAgentData?.brands;
 if(Array.isArray(brands)){
  const realBrands=brands.map(entry=>normalizedBrand(entry?.brand)).filter(brand=>brand&&brand!=='notabrand');
  if(realBrands.length)return realBrands.some(brand=>chromiumBrandNames.has(brand))?294912:98304
 }
 // Chrome/Chromium plus AppleWebKit compatibility tokens identify Blink UAs.
 // iOS Chrome/Edge use CriOS/EdgiOS instead and were rejected above.
 const blink=/\bAppleWebKit\/[\d.]+/i.test(userAgent)&&/\b(?:Chrome|Chromium)\/[\d.]+/i.test(userAgent);
 return blink?294912:98304
}
const detailPixelsPerStrip=detailStripPixelBudget();
const terrainMetrics=()=>({gpuSubmitMs:0,glCallMs:0,glResizeMs:0,glValidationMs:0,transferMs:0,transfers:0,gpuRedrawn:0,terrainComposeMs:0,detailStepMs:0,detailStage:null});
function surface(w,h,alpha=false){const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w));canvas.height=Math.max(1,Math.round(h));return {canvas,ctx:canvas.getContext('2d',{alpha})}}
function drop(o){if(o?.canvas)o.canvas.width=o.canvas.height=1}
function rectForAxis(F,mesh,axis,pad=0){return axis==='wide'?{u:-pad,v:-pad,r:F.W+pad,b:F.H+pad}:axis==='tall'?{u:-F.H-pad,v:-pad,r:pad,b:F.W+pad}:{u:-F.H-pad,v:-mesh.height[1]/2-pad,r:pad,b:F.W*S-mesh.height[0]/2+pad}}
function regionCamera(c,r,ppm){return {...c,u:(r.u+r.r)/2,v:(r.v+r.b)/2,k:ppm}}
function intersects(a,b){return a.u<b.r&&a.r>b.u&&a.v<b.b&&a.b>b.v}
function contains(a,b){return a.u<=b.u+1e-8&&a.v<=b.v+1e-8&&a.r>=b.r-1e-8&&a.b>=b.b-1e-8}
export function paintRegion(ctx,img,view,k){
 const r=img.rect;if(!intersects(r,view))return false;
 const u=Math.max(r.u,view.u),v=Math.max(r.v,view.v),right=Math.min(r.r,view.r),bottom=Math.min(r.b,view.b);
 const sx=(u-r.u)*img.canvas.width/(r.r-r.u),sy=(v-r.v)*img.canvas.height/(r.b-r.v),sw=(right-u)*img.canvas.width/(r.r-r.u),sh=(bottom-v)*img.canvas.height/(r.b-r.v);
 if(sw<=0||sh<=0)return false;
 ctx.drawImage(img.canvas,sx,sy,sw,sh,(u-view.u)*k,(v-view.v)*k,(right-u)*k,(bottom-v)*k);return true
}
export class ReliefTerrainCache{
 constructor(relief,F){this.relief=relief;this.F=F;this.base=new Map();this.detail=null;this.key=null;this.changedAt=0;this.pending=false;this.copies=0;this.frames=0;this.stepSerial=0}
 capture(cam,w,h,d,rect,kind,metrics){
  const start=time(),changed=this.relief.draw(cam,w,h,d,kind);metrics.glCallMs+=time()-start;metrics.gpuSubmitMs+=this.relief.frameMs;metrics.glResizeMs+=this.relief.resizeMs||0;metrics.glValidationMs+=this.relief.validationMs||0;
  const W=this.relief.canvas.width,H=this.relief.canvas.height,img=surface(W,H);let t=time();
  img.ctx.drawImage(this.relief.canvas,0,0);metrics.transferMs+=time()-t;this.copies++;metrics.transfers++;metrics.gpuRedrawn+=Number(changed);
  return {...img,rect,axis:cam.axis,ppm:cam.k*d,bytes:W*H*4}
 }
 prepareBase(c,metrics){
  if(this.base.has(c.axis)){const a=this.base.get(c.axis);this.base.delete(c.axis);this.base.set(c.axis,a);return a}
  // 1.5 projected pixels/metre is above both overview fit densities.
  // This image is a movement preview, never a settled close-quality claim.
  const ppm=1.5,r=rectForAxis(this.F,this.relief.mesh,c.axis,4),W=Math.ceil((r.r-r.u)*ppm),H=Math.ceil((r.b-r.v)*ppm);
  r.r=r.u+W/ppm;r.b=r.v+H/ppm;
  const img=this.capture(regionCamera(c,r,ppm),W,H,1,r,'world-base',metrics);this.base.set(c.axis,img);while(this.base.size>2){const old=this.base.keys().next().value;drop(this.base.get(old));this.base.delete(old)}return img
 }
 cancelDetail(){
  const work=this.work;
  if(!work)return;
  const gl=this.relief.gl;
  if(work.fence)gl.deleteSync(work.fence);
  if(work.buffer)gl.deleteBuffer(work.buffer);
  drop(work.image);this.work=null
 }
 prepareDetail(c,w,h,d,key,metrics){
  const gl=this.relief.gl,t=time();
  if(!this.work){
   const W=Math.round(w*d),H=Math.round(h*d);
   this.work={rect:bounds(c,W/d,H/d),W,H,row:0,image:surface(W,H)};
  }
  const work=this.work,{W,H}=work,stride=W*4;
  if(work.fence){
   const status=gl.clientWaitSync(work.fence,0,0);
   metrics.detailStage='wait';metrics.detailStepMs=time()-t;
   if(status===gl.TIMEOUT_EXPIRED)return;
   if(status===gl.WAIT_FAILED)throw Error('Alder Relief readback fence failed');
   gl.deleteSync(work.fence);work.fence=null;
   const rows=work.rows;
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,work.buffer);
   try{gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,work.pixels,0,rows*stride)}
   finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
   // WebGL rows are bottom-up. Publish only when all flipped rows exist.
   const data=work.image.ctx.createImageData(W,rows);
   for(let y=0;y<rows;y++)data.data.set(work.pixels.subarray(y*stride,(y+1)*stride),(rows-y-1)*stride);
   work.image.ctx.putImageData(data,0,work.row);
   work.row+=rows;metrics.detailStage='readback';metrics.transferMs=metrics.detailStepMs=time()-t;
   if(work.row===H){
    drop(this.detail);
    this.detail={...work.image,rect:work.rect,key,axis:c.axis,ppm:c.k*d,bytes:W*H*4};
    work.image=null;this.cancelDetail();this.copies++;metrics.transfers++;metrics.detailStage='complete';return
   }
   if(metrics.detailStepMs>=6)return
  }
  // Submit another bounded strip as soon as the previous one has been
  // collected, without extending frames already spent on CPU conversion.
  const rows=Math.min(Math.max(1,Math.floor(detailPixelsPerStrip/W)),H-work.row);
  const tile={...c,v:c.v+(work.row+(rows-H)/2)/(c.k*d)},start=time();
  const changed=this.relief.draw(tile,W/d,rows/d,d,'settled-detail');
  metrics.glCallMs=time()-start;metrics.gpuSubmitMs=this.relief.frameMs;
  metrics.glResizeMs=this.relief.resizeMs;metrics.glValidationMs=this.relief.validationMs;
  metrics.gpuRedrawn=Number(changed);
  const packStart=time();
  if(!work.buffer){
   work.buffer=gl.createBuffer();
   if(!work.buffer)throw Error('Alder Relief readback buffer unavailable');
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,work.buffer);
   gl.bufferData(gl.PIXEL_PACK_BUFFER,rows*stride,gl.STREAM_READ);
   work.pixels=new Uint8Array(rows*stride)
  }else gl.bindBuffer(gl.PIXEL_PACK_BUFFER,work.buffer);
  try{gl.readPixels(0,0,W,rows,gl.RGBA,gl.UNSIGNED_BYTE,0)}
  finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
  metrics.transferMs+=time()-packStart;
  work.rows=rows;work.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!work.fence)throw Error('Alder Relief readback fence unavailable');
  gl.flush();metrics.detailStage=work.row?'advance':'draw';metrics.detailStepMs=time()-t
 }
 advanceDetail(now,metrics=terrainMetrics()){
  if(!this.pending||now-this.changedAt<detailDelay)return false;
  const {c,w,h,d,key}=this.request;
  this.prepareDetail(c,w,h,d,key,metrics);
  this.step={serial:++this.stepSerial,at:time(),...metrics};
  this.pending=this.detail?.key!==key;
  return !this.pending
 }
 draw(ctx,c,w,h,d,now=time()){
  const metrics=terrainMetrics();
  const key=projectionKey(c,w,h,d),changed=key!==this.key;
  if(changed){this.cancelDetail();this.key=key;this.changedAt=now;this.request={c,w,h,d,key}}
  const base=this.prepareBase(c,metrics);
  this.pending=this.detail?.key!==key;
  this.advanceDetail(now,metrics);
  const ready=!this.pending,view=bounds(c,w,h);let t=time();
  // Explicit clear handles off-map regions; no missing pixels or stale camera.
  ctx.fillStyle='#2c322d';ctx.fillRect(0,0,w,h);
  const detail=this.detail?.axis===c.axis?this.detail:null;
  if(ready){
   // The staged strips use the same native sampling lattice as the viewport.
   paintRegion(ctx,detail,view,c.k)
  }else{
   // Reuse exact nearby detail when possible; otherwise compose the full
   // projection at its prepared density. No on-motion shader/transfer.
   const usable=detail&&detail.ppm>=c.k*d*.5&&detail.ppm<=c.k*d*2;
   if(!usable||!contains(detail.rect,view))paintRegion(ctx,base,view,c.k);
   if(usable)paintRegion(ctx,detail,view,c.k)
  }
  metrics.terrainComposeMs=time()-t;this.frames++;
  return {...metrics,reused:!changed,detailReady:ready,quality:ready?'native-density':'motion-preview',baseDensity:base.ppm,detailDensity:detail?.ppm||null,cacheBytes:[...this.base.values()].reduce((n,o)=>n+o.bytes,0)+(this.detail?.bytes||0),totalTransfers:this.copies,frames:this.frames}
 }
 dispose(){this.cancelDetail();for(const o of this.base.values())drop(o);this.base.clear();drop(this.detail);this.detail=null;this.pending=false}
}
// Independent world-space vegetation cache. Reuses the actual deterministic
// tree placements, authored sprites, canopy scale and anchor. At rest the
// exact existing viewport tree pass is kept. At tactical/close scales the
// renderer continues to sort each visible tree with physical troops.
export class ReliefVegetationCache{
 constructor(F,t,tiles,assets,height,canopyWidth,reference){this.F=F;this.t=t;this.tiles=tiles;this.assets=assets;this.height=height;this.width=canopyWidth;this.reference=reference;this.axes=new Map();this.exact=null;this.coords=new WeakMap();this.builds=0}
 point(o,axis){let p=this.coords.get(o);if(!p){const h=this.height(this.F,this.t,o.x,o.y);p={wide:{u:o.x,v:o.y},tall:{u:-o.y,v:o.x},tactical:{u:-o.y,v:o.x*S-h*.5}};this.coords.set(o,p)}return p[axis]}
 visible(c,w,h){const list=[];for(const o of this.tiles.vegetation(c,w,h,!this.reference)){const a=this.assets[o.kind];if(!a)continue;const {u,v}=this.point(o,c.axis),p={x:w/2+(u-c.u)*c.k,y:h/2+(v-c.v)*c.k},k=c.k*o.scale,span=a.meta.height*k;if(p.x<-span||p.x>w+span||p.y<-span||p.y>h+span)continue;list.push({p,k,kind:o.kind,width:this.width(o.kind,o.scale,!this.reference),u,v,source:o})}return list}
 sprite(ctx,o){const {im,meta}=this.assets[o.kind],s=o.k/meta.ppm;ctx.drawImage(im,o.p.x-meta.anchor[0]*s*o.width,o.p.y-meta.anchor[1]*s,im.width*s*o.width,im.height*s)}
 buildAxis(axis){
  if(this.axes.has(axis)){const a=this.axes.get(axis);this.axes.delete(axis);this.axes.set(axis,a);return a}
  const F=this.F,ppm=1.5,all=this.tiles.vegetation({axis:'wide',k:1,x:F.W/2,y:F.H/2},F.W,F.H,!this.reference),groups=new Map();
  for(const o of all){const a=this.assets[o.kind];if(!a)continue;const q=this.point(o,axis),width=this.width(o.kind,o.scale,!this.reference),s=o.scale/a.meta.ppm,idx=Math.floor(q.v/32),list=groups.get(idx)||[];
   list.push({u:q.u,v:q.v,kind:o.kind,width,scale:o.scale,source:o,rect:{u:q.u-a.meta.anchor[0]*s*width,v:q.v-a.meta.anchor[1]*s,r:q.u+(a.im.width-a.meta.anchor[0])*s*width,b:q.v+(a.im.height-a.meta.anchor[1])*s}});groups.set(idx,list)
  }
  const bands=new Map();let bytes=0,count=0;
  for(const [idx,list] of [...groups].sort((a,b)=>a[0]-b[0])){
   list.sort((a,b)=>a.v-b.v);
   const rect={u:Math.floor(Math.min(...list.map(o=>o.rect.u))*ppm-1)/ppm,v:Math.floor(Math.min(...list.map(o=>o.rect.v))*ppm-1)/ppm,r:Math.ceil(Math.max(...list.map(o=>o.rect.r))*ppm+1)/ppm,b:Math.ceil(Math.max(...list.map(o=>o.rect.b))*ppm+1)/ppm};
   const img=surface((rect.r-rect.u)*ppm,(rect.b-rect.v)*ppm,true);
   for(const o of list)this.sprite(img.ctx,{p:{x:(o.u-rect.u)*ppm,y:(o.v-rect.v)*ppm},k:ppm*o.scale,kind:o.kind,width:o.width});
   const band={...img,rect,axis,ppm,list,minV:list[0].v,maxV:list.at(-1).v,bytes:img.canvas.width*img.canvas.height*4};bands.set(idx,band);bytes+=band.bytes;count+=list.length
  }
  const result={bands,axis,ppm,count,bytes};this.axes.set(axis,result);this.builds++;
  while(this.axes.size>2){const old=this.axes.keys().next().value;for(const band of this.axes.get(old).bands.values())drop(band);this.axes.delete(old)}
  return result
 }
 bytes(){return [...this.axes.values()].reduce((n,o)=>n+o.bytes,0)+(this.exact?.bytes||0)}
 drawStrategic(ctx,c,w,h,d,detailReady,metrics){
  const key=projectionKey(c,w,h,d);let started=time();const img=this.buildAxis(c.axis);metrics.vegetationBuildMs+=time()-started;
  if(detailReady&&this.exact?.key!==key){
   started=time();const list=this.visible(c,w,h);list.sort((a,b)=>a.p.y-b.p.y);const layer=surface(Math.round(w*d),Math.round(h*d),true);layer.ctx.setTransform(d,0,0,d,0,0);
   metrics.vegetationBuildMs+=time()-started;started=time();for(const o of list)this.sprite(layer.ctx,o);metrics.vegetationDrawMs+=time()-started;
   drop(this.exact);this.exact={...layer,key,count:list.length,bytes:layer.canvas.width*layer.canvas.height*4}
  }
  let count=0;started=time();
  if(detailReady&&this.exact?.key===key){ctx.drawImage(this.exact.canvas,0,0,w,h);count=this.exact.count;metrics.vegetationBlits++}
  else{const view=bounds(c,w,h);for(const band of img.bands.values())if(paintRegion(ctx,band,view,c.k)){metrics.vegetationBlits++;count+=band.list.filter(o=>intersects(o.rect,view)).length}}
  metrics.vegetationDrawMs+=time()-started;metrics.vegetationCacheBytes=this.bytes();metrics.vegetationCacheBuilds=this.builds;metrics.vegetationWorldCount=img.count;return count
 }
 batchTrees(trees,items,c,w,h,metrics){
  // On moving mid-scale views use a cached depth band only when all
  // overlapping visible sprites are present and no troop anchor cuts it.
  // Close views and settled views always retain individual depth sorting.
  const start=time(),view=bounds(c,w,h),axis=this.buildAxis(c.axis),groups=new Map(),selected=new Set(trees.map(o=>o.source)),dynamic=[],bands=[];
  for(const tree of trees){const idx=Math.floor(tree.v/32),list=groups.get(idx)||[];list.push(tree);groups.set(idx,list)}
  for(const [idx,list] of groups){const band=axis.bands.get(idx);if(!band||list.length<4){dynamic.push(...list);continue}
   const y0=(band.minV-c.v)*c.k+h/2-1,y1=(band.maxV-c.v)*c.k+h/2+1;
   if(items.some(o=>o.y>=y0&&o.y<=y1)||band.list.some(o=>!selected.has(o.source)&&intersects(o.rect,view))){dynamic.push(...list);continue}
   bands.push({y:(y0+y1)/2,treeBand:band,count:list.length})
  }
  metrics.vegetationBuildMs+=time()-start;metrics.vegetationCacheBytes=this.bytes();metrics.vegetationCacheBuilds=this.builds;return {dynamic,bands}
 }
 dispose(){for(const o of this.axes.values())for(const band of o.bands.values())drop(band);this.axes.clear();drop(this.exact);this.exact=null;this.coords=new WeakMap()}
}
