import {prepareGeometry} from './v67-geometry.mjs';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ss=(a,b,x)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v)};
const mix=(a,b,t)=>a*(1-t)+b*t;
function hash(i,j,c){let k=(Math.imul(i+95,374761393)+Math.imul(j+181,668265263)+c)>>>0;k=Math.imul(k^(k>>>13),1274126177)>>>0;return ((k^(k>>>16))&65535)/65535}
function noise(x,y,m,seed){x/=m;y/=m;const i=Math.floor(x),j=Math.floor(y),u=ss(0,1,x-i),v=ss(0,1,y-j),c=Math.imul(seed,104729)>>>0;return mix(mix(hash(i,j,c),hash(i+1,j,c),u),mix(hash(i,j+1,c),hash(i+1,j+1,c),u),v)}
export function prepareMaterial(scene){
 const geo=prepareGeometry(scene),{rows,cols,cell,canopy,road,seed,crofts}=scene;
 if(!Number.isSafeInteger(seed)||!Array.isArray(crofts)||crofts.length>1024||!crofts.every(q=>[q.x,q.y,q.c,q.s,q.l,q.w].every(Number.isFinite)&&Number.isInteger(q.crop)&&q.crop>=0&&q.crop<=3&&q.poly?.length>=3&&q.poly.every(p=>p.length===2&&p.every(Number.isFinite))))throw Error('Invalid material scene');
 const sorted=road.map((p,i)=>({x:p[0],y:p[1],i})).sort((a,b)=>a.x-b.x||a.i-b.i);
 const river=y=>{const q=clamp(y/cell,0,rows-1),i=Math.floor(q);return mix(scene.channel[i],scene.channel[Math.min(i+1,rows-1)],q-i)};
 let crossing=road[0],best=Infinity;for(const p of road){const d=Math.abs(p[0]-river(p[1]));if(d<best){best=d;crossing=p}}
 function linear(x,y){const u=clamp(x/cell,0,cols-1),v=clamp(y/cell,0,rows-1),i=Math.floor(u),j=Math.floor(v),i1=Math.min(i+1,cols-1),j1=Math.min(j+1,rows-1);return mix(mix(canopy[j*cols+i],canopy[j*cols+i1],u-i),mix(canopy[j1*cols+i],canopy[j1*cols+i1],u-i),v-j)}
 function roadSegment(x,y,distance){let lo=0,hi=sorted.length;while(lo<hi){let m=(lo+hi)>>1;if(sorted[m].x<x-distance-1e-9)lo=m+1;else hi=m}let best=Infinity,idx=0;for(let j=lo;j<sorted.length&&sorted[j].x<=x+distance+1e-9;j++){const p=sorted[j],dx=x-p.x,dy=y-p.y,d=dx*dx+dy*dy;if(d<best||(d===best&&p.i<idx)){best=d;idx=p.i}}const a=road[idx],vx=x-a[0],vy=y-a[1];let dist=Infinity;for(const k of [-1,1]){const b=road[clamp(idx+k,0,road.length-1)],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp((dx*vx+dy*vy)/Math.max(dx*dx+dy*dy,1e-8));dist=Math.min(dist,Math.hypot(vx-dx*t,vy-dy*t))}return dist}
 const plots=crofts.map(q=>({...q,minX:Math.min(...q.poly.map(p=>p[0])),maxX:Math.max(...q.poly.map(p=>p[0])),minY:Math.min(...q.poly.map(p=>p[1])),maxY:Math.max(...q.poly.map(p=>p[1]))}));
 const palette=[[151,145,101],[149,131,86],[132,137,88],[155,143,101]];
 function render(grid){const {x0,y0,ww,hh,w,h,roi}=grid;if(!Array.isArray(roi)||roi.length!==4||!roi.every(Number.isInteger))throw Error('Invalid material ROI');const [l,t,r,b]=roi;if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||l<0||t<0||r>w||b>h||r<=l||b<=t)throw Error('Invalid material grid');const support=[Math.max(0,l-1),Math.max(0,t-1),Math.min(w,r+1),Math.min(h,b+1)],g=geo.render({...grid,roi:support}),f=g.fields,nx=g.width,ny=g.height,ow=r-l,oh=b-t,k=w/ww,dx=ww/w,dy=hh/h,out=new Uint8Array(ow*oh*3),active=plots.filter(q=>q.maxX>=x0&&q.minX<=x0+ww&&q.maxY>=y0&&q.minY<=y0+hh);
 const close=clamp((k-2)/7);let p=0;
 for(let j=t;j<b;j++)for(let i=l;i<r;i++){
  const x=x0+(i+.5)*ww/w,y=y0+(j+.5)*hh/h,ii=i-support[0],jj=j-support[1],id=jj*nx+ii;
  const n=(m,d=0,sx=1,sy=1)=>noise(x*sx,y*sy,m,seed+d);
  const mo=f.moisture[id],ca=f.canopy[id],initial=f.canopyLinear[id],center=f.river[id];
  const shore=Math.abs(x-center)-11-(n(8,17)-.5)*2.1,water=1-ss(-.42/k,.42/k,shore),bank=(1-ss(.15,7,shore))*(1-water),f1=n(63,1),f2=n(21,4),material=ss(.22,.73,.50*f1+.25*f2+.31-mo*.49);
  const wind=n(209,821)*2-1,meander=noise(x+41,y*.78,95,seed+211)-.5,flank=noise(x*.89+66,y-92,89,seed+940)-.5,warped=linear(x+meander*64+wind*14,y+flank*72-wind*10),spur=noise(x*.78+y*.30,y*1.16-x*.19,48,seed+207)-.5,gap=noise(x*.73-y*.19,y*1.29+x*.36,30,seed+691)-.5,tender=n(13,838)-.5,equiv=.61*initial+.39*warped+(.42*spur+.31*gap+.12*tender)*(1-ss(.78,.99,initial)*.86),low=.26-.055*(noise(x*.81+y*.25,y,77,seed+451)-.5),edge=clamp(ss(low,.92,equiv)*ss(.065,.32,initial)*ss(19,34,Math.abs(x-center)));
  let c0=mix(124,164,material),c1=mix(133,151,material),c2=mix(83,98,material);const blend=(a,b,c,t)=>{c0=mix(c0,a,t);c1=mix(c1,b,t);c2=mix(c2,c,t)};
  blend(85,112,74,ss(.31,.81,mo)*.62);blend(66,87,58,(ss(.35,.94,ca)*.36+edge*.16)*(1-bank));
  const H=f.height,gx=i===0?(H[id+1]-H[id])/dx:i===w-1?(H[id]-H[id-1])/dx:(H[id+1]-H[id-1])/(2*dx),gy=j===0?(H[id+nx]-H[id])/dy:j===h-1?(H[id]-H[id-nx])/dy:(H[id+nx]-H[id-nx])/(2*dy),shade=clamp((gx*.68+gy*.57)*97,-22,25),streak=(n(5.4,8)-.5)*11+(n(.66,9)-.5)*Math.min(9,k*2.5)+(n(2.6,14)-.5)*8,tufts=n(1.27,110,.90,1.60),grain=n(.245,408)-.5,dirtBits=n(.64,137,.8,1.4)-.5,add=shade+streak+(f1-.5)*11+close*(8*grain+9*dirtBits+14*(tufts-.5));c0+=add;c1+=add;c2+=add;
  blend(149,147,102,close*.23*ss(.59,.91,tufts));blend(126,122,102,ss(.085,.28,Math.hypot(gx,gy))*ss(.42,.82,.62*f2+.38*f1)*(1-ss(.32,.75,ca))*.50);
  const shoreNoise=(n(2.6,71,.72,1.12)-.5)*1.2,reach=.7+2.2*ss(.29,.79,n(9,866)),wetRim=1-ss(-.42,reach,shore+shoreNoise);blend(102,102,73,wetRim*.46);
  const shoalWidth=1.6+4.5*ss(.22,.77,n(6.2,73,.62,.81)),shallows=1-ss(.20,shoalWidth,-shore+shoreNoise),channelMix=(1-ss(1.3,6.7,-shore))*ss(.2,.8,n(6.7,41)),bedNoise=(n(.32,337)-.5)*15+(n(1.3,33)-.5)*13,current=(n(8,15,.52,1)-.5)*10+Math.sin(x*.7+y*.1+n(18)*11)*1.8,waterAdd=bedNoise*shallows*.86+current+(n(2.1,21)-.5)*3*Math.min(1,k*.6);
  let d0=mix(mix(58,101,shallows),119,channelMix*.29)+waterAdd,d1=mix(mix(104,124,shallows),149,channelMix*.29)+waterAdd,d2=mix(mix(109,107,shallows),131,channelMix*.29)+waterAdd;
  const roadD=roadSegment(x,y,f.roadDistance[id]),near=1-ss(21,35,Math.abs(y-crossing[1])),narrow=near*(1-ss(34,74,Math.max(0,shore))),rimW=Math.max(.30,3.85+(f2-.5)*1.1-narrow*2.76-(.20+n(2.9,1067)*.21)*narrow),veil=n(6.3,742),drift=(n(12.7,314,.82,1)-.5)*.93,roadbrush=(1-ss(Math.max(.06,rimW*.27),rimW+.12,Math.abs(roadD+drift)))*(1-water)*(1-narrow*(.49+.18*veil));
  blend(140+streak*.8,110+streak*.8,75+streak*.8,roadbrush*.86);const track=(1-ss(.24,.72,Math.abs(roadD-1.23)))*roadbrush*(1-narrow)*5;c0-=track;c1-=track;c2-=track;
  for(const q of active){const xx=x-q.x,yy=y-q.y,u=xx*q.c+yy*q.s,v=-xx*q.s+yy*q.c,margin=Math.max(Math.abs(u)-q.l/2,Math.abs(v)-q.w/2)+(n(4.8,144)-.5)*1.36,pfield=(1-ss(-1.1,1.1,margin))*(1-water)*(1-roadbrush),line=(Math.cos(v*(2.3+q.crop*.32)+2*(f2-.5))+.4*Math.cos(v*1.12))*(k>1.1?2.7:1.9),delta=line+streak*.66+(f2-.5)*8+shade*.6;blend(palette[q.crop][0]+delta,palette[q.crop][1]+delta,palette[q.crop][2]+delta,pfield*.94);const rim=(1-ss(.09,1.35,Math.abs(margin)))*(1-water)*3.3;c0+=rim;c1+=rim;c2+=rim}
  const footprint=(1-ss(.20,1.04+(f2-.5)*.34,roadD))*near,edgeLink=(1-ss(.3,6.6,Math.abs(shore)))*footprint*.53;blend(120,104,76,edgeLink*.54);const bedLink=edgeLink*(1-ss(.45,4.6,-shore)),ford=ss(1.4,4.9,-shore);d0=mix(d0,mix(108,87,ford),bedLink*.31);d1=mix(d1,mix(109,108,ford),bedLink*.31);d2=mix(d2,mix(86,99,ford),bedLink*.31);
  const beachReach=2.3+3.4*ss(.17,.86,n(11.5,271,.67,.90)),beach=1-ss(.11,beachReach,shore),sandTex=(n(.39,275)-.5)*9+(n(1.75,632)-.5)*7,sandT=ss(.1,3.2,shore),sand=(a,b,d)=>mix(mix(a+sandTex*.75,b+sandTex,sandT),d+streak*.41,roadbrush*.76);blend(sand(112,132,140),sand(103,116,110),sand(81,86,75),beach);
  const depth=Math.max(0,-shore),bedAdd=bedNoise*.76+6*(n(.77,809,.83,1.34)-.47),bedT=ss(.6,3.4,depth),surfaceT=ss(.18,5.45,depth),shoreBlend=.46+.43*ss(.18,.82,n(4.6,710)),waterline=1-ss(-shoreBlend,shoreBlend*.65,shore),surface=(a,b,d)=>mix(mix(a+bedAdd,b,bedT),d,surfaceT);blend(surface(112,98,d0),surface(103,113,d1),surface(81,103,d2),waterline);
  out[p++]=clamp(c0,0,255);out[p++]=clamp(c1,0,255);out[p++]=clamp(c2,0,255);
 }return {width:ow,height:oh,rgb:out};}
 return {render};
}
