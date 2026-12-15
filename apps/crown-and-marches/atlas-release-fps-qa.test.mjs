import assert from 'node:assert/strict';
import test from 'node:test';
import {cameraTimingPass,continuousMotionPass,fpsReceipt,integrationTimingPass,legacyHybridLatencyReceipt} from './atlas-release-fps-qa.mjs';
const sample=(fps,opts={})=>({fps,rafFps:fps,p95:22,rafP95:25,errors:[],frames:Array(60).fill(1),advanced:60,restored:true,...opts});
for(const [engine,floor,cases] of [['webkit',30,[[29.99,false],[30,true],[54.99,true],[55,true]]],['chromium',55,[[54.99,false],[55,true]]]]){
 test(engine+' exact release floor and independent target',()=>{
  for(const [fps,pass] of cases){
   const m=sample(fps);
   assert.equal(integrationTimingPass(engine,m),pass);
   assert.equal(cameraTimingPass(engine,m),pass);
   assert.equal(continuousMotionPass(engine,m),pass);
   assert.deepEqual(fpsReceipt(engine,m.fps,m.rafFps),{minimumFps:floor,targetFps:55,metTarget:fps>=55});
  }
 });
 test(engine+' latency and delivery remain independent',()=>{
  assert.equal(integrationTimingPass(engine,sample(60,{p95:30.01})),false);
  assert.equal(cameraTimingPass(engine,sample(60,{p95:33.31})),false);
  assert.equal(cameraTimingPass(engine,sample(60,{rafP95:33.31})),false);
  assert.equal(cameraTimingPass(engine,sample(60,{rafFps:floor-.01})),false);
  assert.equal(continuousMotionPass(engine,sample(60,{advanced:59})),false);
  assert.equal(continuousMotionPass(engine,sample(60,{frames:Array(59),restored:false})),false);
 });
}

test('0.8.1 owner waiver is limited to WebKit fog zoom-stop and 34 ms',()=>{
 const input={version:'0.8.1',engine:'webkit',full:false,route:'zoom-stop',p95:34};
 assert.deepEqual(legacyHybridLatencyReceipt(input),{target:33.3,ceiling:34,p95:34,passed:true,approvedDeviation:true});
 for(const change of [{version:'0.8.2'},{engine:'chromium'},{full:true},{route:'zoom'},{route:'pan'},{p95:34.01},{p95:NaN}])assert.equal(legacyHybridLatencyReceipt({...input,...change}).passed,false);
 assert.equal(legacyHybridLatencyReceipt({...input,p95:33}).approvedDeviation,false);
});
