// VI.12: a routed unit may stop and physically assemble before it is
// allowed to fight again. Only the solver moves bodies. No morale bonus.
import {DT,reformLayout} from './state.js';
export function createRegrouping(b){
 for(const g of b.groups)g.regroup={phase:0,safe:0,ready:0,anchorX:0,anchorY:0,peakError:0};
 return {starts:0,interruptions:0,completed:0,assemblyTicks:0,readyTicks:0,restored:0};
}
export function safeAssembly(s,F,g,b){
 const u=g.u;
 // Use the actual live formation envelope, not just the centroid.
 let radius=0;
 for(let i=g.start;i<g.end;i++)if(b.hp[i])radius=Math.max(radius,Math.hypot(b.x[i]-u.x,b.y[i]-u.y));
 return !g.enemyActors&&!s.units.some(v=>v.side!==u.side&&F.alive(v)&&!v.rout&&F.dist(u,v)<65+radius);
}
export function updateRegrouping(s,F,b,g,n,flee){
 const u=g.u,z=g.regroup,r=b.regrouping;
 if(!u.rout||g.t.horse||u.form==='wedge'||u.escaped||n<u.initial*.16){
  z.phase=z.safe=z.ready=0;return false;
 }
 const safe=safeAssembly(s,F,g,b);
 if(!safe||flee>n*.10){
  if(z.phase){r.interruptions++;z.phase=0;g.reformPending=true}
  z.safe=z.ready=0;return false;
 }
 z.safe=Math.min(12,z.safe+DT);
 if(!z.phase){
  if(z.safe<8||u.morale<25||flee>n*.03)return false;
  // Freeze a real gathering point and face the front again. Reassign
  // spatial rank destinations; never overwrite positions or velocities.
  z.phase=1;z.anchorX=u.x;z.anchorY=u.y;
  u.a=u.side?Math.PI:0;
  reformLayout(g,b);if(g.reorg)g.reorg.layout=true;
  g.reformPending=false;r.starts++;
  return false;
 }
 r.assemblyTicks++;
 let sum=0,max=0,steady=0,calm=0;
 const ca=Math.cos(u.a),sa=Math.sin(u.a);
 for(let i=g.start;i<g.end;i++)if(b.hp[i]){
  const dx=z.anchorX+b.forward[i]*ca-b.lateral[i]*sa-b.x[i];
  const dy=z.anchorY+b.forward[i]*sa+b.lateral[i]*ca-b.y[i];
  const err=Math.hypot(dx,dy);
  sum+=err*err;max=Math.max(max,err);
  if(err<1.1&&Math.hypot(b.vx[i],b.vy[i])<.45)steady++;
  if(b.panic[i]<=0&&b.nerve[i]>=25)calm++;
 }
 const rms=Math.sqrt(sum/n);z.peakError=Math.max(z.peakError,rms);
 const ready=steady>=n*.85&&calm>=n*.90&&rms<1.2&&max<4&&flee===0&&u.morale>39&&u.cohesion>38&&s.time-u.routedAt>60;
 z.ready=ready?Math.min(3,z.ready+DT):0;
 if(ready)r.readyTicks++;
 if(z.ready<2)return false;
 z.phase=z.safe=z.ready=0;r.completed++;
 return true;
}
export function assemblyIntent(g,b){
 if(!b.regrouping||!g.regroup.phase||!g.u.rout)return null;
 return {engage:false,vx:0,vy:0,charge:false,withdraw:true,hold:true,focus:null};
}
export function saveRegrouping(b){
 if(!b.regrouping)return null;
 const groups=b.groups.filter(g=>g.u.rout&&(g.regroup.phase||g.regroup.safe>0)).map(g=>{
  const z=g.regroup;return {id:g.u.id,phase:z.phase,safe:z.safe,ready:z.ready,anchorX:z.anchorX,anchorY:z.anchorY,peakError:z.peakError};
 });
 return groups.length?{version:1,groups}:null;
}
export function restoreRegrouping(b,record){
 if(!record)return false;
 if(record.version!==1||!Array.isArray(record.groups))throw Error('Invalid regrouping checkpoint');
 const seen=new Set(),pending=[];
 for(const row of record.groups){
  const g=b.groups.find(g=>g.u.id===row.id);
  if(!g||seen.has(row.id)||!g.u.rout||g.t.horse||![0,1].includes(row.phase)||
     !Number.isFinite(row.safe)||row.safe<0||row.safe>12||!Number.isFinite(row.ready)||row.ready<0||row.ready>3||
     !Number.isFinite(row.anchorX)||row.anchorX<0||row.anchorX>g.F.W||
     !Number.isFinite(row.anchorY)||row.anchorY<0||row.anchorY>g.F.H||
     !Number.isFinite(row.peakError)||row.peakError<0||row.peakError>2000)
   throw Error('Invalid regrouping state');
  if(row.phase&&!g.reorg?.layout)throw Error('Missing assembly slot checkpoint');
  seen.add(row.id);pending.push([g,row]);
 }
 for(const [g,row] of pending){
  const {id,...z}=row;Object.assign(g.regroup,z);
  if(z.phase)g.reformPending=false;
 }
 b.regrouping.restored=pending.length;return true;
}
