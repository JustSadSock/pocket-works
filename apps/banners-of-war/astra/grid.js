import {croftBlocked} from '../croft-layout.js';
import {DT} from './state.js';
import {contourBound} from './contours.js';
import {detectStreets,updateStreetTraffic,streetTarget,brakeStreet} from './street-traffic.js';

// The padding lets the local solver inspect nine cells without branchy
// edge cases. No grid arithmetic is tied to a viewport or screen scale.
const size=4.8;
export class Grid {
 constructor(F,b,terrain,physics=null){
  this.F=F;
  this.b=b;
  this.terrain=terrain;
  this.physics=physics;
  this.streets=physics?.passage?detectStreets(physics.snapshot.objects.filter(o=>o.shape==='rect')):[];
  const w=this.width=Math.ceil(F.W/size)+3,h=Math.ceil(F.H/size)+3,n=b.capacity;
  this.head=new Int32Array(w*h).fill(-1);
  this.occupant=new Int32Array(w*h);
  this.isolation=new Int32Array(w*h);
  this.offsets=[-w-1,-w,-w+1,-1,0,1,w-1,w,w+1];
  this.next=new Int32Array(n).fill(-1);
  this.bins=new Int32Array(n);
  this.live=new Int32Array(n);
  this.n=0;
  this.pairs=new Int32Array(Math.max(16,12*n));
  this.radius=new Float32Array(n);
  this.maxRadius=0;
  this.axisX=new Float32Array(n);this.axisY=new Float32Array(n);
  this.mobility=new Float32Array(n);
  this.weight=new Float32Array(n);
  this.px=new Float32Array(n);
  this.py=new Float32Array(n);
  for(let i=0;i<n;i++){
   const {t,r}=b.group[i];
   this.radius[i]=t.horse&&i<b.count&&!b.mount[i]?.47:r;
   this.maxRadius=Math.max(r+(t.horse?.23:0),this.maxRadius);
   this.mobility[i]=this.radius[i]>1?.21:t.range?1.22:1;
  }
  // Reject most house queries by cell. Keep the game's own oriented
  // footprint check as the narrow phase, also for movement along walls.
  const contours=physics?physics.snapshot.objects:terrain?.crofts?.homes;
  if(contours?.length){
   this.houses=new Uint8Array(w*h);
   for(const r of contours){
    if(physics?.individual){
     // Mark a conservative neighbourhood for both long look-ahead
     // steering and the swept body constraint, clipped to the grid.
     const extent=contourBound(r)+16;
     const x0=Math.max(0,Math.floor((r.x-extent)/size)+1),x1=Math.min(w-1,Math.floor((r.x+extent)/size)+1);
     const y0=Math.max(0,Math.floor((r.y-extent)/size)+1),y1=Math.min(h-1,Math.floor((r.y+extent)/size)+1);
     for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)this.houses[y*w+x]=1;
    }else{
     const c=this.cell(r.x,r.y);
     for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)this.houses[c+y*w+x]=1;
    }
   }
   this.from={x:0,y:0};this.to={x:0,y:0};
  }
 }
 cell(x,y){return ((y/size+1)|0)*this.width+((x/size+1)|0)}
 build(sensing=false){
  const {b,head,next,bins,live}=this;
  for(let q=0;q<this.n;q++)head[bins[live[q]]]=-1;
  let n=0;
  for(let i=0;i<b.capacity;i++){
   const extra=i>=b.count;
   if(extra?b.mode[i-b.count]!==1&&b.mode[i-b.count]!==2:!b.hp[i]||b.group[i].u.escaped){next[i]=-1;continue}
   const c=this.cell(b.x[i],b.y[i]);
   live[n++]=i;
   bins[i]=c;
   if(sensing){
    // A negative tag forces a full neighbour query for mixed cells and
    // distressed allies, even when the opposing regiment has moved on.
    if(head[c]===-1)this.isolation[c]=0;
    const tag=b.group[i].start+1;
    this.occupant[c]=extra||b.seat[i]>=0&&(!b.mount[i]||b.duel[i]||b.impact[i]>0)||b.panic[i]>0||b.group[i].u.rout||head[c]!==-1&&this.occupant[c]!==tag?-1:tag;
   }
   next[i]=head[c];
   head[c]=i;
  }
  this.n=n;
 }
 // Visit each unordered pair once. Include a narrow margin so a soldier
 // nudged into his neighbour can be separated on the second sweep.
 neighbours(){
  const {b,head,next,offsets,bins,live,radius,weight,mobility}=this;
  let pairs=this.pairs,k=0;
  for(let q=0;q<this.n;q++){
   const i=live[q],x=b.x[i],y=b.y[i],c=bins[i];
   weight[i]=b.braced[i]?mobility[i]*.60:mobility[i];
   if(radius[i]>1){
    this.axisX[i]=Math.cos(b.a[i]);this.axisY[i]=Math.sin(b.a[i]);
    if(b.impact[i]>0)weight[i]*=.7;
   }
   // Only the right and lower cells can contain unvisited pairs.
   // Skip a whole chain if even the widest body cannot touch us.
   const reach=radius[i]+this.maxRadius+(radius[i]>1?.59:.36);
   const localX=x-Math.floor(x/size)*size;
   const right=localX>=size-reach,bottom=y-Math.floor(y/size)*size>=size-reach;
   const limit=bottom?(right?9:8):(right?6:5);
   for(let a=4;a<limit;a++){
    if((a===5&&!right)||(a===6&&localX>reach))continue;
    for(let j=a===4?next[i]:head[c+offsets[a]];j!==-1;j=next[j]){
     const dx=x-b.x[j],dy=y-b.y[j],r=radius[i]+radius[j]+(radius[i]>1&&radius[j]>1?.82:.36);
     if(dx*dx+dy*dy>=r*r)continue;
     if(k===pairs.length){
      this.pairs=new Int32Array(k*2);
      this.pairs.set(pairs);
      pairs=this.pairs;
     }
     pairs[k++]=i;pairs[k++]=j;
    }
   }
  }
  return k;
 }
 // Marching through a cluster temporarily targets real final slots
 // instead of a centroid-driven rectangle cutting across the obstacles.
 // Only groups with multiple contours and an active nearby actor qualify.
 updateStreets(){updateStreetTraffic(this)}
 streetBrake(i,x,y){return this.b.group[i].street?.dense?brakeStreet(this,i,x,y):{x,y}}
 passageFor(g){
  const {physics,b,houses,F}=this,u=g.u;
  if(!physics?.passage||physics.snapshot.objects.length<2||!houses||
     !['move','run','advance'].includes(u.order.kind)||u.rout||u.contact||u.reshape||u.pendingArrival)return null;
  const parked=g.t.horse&&!u.order.nav&&!u.order.path?.length?u.order.astraPassageAnchor:null;
  if(!u.order.path?.length&&!parked)return null;
  let active=false;
  for(let i=g.start;i<g.end;i++)if(b.hp[i]&&houses[this.cell(b.x[i],b.y[i])]){active=true;break}
  const goal=parked??u.order.path[0],start=u.legStart??u.stageStart??u;
  // The last rider may leave the broadphase before the regiment has
  // settled. Finish nearby mounted destinations in the same slot
  // frame, including a repeated order across a round checkpoint.
  const finishing=g.t.horse&&!u.order.nav&&F.dist(u,goal)<28&&(physics.nearby?.(goal,goal,26)??physics.snapshot.objects).some(o=>Math.hypot(o.x-goal.x,o.y-goal.y)-contourBound(o)<26);
  if(!active&&!finishing&&!parked&&!g.street)return null;
  if(parked)physics.stats.passageParked=(physics.stats.passageParked??0)+1;
  if(finishing)physics.stats.passageFinishing=(physics.stats.passageFinishing??0)+1;
  // Reissued near-identical mounted destinations retain the established
  // formation heading rather than rotating to a tiny centroid error.
  const street=g.street?.dense?g.street:null;
  const a=street?Math.atan2(street.sign*street.c.uy,street.sign*street.c.ux):parked?parked.a:g.t.horse&&Math.hypot(goal.x-start.x,goal.y-start.y)<2.5?u.a:Math.atan2(goal.y-start.y,goal.x-start.x),ca=Math.cos(a),sa=Math.sin(a);
  let pending=!!street?.staging;
  if(!parked&&g.t.horse&&!u.order.nav&&F.dist(u,goal)<2.5){
   let unsettled=0,live=0;
   for(let i=g.start;i<g.end;i++)if(b.hp[i]){
    live++;
    const dx=goal.x+b.forward[i]*ca-b.lateral[i]*sa-b.x[i],dy=goal.y+b.forward[i]*sa+b.lateral[i]*ca-b.y[i];
    if(dx*dx+dy*dy>4||b.vx[i]*b.vx[i]+b.vy[i]*b.vy[i]>1)unsettled++;
   }
   pending=pending||unsettled>live*.1;
  }
  const {surface,grade}=F.movementTerrain(this.terrain,u,a,g.t);
  const pace=g.t.speed*surface*grade*(u.order.kind==='run'?1.22:u.order.kind==='advance'?.78:1)*(1-u.fatigue/150);
  physics.stats.passageCommands++;
  return {goal,ca,sa,pace,a,pending,parked:!!parked,street:!!street};
 }
 passageVelocity(i){
  const {b}=this,g=b.group[i],p=g.passage;
  if(!p)return null;
  const r=this.radius[i];let goal={x:Math.max(r,Math.min(this.F.W-r,p.goal.x+b.forward[i]*p.ca-b.lateral[i]*p.sa)),
   y:Math.max(r,Math.min(this.F.H-r,p.goal.y+b.forward[i]*p.sa+b.lateral[i]*p.ca))};
  const street=streetTarget(this,i,goal);if(street)goal=street;
  const dx=goal.x-b.x[i],dy=goal.y-b.y[i],d=Math.hypot(dx,dy);
  this.physics.stats.passageTicks++;
  const pace=Math.min(p.pace,d*1.6);
  const v=street?brakeStreet(this,i,d>.08?dx/d*pace:0,d>.08?dy/d*pace:0):{x:d>.08?dx/d*pace:0,y:d>.08?dy/d*pace:0};
  return {...v,goal};
 }
 navigate(i,tx,ty,mounted=false,destination=null){
  if(!this.physics?.individual||!this.houses||!this.houses[this.cell(this.b.x[i],this.b.y[i])])return null;
  const b=this.b;
  return this.physics.steer(b.x[i],b.y[i],tx,ty,this.radius[i],Math.hypot(b.vx[i],b.vy[i]),mounted,destination,
   this.routes&&!this.immediate[i]&&!b.group[i].street?.dense?this.routes:null);
 }
 slide(i){
  const {b,from,to,terrain,physics}=this;
  const blocked=physics?.individual?(a,z)=>physics.bodyBlocked(a,z,this.radius[i]):physics?(a,z)=>physics.blocked(a,z):(a,z)=>croftBlocked(terrain,a,z);
  from.x=b.oldX[i];from.y=b.oldY[i];
  to.x=b.x[i];to.y=b.y[i];
  if(!blocked(from,to))return;
  // An initial deployment across a house must be able to walk out.
  if(!physics?.individual&&blocked(from,from))return;
  to.x=from.x;
  if(!blocked(from,to)){b.x[i]=from.x;b.vx[i]=0;return}
  to.x=b.x[i];to.y=from.y;
  if(blocked(from,to)){b.x[i]=from.x;b.vx[i]=0}
  b.y[i]=from.y;b.vy[i]=0;
 }
 // VII.2.3 / VII.2.6: the final wall clamp can undo body separation.
 // Passage riders also need a bounded residual contact solve. Reconcile those constraints locally, without moving
 // through the wall, expanding radii, or changing the original solver.
 // Reuse the pair grid and px/py scratch only after the native solve.
 reconcileWalls(dt){
  const {b,F,physics,houses,from,to,px,py,radius,weight,live}=this;
  const {x,y,vx,vy}=b,z=physics.stats;
  px.set(x);py.set(y);
  const near=i=>!!houses[this.cell(x[i],y[i])];
  const move=(i,dx,dy)=>{
   const xx=x[i]+dx,yy=y[i]+dy;
   // Bound cumulative EXTRA motion, not the original solver's budget.
   if(xx<radius[i]||yy<radius[i]||xx>F.W-radius[i]||yy>F.H-radius[i]||
      Math.hypot(xx-px[i],yy-py[i])>.30||
      Math.hypot(xx-b.oldX[i],yy-b.oldY[i])>1.4){z.coupledBlocked++;return false}
   if(near(i)||houses[this.cell(xx,yy)]){
    from.x=x[i];from.y=y[i];to.x=xx;to.y=yy;
    if(physics.bodyBlocked(from,to,radius[i])){z.coupledBlocked++;return false}
    from.x=b.oldX[i];from.y=b.oldY[i];
    if(physics.bodyBlocked(from,to,radius[i])){z.coupledBlocked++;return false}
   }
   x[i]=xx;y[i]=yy;
   const d2=dx*dx+dy*dy,inward=-(vx[i]*dx+vy[i]*dy);
   if(d2>1e-9&&inward>0){
    const damping=Math.min(inward/d2,.85/dt);
    vx[i]+=dx*damping;vy[i]+=dy*damping;
   }
   z.coupledMoved++;return true;
  };
  for(let pass=0;pass<3;pass++){
   this.build();const end=this.neighbours(),pairs=this.pairs;
   let changed=false;z.coupledPasses++;
   for(let q=0;q<end;q+=2){
    const k=pass%2?end-q-2:q,i=pairs[k],j=pairs[k+1];
    if(i>=b.count||j>=b.count||!near(i)&&!near(j))continue;
    const mounted=radius[i]>1&&radius[j]>1;
    const passagePair=physics.passage&&mounted&&(b.group[i].passage||b.group[j].passage);
    if(!passagePair&&(b.group[i].t.horse||b.group[j].t.horse))continue;
    let dx=x[i]-x[j],dy=y[i]-y[j],d=Math.hypot(dx,dy);
    let gap=radius[i]+radius[j];
    if(passagePair){
     // Same oriented shoulder clearance as the native contact solver.
     // Resolve only severe residual compression: ordinary horse contact
     // remains under the existing inertia and projection rules.
     if(d>1e-6){const a=dx*this.axisX[i]+dy*this.axisY[i],c=dx*this.axisX[j]+dy*this.axisY[j];gap=1.68+.385*(a*a+c*c)/(d*d)}
     else gap=1.68;
     if(d>=gap*.65)continue;
    }else if(d>=gap-.08)continue;
    if(d<1e-6){const angle=i*2.39996+j*1.61803;dx=Math.cos(angle);dy=Math.sin(angle);d=1}else{dx/=d;dy/=d}
    const actual=Math.hypot(x[i]-x[j],y[i]-y[j]);
    const amount=Math.min(.29,gap-actual),l=amount*weight[i]/(weight[i]+weight[j]),r=amount-l;
    z.coupledPairs++;
    // A wall-pinned pedestrian cannot yield half the correction.
    // Give its unused share to the other body, if physically feasible.
    const mi=move(i,dx*l,dy*l);
    const mj=move(j,-dx*(mi?r:amount),-dy*(mi?r:amount));
    if(mi&&!mj)move(i,dx*r,dy*r);
    if(!mi&&!mj){
     // If the full displacement is unavailable, try the original
     // weighted share before deferring the residual to the next tick.
     changed=move(j,-dx*r,-dy*r)||changed;
    }
    changed=mi||mj||changed;
   }
   if(!changed)break;
  }
 }
 project(dt=DT){
  this.build();
  const end=this.neighbours();
  const {b,F,live,radius,weight,pairs,px,py,houses}=this;
  const {x,y,vx,vy}=b;
  const load=b.pressure?.next,flow=b.friendlyFlow;
  px.set(x);py.set(y);
  // Alternating Gauss-Seidel sweeps limit file-order bias in a packed line.
  for(let pass=0;pass<3;pass++){
   let moved=false;
   for(let q=0;q<end;q+=2){
    const k=pass===1?end-q-2:q;
    const i=pairs[k],j=pairs[k+1];
    let gap=radius[i]+radius[j];
    let dx=x[i]-x[j],dy=y[i]-y[j];
    const d2=dx*dx+dy*dy;
    // A mounted pair needs more clearance nose-to-tail than abreast.
    if(radius[i]>1&&radius[j]>1&&d2>1e-8){
     const a=dx*this.axisX[i]+dy*this.axisY[i],c=dx*this.axisX[j]+dy*this.axisY[j];
     // Round the shoulders in plan view. A side-by-side pair needs
     // less room than two full lengths, including in a crossing turn.
     gap=1.68+.385*(a*a+c*c)/d2;
    }
    if(d2>=gap*gap)continue;
    let d=Math.sqrt(d2);
    if(d<1e-5){
     const a=i*2.39996+j*1.61803;
     dx=Math.cos(a)*1e-5;dy=Math.sin(a)*1e-5;d=1e-5;
    }
    moved=true;
    // V6: measure actual first-sweep body compression. Only pedestrian
    // contacts; a horse impact is a distinct physical process.
    // Sum across motion substeps, not the three solver correction passes.
    if(load&&pass===0&&i<b.count&&j<b.count&&!b.group[i].t.horse&&!b.group[j].t.horse){
     const compression=Math.min(.30,gap-d);
     load[i]+=compression;load[j]+=compression;
     if(flow&&b.group[i]!==b.group[j]&&b.group[i].u.side===b.group[j].u.side){
      flow.crossCompression+=compression;flow.crossContacts++;
     }
     const balance=b.balance;
     if(balance){
      const nx=dx/d*compression,ny=dy/d*compression;
      balance.x[i]+=nx;balance.y[i]+=ny;
      balance.x[j]-=nx;balance.y[j]-=ny;
     }
    }
    const displacement=Math.min(.30,gap-d)/(d*(weight[i]+weight[j]));
    const l=weight[i]*displacement,r=weight[j]*displacement;
    x[i]+=dx*l;y[i]+=dy*l;
    x[j]-=dx*r;y[j]-=dy*r;
   }
   if(!moved)break;
  }
  let nearWall=false,small=true;
  for(let q=0;q<this.n;q++){
   const i=live[q];
   let dx=x[i]-px[i],dy=y[i]-py[i];
   const d2=dx*dx+dy*dy;
   if(d2>1e-9){
    const d=Math.sqrt(d2);
    // A solver correction is not momentum. Limit its travel and cancel
    // only incoming normal velocity, retaining tangential motion.
    const limit=Math.min(.86,.31+Math.max(0,-(vx[i]*dx+vy[i]*dy)/d)*dt);
    if(d>limit){
     x[i]=px[i]+dx*limit/d;
     y[i]=py[i]+dy*limit/d;
    }
    const inward=-(vx[i]*dx+vy[i]*dy);
    if(inward>0){
     const share=b.impact[i]>0?.36:1;
     const damping=share*Math.min(inward/d2,.85/dt);
     vx[i]+=dx*damping;vy[i]+=dy*damping;
    }
   }
   const r=radius[i];
   if(x[i]<r){x[i]=r;vx[i]=Math.max(vx[i],0)}
   else if(x[i]>F.W-r){x[i]=F.W-r;vx[i]=Math.min(vx[i],0)}
   if(y[i]<r){y[i]=r;vy[i]=Math.max(vy[i],0)}
   else if(y[i]>F.H-r){y[i]=F.H-r;vy[i]=Math.min(vy[i],0)}
   if(houses&&houses[this.cell(b.oldX[i],b.oldY[i])]){
    this.slide(i);
    if(this.physics?.coupled&&i<b.count&&(!b.group[i].t.horse||this.physics.passage&&radius[i]>1&&b.group[i].passage))nearWall=true;
   }
   if(small&&houses){
    const mx=x[i]-px[i],my=y[i]-py[i];
    if(mx*mx+my*my>.21*.21)small=false;
   }
  }
  if(nearWall){
   // The first sweep included all pairs within radii + .36 m.
   // Two .21 m corrections leave unseen pairs at least radii - .06
   // apart. Wall reconciliation starts below radii - .08, or at
   // most 1.593 m for two mounted bodies (both radii > 1).
   // Any possible contact takes the original ordered solver.
   if(small&&!this.residualCandidate(end)){
    this.physics.stats.coupledPasses++;
    this.physics.stats.clearSweeps=(this.physics.stats.clearSweeps??0)+1;
   }else this.reconcileWalls(dt);
  }
 }
 residualCandidate(end){
  const {b:{x,y,count},radius,pairs}=this;
  for(let k=0;k<end;k+=2){
   const i=pairs[k],j=pairs[k+1];
   if(i>=count||j>=count)continue;
   const dx=x[i]-x[j],dy=y[i]-y[j],gap=radius[i]>1&&radius[j]>1?1.594:radius[i]+radius[j]-.08;
   if(dx*dx+dy*dy<=gap*gap+1e-9)return true;
  }
  return false;
 }
}
