// VII.1: the map's versioned physical snapshot is the only new
// collision authority. Compatibility extraction uses the same
// existing-croft IDs and geometry as adaptNativeRegistry.
// Pinned upstream physical contract: 155f49268947ce5e6edcca013a1b7a8bc214bd7c.
import {object} from '../battlefield-components.mjs';
import {physicalSnapshot,createPhysicalQuery} from '../battlefield-physical.mjs';
import {croftBlocked} from '../croft-layout.js';

export function snapshotFromTerrain(state,F){
 const objects=(state.terrain.crofts?.homes??[]).map((h,i)=>object('house:croft:'+i,'house',h.x,h.y,{
  physical:{shape:'rect',length:h.l,width:h.w,angle:h.a,authority:'existing-croft'}
 }));
 return physicalSnapshot({schema:2,source:'native-atlas',seed:state.seed,bounds:{width:F.W,height:F.H},objects});
}
export function createTerrainPhysics(state,F,mode,supplied){
 if(!['audit','registry'].includes(mode))throw Error('Unknown terrain physics mode');
 const expected=snapshotFromTerrain(state,F),snapshot=supplied??expected;
 // Until the shared map contract qualifies new authorities, enforce
 // identity with the live authoritative croft geometry. A renderer's
 // decorative rectangles/trees must not turn into invisible walls.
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
 const query=createPhysicalQuery(snapshot);
 const stats={mode,objects:snapshot.objects.length,checks:0,hits:0,legacyMismatches:0,supplied:!!supplied};
 return {snapshot,stats,blocked(from,to){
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
