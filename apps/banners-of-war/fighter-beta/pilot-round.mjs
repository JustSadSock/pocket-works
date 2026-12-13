// Opt-in, first-turn lab only. Never installed into the ordinary battle worker.
import {preflightPilot} from './pilot-boundary.mjs';
import {simulate} from './course-assets/fighter-volley-shadow.mjs';
import {packPilotContinuation,validatePilotContinuation,summarizePilotJoin} from './pilot-continuation.mjs';

const seconds=30;
const seedOf=value=>Array.from(String(value)).reduce((h,c)=>Math.imul(h^c.codePointAt(0),16777619)>>>0,2166136261);
const arrowAmmo=4;
const rangedRole=role=>role==='archer'||role==='crossbow';
const releaseEvent=e=>e.kind==='arrow-release'||e.kind==='bolt-release';

export function runPilotRound(packet,E,timings,opt){
 const second=packet?.before?.round>1&&opt?.enableContinuation===true&&opt?.optIn===true;
 const incoming=second?opt.continuation:null,art=opt?.approvedArt===true;
 const clips={...timings,'archer-shot':{duration:44/24,release:29/24},'archer-ready':{duration:37/24},'archer-ready-hold':{duration:1},'archer-back':{duration:.76},'crossbow-cycle':{duration:82/24,release:58/24},remove:{duration:1.14}};
 if(second){
  const code=validatePilotContinuation(incoming,packet.before,clips);
  if(code)return {eligible:false,authority:false,code,ids:[]};
 }
 const gate=preflightPilot(packet,E,{...opt,continuing:second});
 if(!gate.eligible) return gate;
 const before=packet.before,f=E.forState(before);
 const live=new Map(before.units.map(u=>[u.id,u]));
 const regiments=incoming?.regiments??gate.groups.map(g=>({id:g.id,team:g.side,role:g.role,n:live.get(g.id).n,
   cols:g.formation.columns,x:g.origin.x,y:g.origin.y,form:g.formation.id,heading:g.formation.heading,morale:live.get(g.id).morale,...(before.localChosenInfantry?{gap:f.dims(live.get(g.id)).gap}:{})}));
 const crossbow={ammo:f.types.crossbow.ammo,range:f.types.crossbow.range,reload:f.types.crossbow.reload};
 const terrain=(x,y,r=.02)=>[[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([dx,dy])=>
   x+dx>=0&&y+dy>=0&&x+dx<f.W&&y+dy<f.H&&!f.sample(before.terrain,x+dx,y+dy).water);
 const nextOrders=gate.groups.map(g=>{
   const o={team:g.side,regiment:g.id,t:second?before.time+.05:0,facing:g.orderFacing};
   if(['route','native-withdraw'].includes(g.disposition)) return {...o,mode:'native-route',...(g.disposition==='native-withdraw'?{withdrawing:true,recenter:g.origin}:{}),points:g.waypoints.map(p=>({dx:p.x-g.origin.x,dy:p.y-g.origin.y}))};
   if(g.disposition==='contact-order') return {...o,mode:'native-contact',targetRegiment:g.target};
   if(g.disposition==='volley-order') return {...o,mode:'hold',volley:true,targetRegiment:g.target};
   return {...o,mode:'hold',brace:g.disposition==='brace'};
 });
 const prefix=second?JSON.parse(incoming.checkpoint.executed).map(({i,...q})=>q):[];
 const orders=[...prefix,...nextOrders];
 const endTime=before.time+30;
 const trace=simulate({seed:seedOf(before.seed),clips,center:[f.W/2,f.H/2],terrain,regiments,
   duration:endTime,orders,
   crossbow:before.localCrossbowPilot?{...crossbow,sight:(u,v)=>f.lineOfSight(before.terrain,{x:u.x+f.W/2,y:u.y+f.H/2},{x:v.x+f.W/2,y:v.y+f.H/2},crossbow.range)}:null,
   resume:incoming?.checkpoint??null,index:true,contactFix:true,readyFix:true,grounded:true,pikeStance:true,pikeYield:true,
   volleyGuard:true,localNativeMarch:true,nativeCourse:true,retainStride:art?2:4,captureAmmo:true,individualMorale:true,booleanSpatial:opt?.booleanSpatial===true,captureCheckpoint:opt?.auditCheckpoint===true||opt?.enableContinuation===true});
 if(second){
  // 30.00 belongs to the previous interval. 30.05 is the first simulated tick.
  trace.frames=[incoming.join,...trace.frames.filter(f=>Math.abs(f.t-(before.time+.05))>1e-7)];
  trace.carriedDrawShots=incoming.liveShots;
  if(art){trace.artLead=incoming.artLead;trace.carriedArrowMisses=incoming.artArrowMisses;}
 }
 // Project the report from the very same actor poses and events sent to replay.
 const roster=new Map(trace.actors.map(a=>[a.id,a]));
 if(roster.size!==(second?incoming.checkpoint.units.length:gate.actors)||trace.frames.some(frame=>frame.units.length!==roster.size))
   throw Error('Unexpected fighter count');
 if(trace.frames[0].units.some(u=>!terrain(u.x,u.y))) return {eligible:false,authority:false,code:'invalid-deployment',ids:[]};
 const buckets=new Map(regiments.map(r=>[r.id,[]]));
 for(const [i,a] of trace.actors.entries()) buckets.get(a.regimentId).push(i);
 const snapshots=trace.frames.filter(f=>Number.isInteger(f.t)).map(frame=>{
   const units=regiments.map(r=>{
     const indices=buckets.get(r.id), v=indices.map(i=>frame.units[i]);
     if(v.some((u,i)=>u.id!==trace.actors[indices[i]].id))throw Error('Actor order changed');
     const alive=v.filter(a=>a.alive), points=alive.length?alive:v;
     const mean=fn=>points.reduce((sum,u)=>sum+fn(u),0)/points.length;
     if(rangedRole(r.role)&&v.some(u=>!Number.isInteger(u.ammo)||u.ammo<0||u.ammo>(r.role==='crossbow'?crossbow.ammo:arrowAmmo)))throw Error('Invalid individual ammo');
     const ammo=rangedRole(r.role)?alive.reduce((sum,u)=>sum+u.ammo,0):null;
     const arrows=r.role==='archer'?ammo:null;
     if(v.some(u=>!Number.isFinite(u.morale)||u.morale<0||u.morale>100))throw Error('Invalid individual morale');
     const morale=alive.length?{
       mean:Math.round(mean(u=>u.morale)*100)/100,
       min:Math.min(...alive.map(u=>u.morale)),max:Math.max(...alive.map(u=>u.morale)),
     }:null;
     return {id:r.id,side:r.team,role:r.role,n:alive.length,morale,...(r.role==='crossbow'?{bolts:ammo}:{}),
       x:mean(u=>u.x),y:mean(u=>u.y),a:Math.atan2(mean(u=>Math.sin(u.a)),mean(u=>Math.cos(u.a))),arrows};
   });
   return {t:frame.t,units};
 });
 const end=snapshots.at(-1);
 if(end.t!==endTime||snapshots.length!==seconds+1)throw Error('Incomplete trace projection');
 const total=[0,1].map(side=>end.units.filter(r=>r.side===side).reduce((s,r)=>s+r.n,0));
 const outcome=total[0]&&total[1]?'unresolved':!total[0]&&!total[1]?'mutual-elimination':total[0]?'blue':'red';
 let continuation=null;
 let finish=null;
 const scoring={...before,time:endTime,units:before.units.map(u=>{const p=end.units.find(q=>q.id===u.id);return {...u,n:p.n,morale:p.morale?.mean??0};})};
 const [a,b]=[0,1].map(side=>E.power(scoring,side)/Math.max(1,E.total(scoring,side)));
 if(a<.15||b<.15)finish={result:a<.15&&b<.15?'draw':a>b?'win':'loss',resultReason:'combat-readiness'};
 else if(endTime>=before.objective.seconds)finish={result:Math.abs(a-b)<.08?'draw':a>b?'win':'loss',resultReason:'time-limit'};
 if(opt?.enableContinuation===true&&!finish&&outcome==='unresolved'){
  continuation=packPilotContinuation({before,checkpoint:trace.checkpoint,frames:trace.frames,events:trace.events,finalGroups:end.units,regiments,art,carriedShots:trace.carriedDrawShots,carriedArrowMisses:trace.carriedArrowMisses});
  if(!opt.auditCheckpoint)delete trace.checkpoint;
 }
 return {eligible:true,authority:true,scope:second?'local-continuing-round':'local-first-turn-pilot',trace,snapshots,finish,orders:gate.orders,aiIntent:gate.aiIntent,
   ...(continuation?{continuation}:{}),...(second?{joinProof:summarizePilotJoin(incoming)}:{}),
   report:{time:seconds,...(second?{startTime:before.time}:{}),total,outcome,moraleModel:'individual-local-v1',groups:end.units,arrowsFired:trace.events.filter(e=>e.kind==='arrow-release').length,...(before.localCrossbowPilot?{boltsFired:trace.events.filter(e=>e.kind==='bolt-release').length}:{})}};
}
