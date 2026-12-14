// node --test astra/scenarios.test.mjs
// Repeat comparative first-round timings with exposed GC:
// ASTRA_BENCH=3 node --expose-gc --test --test-name-pattern=cost astra/scenarios.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {E} from '../engine.js';
import {distanceRect} from '../croft-layout.js';
import {runPilotRound} from '../fighter-beta/pilot-round.mjs';
import {fixture} from './scenarios.mjs';
import {resolveAstra} from './resolve.js';

const play = ({before,orders,observer},profile) => resolveAstra(before,orders,observer,profile);
const round = x=>Math.round(x*100)/100;
const emit = x=>console.log(JSON.stringify(x));
const byId = (s,id)=>s.units.find(u=>u.id===id);

// Read only the replay stream for motion checks. Soldier ids are stable
// indices; neither the centroid nor an approximate footprint is a body.
function inspect({frames,state,trace}) {
  const {data,actors,start,hz,horses} = trace, n = actors.length, stride = n*5;
  const ticks = Math.round((state.time-start)*hz);
  assert.equal(hz,10);
  assert.equal(data.length,(ticks+1)*stride);
  assert.equal(n,state.units.reduce((sum,u)=>sum+u.initial,0));
  assert.equal(frames[0].time,start);
  assert.equal(frames.at(-1).time,state.time);
  const F=E.forState(state), actions=new Set(), dead=new Set(), attacked=new Set();
  const next=new Int32Array(n), bins=new Map(), counts=new Map();
  const snapshots = new Map(frames.map(s=>[Math.round((s.time-start)*hz),s]));
  let step=0,rotation=0,closePairs=0,peakPairs=0,deep=0;
  const radii = actors.map(a=>E.types[a.type].horse?1.04:.47);
  for(let t=0;t<=ticks;t++) {
    const base=t*stride, frame=snapshots.get(t);
    let close=0;
    bins.clear(); counts.clear();
    for(let i=0,p=base;i<n;i++,p+=5) {
      const x=data[p],y=data[p+1],a=data[p+2],code=data[p+3],id=actors[i].id;
      if(actors[i].seat!=null){
        const h=(t*horses.count+actors[i].seat)*5;
        radii[i]=(horses.data[h+3]&8)?.47:1.04;
      }
      if(x>F.W*20||y>F.H*20||code>16) assert.fail('Invalid playback actor '+i+' at tick '+t);
      actions.add(code);
      if(code===6) {dead.add(i);continue}
      if(dead.has(i)) assert.fail('Resurrection at '+t+' actor '+i);
      if(code===2||code===14||code===15) attacked.add(id);
      if(code===11) {
        if(frame) assert.equal(byId(frame,id).escaped,true);
        if(frame) counts.set(id,(counts.get(id)||0)+1);
        continue;
      }
      if(frame) counts.set(id,(counts.get(id)||0)+1);
      if(t) {
        const da=Math.abs(a-data[p-stride+2]);
        rotation=Math.max(rotation,Math.min(da,65536-da));
        step=Math.max(step,(x-data[p-stride])**2+(y-data[p-stride+1])**2);
      }
      // Flag body overlap deeper than 25%; count <40 cm separately.
      // Grid cells of 32 packed units; 16384 leaves row-boundary room.
      const cell=(x>>5)+16384*(y>>5);
      for(let r=-16384;r<=16384;r+=16384) for(let c=-1;c<=1;c++) {
        for(let j=bins.get(cell+r+c)??-1;j>=0;j=next[j]) {
          const q=base+j*5;
          const d2=(x-data[q])**2+(y-data[q+1])**2;
          if(d2<64) deep++;
          if(d2<((radii[i]+radii[j])*15)**2) close++;
        }
      }
      next[i]=bins.get(cell)??-1;
      bins.set(cell,i);
    }
    if(frame) for(const u of frame.units) {
      assert.equal(u.n,counts.get(u.id)??0,'Casualty projection at t='+frame.time+' unit '+u.id);
      assert.ok([u.x,u.y,u.a,u.morale,u.cohesion].every(Number.isFinite),'Finite state');
    }
    closePairs+=close;
    peakPairs=Math.max(peakPairs,close);
  }
  const metrics = {n,step:round(Math.sqrt(step)/20),turn:round(360*rotation/65536),
    closePairs,peakPairs,deep,attacked:[...attacked],actions:[...actions],dead:dead.size,shots:trace.shots.length};
  assert.ok(metrics.step<1.6,'Displacement over 1.6 m in 100 ms: '+JSON.stringify(metrics));
  assert.ok(metrics.turn<60,'Abrupt spin: '+JSON.stringify(metrics));
  assert.equal(deep,0,'Severe overlap: '+JSON.stringify(metrics));
  assert.ok(peakPairs<n*.01,'Body stacking: '+JSON.stringify(metrics));
  assert.ok(state.astra && state.astra!==true);
  return metrics;
}

// Compare like-for-like cavalry approaches. Count riders who crossed the
// initial defensive midline *inside* its initial width, separately from
// riders who actually mixed with a living opponent (<2 m) along the way.
function penetration({trace},{before}) {
  const {data,actors} = trace, stride=actors.length*5;
  const d=byId(before,100), width=E.dims(d).w;
  const riders=actors.map((a,i)=>i).filter(i=>actors[i].side===0);
  const defenders=actors.map((a,i)=>i).filter(i=>actors[i].side===1);
  const crossed=new Set(),near=new Set(),mixed=new Set();
  for(let base=0;base<data.length;base+=stride) for(const i of riders) {
    const p=base+5*i;
    if(data[p+3]===6) continue;
    const x=data[p]/20,y=data[p+1]/20;
    if(x>d.x&&Math.abs(y-d.y)<=width/2) crossed.add(i);
    for(const j of defenders) {
      const q=base+5*j;
      if(data[q+3]===6) continue;
      if((x-data[q]/20)**2+(y-data[q+1]/20)**2<4) {
        near.add(i);
        if(x>data[q]/20) mixed.add(i);
      }
    }
  }
  return {riders:riders.length,near:near.size,crossed:crossed.size,mixed:mixed.size};
}

for(const variant of [0,1]) {
  for(const name of ['swords','spears','combined','dense','redirect','rout']) test(name+' '+variant,()=>{
    const packet=fixture(name,variant), result=play(packet), m=inspect(result);
    const {state,frames}=result, blue=byId(state,0);
    emit({name,variant,...m,time:state.time,counts:state.units.map(u=>u.n)});
    if(name==='dense') {
      assert.equal(m.dead,0);
      for(const id of [0,1]) assert.ok(byId(state,id).x>byId(packet.before,id).x+15);
    } else if(name==='redirect') {
      assert.equal(blue.stageIndex,1);
      assert.ok(byId(frames.find(f=>f.time===10),0).x>397 && blue.y>465);
    } else if(name==='rout') {
      assert.ok(blue.rout&&m.actions.includes(7));
      assert.ok(blue.cohesion<byId(packet.before,0).cohesion);
    } else {
      assert.ok(m.dead>0);
      assert.ok(m.attacked.length>=2);
      if(name==='combined') {
        assert.ok(m.attacked.length>=4);
        assert.ok(result.trace.shots.some(q=>q.bolt)&&result.trace.shots.some(q=>!q.bolt));
      }
    }
  });
  test('mounted encounters '+variant,()=>{
    const summary={};
    for(const name of ['archers','infantry','pikes']) {
      const packet=fixture(name,variant), result=play(packet), m=inspect(result);
      const p=summary[name]=penetration(result,packet);
      emit({name,variant,...m,...p,time:result.state.time,counts:result.state.units.map(u=>u.n)});
      assert.ok(m.actions.includes(8)&&m.dead>0);
      if(name==='archers') assert.ok(p.mixed>0&&m.shots>0&&m.actions.includes(5));
      if(name==='pikes') assert.ok(m.actions.includes(4));
    }
    assert.ok(summary.archers.mixed>summary.pikes.mixed,'Unopposed cavalry should mix more deeply than versus braced pikes');
  });
}

test('north/south contact and reproducible replay after JSON round-trip',()=>{
  const packet=fixture('swords');
  for(const u of packet.before.units) {
    u.y=450+u.x-500;
    u.x=500;
    u.a+=Math.PI/2;
  }
  const saved=JSON.stringify(packet), result=play(packet);
  assert.equal(JSON.stringify(packet),saved);
  const m=inspect(result);
  assert.ok(m.dead>0&&m.attacked.length===2);
  const replay=play(JSON.parse(saved));
  assert.deepEqual(replay.trace,result.trace);
  assert.deepEqual(replay.state,result.state);
});

function join(previous,current) {
  assert.deepEqual(current.actors,previous.actors);
  const length=previous.actors.length*5;
  assert.deepEqual(current.data.subarray(0,length),previous.data.subarray(-length),'Replay join must preserve each pose');
}

test('individual shooting, cease-fire and projectiles crossing the round boundary',()=>{
  const packet=fixture('volley'), first=play(packet);
  inspect(first);
  const shots=first.trace.shots;
  assert.ok(shots.some(q=>q.bolt)&&shots.some(q=>!q.bolt));
  for(const u of first.state.units) {
    const own=shots.filter(q=>q.id===u.id);
    assert.ok(new Set(own.map(q=>q.x0+','+q.y0)).size>u.initial/2,'Distinct launch points');
    assert.ok(u.ammo<byId(packet.before,u.id).ammo);
  }
  const carried=shots.filter(q=>q.until>first.state.time);
  assert.ok(carried.length,'In-flight projectiles expected');
  const orders={0:{kind:'cease',path:[]},100:{kind:'hold',path:[],firePolicyVersion:1,fireAllowed:false}};
  const second=play({before:JSON.parse(JSON.stringify(first.state)),orders,observer:false});
  join(first.trace,second.trace);
  assert.deepEqual(second.trace.shots,carried);
});

test('a marching regiment flows around a real dry-field building',()=>{
  const packet=fixture('redirect'), home=packet.before.terrain.crofts.homes[0];
  const u=byId(packet.before,0);
  u.x=home.x-19;
  u.y=home.y;
  packet.orders[0]={kind:'move',path:[{x:home.x+20,y:home.y}]};
  const result=play(packet);
  inspect(result);
  const {data,actors}=result.trace, stride=actors.length*5;
  for(let base=0;base<data.length;base+=stride) for(let i=0;i<u.n;i++) {
    const p=base+i*5;
    assert.ok(distanceRect({x:data[p]/20,y:data[p+1]/20},home)>0,'Body inside house');
  }
  assert.ok(byId(result.state,0).x>home.x+5);
});

test('new player order in the next round does not reset poses',()=>{
  const first=play(fixture('redirect')), u=byId(first.state,0);
  const packet={before:JSON.parse(JSON.stringify(first.state)),orders:{0:{kind:'move',path:[{x:u.x,y:u.y-80}]}},observer:false};
  const next=play(packet);
  join(first.trace,next.trace);
  inspect(next);
  assert.ok(byId(next.state,0).y<u.y-10);
});

test('complete unmodified mixed deployment through combat and result',()=>{
  const p=fixture('mixed');
  let prev=null,loss=0,rounds=0;
  while(!p.before.result&&rounds<12) {
    const res=play(p), m=inspect(res);
    if(prev) join(prev,res.trace);
    prev=res.trace;
    assert.ok(m.dead>=loss);
    loss=m.dead;
    p.before=JSON.parse(JSON.stringify(res.state));
    emit({name:'mixed',round:++rounds,...m,time:p.before.time,result:p.before.result});
  }
  assert.ok(['win','loss','draw'].includes(p.before.result));
  assert.ok(loss>0);
});

test('cost per first round (no postMessage, UI or rendering)',{skip:!process.env.ASTRA_BENCH},()=>{
  const timings=JSON.parse(readFileSync(new URL('../fighter-beta/worker-assets/fighter-times.json',import.meta.url)));
  for(const name of ['redirect','foot','mixed','mass']) {
    const packet=fixture(name);
    const n=packet.before.units.reduce((s,u)=>s+u.n,0);
    for(let trial=0;trial<Number(process.env.ASTRA_BENCH);trial++) {
      for(const engine of name==='foot'?['standard','astra','pilot']:['standard','astra']) {
        const q=structuredClone(packet),profile={clock:()=>performance.now()};
        if(engine!=='astra') delete q.before.astra;
        if(engine==='pilot') Object.assign(q.before,{localFootTraining:true,localFirstTurnPilot:true,localChosenInfantry:true,localCrossbowPilot:true});
        global.gc?.();
        const mem=process.memoryUsage(),start=performance.now();
        const result=engine==='standard'?E.resolve(q.before,q.orders,q.observer,profile):
          engine==='astra'?play(q,profile):runPilotRound({...q,quiet:false},E,timings,{optIn:true,enableContinuation:true,approvedArt:true});
        const ms=performance.now()-start, after=process.memoryUsage();
        if(engine==='pilot') assert.equal(result.authority,true,result.code);
        assert.equal(result.state?.time??result.report.time,30);
        emit({name,n,trial,engine,ms:round(ms),profile,traceBytes:(result.trace?.data?.byteLength??0)+(result.trace?.horses?.data?.byteLength??0),
          heapDelta:after.heapUsed-mem.heapUsed,arrayBuffersDelta:after.arrayBuffers-mem.arrayBuffers,rss:after.rss});
      }
    }
  }
});
