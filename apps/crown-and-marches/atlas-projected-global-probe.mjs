// Local-only GPU proof of global coarse coverage, not the campaign renderer.
// Sequential bounded sources, one source renderer at a time; implicit outside-world paper.
import {planGlobalRootSources,globalRootView} from './atlas-projected-global-plan.mjs';
import {ProjectedSourceScope} from './atlas-projected-root-plan.mjs';
import {ProjectedTileBank,projectedRect} from './atlas-projected-tiles.mjs';
import {depthSafe} from './atlas-resident-math.mjs';
import {BakedTerrainGL,prepareGeographicCandidate} from './world-rendering-baked.mjs';
import {vertical} from './world-rendering-gl.mjs';
import {runGlobalDemand,verifyPublicHeight} from './atlas-projected-global-demand-probe.mjs';
const mib=1024*1024,raf=()=>new Promise(ok=>requestAnimationFrame(ok));
const stat=a=>{const s=a.slice().sort((x,y)=>x-y),p=q=>s.length?s[Math.ceil(q*s.length)-1]:null;return {n:s.length,p50:p(.5),p95:p(.95),p99:p(.99),max:s.at(-1)??null};};
export async function runProjectedGlobalProbe({current,view,world,viewport,minScale,publicRange,core=128,budget=24*mib,maxSamples=180000,refine=false,groupSize=1}){
 if(!['localhost','127.0.0.1'].includes(location.hostname)||new URLSearchParams(location.search).get('atlas-review')!=='1'||!(budget>0&&budget<=48*mib)||!Number.isSafeInteger(maxSamples)||maxSamples<1000||maxSamples>500000)throw Error('Bounded local Atlas review only');
 const initial=current(),style=initial.style,scope=new ProjectedSourceScope(current,prepareGeographicCandidate),full=scope.identity.full,detail=full?2:4,contourDetail=4;
 const plan=planGlobalRootSources({world,viewport,minScale,publicRange,tilt:style.tilt,datum:style.datum,core,budget,detail,maxSamples});
 const canvas=document.createElement('canvas');canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);
 Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'2147483647',pointerEvents:'none'});canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true}),fb={x:0,y:0,width:canvas.width,height:canvas.height,pixelRatio:1};
 let bank=null,renderer=null,device=null;
 const sources=[],guard=()=>{scope.check();if(!gl||gl.isContextLost()||document.hidden)throw Error('Global probe context invalidated');};
 const started=performance.now();
 try{
  guard();gl.clearColor(.83,.78,.67,1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  bank=new ProjectedTileBank({gl},{core,scale:plan.baseScale,tilt:style.tilt,datum:style.datum,budget,world,range:publicRange,depthSafe,fixedLod:0});
  for(const entry of plan.sources){
   guard();const at=performance.now(),result=await scope.build(view,entry.bounds,{vertical,detail,contourDetail});guard();
   if(!scope.accepts(result))throw Error('Global source scope lost');
   const t=result.terrain,s=t.stats;
   if(!full&&!s.chartedFine)throw Error('Restricted root source not charted');
   const heights=verifyPublicHeight(t,publicRange);
   if(!Number.isFinite(s.bytes)||s.bytes>64*mib)throw Error('Source byte cap exceeded');
   const prepMs=performance.now()-at,drawAt=performance.now();
   try{
    renderer=new BakedTerrainGL(canvas,t,{chunked:true,adaptive:true,sharedPrograms:true,preserveDrawingBuffer:true});if(renderer.gl!==gl)throw Error('Context changed');device=renderer.device;
    bank.renderer=renderer;bank.prepare([[entry.tile]],{...view,fullRaster:false});gl.finish();guard();
    if(gl.getError()!==gl.NO_ERROR||renderer.lastDraw?.lod!==0)throw Error('Root raster error');
    sources.push({key:entry.tile.key,bounds:t.bounds,samples:entry.samples,prepMs,uploadMs:renderer.uploadMs,rasterMs:performance.now()-drawAt,bytes:s.bytes,peakSourceBytes:s.peakSourceBytes??null,chartedFine:!!s.chartedFine,minZ:heights.min,maxZ:heights.max});
   }finally{bank.renderer={gl};renderer?.dispose();renderer=null;}
   await raf();guard();
  }
  if(bank.tiles.size!==plan.sources.length)throw Error('Global root inventory incomplete');
  const buildMs=performance.now()-started;
  const pose=(x,y,s)=>({...view,x,y,s,datum:style.datum,fullRaster:false});
  const draw=p=>{guard();const rect=projectedRect(p,style.tilt,fb),tiles=globalRootView(plan,rect);return bank.draw(p,fb,tiles);};
  const [x0,y0,x1,y1]=world,X=x1-x0,Y=y1-y0;
  const route=Array.from({length:90},(_,i)=>{const f=i/89;return pose(x0+X*f,y0+Y*(.5-.45*Math.cos(f*Math.PI*2)),minScale*(1+3*Math.sin(Math.PI*f)**2));});
  const counts=[],gaps=[],submits=[];draw(route[0]);await raf();await raf();let prev=await raf(),begin=prev;
  for(const p of route){const at=performance.now();counts.push(draw(p));submits.push(performance.now()-at);const now=await raf();gaps.push(now-prev);prev=now;}
  const elapsed=prev-begin;guard();if(gl.getError()!==gl.NO_ERROR)throw Error('Global route WebGL error');
  const samples=[];
  for(const p of [pose(x0,y0,minScale),pose((x0+x1)/2,(y0+y1)/2,minScale),pose(x1,y1,minScale),pose(view.x,view.y,Math.max(minScale,plan.baseScale*2))]){
   const tiles=draw(p);gl.finish();guard();const pixels=new Uint8Array(fb.width*fb.height*4);gl.readPixels(0,0,fb.width,fb.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let nonPaper=0,alphaBad=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]!==255)alphaBad++;if(Math.abs(pixels[i]-212)>2||Math.abs(pixels[i+1]-199)>2||Math.abs(pixels[i+2]-171)>2)nonPaper++;}
   if(alphaBad||gl.getError()!==gl.NO_ERROR)throw Error('Global sample invalid');
   samples.push({pose:{x:p.x,y:p.y,s:p.s},tiles,nonPaper,alphaBad,png:canvas.toDataURL('image/png').split(',')[1]});
  }
  if(!samples.some(s=>s.nonPaper>0))throw Error('All root samples are blank');
  const demand=refine?await runGlobalDemand({scope,plan,view,canvas,gl,fb,guard,drawBase:draw,groupSize}):null;
  guard();if(bank.tiles.size!==plan.sources.length)throw Error('Pinned global root inventory changed');
  return {scope:'isolated global coarse terrain only, no live overlays or exact receipt',full,detail,contourDetail,world,domain:plan.domain,extent:plan.extent,baseScale:plan.baseScale,core,rootCount:plan.roots.length,sourceCount:plan.sources.length,implicitPaperRoots:plan.roots.length-plan.sources.length,rootBytes:plan.rootBytes,textureCount:bank.tiles.size,budget,sourceSampleCap:maxSamples,totalSamples:plan.totalSamples,peakSourceBytes:Math.max(...sources.map(s=>s.bytes)),buildMs,sources,device,route:{frames:route.length,fps:route.length*1000/elapsed,raf:stat(gaps),submit:stat(submits),minDraws:Math.min(...counts),maxDraws:Math.max(...counts)},samples,demand};
 }finally{scope.close();renderer?.dispose();bank?.dispose();canvas.remove();gl?.getExtension('WEBGL_lose_context')?.loseContext();}
}
