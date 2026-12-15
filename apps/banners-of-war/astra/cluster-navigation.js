// VII.2.4: bounded local multi-contour visibility graph.
// Static corner connections are shared within a battle by clearance
// class and local object set. All edges are checked against the entire
// authoritative contour index, including objects outside this graph.
import {contourBound,contourExtent,contourWaypoints} from './contours.js';
export function createClusterRouter(contours,query,F,stats,nearby=null){
 const cache=new Map();
 const clear=(a,b,pad)=>!query.segment(a,b,pad).length;
 const bound=contourBound;
 const inside=(p,r)=>p.x>=r&&p.y>=r&&p.x<=F.W-r&&p.y<=F.H-r;
 function graph(objects,r){
  const key=r+':'+objects.map(o=>o.id).join('|');
  if(cache.has(key)){stats.clusterCacheHits++;return cache.get(key)}
  const pad=r+.23,check=r+.04,points=[];
  for(const o of objects)for(const p of contourWaypoints(o,pad)){
   if(inside(p,r)&&clear(p,p,check))points.push(p);
  }
  const n=points.length,edges=Array.from({length:n},()=>new Float64Array(n).fill(Infinity));
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)if(clear(points[i],points[j],check)){
   edges[i][j]=edges[j][i]=Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y);
   stats.clusterEdges++;
  }
  const value={points,edges,exits:new Map()};
  if(cache.size>=64)cache.delete(cache.keys().next().value);
  cache.set(key,value);stats.clusterBuilds++;
  return value;
 }
 return function route(a,ux,uy,look,pace,r,first,destination=null,expanded=false){
  if(contours.length<2)return null;
  // Keep a bounded graph: at most eight nearby authoritative obstacles
  // and at most 64 waypoints (32 for native rectangles). All physical
  // contours, even outside the local graph, authorize edge clearance.
  const distance=o=>Math.hypot(o.x-a.x,o.y-a.y)-bound(o);
  const corridor=o=>{
   if(!expanded||!destination)return Infinity;
   const dx=destination.x-a.x,dy=destination.y-a.y;
   const t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.y-a.y)*dy)/(dx*dx+dy*dy||1)));
   return Math.hypot(o.x-a.x-t*dx,o.y-a.y-t*dy)-bound(o);
  };
  const priority=o=>expanded?Math.min(distance(o),corridor(o)):distance(o);
  const candidates=nearby?nearby(a,expanded&&destination?destination:a,26):contours;
  if(!candidates.includes(first)&&nearby)candidates.push(first);
  const objects=candidates.filter(o=>o===first||distance(o)<=26||corridor(o)<=26)
   .sort((o,p)=>(o===first?-1:p===first?1:priority(o)-priority(p)||o.id.localeCompare(p.id)))
   .slice(0,8).sort((o,p)=>o.id.localeCompare(p.id));
  if(objects.length<2){
   if(destination&&!expanded)return route(a,ux,uy,look,pace,r,first,destination,true);
   return null;
  }
  stats.clusterQueries++;
  const {points,edges,exits:exitCache}=graph(objects,r),n=points.length,check=r+.04;
  // Project a reference goal beyond the local cluster in the requested
  // direction. If that point is obstructed, use clear side exits.
  let reach=look;
  for(const o of objects){
   const along=(o.x-a.x)*ux+(o.y-a.y)*uy;
   const extent=contourExtent(o,ux,uy,r);
   reach=Math.max(reach,along+extent+2);
  }
  const exits=[];
  const count=k=>stats[k]=(stats[k]??0)+1;
  const fixed=destination&&inside(destination,r)&&clear(destination,destination,check);
  // The anticipatory probe uses r+.12 while graph edges use r+.04.
  // A direct edge can already be navigable at graph clearance. Do not
  // force a needless corner or stop in this intermediate clearance band.
  if(fixed&&clear(a,destination,check)){
   const dx=destination.x-a.x,dy=destination.y-a.y,len=Math.hypot(dx,dy);
   if(len>.1){count('clusterDirect');stats.clusterRoutes++;return {x:dx/len,y:dy/len,pace:Math.min(pace,Math.max(.85,len*2.3))}}
  }
  // Only the edge originating at the actual body may use the exact
  // collision radius when it already occupies the extra safety band.
  // Static edges, destination clearance and the swept physical solver
  // remain unchanged. Never permit starting inside a physical contour.
  const sourceInBand=!clear(a,a,check)&&clear(a,a,r);
  if(sourceInBand)count('clusterSourceBand');
  const sourceCheck=sourceInBand?r:check;
  if(destination&&!fixed)count('clusterBlockedGoal');
  if(fixed)exits.push({...destination,cost:0});
  else for(const lateral of [0,-2,2,-5,5,-9,9]){
   const p={x:a.x+ux*reach-uy*lateral,y:a.y+uy*reach+ux*lateral};
   if(inside(p,r)&&clear(p,p,check))exits.push({...p,cost:Math.abs(lateral)*.5});
  }
  if(!exits.length||!n){
   if(fixed&&!expanded){count('clusterExpansionAttempts');return route(a,ux,uy,look,pace,r,first,destination,true)}
   count('clusterNoExit');stats.clusterMisses++;return null
  }
  const key=fixed?destination.x+':'+destination.y:null;
  let d=key===null?null:exitCache.get(key);
  if(d)stats.exitCacheHits++;
  else{
  d=new Float64Array(n).fill(Infinity);const used=new Uint8Array(n);
  for(let i=0;i<n;i++)for(const e of exits)if(clear(points[i],e,check))
   d[i]=Math.min(d[i],Math.hypot(points[i].x-e.x,points[i].y-e.y)+e.cost);
  // Reverse shortest paths from virtual exits.
  for(let i=0;i<n;i++){
   let k=-1;for(let j=0;j<n;j++)if(!used[j]&&(k<0||d[j]<d[k]))k=j;
   if(k<0||!Number.isFinite(d[k]))break;
   used[k]=1;
   for(let j=0;j<n;j++)if(!used[j])d[j]=Math.min(d[j],d[k]+edges[k][j]);
  }
  if(key!==null){if(exitCache.size>=128)exitCache.delete(exitCache.keys().next().value);exitCache.set(key,d);stats.exitBuilds++}
  }
  let best=null,score=Infinity,reachable=0;
  for(let i=0;i<n;i++){
   const p=points[i],dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy);
   if(!Number.isFinite(d[i]))continue;
   reachable++;
   if(len<.10||!clear(a,p,sourceCheck))continue;
   const cost=len+d[i]+Math.max(0,-(dx*ux+dy*uy)/len)*1.5;
   if(cost<score-1e-8){score=cost;best={x:dx/len,y:dy/len,pace:Math.min(pace,Math.max(.85,len*2.3))}}
  }
  if(best){stats.clusterRoutes++;if(expanded)count('clusterExpandedRoutes')}
  else{
   // A distant omitted contour may occlude every edge into a valid
   // destination. Retry once with an origin-to-goal corridor graph;
   // the same eight-contour cap and full-map edge checks still apply.
   if(fixed&&!expanded){count('clusterExpansionAttempts');return route(a,ux,uy,look,pace,r,first,destination,true)}
   // Diagnose no-route failures without weakening the physical gate.
   count(reachable===0?'clusterDisconnected':'clusterNoVisibleSource');
   stats.clusterMisses++;
  }
  return best;
 };
}
