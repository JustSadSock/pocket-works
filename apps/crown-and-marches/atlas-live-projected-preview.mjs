// Local review-only live camera preview. Never certifies a release receipt.
import {StreamingProjectedSurface} from './atlas-projected-streaming-surface.mjs';
import {projectedRect,covers} from './atlas-projected-tiles.mjs';
import {rasterView,viewportFramebufferRect} from './world-rendering-baked.mjs';
let serial=0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const physical=(view,tilt)=>({...rasterView({...view,s:view.s*view.viewport.pixelRatio},tilt),fullRaster:false});
const signature=r=>[r.intent,r.revision,r.knowledge,r.width,r.height,r.tilt,r.view.viewport,r.view.fullRaster??false,r.view.landscape??0,r.view.terrainMicro??1,r.view.datum??0];
export class LiveProjectedPreview{
 constructor(active,request,{world,range,lod,core=256,budget=24*1024*1024,margin=32,idleMs=180}){
  if(!active?.renderer||!Number.isInteger(lod)||!active.terrain.lods[lod]||![128,256].includes(core)||!Number.isFinite(margin)||margin<0||margin>64||!Number.isFinite(budget)||budget<=0||budget>48*1024*1024)throw Error('Invalid preview admission');
  this.active=active;this.sig=signature(request);this.identity='live-preview-'+(++serial);this.lod=lod;this.idleMs=idleMs;this.lastMotion=-Infinity;this.pose=[request.view.x,request.view.y,request.view.s];this.count=0;this.fallbacks=0;this.last=null;this.maxGap=null;
  const view=physical(request.view,request.tilt),vp=viewportFramebufferRect(request.width,request.height,view.viewport),r=projectedRect(view,request.tilt,vp),pad=margin/view.s,domain=[r[0]-pad,r[1]-pad,r[2]+pad,r[3]+pad];
  this.surface=new StreamingProjectedSurface(active.renderer,{domain,baseScale:view.s,core,levels:3,budget,identity:this.identity,world,range,tilt:request.tilt,datum:view.datum??0});
  try{const at=performance.now();this.surface.prime({...view,projectedLOD:lod});this.primeMs=performance.now()-at;}catch(e){this.dispose();throw e;}
 }
 valid(active,r){return !!this.surface&&active===this.active&&same(this.sig,signature(r))&&!active.renderer.gl.isContextLost();}
 draw(active,r,now){
  if(!this.valid(active,r))return {kind:'invalidated'};
  const pose=[r.view.x,r.view.y,r.view.s],moving=!same(pose,this.pose);this.pose=pose;
  if(moving)this.lastMotion=now;
  if(now-this.lastMotion>=this.idleMs){this.last=null;return {kind:'settled'};}
  const view={...physical(r.view,r.tilt),projectedLOD:this.lod},vp=viewportFramebufferRect(r.width,r.height,view.viewport);
  if(!covers(this.surface.h.domain,projectedRect(view,r.tilt,vp))){this.fallbacks++;this.last=null;return {kind:'outside'};}
  const at=performance.now(),g=active.renderer.gl;this.surface.poll(this.identity);const frame=this.surface.draw(view,vp,this.identity);
  // A single bounded refinement after the composed terrain submission. The
  // same queue may still stall; preserve the original measured frame path.
  const gap=this.last===null?0:now-this.last;this.last=now;
  if(gap<34)this.surface.schedule(frame.plan,view,this.identity);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(vp.x,vp.y,vp.width,vp.height);
  this.count++;return {kind:'preview',lod:this.lod,viewport:vp,draws:frame.draws,refined:frame.refined,total:frame.total,ms:performance.now()-at};
 }
 report(){return {identity:this.identity,primeMs:this.primeMs,frames:this.count,fallbacks:this.fallbacks,lod:this.lod,resources:this.surface?.report()??null};}
 dispose(){this.surface?.dispose();this.surface=null;}
}
