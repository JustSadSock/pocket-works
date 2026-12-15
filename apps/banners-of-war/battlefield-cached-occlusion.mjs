// V39 research: cache the exact device-space canopy union, independently
// of moving actor pixels. Optional conservative crop of actor surface.
import {BatchCrownOcclusion} from './battlefield-batch-occlusion.mjs';
const LIMIT=16*1048576;
const surface=()=>document.createElement('canvas');
function resize(c,w,h){if(c.width!==w)c.width=w;if(c.height!==h)c.height=h}
function release(c){if(c)c.width=c.height=1}
export function cropBounds(trace,time,ids,box,m,W,H){
 if(!trace?.actors?.length||!trace.data?.length)return {x:0,y:0,w:W,h:H};
 const {actors,data,hz,start}=trace,N=actors.length,stride=N*5,end=data.length/stride-1;
 const elapsed=time-start,tail=(end-1)/hz;
 const sample=trace.lastOffset!==undefined&&elapsed>tail?end-1+(elapsed-tail)/(trace.lastOffset-tail):elapsed*hz;
 const frame=Math.floor(Math.max(0,Math.min(end,sample))),base=frame*stride,next=frame===end?0:stride;
 if(!Number.isFinite(frame))return {x:0,y:0,w:W,h:H};
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 // Eight world metres conservatively include sprite pivots, debris, mount
 // reach and interpolation; three device pixels cover coarse markers and AA.
 const add=(x,y,xx=x,yy=y,p=8)=>{
  if(![x,y,xx,yy].every(Number.isFinite)){minX=0;minY=0;maxX=W;maxY=H;return}
  const x0=Math.min(x,xx)-p,y0=Math.min(y,yy)-p,x1=Math.max(x,xx)+p,y1=Math.max(y,yy)+p;
  if(x1<box.sx||x0>box.ex||y1<box.sy||y0>box.ey)return;
  for(const X of [x0,x1])for(const Y of [y0,y1]){const dx=m.a*X+m.c*Y+m.e,dy=m.b*X+m.d*Y+m.f;minX=Math.min(minX,dx);maxX=Math.max(maxX,dx);minY=Math.min(minY,dy);maxY=Math.max(maxY,dy)}
 };
 for(let i=0,j=base;i<N;i++,j+=5){if(ids&&!ids.has(actors[i].id))continue;add(data[j]/20,data[j+1]/20,data[j+next]/20,data[j+next+1]/20)}
 const seats=trace.horses,hStride=(seats?.count??0)*5,hBase=frame*hStride,hNext=next?hStride:0;
 if(seats?.data)for(let i=0,j=hBase;i<seats.count;i++,j+=5){const status=seats.data[j+3]&7;if(status&&status<4)add(seats.data[j]/20,seats.data[j+1]/20,seats.data[j+hNext]/20,seats.data[j+hNext+1]/20)}
 for(const q of trace.shots??[])if(time>=q.t&&time<q.until&&(!ids||ids.has(q.id)))add(q.x0,q.y0,q.x1,q.y1,12);
 if(!Number.isFinite(minX))return {x:0,y:0,w:W,h:H};
 const x=Math.max(0,Math.floor((minX-3)/32)*32),y=Math.max(0,Math.floor((minY-3)/32)*32),ex=Math.min(W,Math.ceil((maxX+3)/32)*32),ey=Math.min(H,Math.ceil((maxY+3)/32)*32);
 return ex>x&&ey>y?{x,y,w:ex-x,h:ey-y}:{x:0,y:0,w:W,h:H};
}
export class CachedCrownOcclusion extends BatchCrownOcclusion{
 constructor(cropped=false){super();this.cropped=cropped;this.maskCanvas=null;this.maskKey=null;this.maskPath=null;this.maskBuilds=0;this.maskHits=0;this.actorPixels=0;this.fullPixels=0;this.fallbacks=0;this.maskMs=0;this.actorMs=0}
 dispose(){super.dispose();release(this.maskCanvas);this.maskCanvas=null;this.maskKey=null;this.maskPath=null}
 paint(ctx,state,F,box,draw,trace,time,ids){
  const W=ctx.canvas.width,H=ctx.canvas.height,m=ctx.getTransform(),area=this.cropped?cropBounds(trace,time,ids,box,m,W,H):{x:0,y:0,w:W,h:H};
  const {x,y,w,h}=area;
  if(!W||!H||4*(W*H+w*h)>LIMIT){release(this.maskCanvas);this.maskCanvas=null;this.maskKey=null;this.maskPath=null;this.fallbacks++;return super.paint(ctx,state,F,box,draw)}
  this.queries++;
  if(!this.prepare(state,F,box)||!this.crowns){this.bypasses++;return draw(ctx)}
  const key=[W,H,m.a,m.b,m.c,m.d,m.e,m.f].join('|');
  const mask=this.maskCanvas??=surface();
  if(this.maskKey!==key||this.maskPath!==this.path){
   const t=performance.now();resize(mask,W,H);
   const g=mask.getContext('2d');g.resetTransform();g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,W,H);g.setTransform(m);g.fillStyle='#000';g.fill(this.path,'nonzero');g.resetTransform();
   this.maskKey=key;this.maskPath=this.path;this.maskBuilds++;this.maskMs+=performance.now()-t;
  }else this.maskHits++;
  const t=performance.now(),canvas=this.canvas??=surface();
  resize(canvas,w,h);const g=canvas.getContext('2d');
  g.resetTransform();g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,w,h);
  g.setTransform(m.a,m.b,m.c,m.d,m.e-x,m.f-y);g.imageSmoothingEnabled=ctx.imageSmoothingEnabled;g.imageSmoothingQuality=ctx.imageSmoothingQuality;
  const count=draw(g);
  g.resetTransform();g.globalCompositeOperation='destination-out';g.globalAlpha=1;g.drawImage(mask,x,y,w,h,0,0,w,h);g.globalCompositeOperation='source-over';
  ctx.save();ctx.resetTransform();ctx.drawImage(canvas,x,y);ctx.restore();
  this.masked++;this.actorPixels+=w*h;this.fullPixels+=W*H;this.actorMs+=performance.now()-t;return count;
 }
 get status(){const s=super.status;return {...s,bytes:s.bytes+(this.maskCanvas?this.maskCanvas.width*this.maskCanvas.height*4:0),maskBuilds:this.maskBuilds,maskHits:this.maskHits,actorPixels:this.actorPixels,fullPixels:this.fullPixels,fallbacks:this.fallbacks,maskMs:this.maskMs,actorMs:this.actorMs}}
}
