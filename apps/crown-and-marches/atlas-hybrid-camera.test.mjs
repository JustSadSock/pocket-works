import test from 'node:test';import assert from 'node:assert/strict';
import {HybridCameraGate} from './atlas-hybrid-camera.mjs';
test('first settled observation may arm without motion',()=>{const g=new HybridCameraGate();assert.equal(g.observe({x:0,y:0,zoom:1},0).moving,false);});
test('continuous pan and zoom stay moving; exactly one quiet handoff',()=>{const g=new HybridCameraGate();g.observe({x:0,y:0,zoom:1},0);for(let i=1;i<=60;i++)assert.equal(g.observe({x:i,y:0,zoom:1+i/120},i*16).moving,true);const p={x:60,y:0,zoom:1.5};assert.equal(g.observe(p,1139).moving,true);assert.deepEqual(g.observe(p,1140),{changed:false,moving:false,settled:true,quietMs:180});assert.equal(g.observe(p,1156).settled,false);assert.equal(g.observe({...p,zoom:1},1172).moving,true);});
test('invalid time and pose fail closed',()=>{const g=new HybridCameraGate();g.observe({x:0,y:0,zoom:1},2);assert.throws(()=>g.observe({x:0,y:0,zoom:1},1));assert.throws(()=>g.observe({x:0,y:0,zoom:0},3));});
