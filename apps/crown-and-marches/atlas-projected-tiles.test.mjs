import test from 'node:test';import assert from 'node:assert/strict';
import {projectedRect,tilePlan,tileFootprint,covers,destination,nominalBytes} from './atlas-projected-tiles.mjs';
test('projection tile rectangles cover physical viewport at fractional poses',()=>{
 let cases=0;
 for(const tilt of [0,.28,.54])for(const s of [2,9,19,58,125])for(let i=0;i<200;i++){
  const view={x:(i*13%117)-20.3,y:(i*17%93)-12.1,s},viewport={x:23,y:31,width:844,height:390},r=projectedRect(view,tilt,viewport),tiles=tilePlan(r,s,256);
  const bounds=[Math.min(...tiles.map(t=>t.rect[0])),Math.min(...tiles.map(t=>t.rect[1])),Math.max(...tiles.map(t=>t.rect[2])),Math.max(...tiles.map(t=>t.rect[3]))];assert.ok(covers(bounds,r));assert.equal(new Set(tiles.map(t=>t.key)).size,tiles.length);
  for(const t of tiles){const [x,y,w,h]=destination(t,r,s);assert.ok(Math.abs(w-256)<1e-8&&Math.abs(h-256)<1e-8);assert.ok(x<844+1e-8&&x+w>-1e-8&&y<390+1e-8&&y+h>-1e-8);}
  cases++;
 }
 assert.equal(cases,3000);
});
test('footprint includes both projected elevation extrema and gutter',()=>{
 const t={rect:[10,20,30,40]},range={minZ:-.035,maxZ:12},f=tileFootprint(t,16,2,.28,0,range,[0,0,100,100]);
 assert.ok(f[0]<10&&f[2]>30);for(const z of [range.minZ,range.maxZ])for(const y of [20-.125,40+.125]){const worldY=(y+z*.28)/Math.sqrt(1-.28*.28);assert.ok(worldY>=f[1]-1e-9&&worldY<=f[3]+1e-9);}
 assert.equal(covers([0,0,100,100],f),true);assert.equal(covers([11,0,100,100],f),false);
});
test('budget includes color slots and shared depth',()=>{assert.equal(nominalBytes(1,256,2),260*260*6);assert.equal(nominalBytes(32,256,2),260*260*130);assert.throws(()=>tilePlan([0,0,1,1],0));});
