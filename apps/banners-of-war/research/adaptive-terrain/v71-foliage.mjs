// V49 authored canopy, evaluated only on the requested original V16 pixel window.
const smooth=(a,b,x)=>{const q=Math.max(0,Math.min(1,(x-a)/(b-a)));return q*q*(3-2*q)};
const hash=(i,j,seed)=>{let t=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(seed,147073))>>>0;t=Math.imul(t^(t>>>13),1274126177)>>>0;return ((t^(t>>>16))&65535)/65535};
function value(u,v,period,seed){const p=u*period,q=v*period,i=Math.floor(p),j=Math.floor(q),x=smooth(0,1,p-i),y=smooth(0,1,q-j);return ((1-x)*hash(i,j,seed)+x*hash(i+1,j,seed))*(1-y)+((1-x)*hash(i,j+1,seed)+x*hash(i+1,j+1,seed))*y;}
const mix=(a,b,t)=>a*(1-t)+b*t,color=(v,g,d)=>v.map((n,i)=>n+g*d[i]),div255=n=>((n>>8)+n)>>8;
function overPixel(dst,i,r,g,b,a){if(!a)return;const da=dst[i+3];if(a===255||!da){dst[i]=r;dst[i+1]=g;dst[i+2]=b;dst[i+3]=a;return}const blend=da*(255-a),outa=a*255+blend,c1=Math.floor(a*255*255*128/outa),c2=255*128-c1;dst[i]=div255(r*c1+dst[i]*c2+16384)>>7;dst[i+1]=div255(g*c1+dst[i+1]*c2+16384)>>7;dst[i+2]=div255(b*c1+dst[i+2]*c2+16384)>>7;dst[i+3]=div255(outa+128);}
export function prepareFoliage(rows){
 if(!Array.isArray(rows)||rows.length>20000||!rows.every(o=>Array.isArray(o)&&o.length===6&&o.slice(0,5).every(Number.isFinite)&&o[2]>0&&o[2]<=16&&o[3]>=0&&o[3]<=1&&Number.isInteger(o[4])&&o[4]>=0&&o[4]<=0xffffffff&&['A','B','C'].includes(o[5])))throw Error('Invalid canopy geometry');
 const trees=rows.slice().sort((a,b)=>a[1]-b[1]);
 return {render(grid){const {x0,y0,ww,hh,w,h,roi}=grid,k=w/ww,[l,t,r,b]=roi,W=r-l,H=b-t;
 if(![x0,y0,ww,hh,w,h,k,...roi].every(Number.isFinite)||!Number.isInteger(w)||!Number.isInteger(h)||k<16||k>128||Math.abs(h/hh-k)>1e-12||!roi.every(Number.isInteger)||l<0||t<0||r>w||b>h||W<=0||H<=0||W*H>1048576)throw Error('Invalid canopy window');
 const data=new Uint8Array(W*H*4);let count=0;
 for(const [x,y,radius,g,salt,style] of trees){if(x<x0-8||x>x0+ww+8||y<y0-8||y>y0+hh+8)continue;const cx=(x-x0)*k,cy=(y-y0)*k,R=radius*k,left=Math.max(l,Math.floor(cx-R-2)),right=Math.min(r,Math.ceil(cx+R+2)),top=Math.max(t,Math.floor(cy-R-2)),bottom=Math.min(b,Math.ceil(cy+R+2));if(left>=right||top>=bottom)continue;count++;
 const rot=((salt*38431)%65521)/65521*2*Math.PI,n=4+salt%4,aa=Math.max(.015,.7/R),season=(salt%97)/96;
 let low,mid,tip;if(style==='A'){low=color([45,63,36],g,[10,14,8]);mid=color([66,91,49],g,[17,21,10]);tip=color([137,153,87],g,[13,16,9])}else if(style==='B'){low=color([40,61,37],g,[13,12,10]);mid=color([70,101,57],g,[16,18,8]);tip=color([130,148,92],g,[8,11,9])}else{low=color([40,59,34],g,[10,12,7]);mid=color([62,84,45],g,[15,19,11]);tip=color([125,147,80],g,[12,13,5])}
 for(let py=top;py<bottom;py++)for(let px=left;px<right;px++){
  const x=(px+.5-cx)/R,y=(py+.5-cy)/(R*.875),dist=Math.hypot(x,y);if(dist>1+aa)continue;
  const n1=value(x,y,3.7,salt+41),n2=value(x,y,8.5,salt+59),n3=value(x,y,19,salt+173),m=Math.atan2(y,x),lobe=.51*Math.cos(n*m+rot)+.29*Math.cos((n+2)*m-rot*1.17)+.20*Math.sin((n-1)*m+rot*.7),lean=.039*Math.cos(m-rot)+.052*Math.sin(2*m+rot),margin=style==='A'?.15:style==='B'?.21:.12,edge=Math.min(1,.90+1.66*lean+margin*lobe+.175*(n2-.48)+.085*(n3-.5));
  let a=1-smooth(-aa,aa,dist-edge),light;const dirs=.64*x+.70*y,relief=1-smooth(.28,1.05,dist);
  if(style==='A'){const fracture=smooth(.51,.71,.63*n1+.37*n2),seam=(1-Math.abs(Math.sin((m+rot+.12*(n2-.5))*(n/2))))**9;light=.34*relief-.44*dirs+.43*(n1-.5)+.24*(n2-.5)+(R>7?.23:.09)*(n3-.5)+.09*fracture;light-=.14*seam*smooth(.12,.53,dist)*(1-smooth(.63,.88,dist));}else if(style==='B'){const knots=.57*n1+.43*n2,airy=.27+.73*smooth(.30,.84,dist),span=Math.max(.45,1-2.7/R);a*=1-smooth(.59,.76,.59*n2+.41*n1)*smooth(.42,.62,n3)*airy*span*.83;light=.36*relief-.34*dirs+.42*(knots-.5)+(R>7?.36:.1)*(n3-.5)-.03;}else{const strata=smooth(.31,.73,.73*n1+.27*n2);light=.37*relief-.51*dirs+.41*(strata-.5)+.14*(n2-.5)+(R>7?.2:.085)*(n3-.5);}
  const alpha=Math.floor(a*255);if(!alpha)continue;if(R<8)light*=.53+R*.059;
  const ao=1-.18*smooth(.70,.96,dist),t1=smooth(-.50,.12,light),t2=smooth(.04,.89,light)*(.78+.12*season),flecks=R>15?smooth(.53,.82,n3)*smooth(.54,.82,value(x,y,35,salt+1009)):0;
  const channel=(i,f)=>Math.floor(Math.max(0,Math.min(255,mix(mix(low[i],mid[i],t1),tip[i],t2)*ao+flecks*f)));
  overPixel(data,((py-t)*W+px-l)*4,channel(0,11),channel(1,13),channel(2,7),alpha);
 }
 }
 return {width:W,height:H,rgba:data,trees:count};}};
}
