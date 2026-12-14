// Real global root + on-demand fine textures, one authorized source at a time.
// Diagnostic only: no live overlays, camera changes or exact game receipts.
import {planFineRegion,ScopedFineInventory} from './atlas-projected-global-demand.mjs';
import {ProjectedTileBank,projectedRect,tileFootprint,nominalBytes,covers} from './atlas-projected-tiles.mjs';
import {depthSafe} from './atlas-resident-math.mjs';
import {BakedTerrainGL} from './world-rendering-baked.mjs';
import {vertical} from './world-rendering-gl.mjs';
const mib=1024*1024,raf=()=>new Promise(ok=>requestAnimationFrame(ok));
function tileSource(tile,{world,scale,tilt,datum,range,core,gutter=2,halo=2,detail=8}){
 const f=tileFootprint(tile,scale,gutter,tilt,datum,range,world),bounds=[Math.max(world[0],Math.floor(f[0])-halo),Math.max(world[1],Math.floor(f[1])-halo),Math.min(world[2],Math.ceil(f[2])+halo),Math.min(world[3],Math.ceil(f[3])+halo)];
 const samples=((bounds[2]-bounds[0])*detail+1)*((bounds[3]-bounds[1])*detail+1);
 if(!covers(bounds,f)||samples>180000)throw Error('Canonical fine tile source exceeds cap');
 return {bounds,samples};
}
export function verifyPublicHeight(terrain,range){
 let min=Infinity,max=-Infinity;
 const scan=(a,stride)=>{for(let i=2;i<a.length;i+=stride){const z=a[i];if(!Number.isFinite(z))throw Error('Non-finite terrain height');min=Math.min(min,z);max=Math.max(max,z);}};
 for(const l of terrain.lods)scan(l.vertices,3);
 for(const c of terrain.contours?.chunks??[])scan(c.vertices,6);
 if(!Number.isFinite(min)||min<range.minZ-1e-5||max>range.maxZ+1e-5)throw Error('Public height bound exceeded by actual geometry');
 return {min,max};
}
export async function runGlobalDemand({scope,plan,view,canvas,gl,fb,guard,drawBase}){
 const {world,tilt,datum,publicRange:range,budget}=plan,ratio=view.pixelRatio??view.viewport?.pixelRatio??1,scale=view.s*ratio,core=256,detail=8,contourDetail=8,lod=view.lod??2;
 const [x0,y0,x1,y1]=world,remoteX=view.x<(x0+x1)/2?x0+(x1-x0)*.8:x0+(x1-x0)*.2,remoteY=view.y<(y0+y1)/2?y0+(y1-y0)*.8:y0+(y1-y0)*.2;
 const pose=(x,y)=>({...view,x,y,s:scale,fullRaster:false,datum});
 const capital=pose(view.x,view.y),remote=pose(remoteX,remoteY),destinations=[capital,remote,capital,capital];
 const options={world,scale,core,tilt,datum,range,detail,maxSamples:500000},requests=destinations.map(p=>planFineRegion({...options,rect:projectedRect(p,tilt,fb)}));
 const maxView=Math.max(...requests.map(p=>p.tiles.length)),slotBytes=(core+4)**2*4,depthBytes=(core+4)**2*2,maxSlots=Math.min(maxView+2,Math.floor((budget-plan.rootBytes-depthBytes)/slotBytes));
 if(maxSlots<maxView||!maxView)throw Error('Fine view cannot fit allocated budget');
 const inv=new ScopedFineInventory({identity:scope.id,maxSlots}),bank=new ProjectedTileBank({gl},{core,scale,tilt,datum,budget:budget-plan.rootBytes,world,range,depthSafe,fixedLod:lod});
 const visits=[],sample=(png=true)=>{gl.finish();guard();const a=new Uint8Array(fb.width*fb.height*4);gl.readPixels(0,0,fb.width,fb.height,gl.RGBA,gl.UNSIGNED_BYTE,a);if(gl.getError()!==gl.NO_ERROR)throw Error('Fine sample read failed');return {a,png:png?canvas.toDataURL('image/png').split(',')[1]:null};};
 const delta=(a,b)=>{if(a.length!==b.length)throw Error('Pixel dimensions changed');let changed=0,max=0,sum=0;for(let i=0;i<a.length;i+=4){let d=0;for(let k=0;k<4;k++){const n=Math.abs(a[i+k]-b[i+k]);d=Math.max(d,n);sum+=n;}if(d)changed++;max=Math.max(max,d);}return {pixels:a.length/4,changed,max,meanAbsolute:sum/a.length};};
 const draw=p=>{guard();drawBase(p);const visible=planFineRegion({...options,rect:projectedRect(p,tilt,fb)}).tiles.filter(t=>inv.tiles.has(t.key));if(visible.length)bank.draw(p,fb,visible,{clear:false});return visible.length;};
 let first=null,peakBytes=plan.rootBytes+depthBytes,peakSource=0;
 try{
  for(let i=0;i<destinations.length;i++){
   guard();const p=destinations[i],req=requests[i],q=inv.plan(req.tiles,scope.id);drawBase(p);await raf();guard();const coarse=sample(),at=performance.now();
   for(const t of q.evict){if(!bank.evict(t))throw Error('GPU fine eviction diverged');inv.remove(t,scope.id);}
   for(const t of q.resident)inv.touch(t,scope.id);
   const builds=[],coverage=[draw(p)];await raf();
   for(const t of q.missing){
    guard();const src=tileSource(t,options),started=performance.now(),sourceView={...p,s:p.s/ratio};
    const result=await scope.build(sourceView,src.bounds,{vertical,detail,contourDetail});guard();
    if(!scope.accepts(result))throw Error('Fine source scope lost');
    const terrain=result.terrain,stats=terrain.stats,heights=verifyPublicHeight(terrain,range);
    if(!scope.identity.full&&!stats.chartedFine)throw Error('Restricted fine source not charted');
    if(!Number.isFinite(stats.bytes)||stats.bytes>32*mib||!terrain.lods[lod])throw Error('Fine source size or geometry LOD invalid');
    peakSource=Math.max(peakSource,stats.bytes);let renderer=null;
    try{
     renderer=new BakedTerrainGL(canvas,terrain,{chunked:true,adaptive:true,sharedPrograms:true,preserveDrawingBuffer:true});
     if(renderer.gl!==gl)throw Error('Fine context changed');bank.renderer=renderer;
     bank.prepare([[t]],p);gl.finish();guard();if(gl.getError()!==gl.NO_ERROR||renderer.lastDraw.lod!==lod)throw Error('Fine tile raster failed');
     inv.commit(t,scope.id);builds.push({key:t.key,bounds:src.bounds,samples:src.samples,bytes:stats.bytes,chartedFine:!!stats.chartedFine,heights,ms:performance.now()-started});
    }finally{bank.renderer={gl};renderer?.dispose();}
    if(bank.tiles.size!==inv.tiles.size)throw Error('Fine inventory diverged');
    peakBytes=Math.max(peakBytes,plan.rootBytes+nominalBytes(bank.tiles.size,core));
    if(peakBytes>budget)throw Error('Global + fine nominal budget exceeded');
    coverage.push(draw(p));await raf();
   }
   const refineMs=performance.now()-at;
   if(draw(p)!==req.tiles.length)throw Error('Fine view incomplete');
   const fine=sample();if(i===0)first=fine.a;
   const revisit=i>=2?delta(first,fine.a):null;
   if(i>=2&&revisit.changed!==0)throw Error('Same-pose canonical fine raster changed after cache traversal');
   visits.push({index:i,pose:{x:p.x,y:p.y,s:p.s},tiles:req.tiles.length,reused:q.resident.length,built:q.missing.length,evicted:q.evict.length,refineMs,coverage,inventory:inv.report(),builds,coarseVsFine:delta(coarse.a,fine.a),revisit,coarsePng:coarse.png,finePng:fine.png});
  }
  if(!inv.evictions||visits.at(-1).built!==0||visits.at(-1).reused!==visits.at(-1).tiles)throw Error('Cross-region eviction or warm-cache reuse was not exercised');
  return {scope:'isolated global base plus canonical fine tiles; no live overlays',scale,core,lod,detail,contourDetail,rootBytes:plan.rootBytes,peakNominalBytes:peakBytes,peakSourceBytes:peakSource,maxSlots,inventory:inv.report(),visits};
 }finally{bank.dispose();}
}
