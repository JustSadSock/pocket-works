import {atlasSnapshot,ATLAS_PROFILE} from '../battlefield-physical.mjs';
import {ASTRA_VII_PROFILE} from './integration-profile.js';
import {E} from '../engine.js';
import {watchQuietRound} from '../quiet-round.js';
import {guide} from './orders.js';
import {createRegrouping,updateRegrouping,assemblyIntent,saveRegrouping,restoreRegrouping} from './regrouping.js';
import {Grid} from './grid.js';
import {createTerrainPhysics} from './terrain-physics.js';
import {repairAuthoredDeployment} from './alder-deployment.js';
import {fight,sense,landShots,wounds} from './contact.js';
import {recover,unseat,looseMotion} from './herd.js';
import {ride} from './mounted.js';
import {createTopology,updateTopology} from './topology.js';
import {createBalance,updateBalance,saveBalance,restoreBalance} from './balance.js';
import {updateTraffic} from './friendly-traffic.js';
import {createRotation,beginRotation,updateRotation,reliefVelocity,saveRotation,restoreRotation,rotationSummary,reserveVelocity,saveReserve,restoreReserve} from './rotation.js';
import {createPhysiology,updatePhysiology,personalFatigue,savePhysiology,restorePhysiology,physiologySummary} from './physiology.js';
import {createHuman,beginHumanTick,isFleeing,saveHuman,restoreHuman} from './human-factor.js';
import {createReorganization,resetMix,updateReorganization,saveReorganization,restoreReorganization} from './reorganization.js';
import {mountedPhase,DT,HZ,TAU,clamp,muster,layout,reformLayout,reverseSlots,placeGroup,drawSample,checkpoint,traceCadence} from './state.js';

function command(w,groups=w.b.groups){
 const {F,s,b}=w;
 w.grid.updateStreets();
 for(const g of groups){
  const {u,t}=g;
  if(!F.alive(u))continue;
  g.passage=w.grid.passageFor(g);
  g.intent=assemblyIntent(g,b)??guide(s,F,u,2*DT,!!b.adaptiveTurn,g.passage);
  // Individual slot steering must not override a temporary bypass or a yield.
  if(s.marchAssist===1&&u.march&&['detour','blocked','yield'].includes(u.navStatus))g.passage=null;
  g.prey=t.horse&&g.intent.engage?b.groups.find(h=>h.u.id===g.intent.focus):null;
  const changed=g.form!==u.form||g.cols!==u.cols||g.number!==u.n;
  const reform=b.localFormation?.reform&&!t.horse&&u.form!=='wedge';
  if(changed){
   layout(g,b);if(g.reorg)g.reorg.layout=false;if(reform)g.reformPending=true;
   if(g.regroup?.phase){reformLayout(g,b);if(g.reorg)g.reorg.layout=true;g.reformPending=false}
  }
  if(b.adaptiveTurn&&g.intent.aboutFace){
   if(changed||g.reformPending)reformLayout(g,b);
   else reverseSlots(g,b);
   g.reformPending=false;
   if(g.reorg)g.reorg.layout=true;
   b.adaptiveTurn.aboutFaces++;
  }
  // Routed infantry cannot restore a disciplined rank assignment.
  // When they eventually rally, rebuild from actual positions.
  if(b.adaptiveTurn&&!t.horse&&u.rout&&reform)g.reformPending=true;
  // Keep commanded bracing, active contact, retreat and routed states
  // on the existing paths. Reassignment is a calm reorganisation, not
  // an instantaneous front-line shuffle or a physical teleport.
  if(reform&&g.reformPending&&!u.rout&&!u.contact&&!g.intent.engage&&!g.intent.withdraw&&
   u.order.kind!=='brace'&&!u.pendingArrival&&!u.escaped){
   if(reformLayout(g,b)){b.localFormation.reforms++;if(g.reorg)g.reorg.layout=true}
   g.reformPending=false;
  }
  g.ca=Math.cos(u.a);g.sa=Math.sin(u.a);
  g.reach=Math.max(.88,t.reach*.88);
  g.silent=u.order.kind==='cease'||u.order.fireAllowed===false||g.intent.withdraw;
  if(!t.range||g.silent)continue;
  let best=t.range+30;
  g.aim=null;
  for(const h of b.groups){
   const v=h.u;
   if(!F.alive(v)||v.side===u.side||v.rout||!F.visible(s,u.side,v))continue;
   const d=F.dist(u,v);
   if(d>t.range+30||d>=best&&v.id!==g.intent.focus)continue;
   g.aim=h;best=d;
   if(v.id===g.intent.focus)break;
  }
 }
 if(b.friendlyFlow?.reservation)updateTraffic(b);
}

function steer(w,i){
 const {b}=w,g=b.group[i],{intent,t,u,ca,sa}=g;
 const mounted=b.mount[i],foot=t.horse&&!mounted;
 const j=b.target[i],x=b.x[i],y=b.y[i],vx=b.vx[i],vy=b.vy[i],speed=Math.sqrt(vx*vx+vy*vy);
 let dx=u.x+b.forward[i]*ca-b.lateral[i]*sa-x,dy=u.y+b.forward[i]*sa+b.lateral[i]*ca-y;
 const flee=isFleeing(b,i);
 const assembling=!!g.regroup?.phase&&u.rout&&!flee;
 if(assembling){dx+=g.regroup.anchorX-u.x;dy+=g.regroup.anchorY-u.y}
 const freeRetreat=!!b.adaptiveTurn&&!t.horse&&((u.rout&&!assembling)||flee);
 const error=Math.sqrt(dx*dx+dy*dy);
 // A broken rank has no individual slot to obey. Preserve its
 // existing disorder accounting for now; only movement is released.
 g.disorder+=Math.min(1,error/(t.horse?9:4));
 if(freeRetreat){dx=0;dy=0;b.adaptiveTurn.freeTicks++;if(flee)b.adaptiveTurn.panicTicks++;else b.adaptiveTurn.routTicks++}
 const holding=intent.hold&&!u.rout;
 const brace=b.shock[i]<=0&&(u.order.kind==='brace'||u.form==='spears'||u.form==='shield')&&holding&&speed<.45;
 b.braced[i]=brace?1:0;
 // V1 deliberately leaves braced ranks, mounts, marches, routing and
 // the old global disorder diagnostic alone. Release only the local
 // contact anchor; do not move actors, change collision or edit saves.
 const local=b.localFormation;
 let anchorError=freeRetreat?0:error;
 const topology=b.topology;
 if(topology&&j<0&&!t.horse&&!brace&&!u.rout&&!u.contact&&b.panic[i]<=0&&!intent.engage&&!intent.withdraw){
  const r=topology.parent[i];
  if(r>=0&&topology.split[r]){dx-=topology.x[r];dy-=topology.y[r];anchorError=Math.hypot(dx,dy);topology.active++}
 }
 if(local&&!t.horse&&j>=0&&!brace&&!u.rout&&b.panic[i]<=0&&!intent.withdraw&&(local.mode===1||local.weight[i]>0)){
  const weight=local.weight[i],blend=.75;
  dx=dx*(1-blend)+(weight>0?local.x[i]/weight*blend:0);
  dy=dy*(1-blend)+(weight>0?local.y[i]/weight*blend:0);
  local.active++;
  if(weight>0)local.supported++;
  anchorError=Math.sqrt(dx*dx+dy*dy);
 }
 // Ranks release their spacing gradually near contact. A charging rider
 // can carry through a hole even as a neighbour loses speed.
 const correction=anchorError<.055?0:Math.min(holding?1.32:intent.charge&&t.horse?.29:.89,t.speed*.85/anchorError);
 let trafficScale=1;
 if(b.friendlyFlow?.reservation&&j<0&&!t.horse&&!u.rout&&b.panic[i]<=0&&!brace&&!intent.withdraw&&Number.isFinite(g.crossingCap)){
  const pace=Math.hypot(intent.vx,intent.vy);
  if(pace>.1&&g.crossingCap<pace){trafficScale=g.crossingCap/pace;b.friendlyFlow.reservedTicks++}
 }
 const extracting=b.reorganization?.extraction&&g.reorg.extractPeer!==null&&j<0&&!t.horse&&!brace&&!u.rout&&b.panic[i]<=0&&!intent.withdraw;
 // Temporarily prefer disentangling the two streams over maintaining
 // exact slots. Acceleration, speed and collision limits are unchanged.
 const slotScale=extracting?.18:1;
 let tx=(extracting?g.reorg.extractX:intent.vx*trafficScale)+dx*correction*slotScale,
     ty=(extracting?g.reorg.extractY:intent.vy*trafficScale)+dy*correction*slotScale;
 if(extracting)b.reorganization.extractTicks++;
 // Preserve combat, brace, recovery, rout and reserve behaviours.
 // During an uncontested march, use the individually reachable final
 // slot instead of pulling the actor toward a virtual near-wall slot.
 const passage=j<0&&!flee&&!brace&&!u.rout&&!intent.withdraw&&!b.lock[i]&&
  !b.rotation?.rest?.[i]&&!(b.rotation?.partner?.[i]>=0)?w.grid.passageVelocity(i):null;
 if(passage){tx=passage.x;ty=passage.y}
 let look=freeRetreat?Math.atan2(intent.vy,intent.vx):extracting?Math.atan2(ty,tx):u.a,close=false;
 let d=Infinity,front=0;
 if(j>=0){
  const ex=b.x[j]-x,ey=b.y[j]-y;
  d=Math.max(.001,Math.sqrt(ex*ex+ey*ey));
  const reach=(foot?(t.range?.91:1.08):g.reach)+w.grid.radius[j];
  front=(ex*Math.cos(b.a[i])+ey*Math.sin(b.a[i]))/d;
  close=d<reach+.55;
  const carry=mounted&&speed>3.1&&intent.charge;
  if(!flee&&!carry&&!intent.withdraw){
   const chase=!holding||d<reach+(brace?.06:1);
   const fightRange=g.pole?reach*.86:reach*.82;
   if(chase){
    look=Math.atan2(ey,ex);
    // Prevent rear files from sprinting into their own contact line.
    const crowded=b.support[i]>=6&&d>reach+.35;
    let radial=clamp((d-fightRange)*2,g.pole?-.74:-.16,crowded?t.speed*.43:t.speed);
    // Compression restricts forward effort, not separation, retreat,
    // lateral movement or a strike. A pressed rear rank yields instead
    // of continuously driving into the contact line.
    const pressure=b.pressure;
    if(pressure?.enabled&&!brace&&!t.horse&&radial>0&&pressure.load[i]>.08){
     const factor=1-.55*pressure.load[i];
     radial*=factor;pressure.active++;
    }
    const pull=holding||g.pole?.42:.14;
    tx=ex/d*radial+clamp(dx,-1,1)*pull;
    ty=ey/d*radial+clamp(dy,-1,1)*pull;
    if(brace){tx=dx*.42;ty=dy*.42}
    if(t.range&&!mounted&&b.mount[j]&&d<4&&!brace){
     const sign=(i%2?1:-1);
     tx=-ex/d+ey/d*sign;ty=-ey/d-ex/d*sign;
    }
   }
  }
 }else if(b.act[i]===5&&b.mark[i]>=0){
  look=Math.atan2(b.y[b.mark[i]]-y,b.x[b.mark[i]]-x);
 }
 // Local defensive backstep retains a facing toward the visible threat.
 // It is neither a new attack order nor a panic pose. Existing attack
 // commitment, collision projection and acceleration remain native.
 const fallback=b.human?.fallback?.[i]??0;
 if(fallback>.1&&j>=0&&!flee&&!t.horse&&!brace&&!intent.withdraw&&!u.rout){
  const ex=(b.x[j]-x)/d,ey=(b.y[j]-y)/d;
  const strength=Math.min(1,fallback*1.35);
  tx=tx*(1-strength)-ex*t.speed*.85*strength;
  ty=ty*(1-strength)-ey*t.speed*.85*strength;
  look=Math.atan2(ey,ex);
  b.human.defensiveTicks++;b.human.defensiveEffort+=strength;
 }
 if(b.rotation&&b.rotation.partner[i]>=0&&!flee&&!brace&&!intent.withdraw&&!b.lock[i]){
  const v=reliefVelocity(b,i);
  if(v){
   tx=v.x;ty=v.y;b.rotation.activeTicks++;
   if(b.rotation.role[i]<0){b.rotation.relievedTicks++;if(j<0)b.rotation.restedTicks++}
  }
 }
 const reserve=reserveVelocity(b,i);
 if(reserve&&!flee&&!brace&&!intent.withdraw&&!u.rout&&!b.lock[i]){
  tx=reserve.x;ty=reserve.y;
  b.rotation.reserveTicks++;
 }
 const yieldWeight=b.rotation?.yieldWeight?.[i]??0;
 if(yieldWeight>0&&!flee&&!brace&&!intent.withdraw&&!b.lock[i]&&b.rotation.role[i]===0){
  const mix=Math.min(.85,yieldWeight);
  tx=tx*(1-mix)+b.rotation.yieldX[i];
  ty=ty*(1-mix)+b.rotation.yieldY[i];
  b.rotation.yieldTicks++;
 }
 if(foot&&recover(w,i,b.free[i],flee||intent.withdraw||b.lock[i],d))return;
 fight(w,i,j,d,front);
 if(flee){
  const side=u.side?1:-1;
  tx=side*t.speed*1.15+(freeRetreat?0:clamp(dx*.2,-.6,.6));
  ty=freeRetreat?0:clamp(dy*.24,-1,1)+(i%7-3)*.085;
  if(j>=0){tx+=(x-b.x[j])/d;ty+=(y-b.y[j])/d}
  look=Math.atan2(ty,tx);
 }else if(b.act[i]===3){tx*=.22;ty*=.22}
 else if(b.act[i]===2||b.act[i]===14||b.act[i]===15){tx*=.48;ty*=.48}
 // Compressed fleeing/withdrawing infantry stop driving through the
 // bodies ahead. Preserve lateral escape and the physical solver.
 if(b.human?.bounded&&!t.horse&&(flee||u.rout)&&b.pressure?.load[i]>.08){
  const side=u.side?1:-1;
  const forward=tx*side;
  if(forward>0){tx=side*forward*(1-.62*b.pressure.load[i]);b.human.retreatBrakes++}
 }
 tx+=b.avoidX[i];ty+=b.avoidY[i];
 const flow=b.friendlyFlow;
 // No alteration of combat, brace, routing or mounted movement. Yield
 // only in the commanded direction; retain sideways separation.
 if(flow?.enabled&&j<0&&!t.horse&&!flee&&!brace&&!intent.withdraw&&!intent.hold&&Number.isFinite(flow.cap[i])){
  const pace=Math.hypot(intent.vx,intent.vy);
  if(pace>.1){
   const ux=intent.vx/pace,uy=intent.vy/pace,forward=tx*ux+ty*uy;
   const excess=Math.max(0,forward-flow.cap[i]);
   const lateral=flow.lateral[i];
   tx-=ux*excess+uy*lateral;ty-=uy*excess-ux*lateral;
   flow.active++;flow.brake+=excess;
  }
 }
 if(mounted)return ride(w,i,tx,ty,d,flee,passage?.goal);
 const detour=w.grid.navigate(i,tx,ty,false,passage?.goal);
 if(detour?.args){
  detour.finish=route=>integrateFoot(w,i,j,flee,brace,freeRetreat,close,passage,look,tx,ty,vx,vy,route);
  return;
 }
 integrateFoot(w,i,j,flee,brace,freeRetreat,close,passage,look,tx,ty,vx,vy,detour);
}
function integrateFoot(w,i,j,flee,brace,freeRetreat,close,passage,look,tx,ty,vx,vy,detour){
 const b=w.b,g=b.group[i],{intent,t,u}=g,foot=t.horse&&!b.mount[i];
 if(detour){tx=detour.x;ty=detour.y;if(j<0||flee)look=Math.hypot(tx,ty)>.12?Math.atan2(ty,tx):b.a[i]}
 if(passage&&g.street?.dense){const cap=w.grid.streetBrake(i,tx,ty);tx=cap.x;ty=cap.y}
 else if(passage&&Math.hypot(tx,ty)>.12)look=Math.atan2(ty,tx);
 const balance=b.balance;
 const recovering=balance?.enabled&&!t.horse&&!flee&&!brace&&balance.remaining[i]>0;
 if(recovering){tx*=.58;ty*=.58;balance.active++}
 if(b.guard[i]>0&&!flee&&j<0){tx*=.57;ty*=.57}
 let delta=look-b.a[i];
 delta-=TAU*Math.floor((delta+Math.PI)/TAU);
 const turn=close?.36:.25;
 b.a[i]+=clamp(delta,-turn,turn);
 // A calm about-face must also turn the actual bodies. Do not let
 // them moonwalk backwards while the virtual rank already faces west.
 if(b.adaptiveTurn&&!t.horse&&!freeRetreat&&j<0&&!intent.withdraw&&!intent.hold&&
    ['move','run','advance'].includes(u.order.kind)&&Math.abs(delta)>Math.PI/2){
  tx*=.12;ty*=.12;b.adaptiveTurn.facingBrakes++;
 }
 const mag=Math.sqrt(tx*tx+ty*ty);
 const max=foot?1.91:t.speed*(intent.charge?1.52:1.3);
 const spread=.034;
 // Group guide still controls the pace of marching. Personal fatigue
 // scales a pedestrian's independent movement only relative to the
 // aggregate already reflected in the guide, avoiding a double penalty.
 const fatigueFactor=b.physiology?clamp((1-personalFatigue(b,i)/150)/Math.max(.33,1-u.fatigue/150),.55,1.35):1;
 const factor=b.move[i]*(1+spread*(2*((i*.75487766)%1)-1))*Math.min(1,max/Math.max(.001,mag))*fatigueFactor;
 const ax=tx*factor-vx,ay=ty*factor-vy;
 const accel=recovering?2.8:4.7;
 const f=Math.min(.64,accel*DT/Math.max(.001,Math.sqrt(ax*ax+ay*ay)));
 // Store accelerations separately until all contact impulses are known.
 b.ax[i]=ax*f;b.ay[i]=ay*f;
}

function advance(w,tick){
 const {b,grid,F,s}=w;
 const pressure=b.pressure;
 if(pressure)pressure.next.fill(0);
 if(b.physiology)b.physiology.work.fill(0);
 if(b.balance){b.balance.x.fill(0);b.balance.y.fill(0);b.balance.impulse?.fill(0)}
 // An attack can read the facing already written by a prior actor.
 // Keep both endpoints of every current or committed contact synchronous.
 if(grid.routes){
  grid.immediate.fill(0);
  for(let i=0;i<b.count;i++){
   const target=b.target[i],mark=b.mark[i];
   if(target>=0)grid.immediate[i]=grid.immediate[target]=1;
   if(b.lock[i]>0&&mark>=0)grid.immediate[i]=grid.immediate[mark]=1;
  }
 }
 b.oldA.set(b.a);b.oldX.set(b.x);b.oldY.set(b.y);
 for(let i=0;i<b.count;i++){
  const g=b.group[i];
  if(!b.hp[i]||g.u.escaped)continue;
  if((tick+i)%5===0||tick===1){
   b.move[i]=F.sample(s.terrain,b.x[i],b.y[i]).move;
  }
  if(b.guard[i]>0)b.guard[i]-=DT;
  b.cool[i]-=DT;b.shock[i]-=DT;b.impact[i]-=DT;b.panic[i]-=DT;
  steer(w,i);
 }
}
function integrateMotion(w){
 const {b,grid}=w,pressure=b.pressure;
 wounds(b);
 unseat(w);
 // At gallop, one tick can cover more than a pedestrian diameter.
 // Split only the motion/contact solve, never the decision or damage clock.
 let fast=false;
 for(let i=0;i<b.count;i++){
  if(!b.hp[i]||b.group[i].u.escaped)continue;
  b.vx[i]+=b.ax[i]+b.kx[i];b.vy[i]+=b.ay[i]+b.ky[i];
  b.kx[i]=b.ky[i]=0;
  if(b.mount[i]&&b.vx[i]*b.vx[i]+b.vy[i]*b.vy[i]>54&&b.target[i]>=0)fast=true;
 }
 const steps=fast?2:1,dt=DT/steps;
 looseMotion(w);
 for(let j=0;j<steps;j++){
  for(let i=0;i<b.count;i++){
   if(!b.hp[i]||b.group[i].u.escaped)continue;
   b.x[i]+=b.vx[i]*dt;b.y[i]+=b.vy[i]*dt;
  }
  grid.project(dt);
 }
 if(b.balance)updateBalance(b);
 if(pressure){
  for(let i=0;i<b.count;i++){
   // Previous solved compression drives the next decision, avoiding
   // actor-order dependencies. Decay over a few tenths of a second.
   const raw=pressure.next[i];
   pressure.load[i]=b.hp[i]?Math.min(1,pressure.load[i]*.65+raw*3.5):0;
   if(raw>0){pressure.contacts++;pressure.total+=raw;pressure.peak=Math.max(pressure.peak,raw)}
  }
 }
 if(b.physiology)updatePhysiology(b);
 for(let k=0;k<b.seats;k++)if(b.mode[k]===1){
  const h=b.count+k;
  const travel=Math.hypot(b.x[h]-b.oldX[h],b.y[h]-b.oldY[h])/3.65;
  b.stride[h]=(b.stride[h]+Math.max(travel,Math.min(.18,Math.abs(b.a[h]-b.oldA[h]))))%1;
 }
}

function pose(b,i,g){
 if(g.u.escaped&&b.hp[i]){b.pose[i]=11;return}
 if(!b.hp[i]){
  b.pose[i]=6;b.progress[i]=Math.min(1,b.age[i]++/11.4);return;
 }
 const dx=b.x[i]-b.oldX[i],dy=b.y[i]-b.oldY[i],step=Math.sqrt(dx*dx+dy*dy);
 // Turning in place still travels an arc at the hooves. Use the
 // larger measure, so a galloping turn cannot double the cadence.
 const gait=b.mount[i]?Math.max(step/3.65,Math.min(.18,Math.abs(b.a[i]-b.oldA[i]))):step/1.36;
 b.stride[i]=(b.stride[i]+gait)%1;
 const k=b.act[i];
 // Reuse the established stagger pose only when no committed action is
 // playing. Never map a live actor to the corpse or departure poses.
 const balance=b.balance;
 if(balance?.impactAware&&!g.t.horse&&!g.u.rout&&b.panic[i]<=0&&!b.braced[i]&&!k&&balance.remaining[i]>0){
  b.pose[i]=3;b.progress[i]=clamp(1-balance.remaining[i]/.85,0,1);balance.visibleTicks++;return;
 }
 const guard=b.guard[i]>0&&!g.u.rout&&b.panic[i]<=0&&b.target[i]<0;
 // Record the transition, rather than detecting it in playback. This
 // keeps a raised shield continuous on a seek or at a round boundary.
 if(guard&&!k){
  if(b.guard[i]<.31){
   b.pose[i]=16;b.progress[i]=clamp(1-b.guard[i]/.31,0,1);return;
  }
  const last=b.pose[i];
  if(last!==12&&last!==13&&(last!==10||b.progress[i]<.66)){
   b.progress[i]=last===10?b.progress[i]+1/3:last===16?1-b.progress[i]:0;
   b.pose[i]=10;return;
  }
 }
 b.pose[i]=k||(guard?12:0)||(isFleeing(b,i)?7:step>.016?(b.mount[i]&&step>.37?8:1):b.braced[i]?4:0);
 const p=k?b.age[i]/(b.age[i]+b.lock[i]):b.stride[i];
 b.progress[i]=b.mount[i]&&(k===2||k===3||k===5||k===9)?mountedPhase(b.stride[i],p):p;
}

function reduce(w,tick){
 const {s,F,b}=w;
 for(const g of b.groups){
  const {u,start,end,t}=g;
  let x=0,y=0,n=0,ammo=0,cool=0,flee=0,fatigue=0;
  for(let i=start;i<end;i++){
   pose(b,i,g);
   if(!b.hp[i])continue;
   if(!n)g.survivor=i;
   x+=b.x[i];y+=b.y[i];n++;ammo+=b.ammo[i];cool+=Math.max(0,b.cool[i]);
   if(b.panic[i]>0)flee++;
   if(b.physiology)fatigue+=b.physiology.fatigue[i];
  }
  if(u.escaped||!n){u.n=n;continue}
  const lost=u.n-n;
  u.n=n;
  u.motionX=(x/n-u.x)*HZ;u.motionY=(y/n-u.y)*HZ;
  u.x=x/n;u.y=y/n;
  u.v=Math.min(t.speed*1.6,Math.hypot(u.motionX,u.motionY));
  if(t.range){u.ammo=Math.ceil(ammo/n);u.shot=cool/n}
  if(tick%10===1||!u.link)u.link=F.connectivity(u,s.units.filter(q=>F.visible(s,u.side,q)));
  const contact=g.contacts,load=Math.min(1,contact*3/n);
  const distress=(lost*79+g.stress*11)/n;
  const recovery=u.rout?.38:u.order.kind==='rally'?.45:.085;
  u.fatigue=b.physiology?fatigue/n:clamp(u.fatigue+DT*(load*.28+(u.v>.2?.074*u.v/t.speed:-.092)),0,100);
  u.morale=clamp(u.morale-distress/t.discipline+DT*(contact?-.1*load-u.link.isolation*.15:recovery),0,Math.max(t.morale,u.morale));
  u.cohesion=clamp(u.cohesion-distress*.52+DT*((100-78*g.disorder/n-u.cohesion)*.16-load*.96),0,100);
  u.intensity=load;u.localPressure=contact;
  if(contact){
   if(!u.contact&&s.time-(u.lastContactEvent??-100)>10){F.emit(s,u,'Вступил в рукопашную');u.lastContactEvent=s.time}
   u.combatSeconds=(u.combatSeconds||0)+DT;u.stageHadContact=true;
   if(s.custom?.campaign)(u.causes??={}).activeCombat=(u.causes.activeCombat||0)+DT;
  }
  u.contact=contact;
  // In VI a low aggregate morale is not an instantaneous individual
  // flight command. Collective collapse follows actual panic or severe
  // depletion; remaining soldiers withdraw without being marked panicked.
  if(!u.rout&&((!b.human&&u.morale<16)||n<u.initial*.16||flee>n*.57)){
   u.rout=true;u.routedAt=s.time;u.routCount=(u.routCount||0)+1;u.program=[];
   F.emit(s,u,'Паническое бегство');
  }else if(u.rout){
   if(u.side?u.x>F.W-5:u.x<5){u.escaped=true;for(let i=start;i<end;i++)if(b.hp[i])b.pose[i]=11}
   else if(b.regrouping&&!t.horse&&u.form!=='wedge'?updateRegrouping(s,F,b,g,n,flee):
    !contact&&s.time-u.routedAt>60&&n>=u.initial*.16&&u.morale>39&&u.cohesion>38&&
    !s.units.some(v=>v.side!==u.side&&F.alive(v)&&!v.rout&&F.dist(u,v)<65)){
    u.rout=false;u.recovered+=n;u.order={kind:'rally',path:[]};F.emit(s,u,'Восстановил порядок');
    if(b.regrouping&&!t.horse&&u.form!=='wedge'){g.reformPending=false;if(g.reorg)g.reorg.layout=true}
   }
  }
  if(w.humanTimeline)w.humanTimeline.push({tick:b.tick,id:u.id,n,personal:flee,effective:b.human?flee:u.rout?n:flee,rout:!!u.rout,morale:u.morale,...(b.regrouping?{assembly:!!g.regroup.phase}:{})});
  u.frontState=u.rout?'rout':g.intent.withdraw?'withdraw':u.cohesion<35?'disordered':contact?'engaged':'free';
  g.contacts=g.stress=g.disorder=0;
 }
}

// Synchronous callers never suspend. The battle worker opts into the same
// solver with a single deterministic join before each motion integration.
export function resolveAstra(...args){
 return round(null,...args).next().value;
}
export async function resolveParallel(lane,...args){
 const it=round(Array.isArray(lane)?lane:[lane],...args);
 let step=it.next();
 while(!step.done){
  let reply=null;
  try{reply=await step.value}catch{}
  step=it.next(reply);
 }
 return step.value;
}
function* round(lane,before,orders={},observer=false,profile={},quiet=false,headless=false){
 const clock=profile?.clock||(()=>performance.now()),start=clock(),F=E.forState(before);
 const s=F.snapshot(before),b=muster(s,F);
 if(before.astraEngineProfile===ATLAS_PROFILE){
  Object.assign(profile,ASTRA_VII_PROFILE,{physicalSnapshot:atlasSnapshot(s,F)});
 }
 const terrainPhysics=profile.terrainPhysics?createTerrainPhysics(s,F,profile.terrainPhysics,profile.physicalSnapshot):null;
 if([2,3].includes(terrainPhysics?.snapshot.schema)&&!before.astra?.packed){
  const placement=repairAuthoredDeployment(b,F,terrainPhysics.snapshot);
  terrainPhysics.stats.deploymentMoved=placement.moved;
  terrainPhysics.stats.deploymentMaxShift=placement.maxShift;
 }
 const grid=new Grid(F,b,s.terrain,terrainPhysics);
 if(lane?.length&&terrainPhysics?.passage){
  grid.routes=[];grid.immediate=new Uint8Array(b.count);
  profile.parallel={lanes:lane.length,batches:0,remote:0,local:0,fallbacks:0,wait:0};
 }
 const air=s.astra?.air??[];
 let random=s.astra?.random??2166136261;
 if(!s.astra?.packed)for(const c of s.seed)random=Math.imul(random^c.charCodeAt(0),16777619);
 delete s.astra;
 for(const name of ['oldX','oldY','ax','ay','kx','ky','avoidX','avoidY','move','damage','peak','traffic','veer','oldA','bypass'])b[name]=new Float32Array(b.capacity);
 if(profile.livingFormations===true||profile.livingFormations==='dynamic'||profile.livingFormations==='reform'||profile.livingFormations==='topology'||profile.livingFormations==='adaptive'||profile.livingFormations==='pressure'||profile.livingFormations==='balance'||profile.livingFormations==='impactBalance'||profile.livingFormations==='friendlyFlow'||profile.livingFormations==='priorityFlow'||profile.livingFormations==='reservationFlow'||profile.livingFormations==='reorganization'||profile.livingFormations==='disentangle'||profile.livingFormations==='extraction'){
  b.localFormation={mode:profile.livingFormations===true?1:2,x:new Float32Array(b.count),y:new Float32Array(b.count),weight:new Float32Array(b.count),active:0,supported:0,gapSteps:0,reform:['reform','topology','adaptive','pressure','balance','impactBalance','friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations),reforms:0};
  if(b.localFormation.reform&&before.astra?.packed)for(const g of b.groups)if(g.u.n<g.u.initial)g.reformPending=true;
 }
 if(profile.livingFormations==='topology'||profile.livingFormations==='adaptive')b.topology=createTopology(b.count,profile.livingFormations==='adaptive');
 if(['pressure','balance','impactBalance','friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations)||profile.measurePressure===true||profile.measureBalance===true)b.pressure={load:new Float32Array(b.count),next:new Float32Array(b.count),active:0,contacts:0,total:0,peak:0,enabled:['pressure','balance','impactBalance','friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations)};
 if(['balance','impactBalance','friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations)||profile.measureBalance===true)b.balance=createBalance(b.count,['balance','impactBalance','friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations),['impactBalance','friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations));
 if(b.balance?.enabled)profile.restoredBalance=restoreBalance(b,before.astra?.balanceV1);
 if(['friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations)||profile.measureFriendlyFlow===true)b.friendlyFlow={enabled:['friendlyFlow','priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations),priority:['priorityFlow','reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations),reservation:['reservationFlow','reorganization','disentangle','extraction'].includes(profile.livingFormations),reservations:0,waitingGroups:0,reservedTicks:0,priorityPasses:0,yieldDecisions:0,headOnDecisions:0,closePriorityBrakes:0,cap:new Float32Array(b.count),lateral:new Float32Array(b.count),near:new Uint8Array(b.count),foreignTicks:0,crossCompression:0,crossContacts:0,active:0,brake:0};
 if(['reorganization','disentangle','extraction'].includes(profile.livingFormations)){b.reorganization=createReorganization(b,['disentangle','extraction'].includes(profile.livingFormations),profile.livingFormations==='extraction');restoreReorganization(b,before.astra?.reorganizationV1)}
 if(['localPanic','boundedPanic','defensivePanic'].includes(profile.humanFactor)){b.human=createHuman(b,profile.humanFactor!=='localPanic',profile.humanFactor==='defensivePanic');profile.restoredHuman=restoreHuman(b,before.astra?.humanV1)}
 if(['individual','rotation','handoff','corridor','readyRelief','reserveRelief'].includes(profile.physiology)){b.physiology=createPhysiology(b);profile.restoredPhysiology=restorePhysiology(b,before.astra?.physiologyV1)}
 if(['rotation','handoff','corridor','readyRelief','reserveRelief'].includes(profile.physiology)){
  const mode=profile.physiology;
  b.rotation=createRotation(b,mode!=='rotation',['corridor','readyRelief','reserveRelief'].includes(mode),['readyRelief','reserveRelief'].includes(mode),mode==='reserveRelief');
  profile.restoredRotation=restoreRotation(b,before.astra?.rotationV1);
  if(b.rotation.reserve)profile.restoredReserve=restoreReserve(b,before.astra?.reserveV1);
 }
 if(profile.adaptiveTurn===true){b.adaptiveTurn={aboutFaces:0,freeTicks:0,panicTicks:0,routTicks:0,facingBrakes:0};}
 if(profile.exhaustion===true&&b.physiology)b.exhaustion={threatSamples:0,peakStrain:0,defenseSamples:0,shieldSamples:0};
 if(profile.regrouping===true&&b.adaptiveTurn&&b.human&&b.reorganization){b.regrouping=createRegrouping(b);restoreRegrouping(b,before.astra?.regroupingV1)}
 let spatialIndex=0,sensing=0;
 const tickMs=profile.measureTicks===true?[]:null;
 b.free=new Int32Array(b.count);
 b.support=new Uint16Array(b.count);b.braced=new Uint8Array(b.count);b.cause=[];
 for(const g of b.groups)g.contacts=g.stress=g.disorder=0;
 const sample=headless?null:traceCadence(b.count,b.seats);
 const trace=headless?null:{actors:b.actors,hz:HZ/sample.every,start:s.time,shots:[...air],data:new Uint16Array(b.count*sample.frames*5)};
 const stats={shotsLanded:0,misses:0,blocks:0,friendlyHits:0,hits:0,animalHits:0,horsesLost:0,dismounts:0,runaways:0,remounts:0,footAttacks:0,impacts:0,braced:0};
 const w={stats,s,F,b,grid,air,trace,rand:()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296)};
 if(profile.measureMelee===true)w.meleeTelemetry={hits:0};
 if(profile.measureHumanTimeline===true)w.humanTimeline=[];
 const watch=quiet&&!observer&&!Object.keys(orders).length?watchQuietRound(s,F):null;
 watch?.observe(s);
 const op=F.planRound(s,orders,observer,profile);
 F.prepare(s,op);watch?.observe(s);
 const frames=headless?null:[F.snapshot(s)];
 if(trace)drawSample(b,trace,0);
 const planned=clock(), scripted=!!(s.lab?.events?.length||s.commandHierarchy||s.enemyHierarchy);
 let navigation=0,perception=0,motion=0,summary=0,samples=0;
 for(let tick=1;tick<=300&&!s.result;tick++){
  const mark=clock();
  const arrivals=[];
  // Courier motion advances by the classic quarter-second DT. Run the same
  // scenario clock at .25/.5/.75/1, independent of the 10 Hz actor step.
  if(scripted&&(tick%5===0||tick%5===3)){
   s.time=before.time+Math.floor(tick*2/5)*F.DT;
   F.advanceScenarioEvents(s,u=>{
    const g=b.groups.find(v=>v.u===u);
    layout(g,b);placeGroup(g,b);arrivals.push(g);
   });
  }
  if(tick%2)command(w);
  else if(arrivals.length)command(w,arrivals);
  s.time=before.time+tick/HZ;
  const a=clock();
  b.tick=Math.round(s.time*HZ);
  grid.build(true);
  const indexed=clock();spatialIndex+=indexed-a;
  if(b.topology&&tick%10===1){const start=clock();updateTopology(w);b.topology.ms+=clock()-start}
  landShots(w);
  if(b.human)beginHumanTick(b);
  if(b.reorganization)resetMix(b);
  if(b.rotation)beginRotation(b);
  const senseStart=clock();
  for(let i=0;i<b.count;i++)if(b.hp[i]&&!b.group[i].u.escaped)sense(b,grid,i);
  sensing+=clock()-senseStart;
  if(b.reorganization)updateReorganization(b);
  if(b.rotation)updateRotation(b,grid);
  const c=clock();
  advance(w,tick);
  if(grid.routes?.length){
   const jobs=grid.routes,metrics=profile.parallel;
   // Keep small batches local. Two helpers pay off only when there
   // is enough work for each, including the owner, to process a stripe.
   const n=jobs.length,count=n>=30?Math.min(2,lane.length):n>=12?1:0;
   const stripe=Math.floor(n/(count+1)),split=n-count*stripe;
   const results=new Array(n),pending=[];
   for(let l=0;l<count;l++){
    const start=split+l*stripe;
    try{
     const request=lane[l](jobs.slice(start,start+stripe).map(job=>job.args));
     pending.push(Promise.resolve(request).catch(()=>null));
    }catch{pending.push(null)}
   }
   for(let i=0;i<split;i++)results[i]=terrainPhysics.steer(...jobs[i].args);
   metrics.local+=split;
   if(count){
    const t=clock(),replies=yield Promise.all(pending);
    metrics.wait+=clock()-t;
    metrics.batches++;
    for(let l=0;l<count;l++){
     const start=split+l*stripe,reply=replies?.[l];
     if(Array.isArray(reply?.routes)&&reply.routes.length===stripe&&reply.stats&&reply.routes.every(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y))){
      metrics.remote+=stripe;
      for(let i=0;i<stripe;i++)results[start+i]=reply.routes[i];
      for(const [key,value] of Object.entries(reply.stats)){
       const stats=terrainPhysics.stats;
       stats[key]=key==='staticEdgePeak'?Math.max(stats[key]??0,value):(stats[key]??0)+value;
      }
     }else{
      metrics.fallbacks++;metrics.local+=stripe;
      for(let i=start;i<start+stripe;i++)results[i]=terrainPhysics.steer(...jobs[i].args);
      grid.routes=null;
     }
    }
   }
   for(let i=0;i<n;i++)jobs[i].finish(results[i]);
   jobs.length=0;
  }
  integrateMotion(w);
  const d=clock();
  reduce(w,tick);
  if(tick%10===0&&s.fog)F.refreshVisibility(s);
  if(tick%5===0||tick%5===3)F.checkVictory(s);
  watch?.observe(s,DT);
  const e=clock();
  if(trace){
   const final=!!s.result,sampled=tick%sample.every===0,i=Math.ceil(tick/sample.every);
   if(final||sampled)drawSample(b,trace,i);
   if(tick%10===0||final)frames.push(F.snapshot(s));
   if(final){
    if(!sampled)trace.lastOffset=tick/HZ;
    if(trace.horses)trace.horses.data=trace.horses.data.subarray(0,b.seats*(i+1)*5);
    trace.data=trace.data.subarray(0,b.count*(i+1)*5);
   }
  }
  const end=clock();
  navigation+=a-mark;perception+=c-a;motion+=d-c;summary+=e-d;samples+=end-e;
  if(tickMs)tickMs.push(end-mark);
 }
 s.astra=checkpoint(b,random,air);
 const balanceState=saveBalance(b);if(balanceState)s.astra.balanceV1=balanceState;
 const reorgState=saveReorganization(b);if(reorgState)s.astra.reorganizationV1=reorgState;
 const humanState=saveHuman(b);if(humanState)s.astra.humanV1=humanState;
 const physState=savePhysiology(b);if(physState)s.astra.physiologyV1=physState;
 const rotationState=saveRotation(b);if(rotationState)s.astra.rotationV1=rotationState;
 const reserveState=saveReserve(b);if(reserveState)s.astra.reserveV1=reserveState;
 const regroupState=saveRegrouping(b);if(regroupState)s.astra.regroupingV1=regroupState;
 s.round++;
 Object.assign(profile,{planning:planned-start,spatialIndex,sensing,navigation,perception,motion,summary,snapshots:samples,physics:navigation+perception+motion+summary});
 if(tickMs)profile.tickMs=tickMs;
 if(terrainPhysics)profile.terrainPhysicsSummary={...terrainPhysics.stats};
 if(w.meleeTelemetry)profile.meleeHits=w.meleeTelemetry.hits;
 if(b.pressure){const p=b.pressure;profile.pressure={active:p.active,contacts:p.contacts,total:p.total,peak:p.peak,scratchBytes:b.count*8};}
 if(b.friendlyFlow){const q=b.friendlyFlow;profile.friendlyFlow={foreignTicks:q.foreignTicks,crossCompression:q.crossCompression,crossContacts:q.crossContacts,active:q.active,brake:q.brake,priorityPasses:q.priorityPasses,yieldDecisions:q.yieldDecisions,headOnDecisions:q.headOnDecisions,closePriorityBrakes:q.closePriorityBrakes,reservations:q.reservations,waitingGroups:q.waitingGroups,reservedTicks:q.reservedTicks,scratchBytes:b.count*9};}
 if(b.balance){const z=b.balance;profile.balance={episodes:z.episodes,active:z.active,peak:z.peak,exposure:z.exposure,recovered:z.recovered,rearmed:z.rearmed,qualifiedExposure:z.qualifiedExposure,quietExposure:z.quietExposure,impactEpisodes:z.impactEpisodes,impactContacts:z.impactContacts,visibleTicks:z.visibleTicks,heldStarts:z.heldStarts,scratchBytes:b.count*(z.impactAware?21:17)};}
 if(b.topology){const t=b.topology;profile.topology={samples:t.samples,splitSamples:t.splitSamples,mergedSamples:t.mergedSamples,maxComponents:t.maxComponents,active:t.active,ms:t.ms,blockedSamples:t.blockedSamples,clearSamples:t.clearSamples,skippedGroups:t.skippedGroups,scratchBytes:b.count*(t.adaptive?21:19)};}
 if(b.reorganization)profile.reorganization={...b.reorganization};
 if(w.humanTimeline)profile.humanTimeline=w.humanTimeline;
 if(b.physiology)profile.physiologySummary=physiologySummary(b);
 if(b.rotation)profile.rotation=rotationSummary(b);
 if(b.adaptiveTurn)profile.turning={...b.adaptiveTurn};
 if(b.exhaustion)profile.exhaustionSummary={...b.exhaustion};
 if(b.regrouping)profile.regroupingSummary={...b.regrouping};
 if(b.human){const {previous,exposure,danger,previousDanger,fallback,...stats}=b.human;profile.human={...stats,scratchBytes:b.count*(b.human.defensive?17:b.human.bounded?13:5)};}
 if(b.localFormation)profile.formation={mode:b.localFormation.mode,active:b.localFormation.active,supported:b.localFormation.supported,gapSteps:b.localFormation.gapSteps,reforms:b.localFormation.reforms,scratchBytes:b.count*12};
 return {stats,state:s,frames,orders:op,trace,...(quiet?{quietEvent:watch?.event()??null,quietRound:watch?.result()||'unknown'}:{})};
}
