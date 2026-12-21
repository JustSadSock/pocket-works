import test from 'node:test';
import assert from 'node:assert/strict';
import {watchQuietRound} from './quiet-round.js';

const field={DT:.25,STEPS:120,alive:u=>u.n>=1,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),spec:()=>({speed:2})};
const own={id:0,side:0,x:0,y:0,n:60,cohesion:90,fatigue:0,ammo:0,order:{kind:'move',path:[{x:100,y:0}]}};
const unseen=new Proxy({side:1},{get(target,key){assert.equal(key,'side');return target[key]}});
const snapshot=(changes={},world={})=>({fog:true,vision:[[0],[]],units:[{...own,...changes},unseen],...world});

test('requires every full native tick and ignores hidden enemy condition and fire',()=>{
 const w=watchQuietRound(snapshot(),field);
 for(let i=1;i<120;i++)w.observe(snapshot({x:i*.5},{shots:[{id:101}]}),.25);
 assert.equal(w.result(),'unknown');
 w.observe(snapshot({x:60}),.25);
 assert.equal(w.result(),'quiet');
});

test('latches significant events even when a later tick looks quiet',()=>{
 for(const [change,world,reason] of [
  [{contact:1},{},'contact'],[{n:59.99},{},'loss'],[{cohesion:34.99},{},'formation'],
  [{rout:true},{},'formation'],[{order:{kind:'move',path:[]}},{},'order'],
  [{},{vision:[[0,101],[]]},'sighting'],[{},{result:'win'},'result'],
  [{},{shots:[{id:0}]},'contact']
 ]){
  const w=watchQuietRound(snapshot(),field);
  w.observe(snapshot(change,world),.25);w.observe(snapshot({x:1}),.25);
  assert.equal(w.result(),reason);
 }
});

test('fails closed without visibility or with unsupported orders',()=>{
 const w=watchQuietRound(snapshot({},{vision:null}),field);
 assert.equal(w.result(),'unknown');
 const unsupported=watchQuietRound(snapshot({order:{kind:'move',nav:true,path:[{x:100,y:0}]}}),field);
 assert.equal(unsupported.result(),'unknown');
});

test('a marked delay or persistently slow route progress blocks the next round',()=>{
 const marked=watchQuietRound(snapshot(),field);
 for(let i=1;i<=8;i++)marked.observe(snapshot({x:i*.2,delay:'terrain'}),.25);
 assert.equal(marked.result(),'delay');
 const stalled=watchQuietRound(snapshot(),field);
 for(let i=1;i<=24;i++)stalled.observe(snapshot(),.25);
 assert.equal(stalled.result(),'delay');
});

test('Astra completes a quiet round in 300 tenths of a second',()=>{
 const s=snapshot({order:{kind:'hold',path:[]}});
 const w=watchQuietRound(s,field);
 for(let i=1;i<300;i++)w.observe(s,.1);
 assert.equal(w.result(),'unknown');
 w.observe(s,.1);
 assert.equal(w.result(),'quiet');
});
