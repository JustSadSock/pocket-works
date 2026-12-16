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

import {makeProject,flatTerrain,buildState} from '../laboratory.js';
import {createCustom,PRESETS} from '../custom-battle.js';
import {nextBattleCampaign} from './campaign.js';

test('Astra advances both courier networks on the existing quarter-second scenario clock',()=>{
 const project=makeProject();
 project.terrain=flatTerrain(project.width,project.height);
 project.historical=true;project.seconds=30;
 project.plans=[{side:0,group:project.armies[0].units[0].group,task:'advance',x:650,y:300,next:'hold',when:'time',threshold:20,autonomy:'bounded'}];
 const before=buildState(project);
 const hq=before.commandHierarchy.nodes.find(n=>n.level===0),orders={__historical:[{group:hq.id,task:'hold',anchor:{x:250,y:500},manual:true}]};
 const replay=resolveAstra(before,orders,false), result=replay.state,again=resolveAstra(before,orders,false).state;
 assert.deepEqual(result.astra,again.astra);
 assert.deepEqual(result.commandHierarchy,again.commandHierarchy);
 assert.ok(result.commandHierarchy.queue.some(v=>v.manual&&v.group===hq.id));
 assert.ok(result.commandHierarchy.queue.some(v=>['received','executing','complete'].includes(v.status)),JSON.stringify(result.commandHierarchy.queue.map(q=>[q.status,q.stage,q.delivered,q.eta])));
 assert.ok(result.enemyHierarchy.queue.length);
});

test('Astra hides scripted horses before arrival and places their riders at the accepted anchor after a round reload',()=>{
 const project=makeProject();
 project.terrain=flatTerrain(project.width,project.height);
 project.seconds=90;
 Object.assign(project.armies[0].units[0],{type:'knight',arrival:40});
 const before=buildState(project),u=before.units[0],F=E.forState(before);
 assert.equal(u.pendingArrival,true);
 assert.ok(F.spec(u).horse);
 const first=resolveAstra(before,{},true);
 const actor=first.trace.actors.findIndex(a=>a.id===u.id);
 assert.equal(first.trace.data[actor*5+3],11);
 const seat=first.trace.actors[actor].seat;
 assert.equal(first.trace.horses.data[seat*5+3]&7,4);
 assert.equal(first.state.units[0].pendingArrival,true);
 const loaded=JSON.parse(JSON.stringify(first.state)),second=resolveAstra(loaded,{},true),same=resolveAstra(first.state,{},true);
 assert.deepEqual(second.state,same.state);
 assert.deepEqual(second.trace.data,same.trace.data);
 const step=10*10, stride=second.trace.actors.length*5;
 assert.equal(second.trace.data[(step-1)*stride+actor*5+3],11);
 assert.notEqual(second.trace.data[step*stride+actor*5+3],11);
 assert.equal(second.state.lab.events[0].arrivedAt,40);
 const a=second.state.lab.events[0].anchor,x=second.trace.data[step*stride+actor*5]/20,y=second.trace.data[step*stride+actor*5+1]/20;
 assert.ok(Math.hypot(x-a.x,y-a.y)<30);
});

test('Campaign carries Astra forward without replaying old actor checkpoints; classic campaigns remain classic',()=>{
 const army=(preset)=>({roster:[...PRESETS[preset]],size:.75,quality:'regular'});
 const before=createCustom({seed:'astra-campaign',armies:[army('compact'),army('compact')],landscape:'dry-plain',objective:'battle',seconds:30,difficulty:'commander',style:'adaptive',fog:false,campaign:true});
 before.objective.seconds=30;const initial=E.snapshot(before);initial.astra=true;
 const first=resolveAstra(initial,{},true).state;
 assert.ok(first.astra.packed);
 const t=nextBattleCampaign(first,'rest','secure');
 assert.equal(t.custom.campaign.stage,2);
 assert.equal(t.astra,true);
 assert.equal(t.time,0);
 assert.ok(resolveAstra(t,{},true).state.astra.packed);
 const classic=E.resolveHeadless(before,{},true).state;
 assert.equal(nextBattleCampaign(classic,'rest','secure').astra,undefined);
});

import {simulate} from '../laboratory.js';
import {sanitizeMatrix} from '../laboratory-templates.js';
test('New editor trials use Astra, classic imports preserve their solver and headless states match normal playback',()=>{
 const project=makeProject();
 project.terrain=flatTerrain(project.width,project.height);
 project.seconds=30;
 const origin=buildState(project);origin.astra=true;origin.astraEngineProfile='astra-vii-atlas-v1';
 const normal=resolveAstra(origin,{},true),light=resolveAstra(origin,{},true,{},false,true);
 assert.deepEqual(normal.state,light.state);
 assert.equal(light.trace,null);
 assert.equal(light.frames,null);
 const matrix={kind:'banners-lab-matrix',schema:1,matrix:{project,cases:[{id:'0',seed:project.seed,variants:[]}]}};
 assert.equal(sanitizeMatrix(matrix).matrix.engine,undefined);
 matrix.matrix.engine='astra';
 assert.equal(sanitizeMatrix(matrix).matrix.engine,'astra');
 const options={seed:project.seed,roundLimit:1,keep:true};
 const first=simulate(project,{...options,engine:'astra'});
 assert.deepEqual(first.state,normal.state);
 assert.deepEqual(simulate(project,{...options,engine:'astra'}),first);
 assert.equal(first.history[0].before.astra,true);
 assert.equal(simulate(project,options).state.astra,undefined);
});

import {traceCadence,TRACE_BUDGET} from './state.js';
test('Large editor replay sampling is bounded without changing ordinary fighter cadence',()=>{
 assert.deepEqual(traceCadence(4296,4296),{every:1,frames:301});
 const {every,frames}=traceCadence(96160,96160);
 assert.ok(every>1&&frames>=2);
 assert.ok(96160*2*5*2*frames<=TRACE_BUDGET);
 assert.equal(Math.ceil(300/every)+1,frames);
});
