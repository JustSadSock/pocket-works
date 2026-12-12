import {assets,patterns} from './croft-assets.js';
import {alderForestCrowns} from './landscape-forest.js';
export const cropPalette=[[151,145,101],[149,131,86],[132,137,88],[155,143,101]];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sq=x=>x*x;
function rect(x,y,l,w,a){return {x,y,l,w,a,c:Math.cos(a),s:Math.sin(a)};}
function xy(p,r){const x=p.x-r.x,y=p.y-r.y;return [x*r.c+y*r.s,-x*r.s+y*r.c];}
function at(r,u,v){return {x:r.x+u*r.c-v*r.s,y:r.y+u*r.s+v*r.c};}
export function distanceRect(p,r){const [u,v]=xy(p,r);return Math.hypot(Math.max(0,Math.abs(u)-r.l/2),Math.max(0,Math.abs(v)-r.w/2));}
function nearRoad(p,path){let best=Infinity;
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,k=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(sq(dx)+sq(dy)||1),0,1);
   best=Math.min(best,sq(p.x-a.x-k*dx)+sq(p.y-a.y-k*dy));}
 return Math.sqrt(best);
}
export function addCrofts(state,F,config){
 const t=state.terrain;
 if(!config.alderCrofts||!t.alderForestV1||t.approvedAlder||t.historical||config.campaign||t.lab||t.crofts||!t.road?.length)return false;
 let seed=2166136261;for(const c of state.seed)seed=Math.imul(seed^c.charCodeAt(0),16777619);
 const rng=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;},rnd=(a,b)=>a+(b-a)*rng();
 const roads=t.road,trees=alderForestCrowns(state,F)??[],homes=[],plots=[],roles=['изба','длинный дом','амбар','сарай','склад','каменный дом'];
 const closeTrees=(r,b)=>trees.some(([x,y,radius])=>Math.abs(x-r.x)<r.l+r.w+7&&Math.abs(y-r.y)<r.l+r.w+7&&distanceRect({x,y},r)<radius+b);
 const water=p=>t.hasRiver===false?Infinity:Math.abs(p.x-F.riverX(t,p.y));
 const vertices=(r,b=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>at(r,u*(r.l/2+b),v*(r.w/2+b)));
 const gap=(r,q,b)=>[r,q].some(z=>[[z.c,z.s],[-z.s,z.c]].some(([u,v])=>{
  const a=vertices(r).map(p=>p.x*u+p.y*v),d=vertices(q).map(p=>p.x*u+p.y*v);
  return Math.max(...a)+b<=Math.min(...d)||Math.max(...d)+b<=Math.min(...a);
 }));
 const border=p=>p.x>11&&p.y>11&&p.x<F.W-11&&p.y<F.H-11;
 for(const [village,p] of t.settlements.entries()){
  let j=0;for(let i=1;i<roads.length;i++)if(F.dist(roads[i],p)<F.dist(roads[j],p))j=i;
  const a=F.angle(roads[Math.max(0,j-2)],roads[Math.min(roads.length-1,j+2)]),orientation=rect(p.x,p.y,0,0,a),slots=patterns[Math.floor(rng()*patterns.length)],mirror=rng()<.5?-1:1;
  for(const [i,[u,v]] of slots.entries()){
   const role=roles[(i+village)%roles.length],variant=Math.floor(rng()*assets[role].length),model=assets[role][variant],r=Math.hypot(model.l,model.w)/2;
   for(let retry=0;retry<19;retry++){
    const q=at(orientation,u+rnd(-2.1,2.1)+retry*rnd(-.25,.25),mirror*Math.sign(v)*(Math.abs(v)+rnd(-1.6,1.6)+retry*.76)),
     h=rect(q.x,q.y,model.l,model.w,a+rnd(-.38,.38));
    if(!vertices(h,r*.2).every(border)||nearRoad(h,roads)<r+3.9||water(h)<r+13||closeTrees(h,.8)||F.sample(t,h.x,h.y).wood||homes.some(q=>!gap(h,q,.85)))continue;
    homes.push({...h,role,variant,village});break;
   }
  }
 }
 // Match the original crofts.py block search and household ownership,
 // while allowing native terrain/road constraints and JS RNG on new maps.
 const occupied=[];
 function plotValid(plot){
  const vs=vertices(plot,2);
  if(!vs.every(border)||(Math.min(...vs.map(p=>p.y))<532&&Math.max(...vs.map(p=>p.y))>413)||occupied.some(o=>!gap(plot,o,2))||homes.some(o=>!gap(plot,o,7))||closeTrees(plot,.95))return false;
  const nx=Math.ceil(plot.l/4),ny=Math.ceil(plot.w/4);
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
   const q=at(plot,(i/nx-.5)*plot.l,(j/ny-.5)*plot.w);
   if(water(q)<23||nearRoad(q,roads)<10||F.sample(t,q.x,q.y).wood)return false;
  }
  return true;
 }
 for(const [village,p] of t.settlements.entries()){
  const linked=homes.map((h,i)=>({h,i})).filter(({h})=>h.village===village),pending=linked.filter(({h})=>!['амбар','сарай','склад'].includes(h.role));
  if(!pending.length&&linked.length)pending.push(linked[0]);
  const a=linked[0]?.h.a??0;
  for(let group=0;group<6&&pending.length;group++){
   let best=null;
   search:for(let count=Math.min(pending.length,4);count>0;count--){
    for(const [L0,L1,w0,w1] of [[124,151,36,43],[109,130,32,38],[88,112,29,35],[76,94,27,30]]){
     for(let sample=0;sample<330;sample++){
      const th=a+(rng()<2/3?Math.PI/2:0)+rnd(-.36,.36),ray=a+(rng()<.5?-1:1)*Math.PI/2+rnd(-1.2,1.2),
       d=rnd(58+group*12,202+group*25),L=rnd(L0,L1),w=rnd(w0,w1),alley=2.35,
       plot=rect(p.x+Math.cos(ray)*d,p.y+Math.sin(ray)*d,L,count*w+(count-1)*alley,th);
      if(plotValid(plot)){const score=d+(L1-L)*.25+(w1-w)*.2;if(!best||score<best.score)best={score,plot,L,w,alley,count};}
      if(best&&sample>80)break search;
     }
     if(best)break search;
    }
   }
   if(!best)break;
   const {plot,L,w,alley,count}=best;occupied.push(plot);
   const owners=[...pending].sort((a,b)=>F.dist(a.h,plot)-F.dist(b.h,plot)).slice(0,count).sort((a,b)=>xy(a.h,plot)[1]-xy(b.h,plot)[1]);
   for(const [j,owner] of owners.entries()){
    const q=at(plot,0,(j-(count-1)/2)*(w+alley)),r=rect(q.x,q.y,L,w,plot.a);
    plots.push({...r,crop:Math.floor(rng()*4),owner:owner.i,village,block:group});pending.splice(pending.indexOf(owner),1);
   }
  }
 }
 if(!homes.length)return false;
 state.terrain={...t,crofts:{version:1,homes,plots}};
 return true;
}
function intersects(a,b,r,pad=0){const A=xy(a,r),B=xy(b,r);let lo=0,hi=1;
 for(let i=0;i<2;i++){const cap=(i?r.w:r.l)/2+pad,s=B[i]-A[i];
  if(Math.abs(s)<1e-7){if(Math.abs(A[i])>cap)return false;continue;}
  const l=(-cap-A[i])/s,h=(cap-A[i])/s;lo=Math.max(lo,Math.min(l,h));hi=Math.min(hi,Math.max(l,h));if(lo>hi)return false;}
 return true;
}
export function croftBlocked(t,a,b){return t.crofts?.homes.some(r=>Math.abs(r.x-a.x)<14&&Math.abs(r.y-a.y)<14&&intersects(a,b,r,.20))??false;}
export function croftDetour(t,a,b){
 const homes=t.crofts?.homes;if(!homes?.length||!homes.some(h=>intersects(a,b,h,.7)))return b;
 // Small visibility graph around real oriented footprints. Only look at the local house cluster;
 // skip behind the first waypoint rather than allowing rotation/corner cutting through walls.
 const near=homes.filter(h=>Math.hypot(h.x-a.x,h.y-a.y)<85);
 if(!near.some(h=>intersects(a,b,h,1.2)))return b;
 const pts=[a,b,...near.flatMap(h=>[[-1,-1],[-1,1],[1,-1],[1,1]].map(([u,v])=>at(h,u*(h.l/2+2.85),v*(h.w/2+2.85))))];
 const valid=(a,b)=>!near.some(h=>intersects(a,b,h,.72));
 const ds=pts.map(()=>Infinity),next=pts.map(()=>0),seen=new Set;ds[0]=0;
 for(let n=0;n<pts.length;n++){let k=-1;for(let i=0;i<pts.length;i++)if(!seen.has(i)&&(k<0||ds[i]<ds[k]))k=i;if(k<0||!isFinite(ds[k]))break;if(k===1)return pts[next[k]];seen.add(k);
  for(let j=1;j<pts.length;j++){if(seen.has(j)||!valid(pts[k],pts[j]))continue;const d=ds[k]+Math.hypot(pts[k].x-pts[j].x,pts[k].y-pts[j].y);if(d<ds[j]){ds[j]=d;next[j]=k===0?j:next[k];}}
 }
 return null;
}
