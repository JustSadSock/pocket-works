// Experimental local, immutable full-knowledge terrain only; never publishes game receipts.
import {BakedTerrainGL,rasterView,viewportFramebufferRect} from './world-rendering-baked.mjs';
import {depthSafe} from './atlas-resident-math.mjs';
import {projectedRect} from './atlas-projected-tiles.mjs';
import {StreamingProjectedSurface} from './atlas-projected-streaming-surface.mjs';
const raf=()=>new Promise(ok=>requestAnimationFrame(ok));
const mib=1024*1024;
const stats=a=>{const s=a.slice().sort((x,y)=>x-y),p=n=>s.length?s[Math.ceil(s.length*n)-1]:null;return {p50:p(.5),p95:p(.95),p99:p(.99),max:s.at(-1)??null,over100:s.filter(x=>x>=100).length};};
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
