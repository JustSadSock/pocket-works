// Local opt-in global transition layer on the real campaign WebGL context.
// The coarse layer is never an exact receipt, never used for interactive picking,
// and never mixed with city/road geometry from a stale region.
import {RootMeshProjection} from './atlas-root-mesh-projection.mjs';
import {planGlobalRootSources,globalRootView} from './atlas-projected-global-plan.mjs';
import {ProjectedSourceScope} from './atlas-projected-root-plan.mjs';
import {ProjectedTileBank,projectedRect} from './atlas-projected-tiles.mjs';
import {depthSafe} from './atlas-resident-math.mjs';
import {BakedTerrainGL,prepareGeographicCandidate,rasterView,viewportFramebufferRect} from './world-rendering-baked.mjs';
import {vertical} from './world-rendering-gl.mjs';
import {verifyPublicHeight} from './atlas-projected-global-demand-probe.mjs';
const mib=1024*1024,raf=()=>new Promise(ok=>requestAnimationFrame(ok));
export class GlobalTransitionLayer{
 constructor({current,canvas,gl,view,world,minScale,viewport,core=128,budget=24*mib,overlays=false}){
  this.canvas=canvas;this.gl=gl;this.current=current;this.scope=new ProjectedSourceScope(current,prepareGeographicCandidate);
  const style=current().style,full=this.scope.identity.full,detail=full?2:4,publicRange={minZ:-1,maxZ:32};
  this.plan=planGlobalRootSources({world,viewport,minScale,tilt:style.tilt,datum:style.datum,publicRange,core,budget,detail,maxSamples:180000});
  this.overlayEnabled=overlays===true;this.mesh=this.overlayEnabled?new RootMeshProjection(this.plan):null;
  this.view=view;this.size=[canvas.width,canvas.height];this.full=full;this.detail=detail;this.ready=false;this.closed=false;this.frames=0;this.built=0;this.bank=null;
 }
 check(){
  if(this.closed||this.gl.isContextLost()||this.canvas.width!==this.size[0]||this.canvas.height!==this.size[1])throw new DOMException('Global transition context changed','AbortError');
  this.scope.check();
 }
 async prime(){
  const p=this.plan,g=this.gl,at=performance.now();
  this.check();
  this.bank=new ProjectedTileBank({gl:g},{core:p.core,scale:p.baseScale,tilt:p.tilt,datum:p.datum,budget:p.budget,world:p.world,range:p.publicRange,depthSafe,fixedLod:0});
  try{
   for(const src of p.sources){
    this.check();const result=await this.scope.build(this.view,src.bounds,{vertical,detail:this.detail,contourDetail:4});this.check();
    const t=result.terrain;verifyPublicHeight(t,p.publicRange);
    if(!this.scope.accepts(result)||!this.full&&!t.stats.chartedFine||!Number.isFinite(t.stats.bytes)||t.stats.bytes>64*mib)throw Error('Invalid scoped root source');
    let renderer=null;
    try{renderer=new BakedTerrainGL(this.canvas,t,{chunked:true,adaptive:true,sharedPrograms:true,preserveDrawingBuffer:true});if(renderer.gl!==g)throw Error('Root context mismatch');this.bank.renderer=renderer;this.bank.prepare([[src.tile]],{...this.view,fullRaster:false});g.finish();this.check();if(g.getError()!==g.NO_ERROR||renderer.lastDraw.lod!==0)throw Error('Global root raster failed');this.mesh?.add(src.tile,t);this.built++;}
    finally{if(this.bank)this.bank.renderer={gl:g};renderer?.dispose();}
    await raf();
   }
   this.check();if(this.bank.tiles.size!==p.sources.length)throw Error('Incomplete global roots');
   this.ready=true;this.primeMs=performance.now()-at;return this.report();
  }catch(e){this.dispose();throw e;}
 }
 draw(request){
  this.check();if(!this.ready||request.tilt!==this.plan.tilt||request.width!==this.size[0]||request.height!==this.size[1])return null;
  const at=performance.now(),view=rasterView({...request.view,s:request.view.s*request.view.viewport.pixelRatio},request.tilt),fb=viewportFramebufferRect(request.width,request.height,view.viewport),rect=projectedRect(view,request.tilt,fb),tiles=globalRootView(this.plan,rect);
  this.bank.draw(view,fb,tiles);return {sequence:++this.frames,requestId:request.id,tiles:tiles.length,full:this.full,ms:performance.now()-at,rootBytes:this.plan.rootBytes,preview:true,overlayEnabled:this.overlayEnabled};
 }
 report(){return {ready:this.ready,closed:this.closed,full:this.full,built:this.built,roots:this.plan.sources.length,rootBytes:this.plan.rootBytes,primeMs:this.primeMs??null,frames:this.frames,projection:this.mesh?.report()??null};}
 dispose(){if(this.closed)return;this.closed=true;this.ready=false;this.scope.close();this.mesh?.clear();this.bank?.dispose();this.bank=null;}
}
