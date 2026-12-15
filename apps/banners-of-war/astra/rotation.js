// VI.5: local fatigue-driven relief. A pair exchanges roles by walking,
// not by swapping actor IDs, coordinates, velocities or attack state.
import {clamp,DT} from './state.js';
export function createRotation(b){
 return {partner:new Int32Array(b.count).fill(-1),role:new Int8Array(b.count),age:new Float32Array(b.count),
  cooldown:new Float32Array(b.count),candidate:new Int32Array(b.count).fill(-1),score:new Float32Array(b.count),
  starts:0,completed:0,cancelled:0,expired:0,activeTicks:0,relievedTicks:0,restedTicks:0,fatigueGap:0};
}
export function beginRotation(b){
 const r=b.rotation;r.candidate.fill(-1);r.score.fill(Infinity);
 for(let i=0;i<b.count;i++)r.cooldown[i]=Math.max(0,r.cooldown[i]-DT);
}
function eligible(b,i){
 const g=b.group[i],u=g.u,r=b.rotation;
 return b.hp[i]>0&&!g.t.horse&&!g.t.range&&!u.rout&&!u.escaped&&!u.pendingArrival&&
  !g.intent?.withdraw&&!g.intent?.hold&&u.order?.kind!=='brace'&&u.cohesion>30&&
  b.panic[i]<=0&&!b.braced[i]&&b.shock[i]<=0&&r.partner[i]<0&&r.cooldown[i]<=0;
}
export function reliefScore(fatigue,other,forward,lateral,gap){
 if(fatigue<12||fatigue-other<9||forward>-.6*gap||forward< -2.5*gap||
    Math.abs(lateral)<.35*gap||Math.abs(lateral)>1.8*gap)return Infinity;
 return - (fatigue-other)*.08+Math.abs(forward+gap)*.8+Math.abs(lateral-gap)*.1;
}
// Called only for an existing spatial neighbour. Candidate selection
// reads the same previous positions; pair commitment happens later.
export function considerRelief(b,i,j,dx,dy){
 const r=b.rotation,g=b.group[i];
 if(!eligible(b,i)||!eligible(b,j)||b.group[j]!==g)return;
 const forward=dx*g.ca+dy*g.sa,lateral=-dx*g.sa+dy*g.ca;
 const score=reliefScore(b.physiology.fatigue[i],b.physiology.fatigue[j],forward,Math.abs(lateral),g.F.forms[g.u.form].gap);
 if(score<r.score[i]||(score===r.score[i]&&j<r.candidate[i])){
  r.candidate[i]=j;r.score[i]=score;
 }
}
function endPair(b,i,j,completed,expired=false){
 const r=b.rotation;
 for(const k of [i,j]){r.partner[k]=-1;r.role[k]=0;r.age[k]=0;r.cooldown[k]=completed?8:4}
 if(completed)r.completed++;else{r.cancelled++;if(expired)r.expired++}
}
export function updateRotation(b,grid){
 const r=b.rotation;
 for(let i=0;i<b.count;i++){
  const j=r.partner[i];if(j<0||r.role[i]!==-1)continue;
  const g=b.group[i],u=g.u;
  r.age[i]+=DT;r.age[j]=r.age[i];
  if(!b.hp[i]||!b.hp[j]||u.rout||u.escaped||g.intent.withdraw||g.intent.hold||b.panic[i]>0||b.panic[j]>0){
   endPair(b,i,j,false);continue;
  }
  const df=(b.x[j]-b.x[i])*g.ca+(b.y[j]-b.y[i])*g.sa;
  // Actual passage, not desired slot exchange. The fresh partner must
  // have reached the enemy contact band and the relieved man is behind.
  const target=b.target[j],near=target>=0&&Math.hypot(b.x[j]-b.x[target],b.y[j]-b.y[target])<=g.reach+grid.radius[target]+.45;
  if(df>g.F.forms[u.form].gap*.65&&near){endPair(b,i,j,true);continue}
  if(r.age[i]>4){endPair(b,i,j,false,true);continue}
 }
 // Commit disjoint local pairs; prefer the larger fatigue gap when two
 // front actors request the same reserve. Stable tie-break by actor ID.
 const requests=[];
 for(let i=0;i<b.count;i++){
  const j=r.candidate[i],v=b.target[i];
  if(j<0||v<0||!eligible(b,i)||!eligible(b,j))continue;
  const g=b.group[i],reach=g.reach+grid.radius[v];
  if(Math.hypot(b.x[i]-b.x[v],b.y[i]-b.y[v])>reach+.4)continue;
  const w=b.target[j];
  if(w>=0&&Math.hypot(b.x[j]-b.x[w],b.y[j]-b.y[w])<=g.reach+grid.radius[w]+.25)continue;
  requests.push([i,j,b.physiology.fatigue[i]-b.physiology.fatigue[j]]);
 }
 requests.sort((a,b)=>b[2]-a[2]||a[0]-b[0]);
 for(const [i,j,gap] of requests){
  if(!eligible(b,i)||!eligible(b,j))continue;
  r.partner[i]=j;r.partner[j]=i;r.role[i]=-1;r.role[j]=1;
  r.starts++;r.fatigueGap+=gap;
 }
}
// Tangential movement into the neighbour's lane, followed by depth
// exchange. All movement uses the original collision solver.
export function reliefVelocity(b,i){
 const r=b.rotation,j=r.partner[i],g=b.group[i],role=r.role[i];
 if(j<0||!role)return null;
 const gap=g.F.forms[g.u.form].gap;
 const lateral=(b.x[j]-b.x[i])*-g.sa+(b.y[j]-b.y[i])*g.ca;
 // Move along the current lane rather than cross the partner head-on.
 // A small lateral step for the tired soldier opens the lane in front.
 const side=role<0?Math.sign(lateral||1):0;
 const v=g.t.speed;
 const forward=role<0?-v*.72:v*.68;
 const across=role<0?side*v*.48:clamp(lateral*.16,-v*.2,v*.2);
 return {x:forward*g.ca-across*g.sa,y:forward*g.sa+across*g.ca};
}
export function saveRotation(b){
 const r=b.rotation;if(!r)return null;
 const rows=[];
 for(let i=0;i<b.count;i++)if(r.partner[i]>=0||r.cooldown[i]>0)rows.push([i,r.partner[i],r.role[i],r.age[i],r.cooldown[i]]);
 return rows.length?{version:1,count:b.count,rows}:null;
}
export function restoreRotation(b,record){
 if(!record)return false;
 const r=b.rotation;
 if(record.version!==1||record.count!==b.count||!Array.isArray(record.rows))throw Error('Invalid rotation checkpoint');
 const seen=new Set();
 for(const [i,j,role,age,cool] of record.rows){
  if(!Number.isInteger(i)||i<0||i>=b.count||seen.has(i)||!Number.isInteger(j)||j< -1||j>=b.count||j===i||
   (j<0?role!==0:Math.abs(role)!==1)||!Number.isFinite(age)||age<0||age>4.1||!Number.isFinite(cool)||cool<0||cool>8)throw Error('Invalid rotation record');
  seen.add(i);r.partner[i]=j;r.role[i]=role;r.age[i]=age;r.cooldown[i]=cool;
 }
 for(const i of seen){
  const j=r.partner[i];
  if(j>=0&&(r.partner[j]!==i||r.role[j]!==-r.role[i]||b.group[i]!==b.group[j]))throw Error('Invalid rotation pair');
 }
 return true;
}
export function rotationSummary(b){
 const {partner,role,age,cooldown,candidate,score,...stats}=b.rotation;
 return {...stats,pending:role.reduce((n,x)=>n+(x===-1?1:0),0),scratchBytes:b.count*21};
}
