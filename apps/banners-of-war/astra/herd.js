// The mounted lifecycle mirrors the retinue trial, but loose animals occupy
// real collision slots and a dismounted soldier remains a normal combatant.
// Horse index = b.count + original seat. Occupancy can change across groups.
import {DT,TAU,clamp} from './state.js';

export const OCCUPIED=0,FLEEING=1,LOOSE=2,FALLEN=3,GONE=4;

function detach(b,i,h,dead){
 const k=h-b.count,s=b.seat[i];
 b.owner[k]=-1;b.mount[i]=0;
 b.duel[i]=b.quarry[i]=b.runout[i]=b.impact[i]=0;
 b.helm[s]=b.pass[s]=b.commitTurn[s]=b.climb[s]=0;b.claim[s]=-1;
 b.mode[k]=dead?FALLEN:FLEEING;b.escape[k]=0;
 b.timer[k]=dead?0:1.25+((k+1)*.75487766%1)*2.65;
 b.x[h]=b.oldX[h]=b.x[i];b.y[h]=b.oldY[h]=b.y[i];
 b.a[h]=b.a[i];b.vx[h]=b.vx[i];b.vy[h]=b.vy[i];b.stride[h]=dead?0:b.stride[i];
}

// Resolve the two bodies together after all strikes for this tick. A dead
// horse never removes an otherwise surviving soldier from the roster.
export function unseat(w){
 const {b,grid,stats}=w;
 for(let k=0;k<b.seats;k++){
  const h=b.count+k,i=b.owner[k],dmg=b.damage[h];
  if(dmg){b.hp[h]=Math.max(0,b.hp[h]-dmg);b.damage[h]=0}
  if(b.mode[k]===FALLEN||b.mode[k]===GONE)continue;
  if(!b.hp[h]){
   stats.horsesLost++;
   if(i<0){b.mode[k]=FALLEN;b.stride[h]=0;continue}
   detach(b,i,h,true);
   if(!b.hp[i])continue;
   stats.dismounts++;
   b.group[i].stress+=.86;
   b.nerve[i]=Math.max(0,b.nerve[i]-21);
   b.act[i]=3;b.age[i]=0;b.lock[i]=9;b.shock[i]=1.25;
   b.cool[i]=Math.max(1.15,b.cool[i]);
   b.vx[i]*=.21;b.vy[i]*=.21;b.ax[i]=b.ay[i]=0;
   grid.radius[i]=.47;grid.mobility[i]=1;
  }else if(i>=0&&!b.hp[i]){
   detach(b,i,h,false);stats.runaways++;
  }
 }
}

// Walk towards an available horse. Recheck locality, health and ownership
// every tick, including the instant a contested mount changes hands.
export function recover(w,i,free,flee,near){
 const {b,grid,stats}=w,s=b.seat[i];
 if(flee||near<2.9||b.shock[i]>0||free<0||b.mode[free-b.count]!==LOOSE||b.damage[free]>0){
  b.claim[s]=-1;b.climb[s]=0;return false;
 }
 if(b.claim[s]!==free){b.claim[s]=free;b.climb[s]=0}
 const dx=b.x[free]-b.x[i],dy=b.y[free]-b.y[i],d=Math.hypot(dx,dy);
 const k=free-b.count;
 const goal=d>1.75?Math.atan2(dy,dx):b.a[free];
 const delta=goal-b.a[i],turn=delta-TAU*Math.floor((delta+Math.PI)/TAU);
 b.a[i]+=clamp(turn,-.27,.27);
 const step=clamp((d-1.57)*3,0,1.78)*b.move[i]/Math.max(.01,d);
 b.ax[i]=dx*step-b.vx[i];b.ay[i]=dy*step-b.vy[i];
 if(d>1.79){b.climb[s]=0;return true}
 if(++b.climb[s]<9||Math.abs(turn)>.29)return true;
 // The pair converges at the saddle. Neither body can move an entire
 // horse length in one sample. The solver will project the wider body.
 b.x[i]+=dx*.53;b.y[i]+=dy*.53;
 b.ax[i]=-b.vx[i];b.ay[i]=-b.vy[i];
 b.owner[k]=i;b.mode[k]=OCCUPIED;b.mount[i]=free;
 b.climb[s]=0;b.claim[s]=-1;
 grid.radius[i]=1.04;grid.mobility[i]=.21;
 b.cool[i]=Math.max(b.cool[i],.5);stats.remounts++;
 return true;
}

export function looseMotion(w){
 const {b,F,s}=w;
 for(let k=0;k<b.seats;k++){
  const h=b.count+k,mode=b.mode[k];
  if(mode===OCCUPIED||mode===GONE)continue;
  if(mode===FALLEN){b.stride[h]=Math.min(1,b.stride[h]+DT/1.2);continue}
  if(b.x[h]<2||b.x[h]>F.W-2||b.y[h]<2||b.y[h]>F.H-2){b.mode[k]=GONE;continue}
  if(mode===LOOSE){
   // A quiet horse can be recovered. If it settles in a moving crowd,
   // take a few steps towards the less crowded shoulder. Give a nearby
   // handler time to approach. Sample the existing grid at 2 Hz.
   b.vx[h]=b.vy[h]=0;
   b.timer[k]-=DT;
   if(b.timer[k]>0||(b.tick+k)%5)continue;
   const {grid}=w,cell=grid.cell(b.x[h],b.y[h]);
   let pressure=0,awayX=0,awayY=0,handler=false;
   for(const offset of grid.offsets)for(let j=grid.head[cell+offset];j>=0;j=grid.next[j]){
    if(j>=b.count||!b.hp[j])continue;
    const x=b.x[j]-b.x[h],y=b.y[j]-b.y[h],dd=x*x+y*y;
    if(dd>18)continue;
    if(b.seat[j]>=0&&b.claim[b.seat[j]]===h)handler=true;
    if(dd<10)pressure++;
    const weight=(18-dd)/Math.max(1,dd);
    awayX-=x*weight;awayY-=y*weight;
   }
   if(handler||!pressure)continue;
   // Commit to the opening, even if the nearest neighbour changes.
   const angle=Math.atan2(awayY,awayX)-b.a[h];
   b.escape[k]=angle-TAU*Math.floor((angle+Math.PI)/TAU);
   b.mode[k]=FLEEING;b.timer[k]=1.3+.6*((k+1)*.618%1)+Math.abs(b.escape[k])*.76;
  }
  const speed=Math.hypot(b.vx[h],b.vy[h]);
  b.timer[k]-=DT;
  const aim=b.timer[k]>0?(Math.abs(b.escape[k])>.6?1.1:6.5)*F.sample(s.terrain,b.x[h],b.y[h]).move:0;
  const v=Math.max(0,speed+clamp(aim-speed,-.52,.39));
  if(!aim&&v<.08){b.mode[k]=LOOSE;b.timer[k]=1.1+(k*.381966%1)*1.4;b.vx[h]=b.vy[h]=0;continue}
  if(b.escape[k]){
   const yaw=clamp(b.escape[k],-.126,.126);
   b.a[h]+=yaw;b.escape[k]-=yaw;
  }else b.a[h]+=.058*Math.sin(k*4.27+b.timer[k]*1.26);
  b.vx[h]=v*Math.cos(b.a[h]);b.vy[h]=v*Math.sin(b.a[h]);
  b.x[h]+=b.vx[h]*DT;b.y[h]+=b.vy[h]*DT;
 }
}
