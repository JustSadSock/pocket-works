import {crc32,noise} from './landscape-forest.js';
const mix=(a,b,f)=>a+(b-a)*f,clamp=f=>Math.max(0,Math.min(1,f));
const ss=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
const cache=new WeakMap;
export function chooseVectorRoad(state,opts){
 const t=state.terrain;
 if(opts.alderRoadV1&&t.alderForestV1&&!t.approvedAlder&&!t.historical&&!t.lab&&!opts.campaign&&t.road?.length>2)state.terrain={...t,alderRoadV1:1};
}
export function roadSites(points,crossing){
 const smooth=points.map((p,i)=>(i&&i<points.length-1&&!(crossing&&Math.abs(p.x-crossing.x)<=35.002&&Math.abs(p.y-crossing.y)<.002))?{
  x:points[i-1].x*.22+p.x*.56+points[i+1].x*.22,
  y:points[i-1].y*.22+p.y*.56+points[i+1].y*.22}:p);
 // 14 subdivision samples per source node, as in approved road_geometry.
 const n=points.length*14;
 const base=Array.from({length:n},(_,j)=>{
  const f=(smooth.length-1)*j/(n-1),i=Math.min(smooth.length-2,Math.floor(f)),a=smooth[i],b=smooth[i+1];
  return {x:mix(a.x,b.x,f-i),y:mix(a.y,b.y,f-i)};
 });
 if(!crossing)return base;
 const pts=[base[0]];for(const p of base.slice(1)){
  const a=pts.at(-1),length=Math.hypot(p.x-a.x,p.y-a.y);
  if(Math.abs(p.x-crossing.x)<38&&Math.abs(p.y-crossing.y)<.02&&Math.abs(a.y-crossing.y)<.02){
   const ns=Math.ceil(length/.55);for(let i=1;i<ns;i++)pts.push({x:mix(a.x,p.x,i/ns),y:mix(a.y,p.y,i/ns)});
  }
  pts.push(p);
 }
 return pts;
}
const site=(p,u)=>[p.x+p.nx*u,p.y+p.ny*u];
function outline(P,sites,low,high){
 P.moveTo(...site(sites[0],low(sites[0])));
 for(const p of sites.slice(1))P.lineTo(...site(p,low(p)));
 for(let i=sites.length-1;i>=0;i--)P.lineTo(...site(sites[i],high(sites[i])));
 P.closePath();
}
function intervals(sites,predicate){
 const parts=[];let partsHere=[];
 for(const p of sites){
  if(predicate(p)){partsHere.push(p);}
  else if(partsHere.length){if(partsHere.length>1)parts.push(partsHere);partsHere=[];}
 }
 if(partsHere.length>1)parts.push(partsHere);return parts;
}
export function roadProfile(state,riverX){
 const t=state.terrain,seed=crc32(state.seed),c=t.roadCrossing;
 const points=roadSites(t.road,c),hasRiver=t.hasRiver!==false;
 return points.map((p,i)=>{
  const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],len=Math.hypot(b.x-a.x,b.y-a.y)||1,
   nx=-(b.y-a.y)/len,ny=(b.x-a.x)/len,
   shore=hasRiver?Math.abs(p.x-riverX(t,p.y))-11:Infinity,
   f2=noise(p.x,p.y,21,seed+4),
   near=c&&hasRiver?1-ss(21,35,Math.abs(p.y-c.y)):0,
   narrow=c?.kind==='ford'?near*(1-ss(34,74,Math.max(0,shore))):0,
   approach=c?.kind==='bridge'?near*(1-ss(3,16,Math.max(0,shore))):0,
   rim=3.85+(f2-.5)*1.1-narrow*2.76-approach*1.33,
   core=Math.max(c?.kind==='ford'?.14:.18,rim*(c?.kind==='ford'?.44:.51));
  return {...p,nx,ny,shore,narrow,near,rim,core,seed};
 });
}
function terrainIntervals(sites,t,riverX){
 const wet=x=>t.hasRiver!==false&&Math.abs(x.x-riverX(t,x.y))<11;
 if(!sites.length||t.hasRiver===false)return [sites];
 const p=[];let last=sites[0],was=wet(last);if(!was)p.push(last);
 const out=[];
 for(const q of sites.slice(1)){
  const w=wet(q);
  if(w!==was){
   // Find sub-millimetre bank crossings, never rely on sampled tile/bbox edges.
   let a=0,b=1;
   for(let i=0;i<12;i++){const m=(a+b)*.5;
    if(wet({x:mix(last.x,q.x,m),y:mix(last.y,q.y,m)})===was)a=m;else b=m;}
   const e=Object.fromEntries(Object.entries(q).map(([k,v])=>[k,mix(last[k],v,(a+b)*.5)]));e.shore=0;
   if(!was){p.push(e);if(p.length>1)out.push(p.splice(0));}
   else p.push(e);
  }
  if(!w)p.push(q);
  last=q;was=w;
 }
 if(p.length>1)out.push(p);return out;
}
function geometry(state,riverX){
 const t=state.terrain,sites=roadProfile(state,riverX),dry=terrainIntervals(sites,t,riverX),chart=[];
 const bed=[];
 const ink=t.kind==='ridge'?[153,110,72]:t.kind==='marsh'?[128,104,73]:[140,110,75];
 // Quantized cumulative alpha approx of source smoothstep feather (none at
 // rim, 0.86 at core). Ribbons are continuous world polygons, not tiles.
 const steps=8;let prev=0;
 for(let i=0;i<=steps;i++){
  const f=i/steps,alpha=.86*ss(0,1,f),add=(alpha-prev)/(1-prev||1);prev=alpha;
  if(!add)continue;
  const path=new Path2D,edge=p=>mix(p.rim,p.core,f);
  for(const a of dry)if(a.length>=2)outline(path,a,p=>-edge(p),edge);
  chart.push([path,'rgba('+ink.join(',')+','+add+')']);
 }
 for(const sign of [-1,1])for(const [d,alpha] of [[.62,.016],[.42,.022],[.24,.014]]){
  const path=new Path2D;
  for(const group of dry.flatMap(a=>intervals(a,p=>p.narrow<.94))){
   const c=p=>sign*1.23,w=p=>d*(1-p.narrow);
   outline(path,group,p=>c(p)-w(p),p=>c(p)+w(p));
  }
  chart.push([path,'rgba(36,27,20,'+alpha+')']);
 }
 if(t.roadCrossing?.kind==='ford'){
  // Low-contrast source trampled gravel only at and immediately beside both
  // edges of the shallow ford, not a road stripe across the channel.
  for(let i=0;i<5;i++){
   const path=new Path2D,f=(i+1)/5,parts=intervals(sites,p=>p.near>.95&&p.shore>-3.7&&p.shore<6.6);
   const w=p=>Math.max(.12,(1.04+(noise(p.x,p.y,21,p.seed+4)-.5)*.34)*(1-f*.72)*(1-ss(.3,6.6,Math.abs(p.shore))));
   for(const part of parts)outline(path,part,p=>-w(p),w);
   bed.push([path,'rgba(109,108,88,'+(i===0?.025:.034)+')']);
  }
 }
 const granules=Array.from({length:4},()=>new Path2D);
 for(const a of dry)for(let i=2;i<a.length-2;i++){
  const p=a[i],f=noise(p.x,p.y,2.6,p.seed+14),m=noise(p.x,p.y,.66,p.seed+9),offset=(noise(p.x,p.y,5.4,p.seed+8)-.5)*p.rim*1.7;
  if(Math.abs(offset)>p.core+.32||p.narrow>.9)continue;
  const [x,y]=site(p,offset),l=.10+f*.24,bin=Math.floor(m*3.999),path=granules[bin];
  path.moveTo(x-p.ny*l,y+p.nx*l);path.lineTo(x+p.ny*l,y-p.nx*l);
 }
 const bounds=state.bounds??{width:1400,height:900};let land;
 if(t.hasRiver!==false){
  land=new Path2D;land.rect(-8,-8,bounds.width+16,bounds.height+16);
  const shore=[];for(let y=0;y<=bounds.height;y+=t.cell||20)shore.push([riverX(t,y),y]);
  land.moveTo(shore[0][0]-11,-8);
  for(const [x,y] of shore)land.lineTo(x-11,y);
  const end=shore.at(-1);land.lineTo(end[0]-11,end[1]+8);land.lineTo(end[0]+11,end[1]+8);
  for(const [x,y] of shore.slice().reverse())land.lineTo(x+11,y);
  land.lineTo(shore[0][0]+11,-8);land.closePath();
 }
 return {chart,granules,bed,land,sites,dry};
}
export function drawAlderRoad(ctx,state,k,riverX,atlas=false){
 const t=state.terrain;
 if((!atlas&&!t.alderRoadV1)||t.lab||!(t.road?.length>=2))return;
 let model=cache.get(t);
 if(!model){model=geometry(state,riverX);cache.set(t,model);}
 ctx.save();
 if(model.land)ctx.clip(model.land,'evenodd');
 for(const [p,ink] of model.chart){ctx.fillStyle=ink;ctx.fill(p);}
 if(k>1.5)for(const [i,p] of model.granules.entries()){
  ctx.strokeStyle=['#57442d22','#51432d15','#cdb38915','#d0b88c20'][i];ctx.lineWidth=.17;ctx.stroke(p);
 }
 ctx.restore();
 if(model.bed.length){ctx.save();for(const [p,ink] of model.bed){ctx.fillStyle=ink;ctx.fill(p);}ctx.restore();}
}
