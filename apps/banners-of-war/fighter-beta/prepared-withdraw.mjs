// Pilot interface between the existing planner and an individual actor model.
// This preserves the stock decision, including opponent orders, and classifies it;
// it does not execute, replace, or normalize a route into a different order.
import {admitNativeRound} from './admit.mjs';

export function collectPreparedCourse(packet,E,initial,admission){
 let fit=admitNativeRound(packet,admission);
 if(initial&&fit.code==='roster-shape'){
  const original=new Map(initial.map(r=>[r.id,r]));
  const index=packet?.before?.units??[];
  if(index.every(u=>{
   const base=original.get(u.id);
   return base&&base.type===u.type&&base.side===u.side&&Number.isFinite(u.n)&&u.n>=0&&u.n<=base.n&&Number.isSafeInteger(base.n);
  })&&index.length===original.size){
   // The stock game uses fractional regiment strength. Validate the order
   // envelope using the admitted original headcount only. Stock rules still
   // read the actual fractional state; actor IDs come from our prior checkpoint.
   const probe={...packet,before:{...packet.before,units:index.map(u=>({...u,n:original.get(u.id).n}))}};
   fit=admitNativeRound(probe,admission);
  }
 }
 if(fit.mode!=='infantry-shadow')return {scope:fit,authority:false};
 const input=packet.before,f=E.forState(input),shadow=f.snapshot(input);
 // planRound/prepare legitimately mutate their own draft object.
 const resolved=f.planRound(shadow,structuredClone(packet.orders),packet.observer);
 f.prepare(shadow,resolved);
 const rows=shadow.units.filter(u=>u.n>0&&!u.escaped).map(u=>{
  const o=u.order, source=Object.hasOwn(packet.orders,u.id)?'player':u.side===1&&Object.hasOwn(resolved,u.id)?'stock-ai':'standing';
  const path=(o.path??[]).map(({x,y})=>({x,y}));
  const normalized={id:u.id,side:u.side,role:u.type,source,origin:{x:u.x,y:u.y},
   formation:{id:u.form,columns:u.cols,heading:u.a},kind:o.kind,waypoints:path,orderFacing:o.a??null,
   target:o.target??null,nav:o.nav??null,program:structuredClone(u.program??[])};
  const legal=path.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=f.W&&p.y<=f.H);
  let disposition;
  if(u.type==='guard')disposition='native-only-guard';
  else if(!legal||normalized.program.length||(o.group&&!(source==='stock-ai'&&o.kind==='advance')))disposition='native-only-order';
  else if(o.kind==='attack'&&Number.isSafeInteger(normalized.target)&&!path.length&&o.nav!==true)disposition='contact-order';
  else if(o.kind==='shoot'&&Number.isSafeInteger(normalized.target)&&!path.length&&o.nav!==true)disposition='volley-order';
  else if(o.kind==='retreat'&&['archer','crossbow','sword','spear','pike'].includes(u.type)&&path.length===1&&normalized.target===null&&Number.isFinite(normalized.orderFacing)&&o.nav!==true){
   const a=normalized.orderFacing, dx=path[0].x-u.x,dy=path[0].y-u.y;
   disposition=dx*Math.cos(a)+dy*Math.sin(a)<-Math.hypot(dx,dy)*.55?'native-withdraw':'native-only-order';
  }
  else if(normalized.target!==null&&!(source==='stock-ai'&&['hold','brace','advance','move','retreat'].includes(o.kind)))disposition='native-only-order';
  else if(['move','advance'].includes(o.kind)&&path.length)disposition='route';
  else if(o.kind==='move')disposition='completed-route';
  else if(o.kind==='hold'&&!path.length)disposition='hold';
  else if(o.kind==='brace'&&!path.length)disposition='brace';
  else disposition='native-only-order';
  return {...normalized,disposition};
 });
 return {scope:fit,authority:false,round:input.round,orders:Object.fromEntries(shadow.units.map(u=>[u.id,structuredClone(u.order)])),aiIntent:shadow.aiIntent,groups:rows};
}
