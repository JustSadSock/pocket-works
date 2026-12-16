// A mount can steer and change pace. Only contacts and obstacles can
// displace it sideways. Preserve a rider's quarry and run-out across ticks.
import {clamp,DT,TAU} from './state.js';

function quarry(b,i,h,phase){
 const slot=b.seat[i],previous=b.quarry[i]-1;
 const ca=Math.cos(b.a[i]),sa=Math.sin(b.a[i]);
 if(previous>=0&&b.group[previous]===h&&b.hp[previous]&&b.pass[slot]>0){
  b.pass[slot]-=DT;return previous;
 }
 // Fixed search budget, independent of total army size. Choose among the
 // ordered regiment only. Never pull everyone to its centre of mass.
 let best=Infinity,pick=-1;
 const n=h.end-h.start,first=Math.floor(phase*n);
 for(let m=0;m<9;m++){
  const j=h.start+(first+Math.floor(m*n/9))%n;
  if(!b.hp[j])continue;
  const x=b.x[j]-b.x[i],y=b.y[j]-b.y[i],d=x*x+y*y;
  const along=x*ca+y*sa;
  const cost=d+Math.max(0,-along)*8+(d<5?6:0);
  if(cost<best){pick=j;best=cost}
 }
 // A nearly depleted group may have no survivor among these samples.
 if(pick<0)pick=h.survivor;
 b.quarry[i]=pick+1;b.pass[slot]=1.1+1.15*phase;
 return pick;
}

export function ride(w,i,tx,ty,d,flee,destination=null){
 const {b,s}=w,g=b.group[i],{u,t,intent,prey}=g;
 const a=b.a[i],ca=Math.cos(a),sa=Math.sin(a);
 const speed=Math.max(0,ca*b.vx[i]+sa*b.vy[i]);
 const phase=((i+1)*.381966011)%1,drive=(i*.75487766)%1;
 const local=b.target[i],slot=b.seat[i];
 if(!prey||flee||b.duel[i]&&b.duel[i]!==prey.start+1){
  b.duel[i]=b.quarry[i]=b.runout[i]=0;
 }
 if(prey&&!flee&&!b.duel[i]&&(d<4.8||Math.abs(b.x[i]-prey.u.x)+Math.abs(b.y[i]-prey.u.y)<10+phase*6)){
  b.duel[i]=prey.start+1;
  if(d<4.8&&speed>3.5&&local>=0&&(b.x[local]-b.x[i])*ca+(b.y[local]-b.y[i])*sa>0){
   b.runout[i]=7+phase*8;
  }
 }
 let goal=Math.hypot(tx,ty),heading=goal>.13?Math.atan2(ty,tx):u.a;
 const pace=Math.min(11.6,t.speed*(intent.charge?2.13:1.29))*(1-u.fatigue/150);
 if(intent.charge&&!b.duel[i]&&!flee){
  // Keep the command's terrain, group and waypoint limits on approach.
  goal=Math.min(pace,goal*1.44);
 }
 if(flee){
  const delay=(.14+phase*.94)*(d<3?.2:b.hp[i]);
  if(u.rout&&s.time-u.routedAt<delay){heading=a;goal=speed*.75}
 }else if(b.duel[i]){
  // Break the file locally. A rider with momentum carries on for a finite
  // distance before wheeling. A stalled rider has to fight where he stopped.
  const j=quarry(b,i,prey,phase);
  // If only a handful are still fleeing, let the outside riders run
  // alongside the pursuit instead of all piling on the last survivor.
  const screen=prey.u.rout&&phase*u.n>1.15*prey.u.n+3;
  // Even a glancing pass may miss the selected quarry. Commit to the
  // forward gap and reacquire *after* clearing nearby bodies.
  if(!screen&&d<2.8&&speed>3.2&&b.runout[i]<=0){
   b.runout[i]=6+phase*7;b.quarry[i]=0;
  }
  if(b.runout[i]>0&&speed>1.15){
   b.runout[i]=Math.max(0,b.runout[i]-speed*DT);
   heading=a;goal=pace;
  }else if(screen){
   const lead=prey.u.side?1:-1;
   const band=(phase*11%1)*10+6;
   const outer=b.y[i]<prey.u.y?-1:1;
   const ahead=lead*(prey.u.x-b.x[i])+3+drive*10;
   const across=outer*band+prey.u.y-b.y[i];
   heading=Math.atan2(across,lead*Math.max(3,ahead));
   goal=clamp(1.8+ahead*.55+Math.abs(across)*.18,1.2,pace);
  }else if(j>=0){
   b.runout[i]=0;
   const dx=b.x[j]-b.x[i],dy=b.y[j]-b.y[i],range=Math.hypot(dx,dy);
   const lead=Math.min(1,range/Math.max(2,pace))*.76;
   heading=Math.atan2(dy+b.vy[j]*lead,dx+b.vx[j]*lead);
   // Don't continually restart a charge at touching distance.
   goal=speed>3.1?pace:clamp(range*1.62,2.65,pace);
   if(d<2.65&&speed<2.6){
    // Do not pivot to face a target behind the saddle. Open up a turn
    // towards the nearer clear shoulder, or stay pinned by actual traffic.
    const side=dy*ca-dx*sa;
    heading=a+(Math.abs(side)>.24?Math.sign(side):phase<.5?-1:1)*.49;
    goal=Math.min(pace,4.4);
   }
   if(range<3&&speed>3.5&&dx*ca+dy*sa>0){
    b.runout[i]=6+phase*8;b.quarry[i]=0;
   }
  }
 }else if(intent.hold&&goal<.32&&!destination){
  goal=0;heading=u.a;
 }
 // Riders in a blocked second file can split before acquiring a
 // personal target. A stationary order must not trigger this manoeuvre.
 const denseStreet=!!(destination&&g.street?.dense&&!flee&&!b.duel[i]);
 const passing=b.bypass[i]&&(!denseStreet||b.duel[i]||flee)&&(!intent.hold||b.duel[i]||flee);
 if(passing){
  heading=a+b.bypass[i];
  goal=Math.max(goal,Math.min(pace,3.45));
 }
 if(Math.abs(b.veer[i])>.02&&!denseStreet)heading+=clamp(b.veer[i],-.8,.8);
 if(!passing&&b.duel[i]&&speed<2.5&&(d<2.55||b.traffic[i]&&b.traffic[i]<1.6)){
  // If the file ahead has stalled, peel towards open space, keeping
  // the turn direction until there is space to move again.
  if(!b.commitTurn[slot])b.commitTurn[slot]=Math.abs(b.veer[i])>.25?Math.sign(b.veer[i]):phase<.5?-1:1;
  heading=a+b.commitTurn[slot]*1.55;
  // Leaving a jam commits this rider to the new lane. A nearby target
  // cannot turn it back on the first clear tick.
  b.runout[i]=5+phase*4;
 }
 // Apply contour avoidance after combat steering but before the
 // existing yaw/inertia integration. Never rotate a horse instantly.
 const detour=w.grid.navigate(i,Math.cos(heading)*goal,Math.sin(heading)*goal,true,destination);
 if(detour?.args){
  detour.finish=route=>integrateRide(w,i,d,flee,destination,a,speed,phase,drive,slot,pace,denseStreet,passing,goal,heading,route);
  return;
 }
 integrateRide(w,i,d,flee,destination,a,speed,phase,drive,slot,pace,denseStreet,passing,goal,heading,detour);
}
function integrateRide(w,i,d,flee,destination,a,speed,phase,drive,slot,pace,denseStreet,passing,goal,heading,detour){
 const b=w.b,{intent}=b.group[i];
 if(detour){
  goal=Math.hypot(detour.x,detour.y);
  heading=goal>.12?Math.atan2(detour.y,detour.x):a;
 }
 let delta=heading-a;
 delta-=TAU*Math.floor((delta+Math.PI)/TAU);
 // Steering has both a yaw-rate and a yaw-acceleration limit. Latch
 // the turn direction across the +/- pi boundary to avoid oscillation.
 if(Math.abs(delta)<1.45)b.commitTurn[slot]=0;
 if(Math.abs(delta)>2.65&&!b.commitTurn[slot])b.commitTurn[slot]=Math.sign(delta);
 if(Math.abs(delta)>2.05&&b.commitTurn[slot])delta=b.commitTurn[slot]*Math.abs(delta);
 const turn=DT*Math.min(1.42,.81+.42*speed,7.9/Math.max(1,speed))*(.91+.18*phase);
 const wanted=clamp(delta*.46,-turn,turn);
 const rate=b.helm[slot]+clamp(wanted-b.helm[slot],-.026,.026);
 b.helm[slot]=rate;
 const next=a+rate;
 b.a[i]=next;
 const scale=b.move[i]*(1+(intent.charge?.12:.034)*(2*drive-1));
 goal=Math.min(pace,goal)*scale;
 if(Math.abs(delta)>.37)goal=Math.min(goal,Math.max(2.25,pace*clamp(1.27-.72*Math.abs(delta),.16,1)));
 // A rider approaching a fixed final slot must brake before wheeling
 // back around it. Preserve the existing yaw and acceleration limits;
 // no lateral translation or snap to the destination is authorized.
 if(destination&&!flee&&!b.duel[i]&&!detour&&d===Infinity){
  const remaining=Math.hypot(destination.x-b.x[i],destination.y-b.y[i]);
  if(remaining<6){
   const align=Math.max(0,Math.cos(delta));
   const braking=Math.sqrt(2*2.6*Math.max(0,remaining-.35));
   goal=Math.min(goal,braking*align);
   if(remaining<.55)goal=0;
   w.grid.physics.stats.passageArrivalBrakes=(w.grid.physics.stats.passageArrivalBrakes??0)+1;
  }
 }
 if(denseStreet){
  const fx=Math.cos(next),fy=Math.sin(next),cap=w.grid.streetBrake(i,fx*goal,fy*goal);
  goal=Math.min(goal,Math.max(0,cap.x*fx+cap.y*fy));
 }
 if(b.traffic[i]>0)goal=Math.min(goal,Math.max(passing?1.32:b.duel[i]?1.15:0,b.traffic[i]-.01));
 const nextSpeed=Math.max(0,speed+clamp(goal-speed,-DT*4.7,DT*(b.impact[i]>0?1.5:intent.charge?4.15:3.25)));
 b.ax[i]=Math.cos(next)*nextSpeed-b.vx[i];
 b.ay[i]=Math.sin(next)*nextSpeed-b.vy[i];
}
