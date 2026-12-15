import assert from 'node:assert/strict';
import {E} from './engine.js';
import {mapPresets,boardCheck} from './map-library.js';
import {prepareFreshTerrain} from './fresh-terrain.js';
import {getBattlefieldRegistry} from './battlefield-registry.mjs';
import {object,adaptNativeRegistry,ObjectIndex} from './battlefield-components.mjs';
const overlap=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
let seed=93425,rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
let objects=0,queries=0,indexMs=0,bruteMs=0,setupMs=0;
for(const p of mapPresets.filter(p=>p.key!=='alder')){
 const F=E.forMap(1200,900),s=F.create(p.seed,['sword'],['sword'],'adaptive',p.kind);prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);
 const r=adaptNativeRegistry(getBattlefieldRegistry(s,F));
 const start=performance.now(),idx=new ObjectIndex(r.objects);setupMs+=performance.now()-start;
 assert.equal(idx.objects.length,r.objects.length);objects+=r.objects.length;
 for(let n=0;n<1000;n++){
  const x=rng()*F.W,y=rng()*F.H,w=4+rng()*90,h=4+rng()*90,b=[x,y,x+w,y+h];
  let t=performance.now();const a=idx.query(b);indexMs+=performance.now()-t;
  t=performance.now();const expected=r.objects.filter(o=>o.components.visual&&overlap(o.components.visual.bounds,b));bruteMs+=performance.now()-t;
  assert.deepEqual(a,expected);queries++;
 }
 for(const o of r.objects)if(o.components.physical){assert(o.kind==='house');assert(idx.query([o.x,o.y,o.x,o.y],'physical').includes(o))}
}
const flower=object('decor:flower:1','flower',20,20,{visual:{asset:'flower',bounds:[19,19,21,21],layers:['ground-prop']},animation:{kind:'wind',period:2}});
const stone=object('stone:1','stone',20,20,{visual:{asset:'stone',bounds:[18,18,22,22]},physical:{shape:'circle',radius:1},cover:{height:0.8}});
const idx=new ObjectIndex([flower,stone]);assert.deepEqual(idx.query([19,19,21,21]),[flower,stone]);assert.deepEqual(idx.query([19,19,21,21],'physical'),[stone]);assert(Object.isFrozen(flower.components.animation));assert.throws(()=>new ObjectIndex([stone,stone]));assert.throws(()=>object('x','rock',0,0,{physical:{shape:'circle',radius:-1}}));
console.log('V33_COMPONENTS '+JSON.stringify({objects,queries,setupMs,indexMs,bruteMs,ratio:bruteMs/indexMs}));
