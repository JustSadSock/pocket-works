import {clamp,DT} from './state.js';

// Local sensing reads the same pre-integration positions for both sides.
// The formation heading, not the left or right side of the map, defines front.
export function sense(b,grid,i){
 const g=b.group[i],u=g.u,cell=grid.cell(b.x[i],b.y[i]);
 // A formation marching alone still integrates every body, including
 // terrain and separation. Only the unnecessary tactical query is culled.
 let isolated=true;
 for(let k=0;k<9;k++){
  const c=cell+grid.offsets[k];
  if(grid.head[c]!==-1&&grid.occupant[c]!==g.start+1){isolated=false;break}
 }
 if(isolated){
  b.target[i]=-1;b.avoidX[i]=b.avoidY[i]=0;
  b.nerve[i]=clamp(b.nerve[i]+DT*((u.morale-b.nerve[i])*.22),0,100);
  return;
 }
 const ca=Math.cos(b.a[i]),sa=Math.sin(b.a[i]);
 let friends=0,foes=0,fear=0,target=-1,best=24,ax=0,ay=0;
 for(let m=0;m<9;m++)for(let j=grid.head[cell+grid.offsets[m]];j!==-1;j=grid.next[j]){
  if(i===j||!b.hp[j])continue;
  const dx=b.x[j]-b.x[i],dy=b.y[j]-b.y[i],dd=dx*dx+dy*dy;
  if(dd>23.04)continue;
  const h=b.group[j];
  if(h.u.side===u.side){
   if(dd<10){friends++;if(b.panic[j]>0||h.u.rout)fear++}
   // Small anticipatory veer between converging streams of friendly troops.
   if(h!==g&&dd<12){
    const px=dx+(b.vx[j]-b.vx[i])*.45,py=dy+(b.vy[j]-b.vy[i])*.45;
    if(px*px+py*py<(g.r+h.r+.22)**2){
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
 b.target[i]=target;b.avoidX[i]=ax;b.avoidY[i]=ay;
 b.support[i]=friends;
 const pressure=Math.max(0,foes-friends*.65);
 b.nerve[i]=clamp(b.nerve[i]+DT*((u.morale-b.nerve[i])*.22-pressure*2.3-fear*1.35),0,100);
 if(!u.rout&&b.nerve[i]<17&&foes)b.panic[i]=Math.max(b.panic[i],2.6);
}
function action(b,i,k,ticks){
 b.act[i]=k;b.lock[i]=ticks;b.age[i]=0;
}
function injure(b,i,amount,kind){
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
 const error=(.58+d*.021)*(1+g.u.fatigue*.006+Math.min(1,Math.hypot(b.vx[i],b.vy[i])*.4))/g.t.skill;
 const x1=b.x[j]+b.vx[j]*flight*.69+(w.rand()+w.rand()-1)*error;
 const y1=b.y[j]+b.vy[j]*flight*.69+(w.rand()+w.rand()-1)*error;
 const q={id:g.u.id,t:s.time,until:s.time+flight,x0,y0,x1,y1,bolt};
 w.trace.shots.push(q);w.air.push(q);b.ammo[i]--;
 b.cool[i]=g.t.reload*(.89+w.rand()*.22);
}
export function landShots(w){
 const {grid,b,air,s}=w;
 let n=0;
 for(const q of air){
  if(q.until>s.time){air[n++]=q;continue}
  if(q.x1<0||q.y1<0||q.x1>w.F.W||q.y1>w.F.H)continue;
  const cell=grid.cell(q.x1,q.y1);
  let best=Infinity,j=-1;
  for(let m=0;m<9;m++)for(let k=grid.head[cell+grid.offsets[m]];k!==-1;k=grid.next[k]){
   const d=(b.x[k]-q.x1)**2+(b.y[k]-q.y1)**2;
   if(d<best&&d<b.group[k].r**2){best=d;j=k}
  }
  if(j<0)continue;
  const g=b.group[j],cover=g.u.form==='shield'?.56:1;
  injure(b,j,(q.bolt?1.26:.94)*(.66+w.rand()*.69)*(1-g.t.armor*(q.bolt?.54:.95))*cover,'missiles');
 }
 air.length=n;
}
export function fight(w,i,j,d,front){
 const {b}=w,g=b.group[i],{t,u,intent}=g;
 if(b.lock[i]>0){
  b.age[i]++;
  const v=b.mark[i];
  if(b.act[i]===5&&b.age[i]===7&&j<0)release(w,i,v,g);
  if(b.act[i]===2&&b.age[i]===3&&b.hp[v]&&!b.group[v].u.escaped){
   const h=b.group[v],dx=b.x[v]-b.x[i],dy=b.y[v]-b.y[i],r=Math.sqrt(dx*dx+dy*dy);
   if(r<=g.reach+h.r+.26&&dx*Math.cos(b.a[i])+dy*Math.sin(b.a[i])>.15*r){
    const rear=dx*Math.cos(b.a[v])+dy*Math.sin(b.a[v])>.1*r;
    const wall=!rear&&h.u.form==='shield'&&b.support[v]>=2;
    const crowded=g.pole&&r<1.42;
    const chance=.60*t.skill/(.58+.4*h.t.skill)*(1-u.fatigue*.004)*(rear?1.34:wall?.65:1);
    if(w.rand()<chance){
     const harm=t.attack*(.32+w.rand()*.4)*(1-h.t.armor*.81)*(crowded?.45:1)*(rear?1.26:1);
     injure(b,v,harm,'melee');
    }else if(!b.lock[v]&&!b.braced[v]&&w.rand()<.42)action(b,v,9,4);
   }
  }
  if(--b.lock[i]===0)b.act[i]=0;
 }
 if(u.rout||b.panic[i]>0)return;
 if(j>=0){
  const h=b.group[j],reach=g.reach+h.r;
  if(d<=reach+.32)g.contacts++;
  // Only the first high-speed collision transfers momentum. A packed,
  // facing rank can arrest the rider, a loose body is displaced sideways.
  if(t.horse&&!h.t.horse&&front>.6&&d<g.r+h.r+.48&&b.impact[i]<=0){
   const speed=Math.hypot(b.vx[i],b.vy[i]);
   if(speed>3.35){
    const dx=(b.x[j]-b.x[i])/Math.max(.01,d),dy=(b.y[j]-b.y[i])/Math.max(.01,d);
    const facing=dx*Math.cos(b.a[j])+dy*Math.sin(b.a[j])<-.5;
    const set=facing&&h.pole&&b.braced[j];
    const resist=set?.92:clamp(.12+b.support[j]*.044+(facing?h.t.armor*.38:0),.12,.8);
    const impulse=speed*(1-resist);
    const side=dx*b.vy[i]-dy*b.vx[i]>0?1:-1;
    b.kx[j]+=(dx*.48+dy*side*.58)*impulse;b.ky[j]+=(dy*.48-dx*side*.58)*impulse;
    b.vx[i]*=1-resist;b.vy[i]*=1-resist;
    b.impact[i]=.45+resist*.85;
    injure(b,j,impulse*.17*(.65+w.rand()*.75),'charge');
    if(set)injure(b,i,speed*.135,'melee');
   }
  }
  if(d<=reach&&front>.48&&b.lock[i]===0&&b.cool[i]<=0){
   b.mark[i]=j;action(b,i,2,8);
   b.cool[i]=(1.24+w.rand()*1.22)*(1+u.fatigue*.004)/t.skill;
  }
 }else if(t.range&&!g.silent&&b.ammo[i]&&b.lock[i]===0&&b.cool[i]<=0&&!intent.withdraw){
  const v=aim(w,i,g);
  if(v>=0){b.mark[i]=v;action(b,i,5,10)}
  else b.cool[i]=.4+w.rand()*.5;
 }
}
