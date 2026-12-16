// Pillow-compatible fractional box blur and authored ground shadows.
// Box weights adapted from Pillow 12.3.0 BoxBlur.c; see v70-PILLOW-LICENSE.txt.
import {ellipseSpans,polygonSpans} from './v70-shapes.mjs';
const F=Math.fround;
export function blurWeights(sigma){
 const s=F(F(F(sigma)*F(sigma))/3),L=F(Math.sqrt(12*s+1)),l=F(Math.floor((L-1)/2));
 let a=F(F(2*l+1)*F(F(l*(l+1))-F(3*s)));a=F(a/F(6*F(s-F((l+1)*(l+1)))));
 const f=F(l+a),r=Math.trunc(f),ww=Math.trunc(F(16777216/F(F(f*2)+1))),fw=Math.trunc((16777216-(2*r+1)*ww)/2);return {r,ww,fw};
}
// At the supported sigma range the integral radius is either 0 or 1.
// Scan both axes in row-major order, sharing offsets across all channels.
// Weights total 2^24, so even 255 plus rounding fits unsigned 32 bits.
function pass(input,output,w,h,vertical,{r,ww,fw}){
 const step=vertical?w*4:4,limit=(vertical?h:w)-1;
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const k=vertical?y:x;
  const l=k>0?i-step:i,u=k<limit?i+step:i;
  if(r===0){
   for(let c=0;c<4;c++)output[i+c]=(input[i+c]*ww+(input[l+c]+input[u+c])*fw+8388608)>>>24;
  }else{
   const a=k>1?l-step:l,b=k<limit-1?u+step:u;
   for(let c=0;c<4;c++)output[i+c]=((input[l+c]+input[i+c]+input[u+c])*ww+(input[a+c]+input[b+c])*fw+8388608)>>>24;
  }
 }
}
export function blurRGBA(raw,w,h,sigma){
 if(!(raw instanceof Uint8Array)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||raw.length!==w*h*4||w*h>4194304||!Number.isFinite(sigma)||sigma<.5||sigma>1.45)throw Error('Invalid blur input');
 let a=raw.slice(),b=new Uint8Array(raw.length),weights=blurWeights(sigma);
 for(const v of [false,true])for(let i=0;i<3;i++){pass(a,b,w,h,v,weights);[a,b]=[b,a]}return a;
}
export function prepareShadow(scene){
 const {trees,houses}=scene;
 if(!Array.isArray(trees)||trees.length>20000||!trees.every(t=>t.length===3&&t.every(Number.isFinite)&&t[2]>0&&t[2]<=16)||!Array.isArray(houses)||houses.length>1024||!houses.every(h=>h.length===5&&h.every(Number.isFinite)&&h[2]>0&&h[3]>0&&h[2]<=50&&h[3]<=50))throw Error('Invalid shadow scene');
 return {render(grid){const {x0,y0,ww,hh,w,h,roi}=grid,k=w/ww;
  if(![x0,y0,ww,hh,w,h,k].every(Number.isFinite)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||ww<=0||hh<=0||k<1||k>128||!Array.isArray(roi)||roi.length!==4||!roi.every(Number.isInteger))throw Error('Invalid shadow grid');
  const [l,t,r,b]=roi;if(l<0||t<0||r>w||b>h||r<=l||b<=t||(r-l)*(b-t)>1048576)throw Error('Invalid shadow ROI');
  const sigma=Math.min(1.45,Math.max(.5,k*.17)),halo=3*(blurWeights(sigma).r+1),L=Math.max(0,l-halo),T=Math.max(0,t-halo),R=Math.min(w,r+halo),B=Math.min(h,b+halo),W=R-L,H=B-T,raw=new Uint8Array(W*H*4);
  const p=(x,y)=>[Math.trunc((x-x0)*k),Math.trunc((y-y0)*h/hh)],inside=(x,y)=>x0-8<=x&&x<=x0+ww+8&&y0-8<=y&&y<=y0+hh+8;
  let shapes=0;
  const draw=(kind,pts,fill)=>{if(Math.max(...pts.map(p=>p[0]))<L||Math.min(...pts.map(p=>p[0]))>=R||Math.max(...pts.map(p=>p[1]))<T||Math.min(...pts.map(p=>p[1]))>=B)return;shapes++;const span=(a,y,b)=>{if(y<T||y>=B)return;for(let x=Math.max(a,L);x<=Math.min(b,R-1);x++){const i=((y-T)*W+x-L)*4;raw[i]=fill[0];raw[i+1]=fill[1];raw[i+2]=fill[2];raw[i+3]=fill[3]}};if(kind==='ellipse')ellipseSpans(pts,span);else polygonSpans(pts,h,false,span);};
  for(const [x,y,r] of trees)if(inside(x,y)){const a=(x+r*.64-x0)*k,b=(y+r*.6-y0)*h/hh,r2=r*k;draw('ellipse',[[Math.trunc(a-r2),Math.trunc(b-r2*.83)],[Math.trunc(a+r2*1.24),Math.trunc(b+r2*.71)]],[32,46,30,100]);}
  for(const [x,y,l,b,a] of houses)if(inside(x,y)){const c=Math.cos(a),s=Math.sin(a);draw('polygon',[[-l*.52,-b*.54],[l*.52,-b*.54],[l*.52,b*.59],[-l*.52,b*.59]].map(([u,v])=>p(x+c*u-s*v+.85,y+s*u+c*v+1.03)),[40,37,30,128]);}
  const blurred=blurRGBA(raw,W,H,sigma),ow=r-l,oh=b-t,out=new Uint8Array(ow*oh*4);for(let j=0;j<oh;j++){const start=((j+t-T)*W+l-L)*4;out.set(blurred.subarray(start,start+ow*4),j*ow*4);}return {rgba:out,width:ow,height:oh,shapes};
 }};
}
