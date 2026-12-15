import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {E} from '../engine.js';
import {resolveAstra} from './resolve.js';
import {createTerrainPhysics} from './terrain-physics.js';
import {muster} from './state.js';
import {distanceRect} from '../croft-layout.js';

const house=(x,y,l,w,a=0)=>({x,y,l,w,a,c:Math.cos(a),s:Math.sin(a)});
function field(seed=0,mounted=false){
 const p=fixture(mounted?'archers':'redirect',seed),F=E.forState(p.before);
 const u=p.before.units.find(u=>u.side===0),v=p.before.units.find(u=>u.side===1);
 const homes=[house(497,448,8,7,.12),house(509,453,9,7,-.18),house(514,442,7,5,.28)];
 p.before.terrain.crofts={homes,plots:[]};
 Object.assign(u,{x:468,y:450,a:0,form:'column',cols:6,morale:100,cohesion:100,fatigue:0});
 Object.assign(v,{x:800,y:750,a:Math.PI});
 p.orders[u.id]={kind:'move',path:[{x:540,y:450}]};
 p.orders[v.id]={kind:'hold',path:[]};
 const b=muster(p.before,F),g=b.groups.find(g=>g.u.id===0);
 for(let i=g.start;i<g.end;i++)if(b.hp[i])for(const h of homes)
  assert.ok(distanceRect({x:b.x[i],y:b.y[i]},h)>=(mounted?1.04:.47));
 return {p,F,homes};
}
function walk(q,a,goal,r,steps=400){
 const start={...a};let stopped=0;
 for(let k=0;k<steps;k++){
  const dx=goal.x-a.x,dy=goal.y-a.y,d=Math.hypot(dx,dy);
  if(d<.35)return {a,steps:k,stopped,travel:Math.hypot(a.x-start.x,a.y-start.y)};
  const tx=dx/d*2,ty=dy/d*2,v=q.steer(a.x,a.y,tx,ty,r,2,r>1)??{x:tx,y:ty};
  const next={x:a.x+v.x*.1,y:a.y+v.y*.1};
  if(q.bodyBlocked(a,next,r)){stopped++;continue}
  a=next;
 }
 return {a,steps,stopped,travel:Math.hypot(a.x-start.x,a.y-start.y)};
}
test('VII2.4 staggered buildings local cluster traversal with deterministic graph reuse',()=>{
 const {p,F}=field(),a={x:488,y:450},goal={x:535,y:450};
 const q=createTerrainPhysics(p.before,F,'individualCluster'),v=walk(q,a,goal,.47,500);
 console.log(JSON.stringify({experiment:'VII24-walk',v,stats:q.stats}));
 assert.ok(v.a.x>530,'No complete cluster traversal');
 assert.ok(q.stats.clusterRoutes>0&&q.stats.clusterCacheHits>0);
 assert.ok(q.stats.clusterBuilds<q.stats.clusterQueries);
 const again=walk(createTerrainPhysics(p.before,F,'individualCluster'),a,goal,.47,500);
 assert.deepEqual(v,again);
});
test('VII2.4 narrow passage has separate infantry and cavalry clearance',()=>{
 const {p,F}=field();p.before.terrain.crofts.homes=[house(500,446.2,12,6),house(500,453.8,12,6)];
 const q=createTerrainPhysics(p.before,F,'individualCluster'),a={x:490,y:450},b={x:510,y:450};
 assert.equal(q.bodyBlocked(a,b,.47),false);
 assert.equal(q.bodyBlocked(a,b,1.04),true);
 const foot=walk(q,a,b,.47,150);
 assert.ok(foot.a.x>509);
 const horse=q.steer(491,450,6,0,1.04,6,true);
 assert.ok(horse&&Math.abs(horse.y)>.1,'Horse entered narrow passage');
});
test('VII2.4 blocked local goal never authorizes a wall crossing',()=>{
 const {p,F}=field();p.before.terrain.crofts.homes=[house(500,450,10,10),house(513,450,12,12),house(500,461,12,8)];
 const q=createTerrainPhysics(p.before,F,'individualCluster');
 let a={x:493,y:450};
 for(let k=0;k<80;k++){
  const v=q.steer(a.x,a.y,2,0,.47,2)??{x:2,y:0};
  const b={x:a.x+v.x*.1,y:a.y+v.y*.1};
  if(!q.bodyBlocked(a,b,.47))a=b;
  for(const h of p.before.terrain.crofts.homes)assert.ok(distanceRect(a,h)>=.47-1e-6);
 }
 assert.ok(q.stats.clusterQueries>0);
});
function run(p,mode){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:'defensivePanic',physiology:'reserveRelief',adaptiveTurn:true,exhaustion:true,regrouping:true,measureTicks:true,terrainPhysics:mode};
 return {result:resolveAstra(packet.before,packet.orders,packet.observer,profile),profile};
}
function metrics(q,homes,hasPassed=(x,y)=>x>520,id=0){
 const {actors,data}=q.result.trace,n=actors.length,stride=n*5;
 let inside=0,deep=0,peak=0,passed=0,maxStep=0,min=Infinity;
 for(let base=0;base<data.length;base+=stride){
  const buckets=new Map();let frame=0;
  for(let i=0;i<n;i++){
   const p=base+i*5;if(actors[i].id!==id||[6,11].includes(data[p+3]))continue;
   const x=data[p]/20,y=data[p+1]/20,d=Math.min(...homes.map(h=>distanceRect({x,y},h)));
   min=Math.min(min,d);if(d===0)inside++;
   if(base===data.length-stride&&hasPassed(x,y))passed++;
   if(base>0)maxStep=Math.max(maxStep,Math.hypot(x-data[p-stride]/20,y-data[p-stride+1]/20));
   const cx=Math.floor(x/2.5),cy=Math.floor(y/2.5);
   for(let a=-1;a<=1;a++)for(let z=-1;z<=1;z++)for(const j of buckets.get(cx+a+16384*(cy+z))??[]){
    const dd=(x-data[j]/20)**2+(y-data[j+1]/20)**2;if(dd<.16)deep++;if(dd<.705**2)frame++;
   }
   const key=cx+16384*cy;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);
  }
  peak=Math.max(peak,frame);
 }
 const u=q.result.state.units.find(u=>u.id===id);
 return {inside,deep,peak,passed,maxStep,min,x:u.x,y:u.y,a:u.a,remainingWaypoints:u.order.path.length,parked:u.order.astraPassageAnchor??null,n:u.n,physics:q.profile.physics,stats:q.profile.terrainPhysicsSummary};
}
for(const [seed,mounted] of [[0,false],[1,false],[0,true]])test('VII2.4 native clustered buildings '+seed+' '+mounted,()=>{
 const {p,homes}=field(seed,mounted),runs={};
 for(const mode of ['individualCoupled','individualCluster','individualPassage']){
  let packet=structuredClone(p),rounds=[];
  for(let k=0;k<2;k++){
   const q=run(packet,mode),m=metrics(q,homes);
   console.log(JSON.stringify({experiment:'VII24-native',seed,mounted,mode,round:k,...m}));
   rounds.push(m);
   if(mode==='individualPassage'){
    assert.equal(m.inside,0);assert.equal(m.deep,0);assert.ok(m.peak<m.n*.01);
    assert.ok(m.maxStep<1.6);assert.equal(m.n,p.before.units.find(u=>u.id===0).n);
    if(seed===0&&k===0){const again=run(packet,mode);assert.deepEqual(q.result.state,again.result.state);assert.deepEqual(q.result.trace,again.result.trace)}
   }
   packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
  }
  runs[mode]=rounds;
 }
 const a=runs.individualCoupled.at(-1),b=runs.individualPassage.at(-1);
 assert.ok(b.passed>=Math.ceil(b.n*.75),'Insufficient cluster passage');
 assert.ok(b.passed>=a.passed-2,'Throughput regression');
 if(mounted)assert.ok(b.passed>=runs.individualPassage[0].passed-2,'Mounted passage backslid after repeated waypoint');
 assert.ok(runs.individualPassage.some(m=>m.stats.clusterRoutes>0&&m.stats.passageTicks>0),'Passage router was not exercised');
});
test('VII2.4 single contour exact parity with qualified mode',()=>{
 const {p}=field(0);p.before.terrain.crofts.homes.splice(1);
 const a=run(p,'individualCoupled'),b=run(p,'individualPassage');
 assert.equal(b.profile.terrainPhysicsSummary.clusterQueries,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('VII2.5 fixed destination graph distances are reused without changing route',()=>{
 const {p,F}=field(),q=createTerrainPhysics(p.before,F,'individualPassage');
 const goal={x:535,y:450};
 const a=q.steer(488,450,2,0,.47,2,false,goal);
 assert.ok(a&&Math.hypot(a.x,a.y)>0);
 const b=q.steer(488,450,2,0,.47,2,false,goal);
 assert.deepEqual(a,b);
 assert.ok(q.stats.exitBuilds>0&&q.stats.exitCacheHits>0);
});


// VII.2.7 independent geometry qualification. Keep all original VII.2
// safety/throughput gates and vary both approach axis and house layout.
const variants=[
 {name:'westbound mirrored village',seed:0,mounted:false,angle:Math.PI,layout:0},
 {name:'northbound staggered village',seed:1,mounted:false,angle:-Math.PI/2,layout:1},
 {name:'southbound mounted village',seed:0,mounted:true,angle:Math.PI/2,layout:1},
 {name:'westbound mounted narrow street',seed:1,mounted:true,angle:Math.PI,layout:2},
];
for(const v of variants)test('VII2.7 independent '+v.name,()=>{
 const {p,F}=field(v.seed,v.mounted);
 const u=p.before.units.find(u=>u.id===0),c=Math.cos(v.angle),s=Math.sin(v.angle);
 const rot=(x,y)=>({x:504+(x-504)*c-(y-450)*s,y:450+(x-504)*s+(y-450)*c});
 const layout=v.layout===0?[[497,448,8,7,.12],[509,453,9,7,-.18],[514,442,7,5,.28]]:
 v.layout===1?[[496,446,8,6,.32],[507,452,8,8,-.2],[516,444,7,6,.1],[518,457,6,5,-.15]]:
 [[498,445.9,12,6,0],[498,454.1,12,6,0],[514,451,8,6,.23]];
 const homes=layout.map(([x,y,l,w,a])=>{const q=rot(x,y);return house(q.x,q.y,l,w,a+v.angle)});
 p.before.terrain.crofts={homes,plots:[]};
 Object.assign(u,rot(468,450),{a:v.angle});
 p.orders[u.id]={kind:'move',path:[rot(540,450)]};
 const b=muster(p.before,F),g=b.groups.find(g=>g.u.id===0),r=v.mounted?1.04:.47;
 for(let i=g.start;i<g.end;i++)if(b.hp[i])for(const h of homes)
  assert.ok(distanceRect({x:b.x[i],y:b.y[i]},h)>=r,'Invalid initial deployment');
 const runs={};
 for(const mode of ['individualCoupled','individualPassage']){
  let packet=structuredClone(p),rounds=[];
  for(let k=0;k<2;k++){
   const q=run(packet,mode),m=metrics(q,homes,(x,y)=>(x-504)*c+(y-450)*s>16);
   console.log(JSON.stringify({experiment:'VII27-independent',name:v.name,mode,round:k,...m}));
   rounds.push(m);
   if(mode==='individualPassage'){
    assert.equal(m.inside,0);assert.equal(m.deep,0);assert.ok(m.peak<m.n*.01);
    assert.ok(m.min>=r-Math.SQRT2*.025-1e-6,'Body clearance below quantization allowance');
    assert.ok(m.maxStep<1.6);assert.equal(m.n,u.n);
   }
   packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
  }
  runs[mode]=rounds;
 }
 const a=runs.individualCoupled.at(-1),b2=runs.individualPassage.at(-1);
 assert.ok(b2.passed>=Math.ceil(b2.n*.75),'Insufficient independent cluster passage');
 assert.ok(b2.passed>=a.passed-2,'Independent throughput regression');
 assert.ok(runs.individualPassage.some(m=>m.stats.clusterRoutes>0&&m.stats.passageTicks>0));
});


test('VII2.9 fixed exit behind a contour outside the origin neighbourhood',()=>{
 const {p,F}=field();
 p.before.terrain.crofts.homes=[house(490,450,6,6),house(504,450,6,8),house(535,450,6,30)];
 const q=createTerrainPhysics(p.before,F,'individualPassage'),goal={x:541,y:450},r=.47;
 let a={x:480,y:450};
 const first=q.steer(a.x,a.y,2,0,r,2,false,goal);
 assert.ok(first&&Math.hypot(first.x,first.y)>0);
 assert.ok(q.stats.clusterExpansionAttempts>0&&q.stats.clusterExpandedRoutes>0,'Missing corridor expansion');
 for(let k=0;k<600&&Math.hypot(goal.x-a.x,goal.y-a.y)>.35;k++){
  const dx=goal.x-a.x,dy=goal.y-a.y,d=Math.hypot(dx,dy);
  const tx=dx/d*2,ty=dy/d*2,v=q.steer(a.x,a.y,tx,ty,r,2,false,goal)??{x:tx,y:ty};
  const b={x:a.x+v.x*.1,y:a.y+v.y*.1};
  if(!q.bodyBlocked(a,b,r))a=b;
  for(const h of p.before.terrain.crofts.homes)assert.ok(distanceRect(a,h)>=r-1e-6);
 }
 console.log(JSON.stringify({experiment:'VII29-corridor',a,goal,stats:q.stats}));
 assert.ok(Math.hypot(goal.x-a.x,goal.y-a.y)<.35,'Fixed exit not reached');
});


// VII.3.1: simultaneous friendly regiments on the actual native solver.
// Keep the single-regiment gates; measure cross-regiment contacts separately.
function sharedContacts(q,ids){
 const {actors,data}=q.result.trace,n=actors.length,stride=n*5;
 let deep=0,peak=0,nearPeak=0,sharedStreetFrames=0;
 for(let base=0;base<data.length;base+=stride){
  const buckets=new Map(),streetGroups=new Set();let contacts=0,near=0;
  for(let i=0;i<n;i++){
   const id=actors[i].id,p=base+i*5;
   if(!ids.includes(id)||[6,11].includes(data[p+3]))continue;
   const x=data[p]/20,y=data[p+1]/20,cx=Math.floor(x/2.5),cy=Math.floor(y/2.5);
   if(x>=490&&x<=538&&Math.abs(y-450)<4)streetGroups.add(id);
   for(let a=-1;a<=1;a++)for(let z=-1;z<=1;z++)for(const j of buckets.get(cx+a+16384*(cy+z))??[]){
    if(j.id===id)continue;
    const dd=(x-j.x)**2+(y-j.y)**2;
    if(dd<.16)deep++;if(dd<.705**2)contacts++;if(dd<4)near++;
   }
   const key=cx+16384*cy;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push({id,x,y});
  }
  peak=Math.max(peak,contacts);nearPeak=Math.max(nearPeak,near);
  if(streetGroups.size>1)sharedStreetFrames++;
 }
 return {deep,peak,nearPeak,sharedStreetFrames};
}
for(const v of [
 {name:'parallel infantry columns',ids:[0,1],reverse:false},
 {name:'infantry and mounted column',ids:[0,3],reverse:false},
 {name:'opposing friendly infantry columns',ids:[0,1],reverse:true},
 {name:'head-on infantry on one narrow street',ids:[0,1],tight:true,positions:[[460,450,550,false,6],[565,450,455,true,6]],rounds:4},
 {name:'mounted overtaking infantry on one narrow street',ids:[0,3],tight:true,positions:[[466,450,550,false,6],[429,450,580,false,4]],rounds:4},
 {name:'four regiments converging on one narrow street',ids:[0,1,2,3],tight:true,positions:[[464,450,556,false,6],[427,450,590,false,6],[558,450,451,true,6],[598,450,414,true,4]],rounds:4}
])test((v.tight?'VII3.2 ':'VII3.1 ')+v.name,()=>{
 const p=fixture('combined',0),F=E.forState(p.before),ids=v.ids;
 p.before.units=p.before.units.filter(u=>ids.includes(u.id)||u.id===100);
 p.orders={};
 const homes=v.tight?[house(505,431,26,30),house(505,469,26,30),house(530,431,20,30),house(530,469,20,30)]:[house(497,448,8,7,.12),house(509,453,9,7,-.18),house(514,442,7,5,.28)];
 p.before.terrain.crofts={homes,plots:[]};
 for(const [i,id] of ids.entries()){
  const u=p.before.units.find(u=>u.id===id),reverse=v.reverse&&i===1;
  const [x,y,to,back,cols]=v.positions?.[i]??[reverse?554:462,i===0?443:457,reverse?456:550,reverse,6];
  Object.assign(u,{x,y,a:back?Math.PI:0,form:'column',cols,morale:100,cohesion:100,fatigue:0});
  p.orders[id]={kind:'move',path:[{x:to,y}]};
 }
 const enemy=p.before.units.find(u=>u.id===100);
 Object.assign(enemy,{x:800,y:750,a:Math.PI});
 p.orders[enemy.id]={kind:'hold',path:[]};
 const b=muster(p.before,F),initial=[];
 for(const g of b.groups.filter(g=>ids.includes(g.u.id)))for(let i=g.start;i<g.end;i++)if(b.hp[i]){
  const r=g.t.horse?1.04:.47;
  for(const h of homes)assert.ok(distanceRect({x:b.x[i],y:b.y[i]},h)>=r,'Invalid starting contour clearance');
  for(const other of initial)if(other.id!==g.u.id)assert.ok(Math.hypot(other.x-b.x[i],other.y-b.y[i])>=r+other.r,'Invalid starting cross-group clearance');
  initial.push({id:g.u.id,x:b.x[i],y:b.y[i],r});
 }
 const runs={};
 for(const mode of ['individualCoupled','individualPassage']){
  let packet=structuredClone(p),rounds=[];
  for(let k=0;k<(v.rounds??3);k++){
   const q=run(packet,mode);
   const groups=ids.map((id,i)=>metrics(q,homes,(x,y)=>(v.positions?.[i]?.[3]??(v.reverse&&i===1))?x<488:x>(v.tight?540:520),id));
   const cross=sharedContacts(q,ids);
   console.log(JSON.stringify({experiment:v.tight?'VII32-congested':'VII31-shared',name:v.name,mode,round:k,groups,cross}));
   rounds.push({groups,cross});
   packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
  }
  runs[mode]=rounds;
 }
 const candidate=runs.individualPassage,baseline=runs.individualCoupled;
 for(const round of candidate){
  assert.equal(round.cross.deep,0,'Cross-regiment deep overlap');
  assert.ok(round.cross.peak<round.groups.reduce((n,g)=>n+g.n,0)*.01,'Cross-regiment residual overlap');
  for(const [i,m] of round.groups.entries()){
   assert.equal(m.inside,0);assert.equal(m.deep,0);assert.ok(m.peak<m.n*.01);
   assert.ok(m.maxStep<1.6);assert.equal(m.n,p.before.units.find(u=>u.id===ids[i]).n);
   if(v.tight){const radius=F.spec(p.before.units.find(u=>u.id===ids[i])).horse?1.04:.47;
    assert.ok(m.min>=radius-Math.SQRT2*.025-1e-6,'Insufficient body clearance');}
  }
 }
 for(const [i,m] of candidate.at(-1).groups.entries()){
  assert.ok(m.passed>=Math.ceil(m.n*.75),'Insufficient shared passage for '+ids[i]);
  assert.ok(m.passed>=baseline.at(-1).groups[i].passed-2,'Shared throughput regression');
 }
 assert.ok(candidate.some(r=>r.groups[0].stats.clusterRoutes>0&&r.groups[0].stats.passageTicks>0));
});
