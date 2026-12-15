import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {E} from './engine.js';
import {mapPresets,boardCheck} from './map-library.js';
import {prepareFreshTerrain} from './fresh-terrain.js';
import {getBattlefieldRegistry} from './battlefield-registry.mjs';
import {createPhysicalQuery} from './battlefield-physical.mjs';
import {StaticObstacleIndex} from './battlefield-static-obstacles.mjs';
let seed=0x1347a2f9;
const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
function circleHit(a,b,o,pad){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 if(!len)return Math.hypot(a.x-o.x,a.y-o.y)<=o.radius+pad;
 const ux=dx/len,uy=dy/len,t=Math.max(0,Math.min(len,(o.x-a.x)*ux+(o.y-a.y)*uy));
 return Math.hypot(a.x+t*ux-o.x,a.y+t*uy-o.y)<=o.radius+pad;
}
const result=[];
for(const p of mapPresets.filter(p=>['forest','meadow','marsh'].includes(p.key))){
 const F=E.forMap(1200,900),s=F.create(p.seed,['sword'],['sword'],'adaptive',p.kind);prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);
 const r=getBattlefieldRegistry(s,F),houses=r.houses.filter(h=>h.art==='croft-v1').map(h=>({id:h.id,kind:'house',x:h.x,y:h.y,shape:'rect',length:h.length,width:h.width,angle:h.angle,authority:'existing-croft'}));
 // Test-only radii, deliberately independent of canopy size; never a release
 // collision policy or a claim about actual trunk geometry.
 const circles=r.trees.map((t,i)=>({id:t.id,x:t.x,y:t.y,shape:'circle',radius:[.25,.4,.65][i%3]})),rows=[...houses,...circles];
 const houseRef=createPhysicalQuery({schema:1,units:'metres',objects:houses});
 const ts=performance.now(),index=new StaticObstacleIndex(rows),build=performance.now()-ts;
 const samples=[];
 for(let i=0;i<16000;i++){
  const o=i%3?rows[Math.floor(rand()*rows.length)]:null;
  const a={x:o?o.x+(rand()-.5)*8:rand()*F.W,y:o?o.y+(rand()-.5)*8:rand()*F.H},theta=rand()*Math.PI*2,len=i%17===0?0:i%19===0?40:rand()*3;
  samples.push([a,{x:a.x+len*Math.cos(theta),y:a.y+len*Math.sin(theta)},[0,.2,.45,.8,1.5][i%5]]);
 }
 let t=performance.now();
 const expected=samples.map(([a,b,pad])=>houseRef.segment(a,b,pad).length>0||circles.some(o=>circleHit(a,b,o,pad)));const brute=performance.now()-t;
 const measured=[];let count=0;
 for(let round=0;round<5;round++){
  t=performance.now();const actual=samples.map(([a,b,pad])=>index.blocked(a.x,a.y,b.x,b.y,pad));measured.push(performance.now()-t);
  assert.deepEqual(actual,expected);count=actual.filter(Boolean).length;
 }
 measured.sort((a,b)=>a-b);result.push({map:p.key,objects:rows.length,circles:circles.length,houses:houses.length,segments:samples.length,blocked:count,buildMs:build,bruteMs:brute,indexMs:measured[2],ratio:brute/measured[2]});
}
const empty=new StaticObstacleIndex([]);assert(!empty.blocked(0,0,100,100));assert.throws(()=>empty.blocked(0,0,1,1,3));
const circle=new StaticObstacleIndex([{id:'t',shape:'circle',x:0,y:0,radius:1}]);assert(circle.blocked(-2,1,2,1));assert(!circle.blocked(-2,1.001,2,1.001));assert(circle.blocked(-2,1.5,2,1.5,.5));
const rotated=new StaticObstacleIndex([{id:'h',shape:'rect',x:0,y:0,length:10,width:2,angle:Math.PI/4}]);assert(rotated.blocked(-6,-6,6,6));assert(!rotated.blocked(-6,6,-4,4));
console.log('V45_STATIC '+JSON.stringify(result));
