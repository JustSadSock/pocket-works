// Local, read-only preflight for a future opt-in individual-engine battle.
// Never switches runtime authority or silently strips a live regiment.
import {collectPreparedCourse} from './prepared-withdraw.mjs';

const commands=new Set(['hold','brace','route','completed-route','contact-order','volley-order','native-withdraw']);
const reason=(code,ids=[])=>({eligible:false,authority:false,code,ids});
export function preflightPilot(packet,E,{optIn=false,continuing=false,approvedArt=false}={}){
 if(optIn!==true) return reason('not-opted-in');
 const before=packet?.before, cfg=before?.custom?.config;
 if(!cfg||cfg.objective!=='battle'||cfg.scenario||
    before.fog||cfg.fog||cfg.campaign||before.historical||(continuing?before.round!==2||before.time!==30:before.round!==1||before.time!==0))
   return reason('unsupported-battle');
 if(!Array.isArray(before.units)) return reason('invalid-roster');
 const retinue=before.units.filter(u=>u.type==='guard').map(u=>u.id);
 if(retinue.length) return reason('retinue',retinue);
 if(before.localChosenInfantry){
  if(!['dry-plain','dry-ridge'].includes(cfg.landscape))return reason('terrain-not-supported');
  const changed=Object.entries(packet.orders).filter(([,o])=>o.form!==undefined||o.cols!==undefined).map(([id])=>+id);
  if(changed.length)return reason('formation-change-not-supported',changed);
  if(!continuing){
   const rotated=before.units.filter(u=>Math.abs(Math.sin(u.a))>1e-9||Math.cos(u.a)*(u.side?-1:1)<.99).map(u=>u.id);
   if(rotated.length)return reason('deployment-heading-not-supported',rotated);
  }
 }
 const allowCrossbow=before.localCrossbowPilot===true&&approvedArt===true;
 const crossbows=before.units.filter(u=>u.type==='crossbow').map(u=>u.id);
 if(crossbows.length&&!allowCrossbow)return reason('crossbow-sprite-and-bolt-mode-required',crossbows);
 const course=collectPreparedCourse(packet,E,undefined,{allowCrossbow});
 if(course.scope.mode!=='infantry-shadow') return reason(course.scope.code,course.scope.ids);
 const roster=new Map(course.scope.regiments.map(r=>[r.id,r]));
 const unsupported=course.groups.filter(g=>
   !commands.has(g.disposition)||g.nav===true||
   (g.target!==null&&(!roster.has(g.target)||roster.get(g.target).side===g.side))||
   (g.disposition==='volley-order'&&g.role!=='archer'&&!(allowCrossbow&&g.role==='crossbow'))||
   (['route','native-withdraw'].includes(g.disposition)&&(g.waypoints.length>12||
     g.waypoints.some(p=>Math.hypot(p.x-g.origin.x,p.y-g.origin.y)>240))));
 if(unsupported.length) return reason('unsupported-planned-order',unsupported.map(g=>g.id));
 return {eligible:true,authority:false,actors:course.scope.actors,groups:course.groups};
}
