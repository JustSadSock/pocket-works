import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {E} from '../engine.js';
import {resolveAstra} from './resolve.js';
import {createTerrainPhysics} from './terrain-physics.js';
import {distanceRect} from '../croft-layout.js';
import {muster} from './state.js';
import {Grid} from './grid.js';

function field(seed,mounted=false){
 const p=fixture(mounted?'archers':'redirect',seed),u=p.before.units.find(u=>u.side===0),v=p.before.units.find(u=>u.side===1);
 const F=E.forState(p.before),a=.37+seed*.19,h={x:500,y:450,l:9,w:6,a,c:Math.cos(a),s:Math.sin(a)};
 p.before.terrain.crofts={homes:[h],plots:[]};
 Object.assign(u,{x:478,y:450,a:0,form:'column',cols:6,morale:100,cohesion:100,fatigue:0});
 Object.assign(v,{x:800,y:750,a:Math.PI});
 p.orders[u.id]={kind:'move',path:[{x:525,y:450}]};
 p.orders[v.id]={kind:'hold',path:[]};
 const b=muster(p.before,F),g=b.groups.find(q=>q.u.id===0);
 for(let i=g.start;i<g.end;i++)if(b.hp[i])assert.ok(distanceRect({x:b.x[i],y:b.y[i]},h)>=(mounted?1.04:.47),'Fixture deployed inside obstacle clearance');
 return {p,F,h};
}
function run(p,mode){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:'defensivePanic',physiology:'reserveRelief',adaptiveTurn:true,exhaustion:true,regrouping:true,measureTicks:true,terrainPhysics:mode};
 return {result:resolveAstra(packet.before,packet.orders,packet.observer,profile),profile};
}
function metrics(q,h){
 const {actors,data}=q.result.trace,n=actors.length,stride=n*5;
 let min=Infinity,inside=0,deep=0,maxStep=0,passed=0,peak=0;
 for(let b=0;b<data.length;b+=stride){
  const buckets=new Map();let frame=0;
  for(let i=0;i<n;i++){
   const p=b+i*5;if(actors[i].id!==0||[6,11].includes(data[p+3]))continue;
   const x=data[p]/20,y=data[p+1]/20,d=distanceRect({x,y},h);
   min=Math.min(min,d);if(d===0)inside++;
   if(b===data.length-stride&&x>h.x+6)passed++;
   if(b>0)maxStep=Math.max(maxStep,Math.hypot(x-data[p-stride]/20,y-data[p-stride+1]/20));
   const cx=Math.floor(x/2.5),cy=Math.floor(y/2.5);
   for(let a=-1;a<=1;a++)for(let z=-1;z<=1;z++)for(const j of buckets.get((cx+a)+16384*(cy+z))??[]){
    const dd=(x-data[j]/20)**2+(y-data[j+1]/20)**2;
    if(dd<.16)deep++;if(dd<.705**2)frame++;
   }
   const key=cx+16384*cy;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);
  }
  peak=Math.max(peak,frame);
 }
 const u=q.result.state.units.find(u=>u.id===0);
 return {min,inside,deep,peak,maxStep,passed,x:u.x,y:u.y,n:u.n,physics:q.profile.physics,stats:q.profile.terrainPhysicsSummary};
}
test('VII2 shared contour distinguishes infantry and mounted clearance',()=>{
 const {p,F,h}=field(0);Object.assign(h,{a:0,c:1,s:0});
 const q=createTerrainPhysics(p.before,F,'individual');
 const a={x:490,y:453.72},b={x:510,y:453.72};
 assert.equal(q.bodyBlocked(a,b,.47),false);
 assert.equal(q.bodyBlocked(a,b,1.04),true);
 const u=q.steer(490,450,2,0,.47,2),v=q.steer(490,450,7,0,1.04,7,true);
 // Pedestrian lookahead is short; mounted braking lookahead sees the wall.
 assert.equal(u,null);assert.ok(v&&Math.abs(v.y)>.1);
 const foot=q.steer(494,450,2,0,.47,2);
 assert.ok(foot&&Math.abs(foot.y)>.1);
 assert.deepEqual(foot,q.steer(494,450,2,0,.47,2));
 assert.ok(q.stats.footDetours>0&&q.stats.mountedDetours>0);
});
test('VII2 expanded contour prevents inward movement but permits escape',()=>{
 const {p,F,h}=field(0);Object.assign(h,{a:0,c:1,s:0});
 const q=createTerrainPhysics(p.before,F,'individual'),a={x:500,y:453.2};
 assert.equal(q.bodyBlocked(a,{x:500,y:453.1},.47),true);
 assert.equal(q.bodyBlocked(a,{x:500,y:454},.47),false);
 assert.equal(q.bodyBlocked({x:490,y:450},{x:510,y:450},.47),true);
});
test('VII2 no obstacles full stack exact parity',()=>{
 const {p}=field(0);delete p.before.terrain.crofts;
 const a=run(p,'registry'),b=run(p,'individualCoupled');
 assert.equal(b.profile.terrainPhysicsSummary.navQueries,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
for(const [seed,mounted] of [[0,false],[1,false],[4,false],[5,false],[0,true],[1,true]])test('VII2 native individual contour avoidance '+seed+' '+mounted,()=>{
 const {p,h}=field(seed,mounted),a=run(p,'registry'),old=run(p,'individualFlow'),b=run(p,'individualCoupled'),baseline=metrics(a,h),previous=metrics(old,h),candidate=metrics(b,h);
 console.log(JSON.stringify({experiment:'VII2-native',seed,mounted,baseline,previous,candidate}));
 assert.ok(candidate.stats.navHits>0,'No obstacle anticipation');
 assert.ok(candidate.stats.detours>0,'No individual detours');
 assert.equal(candidate.inside,0,'Actor inside authoritative contour');
 assert.equal(candidate.deep,0,'Deep body overlap');
 assert.ok(candidate.peak<candidate.n*.01,'Body stacking');
 assert.ok(candidate.x>p.before.units.find(u=>u.id===0).x+12,'No actual progress');
 assert.ok(candidate.x>=baseline.x-5,'Severe progress regression');
 assert.ok(candidate.n===baseline.n);
 assert.ok(candidate.passed>=previous.passed-2,'Corner throughput regression');
 assert.ok(candidate.maxStep<1.6,'Excessive displacement');
 if(seed===0){const again=run(p,'individualCoupled');assert.deepEqual(b.result.trace,again.result.trace);assert.deepEqual(b.result.state,again.result.state)}
});

test('VII2 corner chain sees exit beyond the blocking rectangle',()=>{
 const {p,F,h}=field(0);Object.assign(h,{a:0,c:1,s:0});
 const q=createTerrainPhysics(p.before,F,'individualFlow');
 let x=494,y=450;
 for(let i=0;i<150;i++){
  const v=q.steer(x,y,2,0,.47,2)??{x:2,y:0};
  const next={x:x+v.x*.1,y:y+v.y*.1};
  assert.equal(q.bodyBlocked({x,y},next,.47),false);
  x=next.x;y=next.y;
 }
 console.log(JSON.stringify({experiment:'VII2-corner-chain',x,y,stats:q.stats}));
 assert.ok(x>506,'Actor failed to traverse contour');
 assert.ok(q.stats.cornerChains>0);
});

test('VII2 wall-constrained body separation cannot push a pedestrian through the wall',()=>{
 const {p,F,h}=field(0);Object.assign(h,{a:0,c:1,s:0});
 const b=muster(p.before,F),g=b.groups.find(q=>q.u.id===0),i=g.start,j=i+1;
 for(let k=0;k<b.count;k++)b.hp[k]=k===i||k===j?1:0;
 b.x[i]=494.99;b.y[i]=450;b.x[j]=494.45;b.y[j]=450;
 for(const name of ['oldX','oldY','braced','impact'])if(!b[name])b[name]=new Float32Array(b.capacity);
 b.oldX.set(b.x);b.oldY.set(b.y);
 const physics=createTerrainPhysics(p.before,F,'individualCoupled'),grid=new Grid(F,b,p.before.terrain,physics);
 grid.build();grid.reconcileWalls(.1);
 assert.ok(Math.hypot(b.x[i]-b.x[j],b.y[i]-b.y[j])>.705,'Residual compression');
 assert.ok(distanceRect({x:b.x[i],y:b.y[i]},h)>=.47);
 assert.ok(distanceRect({x:b.x[j],y:b.y[j]},h)>=.47);
 assert.ok(physics.stats.coupledMoved>0);
});

test('Residual sweep shortcut preserves wall contact, cell crossings and large corrections',()=>{
 function simulate(force,step){
  const {p,F,h}=field(0);Object.assign(h,{a:0,c:1,s:0});
  const b=muster(p.before,F),i=b.groups.find(g=>g.u.id===0).start;
  for(let k=0;k<b.count;k++)b.hp[k]=k>=i&&k<i+4?1:0;
  for(const key of ['oldX','oldY','braced','impact'])b[key]??=new Float32Array(b.capacity);
  for(let k=0;k<4;k++){
   b.x[i+k]=494.99-k*(step===0?1.26:.54);
   b.y[i+k]=450;
  }
  b.oldX.set(b.x);b.oldY.set(b.y);
  if(step===2)b.x[i]+=1.5;
  const physics=createTerrainPhysics(p.before,F,'individualCoupled'),grid=new Grid(F,b,p.before.terrain,physics);
  if(force)grid.residualCandidate=()=>true;
  grid.project(.1);
  const {clearSweeps=0,...stats}=physics.stats;
  return {clearSweeps,result:{stats,x:b.x,y:b.y,vx:b.vx,vy:b.vy}};
 }
 for(let step=0;step<3;step++){
  const actual=simulate(false,step),expected=simulate(true,step);
  assert.deepEqual(actual.result,expected.result);
  assert.equal(actual.clearSweeps,step===0?1:0);
 }
});

test('Cached contour regions preserve order and isolate first-hit additions',async()=>{
 const {contourNeighbourhood}=await import('./contours.js');
 const circle=x=>({x,y:24,shape:'circle',radius:.4});
 const left=circle(23.9),right=circle(30),far=circle(84);
 const near=contourNeighbourhood([right,left,far]);
 const a={x:24,y:24},b={x:80,y:24};
 const initial=near(a,a,10);
 assert.deepEqual(initial,[left,right]);
 initial.push(far);
 assert.deepEqual(near(a,a,10),[left,right]);
 assert.deepEqual(near(a,b,10),[left,right,far]);
 assert.deepEqual(near(b,b,10),[far]);
});
