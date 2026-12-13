import {test} from 'node:test';
import assert from 'node:assert/strict';
import {E} from '../engine.js';
import {createHistorical} from '../chronicles.js';
import {fixture} from './scenarios.mjs';
import {resolveAstra} from './resolve.js';
import {muster} from './state.js';

test('Hastings and Agincourt, compact medieval observer deployments',()=>{
 for(const id of ['hastings','agincourt']){
  const before=createHistorical(E,id,{mode:'observer',scale:'compact'});
  assert.equal(before.historical.era,'medieval');
  before.astra=true;
  const result=resolveAstra(before,{},true);
  assert.equal(result.state.time,30);
  assert.equal(result.trace.actors.length,before.units.reduce((n,u)=>n+u.n,0));
  assert.equal(result.frames.length,31);
  assert.deepEqual(result.state.objective,before.objective);
  assert.ok(result.state.units.some((u,i)=>E.dist(u,before.units[i])>5));
 }
});

test('fog, formation transition and an objective use soldier-derived state',()=>{
 const {before,orders}=fixture('redirect');
 before.fog=true;
 before.objective={kind:'territory',seconds:30};
 orders[0]={kind:'move',form:'column',cols:6,path:[{x:425,y:450}]};
 const {state}=resolveAstra(before,orders);
 assert.equal(state.resultReason,'time-limit');
 assert.equal(state.units[0].form,'column');
 assert.equal(state.units[0].cols,6);
 assert.ok(state.vision[0].includes(0));
 const b=muster(state,E.forState(state)),g=b.groups[0];
 assert.ok(Math.abs(b.x.slice(g.start,g.end).reduce((a,v)=>a+v,0)/g.u.n-g.u.x)<.001);
});

test('rally after a rout requires surviving, escaping pressure and time',()=>{
 const {before}=fixture('rout');
 const u=before.units[0];
 Object.assign(u,{rout:true,routedAt:-64,morale:60,cohesion:60,x:350,fatigue:30});
 const orders=Object.fromEntries(before.units.map(v=>[v.id,{kind:'hold',path:[]}]));
 const {state}=resolveAstra(before,orders);
 assert.ok(!state.units[0].rout&&state.units[0].recovered>0);
 assert.equal(state.units[0].order.kind,'rally');
});
