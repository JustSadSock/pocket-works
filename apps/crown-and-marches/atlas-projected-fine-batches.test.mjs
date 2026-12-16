import test from 'node:test';import assert from 'node:assert/strict';
import {canonicalFineBatches} from './atlas-projected-fine-batches.mjs';
import {tilePlan,tileFootprint,covers} from './atlas-projected-tiles.mjs';
const o={world:[0,0,192,128],scale:32,core:256,tilt:.28,range:{minZ:-1,maxZ:32}};
const tiles=tilePlan([0,0,32,32],o.scale,o.core);
test('aligned 2x2 groups share one canonical source',()=>{const b=canonicalFineBatches(tiles,o);assert.equal(b.length,4);assert.equal(b.reduce((n,g)=>n+g.tiles.length,0),16);for(const g of b)for(const t of g.tiles)assert.ok(covers(g.bounds,tileFootprint(t,o.scale,2,o.tilt,0,o.range,o.world)));});
test('source is stable for every subset and order',()=>{const all=canonicalFineBatches(tiles,o);for(const t of tiles){const one=canonicalFineBatches([t],o)[0],g=all.find(g=>g.tiles.some(x=>x.key===t.key));assert.deepEqual(one.bounds,g.bounds);assert.equal(one.key,g.key);}assert.equal(canonicalFineBatches(tiles.slice().reverse(),o).length,all.length);});
test('cap falls back to canonical single tile, never partial group',()=>{const t=tiles[0],one=canonicalFineBatches([t],{...o,groupSize:1})[0];const b=canonicalFineBatches([t],{...o,maxSamples:one.samples})[0];assert.equal(b.size,1);assert.deepEqual(b.bounds,one.bounds);assert.throws(()=>canonicalFineBatches([t],{...o,maxSamples:1}));});
test('edge groups include valid negative projected coordinates without crossing world bounds',()=>{const t=tilePlan([0,-8,8,0],o.scale,o.core)[0];const g=canonicalFineBatches([t],o)[0];assert.ok(covers(o.world,g.bounds));assert.ok(covers(g.bounds,tileFootprint(t,o.scale,2,o.tilt,0,o.range,o.world)));});
