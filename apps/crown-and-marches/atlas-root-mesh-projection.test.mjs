import test from 'node:test';import assert from 'node:assert/strict';
import {RootMeshProjection} from './atlas-root-mesh-projection.mjs';
const p={core:128,baseScale:16,tilt:.28,datum:0,publicRange:{minZ:-1,maxZ:32}};
const terrain=z=>({bounds:[0,0,8,16],lods:[{rows:2,cols:2,vertices:new Float32Array([0,0,z,8,0,z,0,16,z,8,16,z])}]});
test('select source whose point projects into its root tile',()=>{const m=new RootMeshProjection(p);m.add({key:'0:0',rect:[0,0,8,8]},terrain(2));m.add({key:'0:1',rect:[0,8,8,16]},terrain(1));assert.equal(m.height(4,4),2);assert.equal(m.height(4,12),1);assert.equal(m.height(4,12),1);assert.equal(m.report().queries,2);assert.equal(m.height(30,12),0);assert.equal(m.report().seamFallbacks,1);});
test('retain copied geometry only, enforce cap and clear scope',()=>{const t=terrain(2),m=new RootMeshProjection(p,48);m.add({key:'0:0',rect:[0,0,8,8]},t);t.lods[0].vertices.fill(0);assert.equal(m.height(4,4),2);assert.throws(()=>m.add({key:'0:1'},t));m.clear();assert.equal(m.report().bytes,0);assert.equal(m.height(4,4),0);});
