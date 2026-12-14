// Experimental local, immutable full-knowledge terrain only; never publishes game receipts.
import {BakedTerrainGL,rasterView,viewportFramebufferRect} from './world-rendering-baked.mjs';
import {depthSafe} from './atlas-resident-math.mjs';
import {ProjectedTileBank,projectedRect,tileFootprint,covers} from './atlas-projected-tiles.mjs';
import {ProjectedHierarchy} from './atlas-projected-hierarchy.mjs';
const raf=()=>new Promise(ok=>requestAnimationFrame(ok));
const mib=1024*1024;
const stats=a=>{const s=a.slice().sort((x,y)=>x-y),p=n=>s.length?s[Math.ceil(s.length*n)-1]:null;return {p50:p(.5),p95:p(.95),p99:p(.99),max:s.at(-1)??null,over100:s.filter(x=>x>=100).length};};
export class StreamingProjectedSurface{
 constructor(renderer,{domain,baseScale,core=128,levels=3,budget=24*mib,identity,world,range,tilt,datum=0}){
  this.renderer=renderer;this.gl=renderer.gl;this.h=new ProjectedHierarchy({domain,baseScale,core,levels,budget,identity});this.world=world;this.range=range;this.tilt=tilt;this.datum=datum;this.banks=[];this.fence=null;this.rejected=new Set();this.builds=0;this.polls=0;this.failures=[];this.pendingAt=null;
  try{for(let i=0;i<levels;i++)this.banks.push(new ProjectedTileBank(renderer,{core,scale:this.h.scale(i),tilt,datum,budget,world,range,depthSafe}));}catch(e){this.dispose();throw e;}
 }
 canBuild(t,view){
  const bank=this.banks[t.level],cs=Math.sqrt(1-this.tilt*this.tilt),pose={...view,x:(t.rect[0]+t.rect[2])/2,y:(t.rect[1]+t.rect[3])/(2*cs),s:bank.scale,datum:this.datum},f=tileFootprint(t,bank.scale,bank.gutter,this.tilt,this.datum,this.range,this.world);
  return covers(this.renderer.terrain.bounds,f)&&depthSafe(this.renderer.terrain.bounds,this.range,pose,this.tilt);
 }
 prime(view){
  if(!this.h.root.every(t=>this.canBuild(t,view)))throw Error('Primed root tiles exceed available Genesis region; select another scene or smaller core');
  this.banks[0].prepare([this.h.root],view);
  this.gl.finish(); // cold prime only; excluded from all motion measurements
  if(this.gl.isContextLost()||this.gl.getError()!==this.gl.NO_ERROR)throw Error('Root preparation failed');
  for(const t of this.h.root)this.h.prime(t);
 }
 poll(identity){
  this.h.assertIdentity(identity);if(!this.fence)return false;
  const g=this.gl,status=g.clientWaitSync(this.fence,0,0);this.polls++;
  if(status===g.TIMEOUT_EXPIRED)return false;
  const tile=this.h.pending;g.deleteSync(this.fence);this.fence=null;
  if(status!==g.ALREADY_SIGNALED&&status!==g.CONDITION_SATISFIED){this.banks[tile.level].evict(tile);this.h.abort(tile);throw Error('Tile completion wait failed');}
  this.h.complete(tile,identity);this.builds++;this.pendingAt=null;return true;
 }
 draw(view,viewport,identity){
  const p=this.h.plan(projectedRect(view,this.tilt,viewport),view.s,identity);
  let draws=0;for(let i=0;i<p.layers.length;i++)if(p.layers[i].length)draws+=this.banks[i].draw(view,viewport,p.layers[i],{clear:i===0});
  return {plan:p,draws,refined:p.refined,total:p.total,target:p.target};
 }
 schedule(plan,view,identity){
  this.h.assertIdentity(identity);if(this.fence||this.h.pending||this.gl.isContextLost())return null;
  const missing=[];for(const t of plan.missing){if(this.rejected.has(t.id))continue;if(!this.canBuild(t,view)){this.rejected.add(t.id);continue;}missing.push(t);}
  const job=this.h.reserve({...plan,missing});if(!job)return null;
  const {tile,evict}=job,g=this.gl,at=performance.now();
  try{
   if(evict&&!this.banks[evict.level].evict(evict))throw Error('Tile inventory diverged');
   this.banks[tile.level].prepare([[tile]],view);this.fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(!this.fence)throw Error('Unable to create tile completion fence');
   g.flush();this.pendingAt=performance.now();return {id:tile.id,evicted:evict?.id??null,submitMs:performance.now()-at};
  }catch(e){if(this.fence){g.deleteSync(this.fence);this.fence=null;}this.banks[tile.level].evict(tile);this.h.abort(tile);this.rejected.add(tile.id);this.failures.push({id:tile.id,error:String(e)});return null;}
 }
 report(){return {...this.h.report(),builds:this.builds,polls:this.polls,rejected:this.rejected.size,failures:this.failures.slice(),actualTextures:this.banks.reduce((n,b)=>n+b.tiles.size,0)};}
 dispose(){if(this.fence)this.gl.deleteSync(this.fence);this.fence=null;for(const b of this.banks)b.dispose();this.banks=[];}
}
export async function runProjectedStreamingProbe({terrain,view,width,height,world,range,identity,valid,core=128,levels=3,budget=24*mib}){
 if(!['localhost','127.0.0.1'].includes(location.hostname)||new URLSearchParams(location.search).get('atlas-review')!=='1'||typeof valid!=='function'||!valid())throw Error('Settled local full-map research required');
 if(![128,256,512].includes(core)||![2,3].includes(levels)||!(budget>0&&budget<=48*mib))throw Error('Invalid streaming options');
 const tilt=view.tilt??0,origin={...rasterView({...view,s:view.s*view.pixelRatio},tilt),fullRaster:false},viewport=viewportFramebufferRect(width,height,origin.viewport),cs=Math.sqrt(1-tilt*tilt);
 const poses=Array.from({length:120},(_,i)=>{const t=Math.min(1,i/40,(119-i)/40);return {...origin,x:origin.x+16*Math.sin(i/8)/origin.s,y:origin.y+8*Math.sin(i/11)/(origin.s*cs),s:origin.s*(1+.85*t)};});
 const rects=[origin,...poses].map(p=>projectedRect(p,tilt,viewport)),domain=[Math.min(...rects.map(r=>r[0])),Math.min(...rects.map(r=>r[1])),Math.max(...rects.map(r=>r[2])),Math.max(...rects.map(r=>r[3]))];
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'2147483647',pointerEvents:'none'});canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
 let renderer,surface,gl;
 const guard=()=>{if(!valid()||document.hidden||gl?.isContextLost())throw Error('Probe invalidated or context lost');};
 try{
  renderer=new BakedTerrainGL(canvas,terrain,{chunked:true,adaptive:true,preserveDrawingBuffer:true});gl=renderer.gl;guard();
  if(!poses.every(p=>depthSafe(terrain.bounds,range,p,tilt)))throw Error('Reference route depth clipping unsafe');
  const segments=[];
  for(const mode of ['reference','stream','stream','reference']){
   guard();let primeMs=null;if(mode==='stream'){surface=new StreamingProjectedSurface(renderer,{domain,baseScale:origin.s,core,levels,budget,identity,world,range,tilt,datum:origin.datum??0});const at=performance.now();surface.prime(origin);primeMs=performance.now()-at;}
   const gaps=[],submits=[],buildSubmits=[],coverage=[],jobs=[];
   const drawRef=p=>renderer.draw(p,{tilt,motion:false,framebufferViewport:viewport});
   if(surface)surface.draw(origin,viewport,identity);else drawRef(origin);
   await raf();await raf();let prev=await raf(),start=prev;
   for(const p of poses){
    guard();const at=performance.now();let frame;
    if(surface){surface.poll(identity);frame=surface.draw(p,viewport,identity);coverage.push({target:frame.target,refined:frame.refined,total:frame.total,draws:frame.draws});}
    else drawRef(p);
    submits.push(performance.now()-at);
    // At most one background submission in flight. Skip after a long interval.
    // Same GPU queue; this is a bounded experiment, not proof of independent scanout.
    const now=await raf(),gap=now-prev;gaps.push(gap);prev=now;
    if(surface&&gap<34){const job=surface.schedule(frame.plan,p,identity);if(job){jobs.push(job);buildSubmits.push(job.submitMs);}}
   }
   const elapsed=prev-start;
   await raf();await raf();guard();if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error after motion segment');
   const report=surface?.report()??null;if(report&&(report.actualTextures!==report.resident+(report.pending?1:0)||report.bytes>report.budget||!report.baseReady))throw Error('Tile resource invariant failed');
   segments.push({mode,frames:poses.length,elapsed,fps:poses.length*1000/elapsed,raf:stats(gaps),submit:stats(submits),buildSubmit:stats(buildSubmits),primeMs,gaps,coverage,jobs,report});
   surface?.dispose();surface=null;
  }
  return {scope:'isolated full-map local terrain; no live overlays, game receipts or scanout claim',device:renderer.device,attributes:gl.getContextAttributes(),domain,viewport,core,levels,budget,segments};
 }finally{surface?.dispose();renderer?.dispose();canvas.remove();gl?.getExtension('WEBGL_lose_context')?.loseContext();}
}
