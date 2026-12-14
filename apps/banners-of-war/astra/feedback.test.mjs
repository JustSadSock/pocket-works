// Regression checks on actual 10 Hz trajectories. Keep the distant reserves
// from the recorded encounters so that victory does not truncate a pursuit.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {resolveAstra} from './resolve.js';
import {muster} from './state.js';
import {E} from '../engine.js';

function charge(name,variant,order={}){
 const {before,orders}=fixture(name,variant);
 for(const u of fixture('swords').before.units){
  u.x=u.side?850:150;u.y=200;u.id+=1;
  before.units.push(u);orders[u.id]={kind:'hold',path:[]};
 }
 Object.assign(orders[0],order);
 return resolveAstra(before,orders);
}

for(const variant of [0,1])test('forward travel and renewed contact after a pass '+variant,()=>{
 const {state,trace}=charge('archers',variant);
 const [riders,foot]=state.units;
 const {data,actors}=trace,stride=actors.length*5;
 const last=new Map(),back=new Set(),late=new Set();
 let steps=0,sliding=0;
 for(let t=80;t<=300;t++)for(let i=0;i<riders.initial;i++){
  const k=t*stride+i*5;
  if(data[k+3]===6)continue;
  // A dismounted knight uses a foot gait, not a horse's heading.
  const mounted=!(trace.horses.data[(t*trace.horses.count+actors[i].seat)*5+3]&8);
  if(!mounted)continue;
  const dx=data[k]-data[k-stride],dy=data[k+1]-data[k-stride+1],a=data[k+2]*Math.PI/32768;
  if(dx*dx+dy*dy>=16){
   steps++;
   if(dx*Math.cos(a)+dy*Math.sin(a)<Math.hypot(dx,dy)*Math.SQRT1_2)sliding++;
  }
  for(let j=riders.initial;j<riders.initial+foot.initial;j++){
   const q=t*stride+j*5;
   if(data[q+3]===6||(data[k]-data[q])**2+(data[k+1]-data[q+1])**2>=1600)continue;
   if(t-last.get(i)>15)back.add(i);
   if(t/10>=foot.routedAt+2)late.add(i);
   last.set(i,t);break;
  }
 }
 assert.ok(steps>1000&&sliding/steps<.01);
 assert.ok(back.size>=5&&late.size>=5);
 const stopped=charge('archers',variant,{allowPursuit:false});
 assert.ok(stopped.state.units[1].n>foot.n);
 assert.equal(stopped.state.units[1].routedAt,foot.routedAt);
 const pikes=charge('pikes',variant);
 const [mounted,guard]=pikes.state.units;
 assert.ok(pikes.stats.braced>0&&guard.n<guard.initial);
 assert.ok(mounted.rout&&!guard.rout&&mounted.n<riders.n);
});

test('a staged movement supersedes an ongoing mounted pursuit',()=>{
 const {state}=charge('archers',0,{stages:[{kind:'move',path:[{x:512,y:510}],when:'time',seconds:13}]});
 const b=muster(state,E.forState(state));
 assert.equal(state.units[0].order.kind,'move');
 assert.ok(state.units[0].y>465);
 for(let i=0;i<b.count;i++)if(b.hp[i])assert.ok(!b.duel[i]&&!b.quarry[i]&&!b.runout[i]);
});

test('first sword swings vary in time and motion',()=>{
 const {before,orders}=fixture('swords');
 const {trace,state}=resolveAstra(before,orders);
 const {actors,data}=trace,stride=actors.length*5;
 let first,peak=0,starts=0;
 const variants=new Set(),swing=x=>[2,14,15].includes(x);
 for(let t=1;t<data.length/stride;t++){
  let count=0;
  for(let k=t*stride+3;k<(t+1)*stride;k+=5)if(swing(data[k])&&!swing(data[k-stride])){
   first??=t;
   variants.add(data[k]);count++;
  }
  if(t>=first+9)break;
  starts+=count;peak=Math.max(peak,count);
 }
 assert.equal(variants.size,3);
 assert.ok(starts>10&&peak<starts/2);
 assert.ok(state.time>20);
});

test('shield transitions, movement under fire and landing accounting',()=>{
 const {before,orders}=fixture('shields');
 const {state,stats,trace}=resolveAstra(before,orders);
 const quiet=resolveAstra(before,{...orders,100:{kind:'cease',path:[]}});
 const codes=new Set();
 for(let i=3;i<trace.data.length;i+=5)codes.add(trace.data[i]);
 for(const k of [10,12,13,16])assert.ok(codes.has(k),'Missing guard phase '+k);
 assert.ok(state.units[0].x>before.units[0].x+15&&state.units[0].x<quiet.state.units[0].x-5);
 assert.equal(stats.shotsLanded,stats.hits+stats.misses+stats.blocks);
 assert.equal(stats.shotsLanded+state.astra.air.length,trace.shots.length);
 assert.ok(stats.misses>stats.hits&&stats.blocks>0&&stats.hits>0);
});

test('version 1 checkpoint retains physical state, rejects truncated data',()=>{
 const {before,orders}=fixture('swords');
 const {state}=resolveAstra(before,orders);
 const F=E.forState(state),base=muster(state,F);
 const bytes=Buffer.from(state.astra.packed,'base64').subarray(0,base.count*20*4);
 state.astra={...state.astra,version:1,packed:bytes.toString('base64')};
 const restored=muster(state,F);
 for(const key of ['hp','x','y','vx','vy','a','ammo','lock','mark'])assert.deepEqual(restored[key],base[key]);
 state.astra.packed=state.astra.packed.slice(4);
 assert.throws(()=>muster(state,F),/Несовместимый/);
});
