// V16 authored houses; integer Pillow-compatible spans. See v70-PILLOW-LICENSE.txt.
import {PythonRandom} from './v70-micro.mjs';
import {polygonSpans} from './v70-shapes.mjs';
const roundUp=x=>Math.sign(x)*Math.floor(Math.abs(x)+.5),roundDown=x=>Math.sign(x)*Math.ceil(Math.abs(x)-.5);
const evenRound=x=>{const n=Math.floor(x),f=x-n;return f===.5?n+(n%2):Math.round(x)};
const tone=(c,q)=>c.map(v=>Math.max(0,Math.min(255,Math.trunc(v*q))));
function planHouse(row,seed,k,point,poly,line){const [x,y,L,B,angle,hex]=row,r=new PythonRandom(seed+Math.trunc(x*1487)+Math.trunc(y*137)),c=Math.cos(angle),s=Math.sin(angle),l=L/2,b=B/2;
 const p=([u,v])=>point(x+u*c-v*s,y+u*s+v*c),fill=(pts,col)=>poly(pts.map(p),col),stroke=(pts,col,w=.1)=>line(pts.map(p),col,Math.max(1,evenRound(w*k)));
 let roof=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));const v=r.random()*9,style=v<3?'tile':v<8?'thatch':'slate';if(style==='slate')roof=[99,99,89];if(style==='thatch')roof=[128+r.below(23),108+r.below(14),71+r.below(12)];
 const a=l+.17,b2=b+.24,hip=(style==='thatch'?r.uniform(.32,.77):r.uniform(.04,.31))*a,skew=r.uniform(-.12,.12),ridge1=[-a+hip,skew*.2],ridge2=[a-hip,-skew*.3],corners=[[-a,-b2],[a,-b2+skew],[a,b2],[-a,b2-skew]];
 fill([[-l,-b],[-l,b+.22],[l,b+.22],[l,-b]],[79,67,52]);fill([[-l*.11,b*.94],[-l*.11,b*1.17],[l*.21,b*1.17],[l*.21,b*.94]],[48,43,35]);
 for(const [i,j,q] of [[0,1,1.05],[3,2,.77]])fill([corners[i],corners[j],ridge2,ridge1],tone(roof,q));fill([corners[3],corners[0],ridge1],tone(roof,.91));fill([corners[1],corners[2],ridge2],tone(roof,.71));
 if(k>=2){for(const side of [-1,1]){const paint=tone(roof,side<0?1.06:.77),count=style==='thatch'?7:5,step=style==='tile'?.17:style==='thatch'?.12:.24;for(let j=0;j<count;j++){const f0=j/count,f1=(j+1)/count,stop=a-hip*(1-f0);let u=-a+hip*(1-f0)+r.uniform(0,step);while(u<stop){const v0=side*b2*f0,v1=side*b2*f1,len=r.uniform(step*.42,step*.97);stroke([[u,v0],[Math.min(stop,u+len),v0+side*.016]],tone(paint,r.uniform(.83,1.17)),.065);if(style!=='thatch'&&r.random()<.46)stroke([[u,v0],[u,v0+(v1-v0)*r.uniform(.51,.92)]],tone(paint,r.uniform(.73,.93)),.06);else stroke([[u,v0],[u+r.uniform(-.06,.06),v1]],tone(paint,r.uniform(.88,1.1)),.06);u+=r.uniform(step*.70,step*1.48);}}}
 if(style!=='thatch'&&r.random()<.70){const u=r.uniform(-l*.42,l*.44),v=r.uniform(-b*.5,b*.5);fill([[u-.24,v-.29],[u+.33,v-.29],[u+.33,v+.32],[u-.24,v+.32]],[85,72,56]);fill([[u-.28,v-.32],[u+.26,v-.32],[u+.26,v+.18],[u-.28,v+.18]],[135,122,96]);fill([[u-.17,v-.23],[u+.15,v-.23],[u+.15,v+.08],[u-.17,v+.08]],[66,58,43]);}}
 stroke([ridge1,ridge2],tone(roof,1.09),.13);
}
export function prepareBuildings(houses,seed){if(!Array.isArray(houses)||houses.length>1024||!Number.isSafeInteger(seed)||!houses.every(a=>Array.isArray(a)&&a.length===6&&a.slice(0,5).every(Number.isFinite)&&a[2]>0&&a[2]<=50&&a[3]>0&&a[3]<=50&&/^#[0-9a-f]{6}$/i.test(a[5])))throw Error('Invalid house scene');
 return {render(grid){const {x0,y0,ww,hh,w,h,roi}=grid,k=w/ww,[l,t,r,b]=roi,W=r-l,H=b-t;if(![x0,y0,ww,hh,w,h,k,...roi].every(Number.isFinite)||!Number.isInteger(w)||!Number.isInteger(h)||k<16||k>128||Math.abs(h/hh-k)>1e-12||!roi.every(Number.isInteger)||l<0||t<0||r>w||b>h||W<=0||H<=0||W*H>1048576)throw Error('Invalid building window');
 const rgba=new Uint8Array(W*H*4),point=(x,y)=>[Math.trunc((x-x0)*k),Math.trunc((y-y0)*k)];let count=0;
 const put=(x,y,col)=>{if(x<l||x>=r||y<t||y>=b)return;const i=((y-t)*W+x-l)*4;rgba[i]=col[0];rgba[i+1]=col[1];rgba[i+2]=col[2];rgba[i+3]=255;};
 const poly=(pts,col)=>{if(Math.max(...pts.map(p=>p[0]))<l||Math.min(...pts.map(p=>p[0]))>=r||Math.max(...pts.map(p=>p[1]))<t||Math.min(...pts.map(p=>p[1]))>=b)return;polygonSpans(pts,h,false,(a,y,z)=>{if(y<t||y>=b)return;for(let x=Math.max(l,a);x<=Math.min(r-1,z);x++)put(x,y,col)});};
 const line=(pts,col,width)=>{for(let j=1;j<pts.length;j++){let [x,y]=pts[j-1];const [ex,ey]=pts[j],vx=ex-x,vy=ey-y,dx=Math.abs(vx),dy=Math.abs(vy);if(!dx&&!dy){put(x,y,col);continue;}if(width>1){const hyp=Math.hypot(vx,vy),small=(width-1)/2,rmax=roundUp(small)/hyp,rmin=roundDown(small)/hyp,dxmin=roundDown(rmin*vy),dxmax=roundDown(rmax*vy),dymin=roundDown(rmin*vx),dymax=roundDown(rmax*vx);poly([[x-dxmin,y+dymax],[ex-dxmin,ey+dymax],[ex+dxmax,ey-dymin],[x+dxmax,y-dymin]],col);continue;}
 const sx=x<ex?1:-1,sy=y<ey?1:-1;if(dx>=dy){let e=2*dy-dx;for(let i=0;i<dx;i++){put(x,y,col);if(e>=0){y+=sy;e-=2*dx}x+=sx;e+=2*dy}}else{let e=2*dx-dy;for(let i=0;i<dy;i++){put(x,y,col);if(e>=0){x+=sx;e-=2*dy}y+=sy;e+=2*dx}}if(j===pts.length-1)put(ex,ey,col);}};
 for(const row of houses){const [x,y]=row;if(x<x0-8||x>x0+ww+8||y<y0-8||y>y0+hh+8)continue;count++;planHouse(row,seed,k,point,poly,line);}return {width:W,height:H,rgba,houses:count};}};
}
