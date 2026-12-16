// Native GPU experiment only. Uses a separate canvas/context, does not present
// game receipts or alter the active campaign renderer. No per-frame tile builds.
import {BakedTerrainGL,rasterView,viewportFramebufferRect} from './world-rendering-baked.mjs';
import {depthSafe} from './atlas-resident-math.mjs';
import {ProjectedTileBank,projectedRect,tilePlan} from './atlas-projected-tiles.mjs';
const raf=()=>new Promise(ok=>requestAnimationFrame(ok));
function summary(a){const sorted=a.slice().sort((x,y)=>x-y),p=q=>sorted[Math.ceil(q*sorted.length)-1];return {p50:p(.5),p95:p(.95),p99:p(.99),max:sorted.at(-1),over100:a.filter(x=>x>=100).length};}
function difference(a,b){let different=0,max=0,sum=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++){const x=Math.abs(a[i+j]-b[i+j]);d=Math.max(d,x);sum+=x;}if(d)different++;max=Math.max(max,d);}return {pixels:a.length/4,different,max,meanAbsolute:sum/a.length};}
export async function runProjectedProbe({terrain,view,width,height,world,range,core=256,budget=48*1024*1024,frames=60}){
 if(!['localhost','127.0.0.1'].includes(location.hostname)||new URLSearchParams(location.search).get('atlas-review')!=='1')throw Error('Local atlas research only');
 if(![128,256,512].includes(core)||frames!==60||!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||!(budget>0&&budget<=48*1024*1024))throw Error('Invalid projected probe options');
 const tilt=view.tilt??0,origin={...rasterView({...view,s:view.s*view.pixelRatio},tilt),fullRaster:false},viewport=viewportFramebufferRect(width,height,origin.viewport),cs=Math.sqrt(1-tilt*tilt);
 if(!depthSafe(terrain.bounds,range,origin,tilt))throw Error('Reference depth coverage unsafe');
 const poses=Array.from({length:frames},(_,i)=>({...origin,x:origin.x+18*Math.sin((i+1)*Math.PI/15)/origin.s,y:origin.y+9*Math.sin((i+1)*Math.PI/10)/(origin.s*cs)}));
 const plan=p=>tilePlan(projectedRect(p,tilt,viewport),origin.s,core),plans=poses.map(plan),basePlan=plan(origin);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100%',height:'100%',zIndex:'2147483647',pointerEvents:'none'});canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
 let renderer,bank,gl;
 try{
  renderer=new BakedTerrainGL(canvas,terrain,{chunked:true,adaptive:true,preserveDrawingBuffer:true});gl=renderer.gl;
  bank=new ProjectedTileBank(renderer,{core,gutter:2,scale:origin.s,tilt,datum:origin.datum??0,budget,world,range,depthSafe});
  const buildStart=performance.now(),resources=bank.prepare([basePlan,...plans],origin);gl.finish();const buildCompletedMs=performance.now()-buildStart;
  const reference=p=>renderer.draw(p,{tilt,motion:false,framebufferViewport:viewport}),tiles=(p,t)=>bank.draw(p,viewport,t);
  const read=()=>{const a=new Uint8Array(viewport.width*viewport.height*4);gl.readPixels(viewport.x,viewport.y,viewport.width,viewport.height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
  const compare=(p,t)=>{reference(p);const a=read();tiles(p,t);const b=read();return difference(a,b);};
  const fidelity=[{pose:'origin',...compare(origin,basePlan)},{pose:'fractional',...compare(poses[7],plans[7])}];
  const segments=[];
  for(const mode of ['reference','tiles','tiles','reference']){
   if(document.hidden||gl.isContextLost())throw Error('Probe hidden or context lost');
   const draw=mode==='reference'?reference:tiles;draw(origin,basePlan);await raf();await raf();let prev=await raf(),start=prev;const gaps=[],submits=[];
   for(let i=0;i<frames;i++){
    if(document.hidden||gl.isContextLost())throw Error('Probe hidden or context lost');
    const at=performance.now();draw(poses[i],plans[i]);submits.push(performance.now()-at);const now=await raf();gaps.push(now-prev);prev=now;
   }
   const elapsed=prev-start;await raf();await raf();const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL error after segment: '+err);
   segments.push({mode,frames,elapsed,fps:frames*1000/elapsed,raf:summary(gaps),submission:summary(submits),gaps,submits});
  }
  return {scope:'isolated terrain only; fixed scale, warm prepared tiles; no campaign receipt or scanout claim',device:renderer.device,attributes:gl.getContextAttributes(),core,viewport,resources,buildCompletedMs,fidelity,segments,preparedDraws:resources.tiles,tilesPerFrame:plans.map(p=>p.length),sourceBounds:terrain.bounds.slice()};
 }finally{bank?.dispose();renderer?.dispose();canvas.remove();gl?.getExtension('WEBGL_lose_context')?.loseContext();}
}
