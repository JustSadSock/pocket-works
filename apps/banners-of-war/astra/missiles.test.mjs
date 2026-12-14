import {test} from 'node:test';
import assert from 'node:assert/strict';
import {E} from '../engine.js';
import {fixture} from './scenarios.mjs';
import {muster} from './state.js';
import {Grid} from './grid.js';
import {fight,landShots} from './contact.js';

function setup(){
 const {before:s}=fixture('volley');
 Object.assign(s.units[0],{x:400,y:450,n:1,initial:1});
 Object.assign(s.units[1],{x:500,y:450,n:1,initial:1,type:'sword',form:'line'});
 const F=E.forState(s),b=muster(s,F),grid=new Grid(F,b,s.terrain);
 grid.build(true);
 for(const name of ['damage','peak'])b[name]=new Float32Array(b.count);
 b.cause=[];
 const stats={shotsLanded:0,misses:0,blocks:0,hits:0,friendlyHits:0};
 let x=49;
 return {F,b,s,grid,stats,air:[],trace:{shots:[]},rand:()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)};
}

test('individual releases disperse around a fixed centre with distance and proficiency',()=>{
 function sample(distance,skill){
  const w=setup(),{b}=w,g=b.group[0];
  g.t={...g.t,skill};g.intent={};
  b.x[1]=b.x[0]+distance;
  let sum=0,inner=0,min=Infinity,max=0;
  const n=1024;
  for(let i=0;i<n;i++){
   b.act[0]=5;b.age[0]=6;b.lock[0]=4;b.mark[0]=1;b.ammo[0]=1;
   fight(w,0,-1,Infinity,0);
   const q=w.trace.shots[i];
   const r=Math.hypot(q.x1-b.x[1],q.y1-b.y[1]);
   const R=(.76+distance*.056)*(1+g.u.fatigue*.006)/skill;
   assert.ok(r>0&&r<=R);
   if(r<R/2)inner++;
   sum+=r;
   min=Math.min(min,b.cool[0]);max=Math.max(max,b.cool[0]);
  }
  assert.ok(inner/n>.38&&inner/n<.5,'Half-radius disc should contain more than its area share');
  assert.ok(min>=g.t.reload&&max-min>g.t.reload*.4);
  return sum/n;
 }
 const regular=sample(100,.85);
 assert.ok(regular>sample(50,.85)*1.5);
 assert.ok(sample(100,.72)>regular&&regular>sample(100,.98));
});

function impact(x,y,angle=Math.PI){
 const w=setup();
 w.b.a[1]=angle;
 w.rand=()=>.35;
 const q=Object.freeze({id:w.s.units[0].id,t:0,until:2,x0:400,y0:450,x1:x,y1:y,bolt:false});
 w.air.push(q);
 w.s.time=1.4;landShots(w);
 assert.deepEqual(w.air,[q]);
 w.s.time=2;landShots(w);
 assert.equal(w.stats.shotsLanded,1);
 assert.equal(w.air.length,0);
 return w;
}

test('front warning and shield reaction differ from rear exposure',()=>{
 const front=impact(500,450),rear=impact(500,450,0);
 assert.ok(front.b.guard[1]>0&&front.b.act[1]===13);
 assert.equal(front.stats.blocks,1);
 assert.equal(front.b.damage[1],0);
 assert.equal(rear.b.guard[1],0);
 assert.equal(rear.stats.hits,1);
 assert.ok(rear.b.damage[1]>0);
});

test('a near miss raises a shield without assigning damage',()=>{
 const w=impact(500,451);
 assert.ok(w.b.guard[1]>0);
 assert.equal(w.stats.misses,1);
 assert.equal(w.stats.hits+w.stats.blocks,0);
 assert.equal(w.b.damage[1],0);
});

test('a friendly actor at the actual landing point takes damage',()=>{
 const w=setup();
 w.s.units[1].side=w.s.units[0].side;
 w.air.push({id:w.s.units[0].id,t:0,until:2,x0:400,y0:450,x1:500,y1:450,bolt:false});
 w.s.time=2;landShots(w);
 assert.equal(w.stats.hits,1);
 assert.equal(w.stats.friendlyHits,1);
 assert.equal(w.b.cause[1],'missiles');
 assert.ok(w.b.damage[1]>0);
});
