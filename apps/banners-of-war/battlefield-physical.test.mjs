import assert from 'node:assert/strict';
import {physicalSnapshot,createPhysicalQuery} from './battlefield-physical.mjs';
import {object} from './battlefield-components.mjs';
const r={schema:2,source:'native-atlas',seed:'test',bounds:{width:100,height:100},objects:[
 object('house','house',50,50,{physical:{shape:'rect',length:10,width:4,angle:Math.PI/4,authority:'existing-croft'}}),
 object('tree','tree',10,10,{visual:{bounds:[0,0,20,20]}}),
 object('future','stone',70,70,{physical:{shape:'circle',radius:2}})]};
const s=physicalSnapshot(r);assert.equal(s.objects.length,1);assert.deepEqual(s,JSON.parse(JSON.stringify(s)));
const q=createPhysicalQuery(s);
assert.equal(q.segment({x:0,y:50},{x:100,y:50})[0].id,'house');
assert.deepEqual(q.segment({x:0,y:0},{x:10,y:10}),[]);
assert.deepEqual(q.segment({x:50,y:50},{x:50,y:50}),[{id:'house',t:0}]);
assert.deepEqual(q.segment({x:0,y:56},{x:100,y:56}),[]);
assert.equal(q.segment({x:0,y:56},{x:100,y:56},2)[0].id,'house');
assert.throws(()=>q.segment({x:0,y:0},{x:1,y:1},-1));
console.log('V34_CONTRACT PASS rotated footprint, point, segment, padded query, visual-only exclusion');

for(const [a,b,r] of [[{x:-1e6,y:50},{x:1e6,y:50},0],[{x:50,y:50},{x:50,y:50},0],[{x:0,y:0},{x:10,y:10},.5],[{x:0,y:56},{x:100,y:56},2]]){
 assert.equal(q.blocked(a,b,r),q.segment(a,b,r).length>0);
}
assert.throws(()=>q.blocked({x:0,y:0},{x:1,y:1},-1));
