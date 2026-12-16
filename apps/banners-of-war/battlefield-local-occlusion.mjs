// Research V40: local actor-buffer mask, no full-screen mask allocation.
// Conservative device-space crop, inverted to query local world-space crowns.
import {BatchCrownOcclusion} from './battlefield-batch-occlusion.mjs';
import {cropBounds} from './battlefield-cached-occlusion.mjs';
const LIMIT=16*1048576;
function resize(c,w,h){if(c.width!==w)c.width=w;if(c.height!==h)c.height=h}
function release(c){if(c)c.width=c.height=1}
export class LocalCrownOcclusion extends BatchCrownOcclusion{
 constructor(cached=false){super();this.cached=cached;this.mask=null;this.maskKey=null;this.maskPath=null;this.maskBuilds=0;this.maskHits=0;this.actorPixels=0;this.fullPixels=0;this.fallbacks=0;this.maskMs=0;this.actorMs=0}
 dispose(){super.dispose();release(this.mask);this.mask=null;this.maskKey=null;this.maskPath=null}
 paint(ctx,state,F,box,draw,trace,time,ids){
  const W=ctx.canvas.width,H=ctx.canvas.height,m=ctx.getTransform(),{x,y,w,h}=cropBounds(trace,time,ids,box,m,W,H);
  if(!W||!H||!w||!h||4*w*h*(this.cached?2:1)>LIMIT){release(this.mask);this.mask=null;this.maskKey=null;this.maskPath=null;this.fallbacks++;return super.paint(ctx,state,F,box,draw)}
  const inv=m.inverse(),xs=[],ys=[];
  for(const X of [x,x+w])for(const Y of [y,y+h]){xs.push(inv.a*X+inv.c*Y+inv.e);ys.push(inv.b*X+inv.d*Y+inv.f)}
  const local={sx:Math.min(...xs),sy:Math.min(...ys),ex:Math.max(...xs),ey:Math.max(...ys)};
  this.queries++;
  if(!Object.values(local).every(Number.isFinite)){this.fallbacks++;return draw(ctx)}
  if(!this.prepare(state,F,local)||!this.crowns){this.bypasses++;release(this.canvas);this.canvas=null;release(this.mask);this.mask=null;this.maskKey=null;this.maskPath=null;return draw(ctx)}
  const canvas=this.canvas??=document.createElement('canvas'),t=performance.now();
  resize(canvas,w,h);const g=canvas.getContext('2d');
  const transform=[m.a,m.b,m.c,m.d,m.e-x,m.f-y];
  g.resetTransform();g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,w,h);
  g.setTransform(...transform);g.imageSmoothingEnabled=ctx.imageSmoothingEnabled;g.imageSmoothingQuality=ctx.imageSmoothingQuality;
  const count=draw(g),mt=performance.now();
  if(this.cached){
   const key=[w,h,...transform].join('|'),mask=this.mask??=document.createElement('canvas');
   if(this.maskKey!==key||this.maskPath!==this.path){
    resize(mask,w,h);const mg=mask.getContext('2d');mg.resetTransform();mg.globalAlpha=1;mg.globalCompositeOperation='source-over';mg.clearRect(0,0,w,h);mg.setTransform(...transform);mg.fillStyle='#000';mg.fill(this.path,'nonzero');
    this.maskKey=key;this.maskPath=this.path;this.maskBuilds++;
   }else this.maskHits++;
   g.resetTransform();g.globalCompositeOperation='destination-out';g.globalAlpha=1;g.drawImage(mask,0,0);
  }else{
   g.setTransform(...transform);g.globalCompositeOperation='destination-out';g.globalAlpha=1;g.fillStyle='#000';g.fill(this.path,'nonzero');this.maskBuilds++;
  }
  g.globalCompositeOperation='source-over';this.maskMs+=performance.now()-mt;
  ctx.save();ctx.resetTransform();ctx.drawImage(canvas,x,y);ctx.restore();
  this.masked++;this.actorPixels+=w*h;this.fullPixels+=W*H;this.actorMs+=performance.now()-t;return count;
 }
 get status(){const s=super.status;return {...s,bytes:s.bytes+(this.mask?this.mask.width*this.mask.height*4:0),maskBuilds:this.maskBuilds,maskHits:this.maskHits,actorPixels:this.actorPixels,fullPixels:this.fullPixels,fallbacks:this.fallbacks,maskMs:this.maskMs,actorMs:this.actorMs}}
}
