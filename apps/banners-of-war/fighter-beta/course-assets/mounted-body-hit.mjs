import {applyRetinueEvent} from '../native-shell/retinue-lifecycle.mjs';
// Experimental game colliders only; dimensions are not physical claims.
export function mountedBodyHit({source,target,life,damage,reach,tick,ground,hp}){
 const rider=life.riders.find(r=>r.id===target);if(!rider||rider.status==='dead')return null;
 const horse=life.horses.find(h=>h.id===rider.mountId);
 const dx=rider.x-source.x,dy=rider.y-source.y,d=Math.hypot(dx,dy);
 if(d<1e-8)return null;
 const ax=dx/d,ay=dy/d;
 const bodies=[{b:rider,x:rider.x,y:rider.y,r:.27},...(horse?[{b:horse,x:horse.x+Math.cos(horse.yaw)*.35,y:horse.y+Math.sin(horse.yaw)*.35,r:.43}]:[])];
 const valid=bodies.map(({b,x,y,r})=>{
  const q=(x-source.x)*ax+(y-source.y)*ay,side=(x-source.x)*ay-(y-source.y)*ax;
  return {b,entry:Math.abs(side)>r?Infinity:q-Math.sqrt(r*r-side*side)};
 }).filter(v=>v.entry>=0&&v.entry<=reach).sort((a,b)=>a.entry-b.entry||a.b.id.localeCompare(b.b.id));
 if(!valid.length)return null;
 const b=valid[0].b;
 if(!(hp[b.id]>0))throw Error('invalid mounted target health');
 hp[b.id]=Math.max(0,hp[b.id]-damage);
 const event={sourceId:source.id,bodyId:b.id,bodyKind:b.kind,tick,damage,hp:hp[b.id]};
 if(!hp[b.id]){
  // Foot-rider removal after dismount is deliberately deferred; this trial ends on first mounted loss.
  if(rider.status!=='mounted')throw Error('mounted trial ends on loss; foot follow-through unsupported');
  const e={kind:b.kind==='horse'?'horse-lost':'rider-lost',tick,riderId:rider.id,horseId:horse.id};
  return {event:{...event,effect:e.kind},life:applyRetinueEvent(life,e,ground)};
 }
 return {event:{...event,effect:'damage'},life};
}
