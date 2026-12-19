// VII.1: the map's versioned physical snapshot is the only new
// collision authority. Compatibility extraction uses the same
// existing-croft IDs and geometry as adaptNativeRegistry.
// Pinned upstream physical contract: 155f49268947ce5e6edcca013a1b7a8bc214bd7c.
import {object} from '../battlefield-components.mjs';
import {atlasSnapshot,physicalSnapshot,createPhysicalQuery} from '../battlefield-physical.mjs';
import {croftBlocked} from '../croft-layout.js';
import {createClusterRouter} from './cluster-navigation.js';
import {assertAdmittedAlder} from './alder-integration.js';
import {contourExtent,contourWaypoints,contourNeighbourhood} from './contours.js';

export function snapshotFromTerrain(state,F){
 const objects=(state.terrain.crofts?.homes??[]).map((h,i)=>object('house:croft:'+i,'house',h.x,h.y,{
  physical:{shape:'rect',length:h.l,width:h.w,angle:h.a,authority:'existing-croft'}
 }));
 return physicalSnapshot({schema:2,source:'native-atlas',seed:state.seed,bounds:{width:F.W,height:F.H},objects});
}
// Only the immutable geometry is reusable. Routing, traffic and per-round
// diagnostics are intentionally created afresh for each simulation.
const indices=new WeakMap(),visibility=new WeakMap();
// Index identity pins the exact immutable snapshot. Only corner locations
// and distances cross rounds, never exit choices, traffic or live bodies.
function geometryFor(query,F){
 let data=visibility.get(query);
 if(!data||data.width!==F.W||data.height!==F.H){
  data={width:F.W,height:F.H,points:new Map(),edges:new Map(),next:0};
  visibility.set(query,data);
 }
 return data;
}
export function rememberVisibility(snapshot,r,masks){
 const n=snapshot.objects.length;
 if(!(masks?.vertices instanceof Uint8Array)||!(masks.edges instanceof Uint32Array)||
    masks.vertices.length!==n||masks.edges.length!==n)return;
 const data=geometryFor(prepareTerrainIndex(snapshot),{W:snapshot.bounds.width,H:snapshot.bounds.height});
 data.indices??=new Map(snapshot.objects.map((o,i)=>[o.id,i]));
 data.prepared??=new Map();
 data.prepared.set(r,masks);
}
export function prepareTerrainIndex(snapshot){
 if(!Object.isFrozen(snapshot)||!Object.isFrozen(snapshot.objects))return createPhysicalQuery(snapshot);
 let query=indices.get(snapshot);
 if(!query){query=createPhysicalQuery(snapshot);indices.set(snapshot,query)}
 return query;
}
export function createTerrainPhysics(state,F,mode,supplied){
 if(!['audit','registry','individual','individualFlow','individualCoupled','individualCluster','individualPassage'].includes(mode))throw Error('Unknown terrain physics mode');
 const native=supplied?.schema===3;
 const authored=native||supplied?.schema===2;
 const expected=authored?null:snapshotFromTerrain(state,F),snapshot=supplied??expected;
 if(authored){
  if(!['individual','individualFlow','individualCoupled','individualCluster','individualPassage'].includes(mode))throw Error('Authored collisions require individual navigation');
  if(native){
   if(snapshot!==atlasSnapshot(state,F))throw Error('Native snapshot does not match battlefield');
  }else assertAdmittedAlder(state,F,snapshot);
 }else{
 // Schema 1 remains exactly the native authoritative croft geometry.
 // Decorative objects on unapproved maps never gain collision authority.
 if(snapshot.schema!==1||snapshot.units!=='metres'||snapshot.source!=='native-atlas'||
    snapshot.seed!==expected.seed||snapshot.bounds?.width!==F.W||snapshot.bounds?.height!==F.H||
    !Array.isArray(snapshot.objects)||snapshot.objects.length!==expected.objects.length)
  throw Error('Physical snapshot does not match battlefield');
 const byId=new Map(snapshot.objects.map(o=>[o.id,o]));
 for(const e of expected.objects){
  const o=byId.get(e.id);
  if(!o||['kind','x','y','shape','length','width','angle','authority'].some(k=>o[k]!==e[k]))
   throw Error('Physical snapshot contour mismatch: '+e.id);
 }
 }
 const byId=new Map(snapshot.objects.map(o=>[o.id,o]));
 const query=authored?prepareTerrainIndex(snapshot):createPhysicalQuery(snapshot);
 const stats={mode,objects:snapshot.objects.length,checks:0,hits:0,legacyMismatches:0,supplied:!!supplied,navQueries:0,navHits:0,cornerChains:0,detours:0,stops:0,footDetours:0,mountedDetours:0,bodyBlocks:0,escapeMoves:0,coupledPasses:0,coupledPairs:0,coupledMoved:0,coupledBlocked:0,clusterQueries:0,clusterBuilds:0,clusterCacheHits:0,clusterEdges:0,clusterRoutes:0,clusterMisses:0,exitCacheHits:0,exitBuilds:0,passageTicks:0,passageCommands:0};
 const passage=mode==='individualPassage',cluster=passage||mode==='individualCluster',coupled=cluster||mode==='individualCoupled',flow=coupled||mode==='individualFlow',individual=flow||mode==='individual';
 const contours=snapshot.objects.map(o=>o.shape==='circle'?o:({...o,c:Math.cos(o.angle),s:Math.sin(o.angle)}));
 const localById=new Map(contours.map(o=>[o.id,o]));
 const nearby=authored?contourNeighbourhood(contours):null;
 const clusterRoute=cluster?createClusterRouter(contours,query,F,stats,nearby,true,nearby?geometryFor(query,F):null):null;
 function depth(o,x,y,pad){
  const dx=x-o.x,dy=y-o.y;
  if(o.shape==='circle')return o.radius+pad-Math.hypot(dx,dy);
  return Math.min(o.length/2+pad-Math.abs(dx*o.c+dy*o.s),o.width/2+pad-Math.abs(-dx*o.s+dy*o.c));
 }
 // Conservative rectangle or circle clearance. If a body starts within the
 // expanded contour, only motion towards its exterior is permitted.
 function bodyBlocked(from,to,radius){
  // The dense index answers misses without allocating or sorting a hit
  // list. Keep the ordered sweep for contact and escape decisions.
  if(authored&&!query.blocked(from,to,radius))return false;
  const hits=query.segment(from,to,radius);
  for(const hit of hits){
   const o=localById.get(hit.id),a=depth(o,from.x,from.y,radius),b=depth(o,to.x,to.y,radius);
   // An outward endpoint alone is insufficient for circles: the
   // sweep must never first move towards the centre and cross the trunk.
   if(a>=0&&b<a-1e-6&&(o.shape!=='circle'||(from.x-o.x)*(to.x-from.x)+(from.y-o.y)*(to.y-from.y)>=0)){stats.escapeMoves++;continue}
   stats.bodyBlocks++;return true;
  }
  return false;
 }
 function steer(x,y,tx,ty,radius,speed,mounted=false,destination=null,queue=null){
  const pace=Math.hypot(tx,ty);
  if(!individual||!contours.length||pace<.12)return null;
  const ux=tx/pace,uy=ty/pace;
  const look=Math.min(13,Math.max(flow&&!mounted?3.6:2.5,pace*(flow?1.65:1.35),speed*speed/(mounted?6:9)+1.5));
  const a={x,y};
  // Do not build a forest-wide visibility graph for every final slot.
  // Physical clearance stays global; search is local and re-evaluated.
  if(authored&&destination&&Math.hypot(destination.x-x,destination.y-y)>look)destination=null;
  const goal=destination??{x:x+ux*look,y:y+uy*look};
  stats.navQueries++;
  if(authored&&!query.blocked(a,goal,radius+.12))return null;
  if(queue&&authored){
   // Only nonempty probes pay for a job. The helper sees immutable coordinates,
   // never a reference to combat state, the random source or the live grid.
   const job={args:[x,y,tx,ty,radius,speed,mounted,destination],finish:null};
   queue.push(job);
   stats.navQueries--; // The actual solver counts it on the executing lane.
   return job;
  }
  const hits=query.segment(a,goal,radius+.12);
  if(!hits.length)return null;
  stats.navHits++;
  const o=localById.get(hits[0].id),pad=radius+.62;
  const route=clusterRoute?.(a,ux,uy,look,pace,radius,o,destination);
  if(route){stats.detours++;if(mounted)stats.mountedDetours++;else stats.footDetours++;return {x:route.x*route.pace,y:route.y*route.pace}}
  // Short deterministic visibility graph around the blocking contour.
  // Compare all four corners, including clearance to other contours.
  // No global path search per actor and no new persistent actor state.
  let best=null,bestScore=Infinity;
  // VII.2.2: a corner is a waypoint, not the destination. Score the
  // complete route around the obstacle, including the outgoing leg.
  // The long reference goal is beyond this contour even when the short
  // collision probe ends inside it. Keep the old solver as comparator.
  const along=(o.x-x)*ux+(o.y-y)*uy;
  const extent=contourExtent(o,ux,uy,pad);
  const reach=Math.max(look,along+extent+3);
  const exit={x:x+ux*reach,y:y+uy*reach};
  const corners=[];
  for(const c of contourWaypoints(o,pad)){
   if(c.x<radius||c.y<radius||c.x>F.W-radius||c.y>F.H-radius)continue;
   if(flow){corners.push(c);continue}
   const dx=c.x-x,dy=c.y-y,d=Math.hypot(dx,dy);
   if(d<.15||query.blocked(a,c,radius+.04))continue;
   const forward=(dx*ux+dy*uy)/d;
   const score=d+Math.hypot(c.x-goal.x,c.y-goal.y)+Math.max(0,-forward)*2;
   if(score<bestScore-1e-8){bestScore=score;best={x:dx/d,y:dy/d,pace:Math.min(pace,Math.max(.45,d*1.7))}}
  }
  if(flow){
   const clear=(a,b)=>!query.blocked(a,b,radius+.04);
   // Dense four-node visibility graph. Dijkstra from the exit, then
   // select a reachable first corner; no shortcut through a wall.
   const distances=corners.map(c=>clear(c,exit)?Math.hypot(c.x-exit.x,c.y-exit.y):Infinity);
   const edges=corners.map((c,i)=>corners.map((d,k)=>i!==k&&clear(c,d)?Math.hypot(c.x-d.x,c.y-d.y):Infinity));
   for(let pass=0;pass<corners.length;pass++)for(let i=0;i<corners.length;i++)for(let k=0;k<corners.length;k++)
    distances[i]=Math.min(distances[i],edges[i][k]+distances[k]);
   for(let i=0;i<corners.length;i++){
    const c=corners[i],dx=c.x-x,dy=c.y-y,d=Math.hypot(dx,dy);
    if(d<.10||!clear(a,c)||!Number.isFinite(distances[i]))continue;
    const forward=(dx*ux+dy*uy)/d;
    // A small preference for continuous forward motion avoids
    // backtracking to the near corner when the far corner is visible.
    const score=d+distances[i]+Math.max(0,-forward)*1.5;
    if(score<bestScore-1e-8){
     bestScore=score;best={x:dx/d,y:dy/d,pace:Math.min(pace,Math.max(.85,d*2.3))};
    }
   }
   if(best)stats.cornerChains++;
  }
  if(!best){
   // An actor already inside the clearance band may move outwards,
   // not through the underlying house. Prefer the least deep sample.
   const initial=depth(o,x,y,radius+.12);
   if(initial>=0){
    let bestDepth=initial;
    for(let k=0;k<16;k++){
     const angle=k*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
     const end={x:x+dx*.65,y:y+dy*.65};
     const d=depth(o,end.x,end.y,radius+.12);
     if(d<bestDepth-1e-6&&!bodyBlocked(a,end,radius)){bestDepth=d;best={x:dx,y:dy,pace:Math.min(pace,1.1)}}
    }
   }
  }
  if(!best){stats.stops++;return {x:0,y:0}}
  stats.detours++;if(mounted)stats.mountedDetours++;else stats.footDetours++;
  return {x:best.x*best.pace,y:best.y*best.pace};
 }
 return {snapshot,stats,individual,coupled,passage,bodyBlocked,steer,nearby,blocked(from,to){
  // Preserve the old local 14m gate and .20m footprint padding.
  // A later phase introduces independent body-radius navigation.
  const hit=query.segment(from,to,.20).some(({id})=>{
   const o=byId.get(id);
   return Math.abs(o.x-from.x)<14&&Math.abs(o.y-from.y)<14;
  });
  stats.checks++;if(hit)stats.hits++;
  if(mode==='audit'){
   const old=croftBlocked(state.terrain,from,to);
   if(old!==hit)stats.legacyMismatches++;
   return old;
  }
  return hit;
 }};
}
