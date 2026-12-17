// VII.2.4: bounded local multi-contour visibility graph.
// Static corner connections are shared within a battle by clearance
// class and local object set. All edges are checked against the entire
// authoritative contour index, including objects outside this graph.
import {contourBound,contourExtent,contourWaypoints} from './contours.js';
// One byte of waypoint flags and 28 pair flags per contour. Use exactly
// the same Float32 radii and point order as Grid and the live graph.
export function visibilityMasks(snapshot,query,r){
 const {width,height}=snapshot.bounds;
 const vertices=new Uint8Array(snapshot.objects.length),edges=new Uint32Array(vertices.length);
 const check=r+.04;
 for(const [index,o] of snapshot.objects.entries()){
  const shape=o.shape==='circle'?o:{...o,c:Math.cos(o.angle),s:Math.sin(o.angle)};
  const pts=contourWaypoints(shape,r+.23);
  for(let i=0;i<pts.length;i++){
   const p=pts[i];
   if(p.x<r||p.y<r||p.x>width-r||p.y>height-r||query.blocked(p,p,check))continue;
   vertices[index]|=1<<i;
   for(let j=0;j<i;j++)if((vertices[index]&(1<<j))&&!query.blocked(p,pts[j],check))
    edges[index]|=1<<(i*(i-1)/2+j);
  }
 }
 return {vertices,edges};
}

export function createClusterRouter(contours,query,F,stats,nearby=null,reuseStatic=true,geometry=null){
 const cache=new Map(),optimized=!!nearby&&reuseStatic;
 // Only schema-2 authored geometry supplies a local neighbourhood.
 // Waypoints and every static segment are immutable for a clearance
 // class throughout a round. Reuse exact results across overlapping
 // eight-contour graphs, not approximate visibility or actor routes.
 const shared=geometry??{points:new Map(),edges:new Map(),next:0};
 const staticPoints=shared.points,staticEdges=shared.edges;
 const edgeLimit=300000,graphLimit=optimized?256:64;
 const pairStride=1048576; // 5240 contours × 8 points × 2 body classes
 function authoredPoints(o,r,pad,check){
  let byObject=staticPoints.get(r);
  if(!byObject)staticPoints.set(r,byObject=new Map());
  if(byObject.has(o.id))return byObject.get(o.id);
  const points=[];
  const masks=shared.prepared?.get(r),index=shared.indices?.get(o.id);
  const ready=masks&&index!==undefined;
  if(ready)stats.preparedContours=(stats.preparedContours??0)+1;
  const corners=contourWaypoints(o,pad);
  for(let i=0;i<corners.length;i++){
   const p=corners[i];
   if(ready?masks.vertices[index]&(1<<i):inside(p,r)&&clear(p,p,check))
    points.push({...p,owner:o.id,pointId:shared.next++,mask:ready?masks.edges[index]:null,index,corner:i});
  }
  byObject.set(o.id,points);
  return points;
 }
 function staticDistance(a,b,check){
  if(!optimized)return clear(a,b,check)?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
  if(a.mask!=null&&a.index===b.index){
   const i=Math.max(a.corner,b.corner),j=Math.min(a.corner,b.corner);
   return a.mask&(1<<(i*(i-1)/2+j))?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
  }
  const lo=Math.min(a.pointId,b.pointId),hi=Math.max(a.pointId,b.pointId);
  // IDs are allocated once per static waypoint. Fall back exactly if
  // an unforeseen clearance class would exceed the packed key space.
  if(hi>=pairStride)return clear(a,b,check)?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
  const key=lo*pairStride+hi;
  const cached=staticEdges.get(key);
  if(cached!==undefined){stats.staticEdgeHits=(stats.staticEdgeHits??0)+1;return cached}
  const d=clear(a,b,check)?Math.hypot(a.x-b.x,a.y-b.y):Infinity;
  if(staticEdges.size>=edgeLimit){
   // Evict the oldest quarter in one batch; memory is bounded.
   let n=0;for(const k of staticEdges.keys()){staticEdges.delete(k);if(++n===edgeLimit/4)break}
  }
  staticEdges.set(key,d);stats.staticEdgeBuilds=(stats.staticEdgeBuilds??0)+1;
  stats.staticEdgePeak=Math.max(stats.staticEdgePeak??0,staticEdges.size);
  return d;
 }
 const clear=query.blocked?(a,b,pad)=>!query.blocked(a,b,pad):(a,b,pad)=>!query.segment(a,b,pad).length;
 const bound=contourBound;
 const inside=(p,r)=>p.x>=r&&p.y>=r&&p.x<=F.W-r&&p.y<=F.H-r;
 function graph(objects,r){
  const key=r+':'+objects.map(o=>o.id).join('|');
  if(cache.has(key)){stats.clusterCacheHits++;const value=cache.get(key);if(optimized){cache.delete(key);cache.set(key,value)}return value}
  const pad=r+.23,check=r+.04,points=[];
  for(const o of objects){
   if(optimized)points.push(...authoredPoints(o,r,pad,check));
   else for(const p of contourWaypoints(o,pad))if(inside(p,r)&&clear(p,p,check))points.push(p);
  }
  const n=points.length,edges=Array.from({length:n},()=>new Float64Array(n).fill(optimized?-1:Infinity));
  if(!optimized)for(let i=0;i<n;i++)for(let j=0;j<i;j++){
   const d=staticDistance(points[i],points[j],check);
   if(Number.isFinite(d)){edges[i][j]=edges[j][i]=d;stats.clusterEdges++}
  }
  const starts=new Map();
  if(optimized)for(let i=0;i<n;i++)if(!starts.has(points[i].owner))starts.set(points[i].owner,i);
  const value={points,edges,starts,exits:new Map()};
  if(cache.size>=graphLimit)cache.delete(cache.keys().next().value);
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
  // Rank each candidate once. Only the nearest eight can enter the graph.
  // Preserve first-hit priority, distance ties and final graph order.
  const objects=[],scores=[];
  for(const o of candidates){
   if(!expanded&&o!==first){
    const dx=o.x-a.x,dy=o.y-a.y,limit=bound(o)+(scores.length===8?scores[7]:26);
    if(limit>=0&&dx*dx+dy*dy>limit*limit+1e-8)continue;
   }
   const score=o===first?-Infinity:priority(o);
   if(score>26||scores.length===8&&score>scores[7])continue;
   let j=scores.length;
   while(j&&(score<scores[j-1]||score===scores[j-1]&&o.id.localeCompare(objects[j-1].id)<0))j--;
   if(j===8)continue;
   if(scores.length===8){objects.pop();scores.pop()}
   objects.splice(j,0,o);scores.splice(j,0,score);
  }
  objects.sort((o,p)=>o.id.localeCompare(p.id));
  if(objects.length<2){
   if(destination&&!expanded)return route(a,ux,uy,look,pace,r,first,destination,true);
   return null;
  }
  stats.clusterQueries++;
  const {points,edges,starts,exits:exitCache}=graph(objects,r),n=points.length,check=r+.04;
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
  d=new Float64Array(n).fill(Infinity);
  // Keep only unsettled vertices in the scan. All edge weights are
  // nonnegative, so a settled vertex never needs another relaxation.
  const open=new Uint8Array(n);
  // Visit the obstacle in front first. A visible two-segment route
  // gives an upper bound, never a replacement for the exact search.
  // Fixed exits cache distances for other origins and need the full graph.
  const bounded=optimized&&!fixed&&Math.abs(ux*ux+uy*uy-1)<1e-12,start=bounded?starts.get(first.id)??0:0;
  let next=-1,min=Infinity,active=0,limit=Infinity;
  for(let q=0;q<n;q++){
   const i=(q+start)%n,p=points[i];
   const sx=p.x-a.x,sy=p.y-a.y;
   const len=bounded?Math.hypot(sx,sy):0;
   const budget=limit-len;
   // For moving exits all lateral offsets are perpendicular to the
   // heading. Their remaining longitudinal distance is a lower bound.
   if(budget<0||bounded&&budget<reach-sx*ux-sy*uy-1e-8)continue;
   let eligible=false;
   for(let j=0;j<exits.length;j++){
    const e=exits[j],dx=p.x-e.x,dy=p.y-e.y;
    // By the triangle inequality, even a path via other vertices
    // must pay at least |a-p| + |p-e| plus the exit penalty.
    if(limit<Infinity&&(budget<e.cost||dx*dx+dy*dy>(budget-e.cost)**2))continue;
    eligible=true;
    if(optimized&&Math.max(Math.abs(dx),Math.abs(dy))+e.cost>=d[i])continue;
    const cost=Math.hypot(dx,dy)+e.cost;
    if((!optimized||cost<d[i])&&clear(p,e,check))d[i]=Math.min(d[i],cost);
   }
   if(!eligible)continue;
   if(bounded&&p.owner===first.id&&len>=.10&&len+d[i]<limit){
    const total=len+d[i]+Math.max(0,-(sx*ux+sy*uy)/len)*1.5;
    // Allow for the 1e-8 tie threshold at each of up to 64 vertices.
    if(total<limit&&clear(a,p,sourceCheck))limit=total+1e-6;
   }
   open[active]=i;
   if(d[i]<min||d[i]===min&&next>=0&&i<open[next]){min=d[i];next=active}
   active++;
  }
  if(active<n)stats.prunedVertices=(stats.prunedVertices??0)+n-active;
  for(let left=active;next>=0;){
   const k=open[next],row=edges[k],base=d[k];
   open[next]=open[--left];
   min=Infinity;next=-1;
   // Select the next minimum while relaxing this row. Resolve ties by
   // the original waypoint index, independent of swap removal order.
   for(let i=0;i<left;i++){
    const j=open[i];
    // -1 is unknown. Preserve the original segment orientation for
    // tangencies and never query links that cannot shorten a route.
    if(row[j]<0&&base<d[j]){
     const dist=staticDistance(points[Math.max(k,j)],points[Math.min(k,j)],check);
     row[j]=edges[j][k]=dist;
     if(Number.isFinite(dist))stats.clusterEdges++;
    }
    const value=base<d[j]?Math.min(d[j],base+row[j]):d[j];
    d[j]=value;
    if(value<min||value===min&&next>=0&&j<open[next]){min=value;next=i}
   }
  }
  if(key!==null){if(exitCache.size>=128)exitCache.delete(exitCache.keys().next().value);exitCache.set(key,d);stats.exitBuilds++}
  }
  let best=null,score=Infinity,reachable=0;
  for(let i=0;i<n;i++){
   if(!Number.isFinite(d[i]))continue;
   const p=points[i],dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy);
   reachable++;
   if(len<.10)continue;
   const cost=len+d[i]+Math.max(0,-(dx*ux+dy*uy)/len)*1.5;
   if(optimized&&cost>=score-1e-8)continue;
   if(!clear(a,p,sourceCheck))continue;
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
