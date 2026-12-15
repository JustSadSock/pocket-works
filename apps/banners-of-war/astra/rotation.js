// VI.5: local fatigue-driven relief. A pair exchanges roles by walking,
// not by swapping actor IDs, coordinates, velocities or attack state.
import {clamp,DT} from './state.js';
export function createRotation(b,handoff=false,corridor=false,ready=false,reserve=false){
 return {handoff,corridor,ready,reserve,rest:reserve?new Float32Array(b.count):null,restX:reserve?new Float32Array(b.count):null,restY:reserve?new Float32Array(b.count):null,reserveEntries:0,reserveTicks:0,reserveRecoveredTicks:0,reserveFatigueRecovered:0,reserveInterruptions:0,immediateHandoffs:0,nearReserveRequests:0,yieldX:corridor?new Float32Array(b.count):null,yieldY:corridor?new Float32Array(b.count):null,yieldWeight:corridor?new Float32Array(b.count):null,yieldTicks:0,yieldSamples:0,deadCancels:0,panicCancels:0,orderCancels:0,approachTimeouts:0,withdrawTimeouts:0,phase:new Uint8Array(b.count),axis:new Float32Array(b.count),lane:new Float32Array(b.count),handoffs:0,coveredTicks:0,partner:new Int32Array(b.count).fill(-1),role:new Int8Array(b.count),age:new Float32Array(b.count),
  cooldown:new Float32Array(b.count),candidate:new Int32Array(b.count).fill(-1),score:new Float32Array(b.count),
  starts:0,completed:0,cancelled:0,expired:0,activeTicks:0,relievedTicks:0,restedTicks:0,fatigueGap:0};
}
export function beginRotation(b){
 const r=b.rotation;r.candidate.fill(-1);r.score.fill(Infinity);
 if(r.corridor){r.yieldX.fill(0);r.yieldY.fill(0);r.yieldWeight.fill(0)}
 for(let i=0;i<b.count;i++){
  r.cooldown[i]=Math.max(0,r.cooldown[i]-DT);
  if(!r.reserve||r.rest[i]<=0)continue;
  const g=b.group[i],u=g.u;
  if(!b.hp[i]||u.escaped||u.rout||u.pendingArrival||b.panic[i]>0||g.intent?.withdraw||g.intent?.hold||u.order.kind==='brace'){
   r.rest[i]=0;r.reserveInterruptions++;
  }else r.rest[i]=Math.max(0,r.rest[i]-DT);
 }
}
function eligible(b,i){
 const g=b.group[i],u=g.u,r=b.rotation;
 return b.hp[i]>0&&!g.t.horse&&!g.t.range&&!u.rout&&!u.escaped&&!u.pendingArrival&&
  !g.intent?.withdraw&&!g.intent?.hold&&u.order?.kind!=='brace'&&u.cohesion>30&&
  b.panic[i]<=0&&!b.braced[i]&&b.shock[i]<=0&&r.partner[i]<0&&r.cooldown[i]<=0&&!(r.rest?.[i]>0);
}
export function reliefScore(fatigue,other,forward,lateral,gap){
 if(fatigue<12||fatigue-other<9||forward>-.6*gap||forward< -2.5*gap||
    Math.abs(lateral)<.35*gap||Math.abs(lateral)>1.8*gap)return Infinity;
 return - (fatigue-other)*.08+Math.abs(forward+gap)*.8+Math.abs(lateral-gap)*.1;
}
// VI.8: a nearby fresh fighter already covering the frontage can
// relieve the exhausted actor immediately. A deeper reserve remains
// possible but is less attractive than a short, covered exchange.
export function readyReliefScore(fatigue,other,forward,lateral,gap){
 if(fatigue<12||fatigue-other<9||forward> .15*gap||forward< -2.5*gap||
    Math.abs(lateral)<.55*gap||Math.abs(lateral)>1.8*gap)return Infinity;
 return -(fatigue-other)*.045+Math.abs(forward+.1*gap)*2.2+Math.abs(lateral-gap)*.3;
}
// Called only for an existing spatial neighbour. Candidate selection
// reads the same previous positions; pair commitment happens later.
export function considerRelief(b,i,j,dx,dy){
 const r=b.rotation,g=b.group[i];
 if(!eligible(b,i)||!eligible(b,j)||b.group[j]!==g)return;
 const forward=dx*g.ca+dy*g.sa,lateral=-dx*g.sa+dy*g.ca;
 const score=(r.ready?readyReliefScore:reliefScore)(b.physiology.fatigue[i],b.physiology.fatigue[j],forward,Math.abs(lateral),g.F.forms[g.u.form].gap);
 if(score<r.score[i]||(score===r.score[i]&&j<r.candidate[i])){
  r.candidate[i]=j;r.score[i]=score;
 }
}
function endPair(b,i,j,completed,expired=false){
 const r=b.rotation;
 if(completed&&r.reserve){
  // Preserve the actual completed exchange; only the old front
  // receives a brief opportunity to move deeper and recover.
  const a=r.axis[i];
  r.rest[i]=8;
  r.restX[i]=b.x[i]-Math.cos(a)*2.4;
  r.restY[i]=b.y[i]-Math.sin(a)*2.4;
  r.reserveEntries++;
 }
 for(const k of [i,j]){r.partner[k]=-1;r.role[k]=0;r.age[k]=0;r.phase[k]=0;r.axis[k]=0;r.lane[k]=0;r.cooldown[k]=completed?8:4}
 if(completed)r.completed++;else{r.cancelled++;if(expired)r.expired++}
}
export function updateRotation(b,grid){
 const r=b.rotation;
 for(let i=0;i<b.count;i++){
  const j=r.partner[i];if(j<0||r.role[i]!==-1)continue;
  const g=b.group[i],u=g.u;
  r.age[i]+=DT;r.age[j]=r.age[i];
  if(!b.hp[i]||!b.hp[j]||u.rout||u.escaped||g.intent.withdraw||g.intent.hold||b.panic[i]>0||b.panic[j]>0){
   if(!b.hp[i]||!b.hp[j])r.deadCancels++;
   else if(b.panic[i]>0||b.panic[j]>0)r.panicCancels++;
   else r.orderCancels++;
   endPair(b,i,j,false);continue;
  }
  const ca=r.handoff?Math.cos(r.axis[i]):g.ca,sa=r.handoff?Math.sin(r.axis[i]):g.sa;
  const df=(b.x[j]-b.x[i])*ca+(b.y[j]-b.y[i])*sa;
  // Actual passage, not desired slot exchange. The fresh partner must
  // have reached the enemy contact band and the relieved man is behind.
  const target=b.target[j],near=target>=0&&Math.hypot(b.x[j]-b.x[target],b.y[j]-b.y[target])<=g.reach+grid.radius[target]+.45;
  const gap=g.F.forms[u.form].gap;
  if(r.handoff&&r.phase[i]===1&&near&&df>-.35*gap){
   r.phase[i]=r.phase[j]=2;r.handoffs++;
   if(r.corridor)r.age[i]=r.age[j]=0;
  }
  if(df>gap*.65&&near&&(!r.handoff||r.phase[i]===2)){endPair(b,i,j,true);continue}
  if(r.age[i]>(r.handoff?6:4)){if(r.phase[i]===2)r.withdrawTimeouts++;else r.approachTimeouts++;endPair(b,i,j,false,true);continue}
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
  const near=w>=0&&Math.hypot(b.x[j]-b.x[w],b.y[j]-b.y[w])<=g.reach+grid.radius[w]+.45;
  if(!r.ready&&w>=0&&Math.hypot(b.x[j]-b.x[w],b.y[j]-b.y[w])<=g.reach+grid.radius[w]+.25)continue;
  if(r.ready){
   const gap=g.F.forms[g.u.form].gap;
   const df=(b.x[j]-b.x[i])*g.ca+(b.y[j]-b.y[i])*g.sa;
   // Same-rank or near-rank substitution must already cover contact.
   if(df>-.4*gap&&!near)continue;
   if(near)r.nearReserveRequests++;
  }
  requests.push([i,j,b.physiology.fatigue[i]-b.physiology.fatigue[j]]);
 }
 requests.sort((a,b)=>b[2]-a[2]||a[0]-b[0]);
 for(const [i,j,gap] of requests){
  if(!eligible(b,i)||!eligible(b,j))continue;
  if(r.handoff){
   const g=b.group[i];
   // Do not ask an entire packed front to open at once.
   let active=0;
   for(let k=g.start;k<g.end;k++)if(r.role[k]===-1)active++;
   if(active>=Math.max(1,Math.ceil(g.u.n*.045)))continue;
   const v=b.target[i],dx=b.x[v]-b.x[i],dy=b.y[v]-b.y[i];
   const a=Math.atan2(dy,dx),ca=Math.cos(a),sa=Math.sin(a);
   // Reject an exchange if the actual enemy bearing does not align
   // with the formation. Avoid turning a lateral clash into a swap.
   if(ca*g.ca+sa*g.sa<.75)continue;
   const f=(b.x[j]-b.x[i])*ca+(b.y[j]-b.y[i])*sa;
   const l=(b.x[j]-b.x[i])*-sa+(b.y[j]-b.y[i])*ca;
   const spacing=g.F.forms[g.u.form].gap,w=b.target[j];
   const near=w>=0&&Math.hypot(b.x[j]-b.x[w],b.y[j]-b.y[w])<=g.reach+grid.radius[w]+.45;
   if(Math.abs(l)<.55||f>(r.ready&&near?.15:-.4)*spacing)continue;
   r.axis[i]=r.axis[j]=a;
   r.lane[i]=-b.x[i]*sa+b.y[i]*ca;r.lane[j]=-b.x[j]*sa+b.y[j]*ca;
   if(r.ready&&near&&f>-.35*spacing){
    r.phase[i]=r.phase[j]=2;r.handoffs++;r.immediateHandoffs++;
   }else r.phase[i]=r.phase[j]=1;
  }
  r.partner[i]=j;r.partner[j]=i;r.role[i]=-1;r.role[j]=1;
  r.starts++;r.fatigueGap+=gap;
 }
 if(r.corridor)openCorridors(b,grid);
}
// Bounded local yielding based on physical position relative to
// the withdrawing soldier. No remote formation-wide displacement.
export function corridorYield(forward,lateral,pace){
 if(forward>-.18||forward< -3.6||Math.abs(lateral)>1.18)return null;
 const weight=(1-Math.abs(lateral)/1.18)*clamp((3.6+forward)/2.4,0,1);
 if(weight<=.01)return null;
 return {forward:-pace*.28*weight,across:(lateral>=0?1:-1)*pace*.8*weight,weight};
}
function openCorridors(b,grid){
 const r=b.rotation;
 for(let i=0;i<b.count;i++){
  if(r.role[i]!==-1||r.phase[i]!==2||!b.hp[i])continue;
  const g=b.group[i],ca=Math.cos(r.axis[i]),sa=Math.sin(r.axis[i]),cell=grid.cell(b.x[i],b.y[i]);
  for(let m=0;m<9;m++)for(let j=grid.head[cell+grid.offsets[m]];j!==-1;j=grid.next[j]){
   if(j>=b.count||j===i||b.group[j]!==g||!b.hp[j]||r.role[j]||b.panic[j]>0||b.braced[j]||b.lock[j])continue;
   const v=b.target[j];
   if(v>=0&&Math.hypot(b.x[v]-b.x[j],b.y[v]-b.y[j])<=g.reach+grid.radius[v]+.15)continue;
   const dx=b.x[j]-b.x[i],dy=b.y[j]-b.y[i];
   const q=corridorYield(dx*ca+dy*sa,-dx*sa+dy*ca,g.t.speed);
   if(!q||q.weight<=r.yieldWeight[j])continue;
   r.yieldWeight[j]=q.weight;r.yieldX[j]=q.forward*ca-q.across*sa;r.yieldY[j]=q.forward*sa+q.across*ca;r.yieldSamples++;
  }
 }
}
// Tangential movement into the neighbour's lane, followed by depth
// exchange. All movement uses the original collision solver.
export function reliefVelocity(b,i){
 const r=b.rotation,j=r.partner[i],g=b.group[i],role=r.role[i];
 if(j<0||!role)return null;
 if(r.handoff){
  const ca=Math.cos(r.axis[i]),sa=Math.sin(r.axis[i]),v=g.t.speed;
  const lane=-b.x[i]*sa+b.y[i]*ca;
  const across=clamp((r.lane[i]-lane)*1.1,-v*.42,v*.42);
  if(r.phase[i]===1&&role<0){r.coveredTicks++;return null}
  if(r.phase[i]===2&&role>0)return null;
  // Advance/withdraw in separate fixed local lanes. In stage 1 the
  // old front continues covering the approaching reserve; stage 2
  // lets the reserve use its native combat steering.
  const forward=role<0?-v*.95:v*.9;
  return {x:forward*ca-across*sa,y:forward*sa+across*ca};
 }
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
// No fatigue bonus: the existing physiology decides whether real
// recovery occurs. Native combat remains available if contacted.
export function reserveVelocity(b,i){
 const r=b.rotation;
 if(!r?.reserve||r.rest[i]<=0)return null;
 const dx=r.restX[i]-b.x[i],dy=r.restY[i]-b.y[i],d=Math.hypot(dx,dy);
 if(d<.3)return {x:0,y:0};
 const v=Math.min(b.group[i].t.speed*.72,d*1.4);
 return {x:dx/d*v,y:dy/d*v};
}
export function saveReserve(b){
 const r=b.rotation;if(!r?.reserve)return null;
 const rows=[];
 for(let i=0;i<b.count;i++)if(r.rest[i]>0&&b.hp[i])rows.push([i,r.rest[i],r.restX[i],r.restY[i]]);
 return rows.length?{version:1,count:b.count,rows}:null;
}
export function restoreReserve(b,record){
 if(!record)return false;
 const r=b.rotation;
 if(!r?.reserve||record.version!==1||record.count!==b.count||!Array.isArray(record.rows))throw Error('Invalid reserve checkpoint');
 const seen=new Set();
 for(const row of record.rows){
  if(!Array.isArray(row)||row.length!==4)throw Error('Invalid reserve row');
  const [i,time,x,y]=row;
  if(!Number.isInteger(i)||i<0||i>=b.count||seen.has(i)||!Number.isFinite(time)||time<=0||time>8||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>1e5||Math.abs(y)>1e5||r.partner[i]>=0)throw Error('Invalid reserve record');
  seen.add(i);
 }
 r.rest.fill(0);r.restX.fill(0);r.restY.fill(0);
 for(const [i,time,x,y] of record.rows){r.rest[i]=time;r.restX[i]=x;r.restY[i]=y}
 return true;
}
export function saveRotation(b){
 const r=b.rotation;if(!r)return null;
 const rows=[];
 for(let i=0;i<b.count;i++)if(r.partner[i]>=0||r.cooldown[i]>0){
  const row=[i,r.partner[i],r.role[i],r.age[i],r.cooldown[i]];
  if(r.handoff)row.push(r.phase[i],r.axis[i],r.lane[i]);
  rows.push(row);
 }
 return rows.length?{version:r.handoff?2:1,count:b.count,rows}:null;
}
export function restoreRotation(b,record){
 if(!record)return false;
 const r=b.rotation;
 if(![1,2].includes(record.version)||record.count!==b.count||!Array.isArray(record.rows))throw Error('Invalid rotation checkpoint');
 const rows=new Map();
 for(const row of record.rows){
  if(!Array.isArray(row)||row.length!==(record.version===2?8:5))throw Error('Invalid rotation record length');
  const [i,j,role,age,cool,phase=0,axis=0,lane=0]=row;
  if(!Number.isInteger(i)||i<0||i>=b.count||rows.has(i)||!Number.isInteger(j)||j< -1||j>=b.count||j===i||
   (j<0?role!==0:Math.abs(role)!==1)||!Number.isFinite(age)||age<0||age>(record.version===2?6.1:4.1)||!Number.isFinite(cool)||cool<0||cool>8||
   (record.version===2&&((j<0?phase!==0:phase!==1&&phase!==2)||!Number.isFinite(axis)||Math.abs(axis)>Math.PI+.001||!Number.isFinite(lane)||Math.abs(lane)>1e5)))throw Error('Invalid rotation record');
  rows.set(i,row);
 }
 for(const [i,row] of rows){
  const j=row[1];if(j<0)continue;
  const other=rows.get(j);
  if(!other||other[1]!==i||other[2]!==-row[2]||other[3]!==row[3]||b.group[i]!==b.group[j]||
   record.version===2&&(other[5]!==row[5]||other[6]!==row[6]))throw Error('Invalid rotation pair');
 }
 // Validate against the incoming record, never stale live arrays.
 r.partner.fill(-1);r.role.fill(0);r.age.fill(0);r.cooldown.fill(0);r.phase.fill(0);r.axis.fill(0);r.lane.fill(0);
 for(const [i,j,role,age,cool,phase=0,axis=0,lane=0] of rows.values()){
  // Old in-progress exchanges lack stable lanes. Resume from the
  // existing physical state in the new mode, never fabricate a swap.
  if(r.handoff&&record.version===1&&j>=0){r.cooldown[i]=4;continue}
  if(!r.handoff&&record.version===2&&j>=0){r.cooldown[i]=4;continue}
  r.partner[i]=j;r.role[i]=role;r.age[i]=age;r.cooldown[i]=cool;
  r.phase[i]=phase;r.axis[i]=axis;r.lane[i]=lane;
 }
 return true;
}
export function rotationSummary(b){
 const {partner,role,age,cooldown,candidate,score,phase,axis,lane,yieldX,yieldY,yieldWeight,rest,restX,restY,...stats}=b.rotation;
 return {...stats,pending:role.reduce((n,x)=>n+(x===-1?1:0),0),reservePending:rest?rest.reduce((n,x)=>n+(x>0?1:0),0):0,scratchBytes:b.count*(b.rotation.reserve?54:b.rotation.corridor?42:30)};
}
