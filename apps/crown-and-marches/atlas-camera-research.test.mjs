import test from 'node:test';
import assert from 'node:assert/strict';
import {readCameraResearchMode,cameraResearchMode,cameraChanged,cameraSnapshot,researchMapAllowed,cameraResearchEvent,cameraResearchReport} from './atlas-camera-research.mjs';
test('diagnostics require explicit local atlas review',()=>{
 for(const mode of ['baseline','no-install-finish','no-viewport-query','camera-unthrottle']){
  assert.equal(readCameraResearchMode({hostname:'localhost',search:`?atlas-review=1&camera-research=${mode}`}),mode);
  assert.equal(readCameraResearchMode({hostname:'example.com',search:`?atlas-review=1&camera-research=${mode}`}),null);
  assert.equal(readCameraResearchMode({hostname:'localhost',search:`?camera-research=${mode}`}),null);
 }
 assert.equal(readCameraResearchMode({hostname:'localhost',search:'?atlas-review=1&camera-research=unknown'}),null);
 assert.equal(cameraResearchMode,null);
 cameraResearchEvent('ignored',{});assert.equal(cameraResearchReport().events.length,0);
});
test('baseline scheduler truth table is unchanged',()=>{
 for(const speed of [0,1,4,8])for(const battle of [false,true])for(const elapsed of [0,16,75,76,100]){
  const args={speed,battle,elapsed,genesis:true,previous:null,current:{x:0,y:0,zoom:1},enabled:false};
  assert.equal(researchMapAllowed(args),!speed||battle||elapsed>75);
 }
});
test('unthrottle admits only changed Genesis camera, not every simulation update',()=>{
 const p={x:1,y:2,zoom:3},args={speed:4,battle:false,elapsed:16,genesis:true,previous:p,current:{...p},enabled:true};
 assert.equal(researchMapAllowed(args),false);
 for(const current of [{...p,x:2},{...p,y:3},{...p,zoom:4}]){
  assert.equal(researchMapAllowed({...args,current}),true);
  assert.equal(researchMapAllowed({...args,current,genesis:false}),false);
 }
 assert.equal(researchMapAllowed({...args,previous:null}),true);
 const snap=cameraSnapshot(p);p.x=9;assert.equal(cameraChanged(snap,p),true);
});
