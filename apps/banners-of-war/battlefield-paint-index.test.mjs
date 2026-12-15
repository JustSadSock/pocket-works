import assert from 'node:assert/strict';
import {E} from './engine.js';
import {mapPresets,boardCheck} from './map-library.js';
import {prepareFreshTerrain} from './fresh-terrain.js';
import {chronicles,createHistorical} from './chronicles.js';
import {getBattlefieldRegistry,treePaintRows} from './battlefield-registry.mjs';
import {indexedTreePaintRows} from './battlefield-paint-index.mjs';
let seed=154311,rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
let count=0,scan=0,indexed=0,cold=0,selected=0;
const fixtures=[];
for(const p of mapPresets.filter(p=>p.key!=='alder')){
 const F=E.forMap(1200,900),s=F.create(p.seed,['sword'],['sword'],'adaptive',p.kind);
 prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);fixtures.push([s,F]);
}
for(const d of chronicles){const s=createHistorical(E,d.id,{scale:'compact',side:1});fixtures.push([s,E.forState(s)])}
for(const [s,F] of fixtures){
 const r=getBattlefieldRegistry(s,F),start=performance.now();
 assert.deepEqual(indexedTreePaintRows(r,[0,0,F.W,F.H]),treePaintRows(r,[0,0,F.W,F.H]));cold+=performance.now()-start;
 for(let n=0;n<500;n++){
  const w=32+rng()*128,h=32+rng()*128,box=[rng()*(F.W-w),rng()*(F.H-h),w,h];
  let t=performance.now();const a=treePaintRows(r,box);scan+=performance.now()-t;t=performance.now();const b=indexedTreePaintRows(r,box);indexed+=performance.now()-t;
  assert.deepEqual(a,b);selected+=b.length;count++;
 }
}
assert.equal(count,8500);console.log('V33_INDEXED '+JSON.stringify({count,selected,scan,indexed,cold,ratio:scan/indexed}));
