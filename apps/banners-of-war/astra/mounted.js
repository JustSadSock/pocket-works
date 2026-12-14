// A mount can steer and change pace. Only contacts and obstacles can
// displace it sideways. Preserve a rider's quarry and run-out across ticks.
import {clamp,DT,TAU} from './state.js';

function quarry(b,i,h,phase){
 const previous=b.quarry[i]-1;
 if(previous>=0&&b.group[previous]===h&&b.hp[previous])return previous;
 // Fixed search budget, independent of total army size. Choose among the
 // ordered regiment only. Never pull everyone to its centre of mass.
 let best=Infinity,pick=-1;
 const n=h.end-h.start,first=Math.floor(phase*n);
 for(let m=0;m<9;m++){
  const j=h.start+(first+Math.floor(m*n/9))%n;
  if(!b.hp[j])continue;
  const x=b.x[j]-b.x[i],y=b.y[j]-b.y[i],d=x*x+y*y;
  if(d<best){pick=j;best=d}
 }
 // A nearly depleted group may have no survivor among these samples.
 if(pick<0)pick=h.survivor;
 b.quarry[i]=pick+1;
 return pick;
}

export function ride(w,i,tx,ty,d,flee){
 const {b,s}=w,g=b.group[i],{u,t,intent,prey}=g;
 const a=b.a[i],ca=Math.cos(a),sa=Math.sin(a);
 const speed=Math.max(0,ca*b.vx[i]+sa*b.vy[i]);
 const phase=((i+1)*.381966011)%1,drive=(i*.75487766)%1;
 const local=b.target[i];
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
 const pace=t.speed*(intent.charge?1.5:1.29)*(1-u.fatigue/150);
 if(flee){
  const delay=(.14+phase*.94)*(d<3?.2:b.hp[i]);
  if(u.rout&&s.time-u.routedAt<delay){heading=a;goal=speed*.75}
 }else if(b.duel[i]){
  // Break the file locally. A rider with momentum carries on for a finite
  // distance before wheeling. A stalled rider has to fight where he stopped.
  const q=quarry(b,i,prey,phase);
  const j=local>=0&&d<3.7&&speed<2.4?local:q;
  if(b.runout[i]>0&&speed>2.1){
   b.runout[i]=Math.max(0,b.runout[i]-speed*DT);
   heading=a;goal=pace;
  }else if(j>=0){
   b.runout[i]=0;
   const dx=b.x[j]-b.x[i],dy=b.y[j]-b.y[i],range=Math.hypot(dx,dy);
   const lead=Math.min(1,range/Math.max(2,pace))*.76;
   heading=Math.atan2(dy+b.vy[j]*lead,dx+b.vx[j]*lead);
   // Don't continually restart a charge at touching distance.
   goal=speed>3.1?pace:clamp((range-g.reach*.76)*1.7,0,pace);
   if(range<3&&speed>3.5&&dx*ca+dy*sa>0){
    b.runout[i]=6+phase*8;b.quarry[i]=0;
   }
  }
 }else if(intent.hold&&goal<.32){
  goal=0;heading=u.a;
 }
 if(b.duel[i]&&Math.abs(b.veer[i])>.02)heading+=clamp(b.veer[i],-.8,.8);
 let delta=heading-a;
 delta-=TAU*Math.floor((delta+Math.PI)/TAU);
 // Steering curvature falls with speed, including at the start of a rout.
 const turn=DT*Math.min(2.24,5.3/Math.max(1,speed))*(.88+.24*phase);
 const next=a+clamp(delta,-turn,turn);
 b.a[i]=next;
 const scale=b.move[i]*(1+(intent.charge?.12:.034)*(2*drive-1));
 goal=Math.min(pace,goal)*scale;
 if(Math.abs(delta)>.37)goal*=clamp(1.28-.8*Math.abs(delta),.16,1);
 if(b.traffic[i]>0)goal=Math.min(goal,b.traffic[i]-.01);
 const nextSpeed=Math.max(0,speed+clamp(goal-speed,-DT*3.9,DT*(b.impact[i]>0?1.1:3.25)));
 b.ax[i]=Math.cos(next)*nextSpeed-b.vx[i];
 b.ay[i]=Math.sin(next)*nextSpeed-b.vy[i];
}
