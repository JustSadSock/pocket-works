import {clamp,DT} from './state.js';
import {updateHumanNerve} from './human-factor.js';
import {personalFatigue,markExertion,fatigueVulnerability} from './physiology.js';
import {considerRelief} from './rotation.js';

// A stable pairwise traffic convention. Priority applies only to a
// crossing of moving infantry formations, not to static obstacles.
// Opposing columns both keep the same LOCAL right-hand side.
export function friendlyPriority(g,h,ux,uy){
 const other=h.intent;
 if(!other||other.hold||other.withdraw||h.u.rout)return 0;
 const speed=Math.hypot(other.vx,other.vy);
 if(speed<.1)return 0;
 const dot=(ux*other.vx+uy*other.vy)/speed;
 if(dot<-.65)return 2;
 if(Math.abs(dot)<.65)return g.u.id<h.u.id?1:-1;
 return 0;
}

// Local sensing reads the same pre-integration positions for both sides.
// The formation heading, not the left or right side of the map, defines front.
export function sense(b,grid,i){
 const g=b.group[i],u=g.u,x=b.x[i],y=b.y[i],cell=grid.cell(x,y);
 // All occupants of a homogeneous cell share the same isolation result
 // until the next sensing grid build. A mixed cell can never be isolated.
 let tag=grid.isolation[cell];
 if(!tag){
  tag=grid.occupant[cell];
  if(tag>0)for(let k=0;k<9;k++){
   const c=cell+grid.offsets[k];
   if(grid.head[c]!==-1&&grid.occupant[c]!==tag){tag=-1;break}
  }
  grid.isolation[cell]=tag;
 }
 const isolated=tag===g.start+1;
 const local=b.localFormation,flow=b.friendlyFlow;
 if(flow){flow.cap[i]=Infinity;flow.lateral[i]=0;flow.near[i]=0}
 if(local){local.x[i]=0;local.y[i]=0;local.weight[i]=0}
 b.free[i]=-1;
 b.traffic[i]=b.veer[i]=b.bypass[i]=0;
 if(isolated&&!b.duel[i]&&(!b.human||!g.humanPanic)){
  b.target[i]=-1;b.support[i]=0;b.avoidX[i]=b.avoidY[i]=0;
  if(b.human)updateHumanNerve(b,i,0,0,0,0);
  else b.nerve[i]=clamp(b.nerve[i]+DT*((u.morale-b.nerve[i])*.22),0,100);
  return;
 }
 const ca=Math.cos(b.a[i]),sa=Math.sin(b.a[i]);
 // V2: infer rows from actual neighbours rather than persistent file ids.
 // Keep all scalar search state in the existing perception pass.
 const dynamic=local?.mode===2&&!g.t.horse&&!u.rout&&b.panic[i]<=0&&!g.intent.withdraw;
 const gap=dynamic?g.F.forms[u.form].gap:0;
 let left=0,right=0,leftF=0,rightF=0,leftScore=Infinity,rightScore=Infinity,blocked=false;
 // V11: predict foreign friendly infantry crossing the intended
 // direction. Only moving, non-routing foot soldiers use this signal.
 const intent=g.intent,walk=flow&&!g.t.horse&&!u.rout&&b.panic[i]<=0&&!intent.withdraw&&!intent.hold;
 const pace=walk?Math.hypot(intent.vx,intent.vy):0;
 const ux=pace>.1?intent.vx/pace:0,uy=pace>.1?intent.vy/pace:0;
 let severity=0,steerSide=0,mixed=false;
 let obstruction=0,shoulder=0,crowd=0;
 let nearest=23.04,friends=0,foes=0,fear=0,source=0,target=-1,best=24,ax=0,ay=0;
 const {head,offsets,next}=grid,{x:xs,y:ys,hp,group}=b,mounted=b.mount[i];
 const sameSideRange=b.rotation&&b.physiology.fatigue[i]>=12?16:12;
 for(let m=0;m<9;m++)for(let j=head[cell+offsets[m]];j!==-1;j=next[j]){
  if(i===j||!hp[j])continue;
  const dx=xs[j]-x,dy=ys[j]-y,dd=dx*dx+dy*dy;
  if(dd>23.04)continue;
  const h=group[j];
  // Mounted traffic and loose horses use the full sensing radius.
  if(!mounted&&j<b.count&&dd>=sameSideRange&&h.u.side===u.side)continue;
  if(mounted&&(j>=b.count||h.u.side===u.side&&b.mount[j])){
   // Project both bodies onto the local path. A stationary loose horse
   // is also traffic. Do not brake for a clear parallel lane.
   const along=dx*ca+dy*sa,lateral=dx*sa-dy*ca;
   if(along>-.8){
    const facing=Math.abs(Math.cos(b.a[j]-b.a[i]));
    const width=1.62+.43*(1-facing);
    crowd+=lateral/Math.max(1,dd);
    if(along>.38&&Math.abs(lateral)<width){
     const lead=Math.max(0,ca*b.vx[j]+sa*b.vy[j]);
     const fraction=Math.abs(lateral)/width;
     const clearance=along-(2.42-.37*(1-facing))*Math.sqrt(1-fraction*fraction);
     const cap=Math.max(.01,lead+clearance*3.25);
     b.traffic[i]=Math.min(b.traffic[i]||Infinity,cap);
     if(lead<3.2&&clearance<2.2){
      const severity=(2.2-clearance)*(1-fraction*.6);
      if(severity>obstruction){obstruction=severity;shoulder=lateral}
     }
    }
   }
  }
  if(j>=b.count){
   if(u.side===h.u.side&&b.seat[i]>=0&&!b.mount[i]&&b.mode[j-b.count]===2&&dd<nearest){
    nearest=dd;b.free[i]=j;
   }
   continue;
  }
  if(h.u.side===u.side){
   if(b.rotation&&h===g&&dd<16&&b.physiology.fatigue[i]>=12)considerRelief(b,i,j,dx,dy);
   if(b.reorganization&&h!==g&&!g.t.horse&&!h.t.horse&&dd<2.56){mixed=true;g.reorg.peers?.add(h)}
   if(dd<10){friends++;if(b.human?b.human.previous[j]:b.panic[j]>0||h.u.rout){fear++;if(b.human?.bounded)source=Math.max(source,b.human.previousDanger[j])}}
   // V1: infer a bounded local anchor from nearby members of the
   // same formation. Read only positions and nominal offsets, never
   // a neighbour's newly computed steering decision.
   if(dynamic&&h===g&&dd<10&&(b.human?!b.human.previous[j]:b.panic[j]<=0)){
    const f=dx*g.ca+dy*g.sa,l=-dx*g.sa+dy*g.ca;
    const lateral=Math.abs(l);
    if(f>.25*gap&&f<1.8*gap&&lateral<.55*gap)blocked=true;
    if(lateral>.35*gap&&lateral<2.25*gap&&Math.abs(f)<1.25*gap){
     const score=lateral+1.6*Math.abs(f);
     if(l<0&&score<leftScore){leftScore=score;left=l;leftF=f}
     if(l>0&&score<rightScore){rightScore=score;right=l;rightF=f}
    }
   }else if(local?.mode===1&&h===g&&!g.t.horse&&!u.rout&&dd<10&&b.panic[j]<=0){
    const f=b.forward[i]-b.forward[j],l=b.lateral[i]-b.lateral[j];
    if(f*f+l*l<16){
     const ex=dx+f*g.ca-l*g.sa,ey=dy+f*g.sa+l*g.ca;
     const cap=Math.min(1,2/Math.max(.001,Math.hypot(ex,ey)));
     const weight=1-dd/10;
     local.x[i]+=ex*cap*weight;local.y[i]+=ey*cap*weight;
     local.weight[i]+=weight;
    }
   }
   if(b.mount[i]&&!b.mount[j]){
    // A slower ally on foot must not ride on the next horse's nose.
    // Start yielding before contact, even within the rider's own file.
    const along=dx*ca+dy*sa,lateral=dx*sa-dy*ca;
    if(along>.35&&Math.abs(lateral)<1.56){
     const lead=Math.max(0,ca*b.vx[j]+sa*b.vy[j]);
     b.traffic[i]=Math.min(b.traffic[i]||Infinity,Math.max(.01,lead+(along-2.05)*1.9));
     const side=Math.abs(lateral)<.07?(i%2?1:-1):Math.sign(lateral);
     b.veer[i]+=side*(1.6-Math.abs(lateral))*.85;
    }
   }
   if(flow&&h!==g&&!g.t.horse&&!h.t.horse&&dd<9){
    flow.near[i]++;
    if(pace>.1){
     const along=dx*ux+dy*uy,lateral=-dx*uy+dy*ux;
     const lead=b.vx[j]*ux+b.vy[j]*uy;
     const crossing=-b.vx[j]*uy+b.vy[j]*ux;
     const horizon=.65;
     const predicted=lateral+crossing*horizon;
     // Extraction pairs are already moving apart. Retain immediate
     // collision anticipation; do not brake or sidestep at long range
     // in the original (now superseded) commanded heading.
     const extractionPair=b.reorganization?.extraction&&g.reorg.extractPeer===h.u.id&&h.reorg?.extractPeer===u.id;
     if(along>.15&&along<(extractionPair?1.15:2.8)&&Math.abs(predicted)<1.05&&lead<pace+.15){
      // Right-of-way: allow a moving crossing stream to clear, with
      // bounded rightward preference for exactly head-on encounters.
      const policy=flow.priority?friendlyPriority(g,h,ux,uy):0;
      // A priority stream is not exempt from close-body avoidance.
      // It merely avoids premature braking for a crossing stream that
      // should be yielding. The native collision solve stays unchanged.
      if(policy===1&&along>1.45){flow.priorityPasses++}
      else{
      let cap=Math.max(.18,lead+Math.max(0,along-1.05)*1.5);
      // Already-entangled diverging streams must not brake indefinitely
      // for every crossing body. Native close avoidance remains intact.
      if(b.reorganization?.early&&g.reorg.pending&&h.reorg?.pending&&along>1.25&&h.intent&&!h.intent.hold&&!h.intent.withdraw&&!h.u.rout){
       const gx=g.u.x-h.u.x,gy=g.u.y-h.u.y;
       const dvx=intent.vx-h.intent.vx,dvy=intent.vy-h.intent.vy;
       if(gx*dvx+gy*dvy>0&&dvx*dvx+dvy*dvy>.12){cap=Math.max(cap,pace*.75);b.reorganization.separationYields++}
      }
      let weight=(2.8-along)*(1-Math.abs(predicted)/1.05);
      let side=Math.abs(predicted)>.10?-Math.sign(predicted):-1;
      if(policy===2){
       side=-1;weight*=1.65;flow.headOnDecisions++;
       // Keep some approach speed while there is adequate clearance,
       // but never remove immediate braking against a close body.
       if(along>1.55)cap=Math.max(cap,pace*.42);
      }else if(policy===-1){flow.yieldDecisions++}
      else if(policy===1){flow.closePriorityBrakes++}
      if(weight>severity){severity=weight;steerSide=side}
      flow.cap[i]=Math.min(flow.cap[i],cap);
      }
     }
    }
   }
   // Small anticipatory veer between converging streams of friendly troops.
   if(h!==g&&dd<12){
    const px=dx+(b.vx[j]-b.vx[i])*.45,py=dy+(b.vy[j]-b.vy[i])*.45;
    if(px*px+py*py<(grid.radius[i]+grid.radius[j]+.22)**2){
     const f=.75/(.5+dd);ax-=(dx+dy)*f;ay-=(dy-dx)*f;
    }
   }
   continue;
  }
  if(dd<11)foes++;
  const front=dx*ca+dy*sa;
  const score=dd+(front<0?2.1:0)+(b.target[i]===j?-1.1:0)+(h.u.id===g.intent.focus?-.35:0);
  if(score<best){best=score;target=j}
 }
 // A missing file creates asymmetric spacing; its immediate neighbours
 // move toward the vacant space, not their old absolute slot. No
 // neighbour can pull a soldier through an occupied forward lane.
 if(dynamic&&target>=0&&(left||right)){
  const both=left!==0&&right!==0;
  const lateral=both?clamp((left+right)*.5,-.65*gap,.65*gap):0;
  let forward=clamp((leftF+rightF)*.5,-.65*gap,.65*gap);
  if(blocked&&forward>0)forward=0;
  local.x[i]=forward*g.ca-lateral*g.sa;
  local.y[i]=forward*g.sa+lateral*g.ca;
  local.weight[i]=1;
  if(both&&right-left>2.6*gap)local.gapSteps++;
 }
 if(obstruction>0){
  // Prefer the open shoulder, then the outside of the file. Preserve
  // an established turn against small fluctuations in crowd position.
  const bias=shoulder*.68+crowd*1.3+clamp(b.lateral[i]*.055,-.42,.42);
  const helm=b.helm[b.seat[i]];
  const side=Math.abs(bias)>.32?Math.sign(bias):Math.abs(helm)>.03?Math.sign(helm):b.lateral[i]<0?-1:1;
  b.bypass[i]=side*Math.min(1.16,obstruction*.62);
 }
 if(flow){
  if(flow.near[i])flow.foreignTicks++;
  if(severity>0)flow.lateral[i]=steerSide*Math.min(flow.priority?1.4:.8,severity*.42);
 }
 if(b.reorganization){if(mixed)g.mixActors++;if(target>=0)g.enemyActors++}
 b.target[i]=target;b.avoidX[i]=ax;b.avoidY[i]=ay;
 b.support[i]=friends;
 const pressure=Math.max(0,foes-friends*.65);
 if(b.human)updateHumanNerve(b,i,pressure,fear,foes,friends,source);
 else{
  b.nerve[i]=clamp(b.nerve[i]+DT*((u.morale-b.nerve[i])*.22-pressure*2.3-fear*1.35),0,100);
  if(!u.rout&&b.nerve[i]<17&&foes)b.panic[i]=Math.max(b.panic[i],2.6);
 }
}
function action(b,i,k,ticks){
 b.act[i]=k;b.lock[i]=ticks;b.age[i]=0;
}
function injure(b,i,amount,kind){
 // One impact, one struck body. Use a separate deterministic draw so
 // classifying hits never consumes the order/shot random sequence.
 const h=b.mount[i];
 if(h){
  const draw=Math.imul((b.tick*65537+i*173+Math.floor(amount*100000))|0,0x9e3779b1)>>>0;
  if(draw/4294967296<(kind==='missiles'?.47:.42)){
   b.damage[h]+=amount*1.36;return;
  }
 }
 b.damage[i]+=amount;
 if(amount>b.peak[i]){b.peak[i]=amount;b.cause[i]=kind}
}
export function wounds(b){
 for(let i=0;i<b.count;i++){
  const dmg=b.damage[i];
  if(!dmg)continue;
  b.damage[i]=b.peak[i]=0;
  const g=b.group[i],u=g.u;
  b.hp[i]=Math.max(0,b.hp[i]-dmg);
  b.nerve[i]=Math.max(0,b.nerve[i]-dmg*34);
  g.stress+=dmg;
  if(!b.hp[i]){
   action(b,i,6,12);
   u.causes??={};const key=b.cause[i];
   u.causes[key]=(u.causes[key]||0)+1;
  }else if(b.shock[i]<=0){
   action(b,i,3,5);b.shock[i]=.75;
  }
 }
}
// Select an individual from a visible regiment, spreading aim across its
// exposed fighters. Each release consumes that actor's own ammunition.
function aim(w,i,g){
 const {b,s,F}=w,h=g.aim;
 if(!h)return -1;
 // On first contact some actors need another acquisition cycle. Once
 // firing, their individual reload timers already separate the releases.
 if(b.ammo[i]===g.t.ammo&&w.rand()>clamp(.55*g.t.skill,.3,.84))return -1;
 let best=Infinity,target=-1;
 for(let q=0;q<5;q++){
  const j=h.start+Math.floor(w.rand()*(h.end-h.start));
  if(!b.hp[j])continue;
  const dx=b.x[j]-b.x[i],dy=b.y[j]-b.y[i],d=dx*dx+dy*dy;
  if(d>g.t.range**2||d>=best||dx*g.ca+dy*g.sa<.3*Math.sqrt(d))continue;
  best=d;target=j;
 }
 if(target<0)return -1;
 const a={x:b.x[i],y:b.y[i],type:g.u.type},v={x:b.x[target],y:b.y[target],type:h.u.type};
 return F.lineOfSight(s.terrain,a,v,g.t.range)?target:-1;
}
function release(w,i,j,g){
 const {s,b}=w;
 if(!b.hp[j]||!b.ammo[i]||g.silent||b.group[j].u.escaped)return;
 const x0=b.x[i],y0=b.y[i],d=Math.hypot(b.x[j]-x0,b.y[j]-y0);
 if(d>g.t.range)return;
 const bolt=g.u.type==='crossbow',flight=.18+d/(bolt?72:53);
 // Sample a bounded disc. Area density falls as 1 - r²/R², so the
 // centre is more likely without pinning any shot to the intended actor.
 const motion=Math.min(1,Math.hypot(b.vx[i],b.vy[i])*.4);
 const radius=(.76+d*.056)*(1+personalFatigue(b,i)*.006+motion)/Math.max(.2,g.t.skill);
 const r=radius*Math.sqrt(1-Math.sqrt(1-w.rand())),angle=2*Math.PI*w.rand();
 const x1=b.x[j]+b.vx[j]*flight*.69+Math.cos(angle)*r;
 const y1=b.y[j]+b.vy[j]*flight*.69+Math.sin(angle)*r;
 const q={id:g.u.id,t:s.time,until:s.time+flight,x0,y0,x1,y1,bolt};
 w.trace?.shots.push(q);w.air.push(q);b.ammo[i]--;
 b.cool[i]=g.t.reload*(1.04+w.rand()*.52)*(1+personalFatigue(b,i)*.003);
}

function facing(b,k,q){
 const x=q.x0-b.x[k],y=q.y0-b.y[k];
 return (x*Math.cos(b.a[k])+y*Math.sin(b.a[k]))/Math.max(.01,Math.sqrt(x*x+y*y));
}
function canGuard(b,k){
 const g=b.group[k];
 if(g.shields===undefined)g.shields=g.F.canUseShieldWall(g.u);
 return g.shields&&!g.u.rout&&b.panic[k]<=0&&b.target[k]<0&&!b.lock[k];
}
export function landShots(w){
 const {grid,b,air,s,stats}=w;
 let n=0;
 for(const q of air){
  const airborne=q.until>s.time;
  if(airborne){
   air[n++]=q;
   // Exactly one warning tick, including flights crossing a checkpoint.
   // Neighbours react to nearby incoming fire, even when it will miss.
   const warn=Math.max(q.t+.2,q.until-.62);
   if(s.time+1e-7<warn||s.time-DT+1e-7>=warn)continue;
  }else stats.shotsLanded++;
  if(q.x1<0||q.y1<0||q.x1>w.F.W||q.y1>w.F.H){
   if(!airborne)stats.misses++;
   continue;
  }
  const cell=grid.cell(q.x1,q.y1);
  let best=Infinity,j=-1;
  for(let m=0;m<9;m++)for(let k=grid.head[cell+grid.offsets[m]];k!==-1;k=grid.next[k]){
   const d=(b.x[k]-q.x1)**2+(b.y[k]-q.y1)**2;
   if(airborne){
    if(k<b.count&&d<10&&canGuard(b,k)&&facing(b,k,q)>.32){
     b.guard[k]=Math.max(b.guard[k],1.5+.7*((k*.618034)%1));
    }
   }else if(d<best&&d<grid.radius[k]**2){best=d;j=k}
  }
  if(airborne)continue;
  if(j<0){stats.misses++;continue}
  if(j>=b.count){
   stats.animalHits++;b.damage[j]+=q.bolt?.95:.68;continue;
  }
  const g=b.group[j],wall=g.u.form==='shield';
  const cover=(wall||b.guard[j]>0)&&canGuard(b,j)?clamp((facing(b,j,q)-.2)*1.25,0,1):0;
  const defense=b.exhaustion?fatigueVulnerability(personalFatigue(b,j)):1;
  if(cover&&defense>1)b.exhaustion.shieldSamples++;
  if(cover&&w.rand()<cover*(wall?.76:.46)*(q.bolt?.74:1)/defense){
   stats.blocks++;action(b,j,13,4);continue;
  }
  stats.hits++;
  if(s.units.find(u=>u.id===q.id)?.side===g.u.side)stats.friendlyHits++;
  injure(b,j,(q.bolt?1.19:.96)*(.66+w.rand()*.69)*(1-g.t.armor*(q.bolt?.54:.95))*(1-.08*cover),'missiles');
 }
 air.length=n;
}
export function fight(w,i,j,d,front){
 const {b}=w,g=b.group[i],{t,u,intent}=g;
 const mounted=b.mount[i],foot=t.horse&&!mounted;
 const arm=foot?(t.range?.91:1.08):g.reach;
 if(b.lock[i]>0){
  b.age[i]++;
  const v=b.mark[i];
  if(b.act[i]===5&&b.age[i]===7&&j<0)release(w,i,v,g);
  const k=b.act[i],hit=k===15?5:3;
  if((k===2||k===14||k===15)&&b.age[i]===hit&&b.hp[v]&&!b.group[v].u.escaped){
   const h=b.group[v],dx=b.x[v]-b.x[i],dy=b.y[v]-b.y[i],r=Math.sqrt(dx*dx+dy*dy);
   if(r<=arm+w.grid.radius[v]+.26&&dx*Math.cos(b.a[i])+dy*Math.sin(b.a[i])>.15*r){
    const rear=dx*Math.cos(b.a[v])+dy*Math.sin(b.a[v])>.1*r;
    const wall=!rear&&h.u.form==='shield'&&b.support[v]>=2;
    const crowded=g.pole&&r<1.42;
    const defense=b.exhaustion?fatigueVulnerability(personalFatigue(b,v)):1;
    if(defense>1)b.exhaustion.defenseSamples++;
    const chance=.60*t.skill/(.58+.4*h.t.skill)*(1-personalFatigue(b,i)*.004)*(rear?1.34:wall?.65:h.u.type==='sword'?.78:1)*defense;
    if(w.rand()<chance){
     const harm=t.attack*(.26+w.rand()*.32)*(1-h.t.armor*.81)*(crowded?.45:g.pole&&b.mount[v]?.84:foot?.76:1)*(rear?1.26:1);
     injure(b,v,harm,'melee');
     if(w.meleeTelemetry)w.meleeTelemetry.hits++;
    }else if(!b.lock[v]&&!b.braced[v]&&w.rand()<.42)action(b,v,9,4);
   }
  }
  if(--b.lock[i]===0)b.act[i]=0;
 }
 // Measure actual contact even for a soldier who cannot begin a new
 // attack; exhausted or fleeing bodies still carry a physical load.
 if(b.physiology&&j>=0&&d<=arm+w.grid.radius[j]+.32)markExertion(b,i,1);
 if(u.rout||b.panic[i]>0)return;
 if(j>=0){
  const h=b.group[j],reach=arm+w.grid.radius[j];
  if(d<=reach+.32)g.contacts++;
  // Momentum is split into displacement, lost pace and local shock.
  // A supported rank absorbs more, but stopping a rider still costs it.
  if(mounted&&!b.mount[j]&&front>.55&&d<1.04+w.grid.radius[j]+.44&&b.impact[i]<=0){
   const speed=Math.hypot(b.vx[i],b.vy[i]);
   const dx=(b.x[j]-b.x[i])/d,dy=(b.y[j]-b.y[i])/d;
   const closing=dx*(b.vx[i]-b.vx[j])+dy*(b.vy[i]-b.vy[j]);
   if(speed>3.35&&closing>2.3){
    const facing=clamp(-dx*Math.cos(b.a[j])-dy*Math.sin(b.a[j]),0,1);
    const density=clamp(b.support[j]/8,0,1);
    const set=h.pole&&b.braced[j]?facing*density*clamp(h.u.cohesion*.01*h.t.discipline,0,1):0;
    const resist=clamp(.09+.13*density+facing*h.t.armor*.35+.34*set,.1,.76);
    const force=Math.min(speed,closing)*(.68+.32*front);
    const impulse=Math.min(7.2,force*(1-.34*resist));
    const side=dx*b.vy[i]-dy*b.vx[i]>0?1:-1;
    const kickX=(dx*.75+dy*side*.48)*impulse,kickY=(dy*.75-dx*side*.48)*impulse;
    b.kx[j]+=kickX;b.ky[j]+=kickY;
    if(b.balance?.impulse&&!h.t.horse){
     b.balance.impulse[j]=Math.max(b.balance.impulse[j],Math.hypot(kickX,kickY));
    }
    b.vx[i]*=1-resist;b.vy[i]*=1-resist;
    b.impact[i]=.48+resist*.52;
    w.stats.impacts++;
    injure(b,j,Math.sqrt(force*6.4)*.155*(.7+w.rand()*.7)*(1-.22*resist),'charge');
    if(set>.12){
     w.stats.braced++;
     injure(b,i,Math.min(8,force)*.068*set,'melee');
    }
   }
  }
  if(d<=reach+.35&&b.reaction[i]===0){
   // Reaction starts on entering range, even after a long approach.
   b.reaction[i]=1;
   b.cool[i]=Math.max(b.cool[i],(.08+w.rand()*.92)*(mounted?.4:1)/t.skill);
  }
  if(d<=reach&&front>.48&&b.lock[i]===0&&b.cool[i]<=0){
   if(b.rotation?.role[i]===-1&&(!b.rotation.handoff||b.rotation.phase[i]===2))return;
   // Existing committed actions resolve normally; only new attacks
   // wait while an unbraced foot soldier is regaining footing.
   if(b.balance?.impactAware&&!t.horse&&!b.braced[i]&&b.balance.remaining[i]>0){b.balance.heldStarts++;return}
   const roll=u.type==='sword'?w.rand():.5;
   const k=roll<.33?14:roll>.66?15:2;
   if(foot)w.stats.footAttacks++;
   b.mark[i]=j;action(b,i,k,k===15?12:k===14?9:8);markExertion(b,i,2);
   b.cool[i]=(1.48+w.rand()*1.42)*(1+personalFatigue(b,i)*.004)/t.skill;
  }
 }else b.reaction[i]=0;
 if(j<0&&t.range&&!g.silent&&b.ammo[i]&&b.lock[i]===0&&b.cool[i]<=0&&!intent.withdraw){
  if(b.balance?.impactAware&&!t.horse&&!b.braced[i]&&b.balance.remaining[i]>0){b.balance.heldStarts++;return}
  const v=aim(w,i,g);
  if(v>=0){b.mark[i]=v;action(b,i,5,10);markExertion(b,i,2)}
  else b.cool[i]=.4+w.rand()*.5;
 }
}
