// The command clock steers a formation. Only the individual solver owns
// positions, velocity, contacts, casualties and whether an advance succeeds.
import {croftDetour} from '../croft-layout.js';

const marching=new Set(['move','run','retreat','advance','attack','charge','pursue']);
const engaging=new Set(['attack','charge','pursue']);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const pace={charge:1.45,run:1.22,retreat:.55,advance:.78};
const clocks=new WeakMap();
const groupKey=u=>u.side+':'+(u.stageIndex??0)+':'+u.order.group;

// Take the decision before anyone consumes a waypoint. In particular, two
// regiments waiting for groupReady must not see each other's new orders.
function clock(s,F){
 const previous=clocks.get(s);
 if(previous?.time===s.time)return previous;
 const live=s.units.filter(F.alive),ready=[];
 for(const u of live){
  if(!u.rout&&u.program?.length&&F.condition(s,u,s.fog?live.filter(v=>F.visible(s,u.side,v)):live,u.program[0]))ready.push(u);
 }
 for(const u of ready){
  F.activate(s,u,u.program.shift());
  F.emit(s,u,'Следующий этап: '+u.order.kind);
 }
 const groups=new Map();
 for(const u of live){
  if(u.rout||!u.order.group||!u.order.path.length)continue;
  const p=u.order.path[0],len=Math.max(3,F.dist(u.legStart??u.stageStart??u,p));
  const key=groupKey(u),g=groups.get(key)??{leg:Infinity,progress:Infinity,rate:Infinity};
  const speed=F.spec(u).speed*(pace[u.order.kind]??1)*(1-u.fatigue/150)*F.sample(s.terrain,u.x,u.y).move;
  g.leg=Math.min(g.leg,u.waypoint??0);
  g.progress=Math.min(g.progress,1-F.dist(u,p)/len);
  g.rate=Math.min(g.rate,speed/len);
  groups.set(key,g);
 }
 const data={time:s.time,groups,live};
 clocks.set(s,data);
 return data;
}

function formation(F,u,dt){
 if(!(u.reshape>0))return;
 u.reshape=Math.max(0,u.reshape-dt);
 if(u.reshape>1e-6)return;
 u.reshape=0;
 if(u.nextForm&&F.allowedFieldForms(u).includes(u.nextForm)){
  u.form=u.nextForm;
  u.cols=F.forms[u.form].cols;
 }
 if(u.nextCols)u.cols=u.nextCols;
 delete u.nextForm;
 delete u.nextCols;
}

// A target order follows only what this side can see. For ranged intent
// the leash is a circle around the original stage start, not a fresh
// allowance on every update or every round.
function approach(F,u,target,t){
 const origin=u.stageStart??u,limit=Math.max(0,u.order.approachLimit||0);
 if(!target||!t.range||!u.ammo||u.contact||!limit)return null;
 const d=F.dist(u,target);
 if(d<=.9*t.range||F.dist(origin,u)>=limit)return null;
 const r=.82*t.range/d;
 const goal={x:target.x+(u.x-target.x)*r,y:target.y+(u.y-target.y)*r};
 const span=F.dist(origin,goal);
 if(span>limit){
  goal.x=origin.x+(goal.x-origin.x)*limit/span;
  goal.y=origin.y+(goal.y-origin.y)*limit/span;
 }
 return F.dist(u,goal)>2&&F.dist(goal,target)<d-1?goal:null;
}

function destination(F,u,t,target,passage=null){
 const o=u.order,k=o.kind;
 if(u.rout)return {x:u.side?F.W+50:-50,y:u.y};
 if(o.intentVersion===2&&o.target!=null&&(engaging.has(k)||k==='advance'||k==='shoot')){
  o.path.length=0;
  return k==='shoot'?approach(F,u,target,t):target;
 }
 const aimed=k==='shoot'&&o.intentVersion&&t.range;
 if(!marching.has(k)&&!aimed)return null;
 if(aimed&&target&&F.dist(u,target)<=.88*t.range)o.path.length=0;
 while(o.path.length&&F.dist(u,o.path[0])<2.5){
  if(passage?.pending&&o.path[0]===passage.goal)break;
  // Hold the commanded destination rather than a moving centroid after
  // the last individual passage leg. The marker belongs to this order
  // and is replaced by the normal activation of any new command.
  if(t.horse&&passage&&o.path.length===1&&o.path[0]===passage.goal)
   o.astraPassageAnchor={x:passage.goal.x,y:passage.goal.y,a:passage.a};
  o.path.shift();
  u.waypoint=(u.waypoint??0)+1;
  u.legStart={x:u.x,y:u.y};
  delete u.navResult;
 }
 return o.path[0]??(engaging.has(k)?target:null);
}

function route(s,F,u,p,live){
 u.navStatus='';
 if(!p||u.rout)return p;
 // Corridor checks are opt-in strategic detours, never collision tests.
 if(u.order.nav&&!u.contact&&u.order.kind!=='retreat'&&u.order.path.length){
  if(!u.navResult||s.time-u.navTime>=1){
   const nearby=live.filter(v=>F.visible(s,u.side,v)&&F.dist(u,v)<115);
   const {point,status}=F.navigate(u,p,nearby,s.terrain);
   u.navResult={status,point:point&&{x:point.x,y:point.y}};
   u.navTime=s.time;
  }
  u.navStatus=u.navResult.status;
  p=u.navResult.point;
 }
 if(p&&s.terrain.crofts)p=croftDetour(s.terrain,u,p);
 return p;
}

// Retain the bearing of a moving mounted charge through the initial clash.
// Contact drag, individual deflections and loss of speed can stop it early.
// Never steer everyone into a U-turn just because two centroids crossed.
function chargeBearing(s,F,u,target,t){
 const closing=target&&u.order.kind==='charge'&&t.horse&&!u.rout;
 if(!closing||u.pass?.id!==target.id||F.dist(u,target)>26)delete u.pass;
 if(!closing)return null;
 if(!u.pass&&u.v>t.speed*.52&&F.dist(u,target)<13&&Math.abs(wrap(F.angle(u,target)-u.a))<.75){
  u.pass={id:target.id,a:u.a,until:s.time+4};
 }
 if(u.pass&&u.v<t.speed*.22)u.pass.until=s.time;
 return u.pass?.until>s.time?u.pass.a:null;
}

export function guide(s,F,u,dt,adaptiveTurn=false,passage=null){
 const {groups,live}=clock(s,F);
 formation(F,u,dt);
 const o=u.order,k=o.kind,t=F.spec(u),back=!u.rout&&k==='retreat';
 const seen=!u.rout&&o.target!=null?live.find(v=>v.id===o.target&&v.side!==u.side&&F.visible(s,u.side,v)):null;
 const target=seen&&(!seen.rout||(k!=='shoot'&&(o.allowPursuit===true||k==='pursue'||t.horse&&o.allowPursuit!==false&&(k==='charge'||k==='attack'))))?seen:null;
 // A mounted passage uses a stable formation frame while the native
 // individual router selects safe trajectories. Do not change tactical
 // corridor orders or accept a stale passage after a scripted order.
 if((!t.horse&&!passage?.street)||o.nav||(!passage?.parked&&o.path[0]!==passage?.goal)||
    (passage?.parked&&(o.path.length||o.astraPassageAnchor!==passage.goal)))passage=null;
 const dest=destination(F,u,t,target,passage);
 const active=passage&&dest===passage.goal;
 let p=active?dest:route(s,F,u,dest,live);
 const bearing=chargeBearing(s,F,u,p===target?target:null,t);
 const direct=p&&p===target,d=p?F.dist(u,p):0;
 if(d<1.5&&bearing===null)p=null;
 const face=active||passage?.parked?passage.a:p?(bearing??F.angle(u,p)+(back?Math.PI:0)):k==='shoot'&&target?F.angle(u,target):o.a;
 let error=Number.isFinite(face)?wrap(face-u.a):0;
 // Large reversal of a peaceful pedestrian march is an about-face,
 // not wheeling the entire block. The residual angle is still subject
 // to the native formation turning rate. No change to horses or combat.
 const aboutFace=adaptiveTurn&&!t.horse&&!u.rout&&!u.contact&&!back&&!u.reshape&&
  ['move','run','advance'].includes(k)&&!!p&&Math.abs(error)>=5*Math.PI/6;
 if(aboutFace){u.a+=Math.sign(error)*Math.PI;error=wrap(face-u.a)}
 const turn=(t.turnRate??(t.horse?.44:.65))*(.4+.006*u.cohesion)*dt;
 u.a+=F.clamp(error,-turn,turn);
 const result={engage:direct&&engaging.has(k),vx:0,vy:0,charge:!!(p&&k==='charge'&&!u.rout),withdraw:u.rout||back,hold:!p,focus:target?.id??null,...(aboutFace?{aboutFace:true}:{})};
 if(!p){
  u.delay=['wait','blocked'].includes(u.navStatus)?'passage':u.program?.length?'condition':'';
  return result;
 }
 // Disorganized survivors can flee before the last rank finishes turning.
 const heading=u.rout?face:u.a+(back?Math.PI:0);
 const {land,surface,grade}=F.movementTerrain(s.terrain,u,heading,t);
 // Per-actor ground speed and obstacles are sampled by the motion solver.
 let speed=t.speed*surface*grade*(u.rout?1.1:(pace[k]??1)*(1-u.fatigue/150));
 if(!u.rout){
  speed*=F.clamp((Math.cos(error)+.35)/1.15,.06,1);
  if(!direct&&!o.path[1])speed=Math.min(speed,Math.sqrt(4*d));
 }
 u.delay='';
 if(!u.rout&&o.group&&o.path.length){
  const g=groups.get(groupKey(u)),len=Math.max(3,F.dist(u.legStart??u,o.path[0]));
  if(g){
   const ahead=(u.waypoint??0)>g.leg||1-F.dist(u,o.path[0])/len>g.progress+.14;
   const cap=ahead?speed*.18:g.rate*len*1.05/Math.max(.1,land.move);
   if(cap<speed*.9)u.delay='group';
   speed=Math.min(speed,cap);
  }
 }
 if(!u.rout&&u.reshape>0){speed*=.4;u.delay='reshape'}
 else if(land.move<.6)u.delay='terrain';
 result.vx=Math.cos(heading)*speed;
 result.vy=Math.sin(heading)*speed;
 return result;
}
