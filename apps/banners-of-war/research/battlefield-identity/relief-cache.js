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
 // These iOS product tokens identify WebKit wrappers, not Blink engines.
 // Check them before Client Hints so a product brand cannot override the engine.
 if(/(?:\bCriOS\/|\bEdgiOS\/|\bFxiOS\/|\bOPiOS\/)/i.test(userAgent))return 98304;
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
const terrainMetrics=()=>({
 gpuSubmitMs:0,glCallMs:0,glResizeMs:0,glValidationMs:0,transferMs:0,transfers:0,gpuRedrawn:0,terrainComposeMs:0,terrainBlits:0,terrainBlitSourcePixels:0,terrainBlitDestinationPixels:0,terrainSurfaceCount:0,terrainSurfacePixels:0,terrainSurfaceBytes:0,terrainSurfaceMaxWidth:0,terrainSurfaceMaxHeight:0,vegetationBlitSourcePixels:0,vegetationBlitDestinationPixels:0,vegetationSurfaceCount:0,vegetationSurfacePixels:0,vegetationSurfaceBytes:0,vegetationSurfaceMaxWidth:0,vegetationSurfaceMaxHeight:0,vegetationVisibleCount:0,detailStepMs:0,detailStage:null,
 detailBudgetPixels:detailPixelsPerStrip,detailWidth:0,detailHeight:0,detailDpr:0,detailPixels:0,detailWorkPixels:0,detailReusedPixels:0,detailRegionCount:0,
 detailStripCount:0,detailStripIndex:0,detailStripRegionIndex:0,detailStripWidth:0,detailStripRows:0,detailStripPixels:0,
 detailFencePolls:0,detailFencePollsTotal:0,detailFencePollCpuMs:0,detailFencePollCpuMsTotal:0,detailFenceElapsedMs:0,
 completedStripIndex:0,completedStripWidth:0,completedStripRows:0,completedStripPixels:0,completedFencePolls:0,completedFenceElapsedMs:0,
 gpuSubmitCpuMs:0,readPixelsSubmitMs:0,getBufferSubDataMs:0,detailPublishMs:0,detailGpuTimerStatus:'unsupported'
});
export function detailReusePlan(previous,view,W,H,ppm,axis,maxPixels=detailPixelsPerStrip){
 if(!previous?.canvas||!previous?.rect||previous.axis!==axis)return null;
 if(previous.canvas.width!==W||previous.canvas.height!==H||Math.abs(previous.ppm-ppm)>1e-8)return null;
 const source=previous.rect;
 if(Math.abs((source.r-source.u)*ppm-W)>1e-4||Math.abs((source.b-source.v)*ppm-H)>1e-4)return null;
 const dx=(view.u-source.u)*ppm,dy=(view.v-source.v)*ppm;
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx-Math.round(dx))>1e-4||Math.abs(dy-Math.round(dy))>1e-4)return null;
 const overlap={u:Math.max(view.u,source.u),v:Math.max(view.v,source.v),r:Math.min(view.r,source.r),b:Math.min(view.b,source.b)};
 if(overlap.r<=overlap.u||overlap.b<=overlap.v)return null;
 const regions=[];
 const add=rect=>{
  if(rect.r<=rect.u||rect.b<=rect.v)return;
  const destX=Math.round((rect.u-view.u)*ppm),destY=Math.round((rect.v-view.v)*ppm);
  const width=Math.round((rect.r-rect.u)*ppm),height=Math.round((rect.b-rect.v)*ppm);
  if(width>0&&height>0)regions.push({rect,destX,destY,width,height});
 };
 if(view.v<source.v)add({u:view.u,v:view.v,r:view.r,b:Math.min(view.b,source.v)});
 if(view.b>source.b)add({u:view.u,v:Math.max(view.v,source.b),r:view.r,b:view.b});
 if(view.u<source.u)add({u:view.u,v:overlap.v,r:Math.min(view.r,source.u),b:overlap.b});
 if(view.r>source.r)add({u:Math.max(view.u,source.r),v:overlap.v,r:view.r,b:overlap.b});
 const missingPixels=regions.reduce((sum,region)=>sum+region.width*region.height,0);
 if(!missingPixels||missingPixels>maxPixels)return null;
 return {dxPixels:Math.round(dx),dyPixels:Math.round(dy),missingPixels,reusedPixels:W*H-missingPixels,regions};
}

function surface(w,h,alpha=false){const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w));canvas.height=Math.max(1,Math.round(h));return {canvas,ctx:canvas.getContext('2d',{alpha})}}
function drop(o){if(o?.canvas)o.canvas.width=o.canvas.height=1}
function rectForAxis(F,mesh,axis,pad=0){return axis==='wide'?{u:-pad,v:-pad,r:F.W+pad,b:F.H+pad}:axis==='tall'?{u:-F.H-pad,v:-pad,r:pad,b:F.W+pad}:{u:-F.H-pad,v:-mesh.height[1]/2-pad,r:pad,b:F.W*S-mesh.height[0]/2+pad}}
function regionCamera(c,r,ppm){return {...c,u:(r.u+r.r)/2,v:(r.v+r.b)/2,k:ppm}}
function intersects(a,b){return a.u<b.r&&a.r>b.u&&a.v<b.b&&a.b>b.v}
function contains(a,b){return a.u<=b.u+1e-8&&a.v<=b.v+1e-8&&a.r>=b.r-1e-8&&a.b>=b.b-1e-8}
export function paintRegion(ctx,img,view,k,metrics=null,layer='terrain',dpr=1,clip=null){
 const r=img.rect,limit=clip||r;if(!intersects(limit,view))return false;
 const u=Math.max(limit.u,view.u),v=Math.max(limit.v,view.v),right=Math.min(limit.r,view.r),bottom=Math.min(limit.b,view.b);
 const sx=(u-r.u)*img.canvas.width/(r.r-r.u),sy=(v-r.v)*img.canvas.height/(r.b-r.v),sw=(right-u)*img.canvas.width/(r.r-r.u),sh=(bottom-v)*img.canvas.height/(r.b-r.v);
 if(sw<=0||sh<=0)return false;
 if(metrics){
  const suffix=layer==='terrain'?'terrain':'vegetation';
  metrics[suffix+'Blits']=(metrics[suffix+'Blits']||0)+1;
  metrics[suffix+'BlitSourcePixels']=(metrics[suffix+'BlitSourcePixels']||0)+sw*sh;
  metrics[suffix+'BlitDestinationPixels']=(metrics[suffix+'BlitDestinationPixels']||0)+(right-u)*k*(bottom-v)*k*dpr*dpr;
 }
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
   const W=Math.round(w*d),H=Math.round(h*d),ppm=c.k*d,rect=bounds(c,W/d,H/d);
   // Chromium reuses the exact native-pixel overlap after integer-aligned pans.
   // WebKit and unknown engines retain the established bounded full-viewport path.
   const reuse=detailPixelsPerStrip===294912
    ?detailReusePlan(this.detail,rect,W,H,ppm,c.axis,detailPixelsPerStrip)
    :null;
   const image=surface(W,H);
   if(reuse)paintRegion(image.ctx,this.detail,rect,ppm);
   const regions=reuse?reuse.regions:[{rect,destX:0,destY:0,width:W,height:H}];
   const workPixels=regions.reduce((sum,region)=>sum+region.width*region.height,0);
   const stripCount=regions.reduce((sum,region)=>sum+Math.ceil(region.height/Math.max(1,Math.floor(detailPixelsPerStrip/region.width))),0);
   this.work={rect,W,H,d,ppm,row:0,regionIndex:0,regions,image,buffer:null,bufferBytes:0,pixels:null,fence:null,stripIndex:0,stripCount,workPixels,reusedPixels:W*H-workPixels,totalFencePolls:0};
  }
  const work=this.work;
  metrics.detailWidth=work.W;metrics.detailHeight=work.H;metrics.detailDpr=work.d;metrics.detailPixels=work.W*work.H;
  metrics.detailBudgetPixels=detailPixelsPerStrip;metrics.detailWorkPixels=work.workPixels;metrics.detailReusedPixels=work.reusedPixels;
  metrics.detailRegionCount=work.regions.length;metrics.detailStripCount=work.stripCount;
  metrics.detailGpuTimerStatus=this.relief.gpuStatus||'unsupported';
  if(work.fence){
   const pollStart=time(),status=gl.clientWaitSync(work.fence,0,0),pollMs=time()-pollStart;
   work.pollsForStrip=(work.pollsForStrip||0)+1;work.totalFencePolls++;
   work.fencePollCpuMs=(work.fencePollCpuMs||0)+pollMs;
   metrics.detailStripIndex=work.stripIndex;metrics.detailStripRegionIndex=work.regionIndex+1;
   metrics.detailStripWidth=work.stripWidth;metrics.detailStripRows=work.stripRows;metrics.detailStripPixels=work.stripPixels;
   metrics.detailFencePolls=work.pollsForStrip;metrics.detailFencePollsTotal=work.totalFencePolls;
   metrics.detailFencePollCpuMs=pollMs;metrics.detailFencePollCpuMsTotal=work.fencePollCpuMs;
   metrics.detailFenceElapsedMs=time()-work.fenceSubmittedAt;
   if(status===gl.TIMEOUT_EXPIRED){metrics.detailStage='wait';metrics.detailStepMs=time()-t;return}
   if(status===gl.WAIT_FAILED)throw Error('Alder Relief readback fence failed');
   const completedStripIndex=work.stripIndex,completedPolls=work.pollsForStrip,completedFenceElapsed=time()-work.fenceSubmittedAt;
   gl.deleteSync(work.fence);work.fence=null;
   const region=work.regions[work.regionIndex],rows=work.stripRows,width=work.stripWidth,stride=width*4,byteLength=rows*stride;
   const readStart=time();
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,work.buffer);
   try{gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,work.pixels,0,byteLength)}
   finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
   metrics.getBufferSubDataMs=time()-readStart;
   const publishStart=time(),data=work.image.ctx.createImageData(width,rows);
   for(let y=0;y<rows;y++)data.data.set(work.pixels.subarray(y*stride,(y+1)*stride),(rows-y-1)*stride);
   work.image.ctx.putImageData(data,region.destX,region.destY+work.row);
   metrics.detailPublishMs=time()-publishStart;
   metrics.transferMs=metrics.getBufferSubDataMs+metrics.detailPublishMs;
   metrics.completedStripIndex=completedStripIndex;metrics.completedStripWidth=width;metrics.completedStripRows=rows;metrics.completedStripPixels=width*rows;
   metrics.completedFencePolls=completedPolls;metrics.completedFenceElapsedMs=completedFenceElapsed;
   work.row+=rows;
   if(work.row>=region.height){work.regionIndex++;work.row=0}
   if(work.regionIndex===work.regions.length){
    drop(this.detail);
    this.detail={...work.image,rect:work.rect,key,axis:c.axis,ppm:work.ppm,bytes:work.W*work.H*4};
    work.image=null;this.cancelDetail();this.copies++;metrics.transfers++;metrics.detailStage='complete';metrics.detailStepMs=time()-t;return
   }
   metrics.detailStage='readback';metrics.detailStepMs=time()-t;
   if(metrics.detailStepMs>=6)return
  }
  const region=work.regions[work.regionIndex],rows=Math.min(Math.max(1,Math.floor(detailPixelsPerStrip/region.width)),region.height-work.row);
  const stripRect={u:region.rect.u,v:region.rect.v+work.row/work.ppm,r:region.rect.r,b:region.rect.v+(work.row+rows)/work.ppm};
  const tile={...c,u:(stripRect.u+stripRect.r)/2,v:(stripRect.v+stripRect.b)/2},start=time();
  const changed=this.relief.draw(tile,region.width/work.d,rows/work.d,work.d,'settled-detail');
  metrics.glCallMs=time()-start;metrics.gpuSubmitCpuMs=metrics.glCallMs;
  metrics.gpuSubmitMs=this.relief.frameMs;metrics.glResizeMs=this.relief.resizeMs||0;metrics.glValidationMs=this.relief.validationMs||0;
  metrics.gpuRedrawn=Number(changed);
  const packStart=time(),byteLength=region.width*rows*4;
  if(!work.buffer){work.buffer=gl.createBuffer();if(!work.buffer)throw Error('Alder Relief readback buffer unavailable');work.bufferBytes=0}
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,work.buffer);
  if(work.bufferBytes<byteLength){gl.bufferData(gl.PIXEL_PACK_BUFFER,byteLength,gl.STREAM_READ);work.bufferBytes=byteLength}
  work.pixels=new Uint8Array(byteLength);
  try{gl.readPixels(0,0,region.width,rows,gl.RGBA,gl.UNSIGNED_BYTE,0)}
  finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
  metrics.readPixelsSubmitMs=time()-packStart;
  work.stripRows=rows;work.stripWidth=region.width;work.stripPixels=rows*region.width;
  work.stripIndex++;work.pollsForStrip=0;work.fencePollCpuMs=0;
  work.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!work.fence)throw Error('Alder Relief readback fence unavailable');
  gl.flush();work.fenceSubmittedAt=time();
  metrics.detailStage=work.stripIndex===1?'draw':'advance';
  metrics.detailStripIndex=work.stripIndex;metrics.detailStripRegionIndex=work.regionIndex+1;
  metrics.detailStripWidth=region.width;metrics.detailStripRows=rows;metrics.detailStripPixels=work.stripPixels;
  metrics.detailStepMs=time()-t
 }
 advanceDetail(now,metrics=terrainMetrics()){
  if(!this.pending||now-this.changedAt<detailDelay)return false;
  const {c,w,h,d,key}=this.request;
  this.prepareDetail(c,w,h,d,key,metrics);
  this.step={serial:++this.stepSerial,at:time(),...metrics};
  this.pending=this.detail?.key!==key;
  return !this.pending
 }
 draw(ctx,c,w,h,d,now=time(),diagnostic=false){
  const metrics=terrainMetrics();
  const key=projectionKey(c,w,h,d),changed=key!==this.key;
  if(changed){this.cancelDetail();this.key=key;this.changedAt=now;this.request={c,w,h,d,key}}
  const base=this.prepareBase(c,metrics);
  this.pending=this.detail?.key!==key;
  this.advanceDetail(now,metrics);
  const ready=!this.pending,view=bounds(c,w,h);let t=time();
  if(diagnostic){
   const surfaces=[...this.base.values(),...(this.detail?[this.detail]:[])];
   metrics.terrainSurfaceCount=surfaces.length;
   metrics.terrainSurfacePixels=surfaces.reduce((n,o)=>n+o.canvas.width*o.canvas.height,0);
   metrics.terrainSurfaceBytes=surfaces.reduce((n,o)=>n+(o.bytes||o.canvas.width*o.canvas.height*4),0);
   metrics.terrainSurfaceMaxWidth=Math.max(0,...surfaces.map(o=>o.canvas.width));
   metrics.terrainSurfaceMaxHeight=Math.max(0,...surfaces.map(o=>o.canvas.height));
  }
  // Explicit clear handles off-map regions; no missing pixels or stale camera.
  ctx.fillStyle='#2c322d';ctx.fillRect(0,0,w,h);
  const detail=this.detail?.axis===c.axis?this.detail:null,measure=diagnostic?metrics:null;
  if(ready){
   // The staged strips use the same native sampling lattice as the viewport.
   paintRegion(ctx,detail,view,c.k,measure,'terrain',d)
  }else{
   // Reuse exact nearby detail when possible; otherwise compose the full
   // projection at its prepared density. No on-motion shader/transfer.
   const usable=detail&&detail.ppm>=c.k*d*.5&&detail.ppm<=c.k*d*2;
   if(!usable||!contains(detail.rect,view))paintRegion(ctx,base,view,c.k,measure,'terrain',d);
   if(usable)paintRegion(ctx,detail,view,c.k,measure,'terrain',d)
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
// Review-only preflight: read each original band's alpha once via a temporary
// canvas. Keep every nonzero-alpha pixel; only cut through wide empty gutters.
export function sparseBandPlan(data,width,height,pad=16){
 const pixels=width*height;
 if(data.length!==pixels*4)throw Error('Invalid RGBA band');
 const occupied=new Uint8Array(pixels),rows=new Uint32Array(height),cols=new Uint32Array(width);
 let nonzero=0,partial=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,a=data[i*4+3];if(a){occupied[i]=1;rows[y]++;cols[x]++;nonzero++;if(a<255)partial++}
 }
 function tight(r){
  let l=r.x+r.w,t=r.y+r.h,rr=-1,b=-1;
  for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)if(occupied[y*width+x]){l=Math.min(l,x);rr=Math.max(rr,x);t=Math.min(t,y);b=Math.max(b,y)}
  if(rr<0)return null;
  const x=Math.max(r.x,l-pad),y=Math.max(r.y,t-pad);
  return {x,y,w:Math.min(r.x+r.w,rr+1+pad)-x,h:Math.min(r.y+r.h,b+1+pad)-y}
 }
 const area=r=>r?r.w*r.h:0;
 function bestSplit(r){
  let best=null;
  for(const horizontal of [false,true]){
   const n=horizontal?r.h:r.w,offset=horizontal?r.y:r.x,counts=new Uint32Array(n);
   for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)if(occupied[y*width+x])counts[(horizontal?y:x)-offset]++;
   for(let i=0;i<n;){if(counts[i]){i++;continue}let j=i+1;while(j<n&&!counts[j])j++;
    if(i>0&&j<n&&j-i>=2*pad+8){
     const cut=Math.floor((i+j)/2),a=tight(horizontal?{...r,h:cut}:{...r,w:cut}),b=tight(horizontal?{...r,y:r.y+cut,h:r.h-cut}:{...r,x:r.x+cut,w:r.w-cut});
     const gain=area(r)-area(a)-area(b);
     if(a&&b&&gain>=Math.max(512,area(r)*.08)&&(!best||gain>best.gain))best={a,b,gain};
    }i=j
   }
  }return best
 }
 const full={x:0,y:0,w:width,h:height},first=tight(full),regions=first?[first]:[];
 // Single fixed candidate: no more than three regions per band.
 while(regions.length&&regions.length<3){
  const plans=regions.map(bestSplit);let i=-1;for(let j=0;j<plans.length;j++)if(plans[j]&&(i<0||plans[j].gain>plans[i].gain))i=j;
  if(i<0)break;regions.splice(i,1,plans[i].a,plans[i].b)
 }
 return {width,height,pixels,nonzero,transparent:pixels-nonzero,partial,occupancy:nonzero/pixels,rows:[...rows],columns:[...cols],regions,regionPixels:regions.reduce((n,r)=>n+area(r),0)}
}
function sparseRegionWorld(band,r){
 const b=band.rect,dx=(b.r-b.u)/band.canvas.width,dy=(b.b-b.v)/band.canvas.height;
 return {u:b.u+r.x*dx,v:b.v+r.y*dy,r:b.u+(r.x+r.w)*dx,b:b.v+(r.y+r.h)*dy}
}
function sparseArea(rect,view,k,d,sourceDensityX,sourceDensityY){
 const width=Math.max(0,Math.min(rect.r,view.r)-Math.max(rect.u,view.u)),height=Math.max(0,Math.min(rect.b,view.b)-Math.max(rect.v,view.v));
 return {calls:Number(width>0&&height>0),source:width*height*sourceDensityX*sourceDensityY,destination:width*height*k*k*d*d}
}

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
 inspectSparse(c,w,h,d){
  const axis=this.buildAxis(c.axis),started=time(),bands=[];
  for(const [id,band] of axis.bands){
   const width=band.canvas.width,height=band.canvas.height,copy=surface(width,height,true);
   copy.ctx.drawImage(band.canvas,0,0);
   const plan=sparseBandPlan(copy.ctx.getImageData(0,0,width,height).data,width,height);
   drop(copy);const worldRegions=plan.regions.map(r=>sparseRegionWorld(band,r));
   band.sparseRegions=worldRegions;bands.push({id,rect:band.rect,...plan,worldRegions});
  }
  const samples=[];
  for(const factor of [1,1.05,.95])for(const [x,y] of [[0,0],[-22,-12],[22,12],[-88,48],[88,-48]]){
   const camera={...c,k:c.k*factor,u:c.u+x/c.k,v:c.v+y/c.k},view=bounds(camera,w,h);
   const baseline={calls:0,source:0,destination:0},sparse={calls:0,source:0,destination:0};
   for(const band of bands){
    const sx=band.width/(band.rect.r-band.rect.u),sy=band.height/(band.rect.b-band.rect.v);
    const add=(into,r)=>{const a=sparseArea(r,view,camera.k,d,sx,sy);for(const key of Object.keys(into))into[key]+=a[key]};
    add(baseline,band.rect);for(const r of band.worldRegions)add(sparse,r)
   }
   samples.push({factor,x,y,baseline,sparse,sourceReduction:1-sparse.source/baseline.source,destinationReduction:1-sparse.destination/baseline.destination})
  }
  const pixels=bands.reduce((n,b)=>n+b.pixels,0),transparent=bands.reduce((n,b)=>n+b.transparent,0),regionPixels=bands.reduce((n,b)=>n+b.regionPixels,0);
  const minReduction=Math.min(...samples.map(s=>s.destinationReduction)),maxCallRatio=Math.max(...samples.map(s=>s.sparse.calls/s.baseline.calls));
  return {axis:c.axis,camera:c,viewport:{w,h,d},trees:axis.count,pixels,transparent,occupancy:1-transparent/pixels,regionPixels,bands,samples,elapsedMs:time()-started,pad:16,minimumScaleRatio:.25,gate:{minReduction,maxCallRatio,passed:minReduction>=.25&&maxCallRatio<=2&&samples.every(s=>c.k*s.factor*d/axis.ppm>=.25),rule:'at least 25% destination reduction in every sampled viewport; at most 2x draw calls; scale ratio >= .25'}};
 }
 bytes(){return [...this.axes.values()].reduce((n,o)=>n+o.bytes,0)+(this.exact?.bytes||0)}
 drawStrategic(ctx,c,w,h,d,detailReady,metrics,diagnostic={}){
  const key=projectionKey(c,w,h,d);let started=time();const img=this.buildAxis(c.axis);metrics.vegetationBuildMs+=time()-started;
  if(diagnostic.enabled){
   const surfaces=[...img.bands.values(),...(this.exact?[this.exact]:[])];
   metrics.vegetationSurfaceCount=surfaces.length;
   metrics.vegetationSurfacePixels=surfaces.reduce((n,o)=>n+o.canvas.width*o.canvas.height,0);
   metrics.vegetationSurfaceBytes=surfaces.reduce((n,o)=>n+(o.bytes||o.canvas.width*o.canvas.height*4),0);
   metrics.vegetationSurfaceMaxWidth=Math.max(0,...surfaces.map(o=>o.canvas.width));
   metrics.vegetationSurfaceMaxHeight=Math.max(0,...surfaces.map(o=>o.canvas.height));
  }
  if(detailReady&&this.exact?.key!==key){
   started=time();const list=this.visible(c,w,h);list.sort((a,b)=>a.p.y-b.p.y);const layer=surface(Math.round(w*d),Math.round(h*d),true);layer.ctx.setTransform(d,0,0,d,0,0);
   metrics.vegetationBuildMs+=time()-started;started=time();for(const o of list)this.sprite(layer.ctx,o);metrics.vegetationDrawMs+=time()-started;
   drop(this.exact);this.exact={...layer,key,count:list.length,bytes:layer.canvas.width*layer.canvas.height*4}
  }
  let count=0;started=time();
  const sparse=diagnostic.sparseVegetation&&c.k*d/img.ppm>=.25&&[...img.bands.values()].every(b=>Array.isArray(b.sparseRegions));
  if(diagnostic.enabled){metrics.vegetationSparseActive=0;metrics.vegetationSparseRectangles=sparse?[...img.bands.values()].reduce((n,b)=>n+b.sparseRegions.length,0):0;metrics.vegetationSparseMetadataBytes=metrics.vegetationSparseRectangles*4*8}
  if(detailReady&&this.exact?.key===key){
   count=this.exact.count;
   if(!diagnostic.skipVegetation){
    ctx.drawImage(this.exact.canvas,0,0,w,h);metrics.vegetationBlits++;
    if(diagnostic.enabled){
     metrics.vegetationBlitSourcePixels+=this.exact.canvas.width*this.exact.canvas.height;
     metrics.vegetationBlitDestinationPixels+=Math.round(w*d)*Math.round(h*d);
    }
   }
  }else{
   const view=bounds(c,w,h);
   for(const band of img.bands.values()){
    if(!intersects(band.rect,view))continue;
    count+=band.list.filter(o=>intersects(o.rect,view)).length;
    if(!diagnostic.skipVegetation){
     if(sparse){
      // Same source canvas and affine mapping, disjoint rectangles separated by
      // transparent gutters. Preserve complete band order and all alpha edges.
      metrics.vegetationSparseActive=1;
      for(const region of band.sparseRegions){
       const drawn=paintRegion(ctx,band,view,c.k,diagnostic.enabled?metrics:null,'vegetation',d,region);
       if(drawn&&!diagnostic.enabled)metrics.vegetationBlits++
      }
     }else{
      const drawn=paintRegion(ctx,band,view,c.k,diagnostic.enabled?metrics:null,'vegetation',d);
      if(drawn&&!diagnostic.enabled)metrics.vegetationBlits++
     }
    }
   }
  }
  metrics.vegetationDrawMs+=time()-started;metrics.vegetationCacheBytes=this.bytes();metrics.vegetationCacheBuilds=this.builds;metrics.vegetationWorldCount=img.count;metrics.vegetationVisibleCount=count;return count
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
