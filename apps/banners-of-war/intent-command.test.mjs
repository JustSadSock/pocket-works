import test from 'node:test';
import assert from 'node:assert/strict';
import {E} from './engine.js';
import {createCustom,PRESETS} from './custom-battle.js';
import {compileIntent,changeFirePermission,squareFrontage} from './command-advice.js';
const army={roster:[...PRESETS.compact],size:1,quality:'regular'};
const battle=()=>createCustom({seed:'Ashford muster',front:'field',landscape:'plain',objective:'time',seconds:360,armies:[army,army],style:'adaptive',difficulty:'commander',fog:false,campaign:false,observer:false});
test('intent uses legacy kinds and a bounded ranged approach, not a melee charge',()=>{
 const s=battle(),F=E.forState(s),u=s.units.find(u=>u.side===0&&u.type==='archer'),t={id:101,x:u.x+300,y:u.y},before=JSON.stringify(s),base={verb:'attack',prior:u.order,unit:u,spec:F.spec(u),target:t,angle:F.angle};
 const o=compileIntent({...base,options:{intensity:'charge',pursuit:true}});
 assert.equal(o.kind,'shoot');assert.equal(o.target,t.id);assert(o.path.length===1);assert(Math.abs(F.dist(o.path[0],t)-F.spec(u).range*.82)<1e-7);assert.equal(JSON.stringify(s),before);
 const near=compileIntent({...base,target:{...t,x:u.x+50}});assert.equal(near.path.length,0);
 const foot=s.units.find(u=>u.side===0&&u.type==='spear'),a={...base,unit:foot,spec:F.spec(foot),prior:foot.order};
 assert.equal(compileIntent({...a,options:{intensity:'charge'}}).kind,'charge');
 assert.equal(compileIntent({...a,options:{intensity:'advance'}}).kind,'advance');
 assert.equal(compileIntent({...a,target:{...t,rout:true}}).target,undefined);
 assert.equal(compileIntent({...a,target:{...t,rout:true},options:{pursuit:true}}).kind,'pursue');
 assert.equal(compileIntent({...a,verb:'hold',options:{posture:'brace'}}).kind,'brace');
 assert.equal(compileIntent({...a,verb:'move',path:[t],options:{navigation:true}}).nav,true);
});
test('fire permission preserves route, conditional stages and original input',()=>{
 const prior={kind:'move',path:[{x:120,y:240}],group:'group-0-1',stages:[{kind:'brace',when:'complete',group:'group-0-1'}]},snapshot=JSON.stringify(prior);
 const o=changeFirePermission(prior,false);assert.equal(JSON.stringify(prior),snapshot);assert.deepEqual(o.path,prior.path);assert.equal(o.group,prior.group);assert.equal(o.stages[0].when,'complete');assert.equal(o.stages[0].fireAllowed,false);
 assert.equal(changeFirePermission(o,true).fireAllowed,true);assert.equal(changeFirePermission({kind:'cease'},true).kind,'hold');
});
test('real physical square uses the original regiment population and sector geometry',()=>{
 const s=battle(),F=E.forState(s),u=s.units.find(u=>u.side===0&&u.type==='spear'),before=JSON.stringify(u),q=squareFrontage(F,u),next={...u,form:'block',cols:q.cols};
 assert(q.exact);assert.equal(q.cols,11);assert(Math.abs(F.dims(next).w-F.dims(next).d)<1e-6);assert.equal(next.n,u.n);assert.equal(JSON.stringify(u),before);
 assert(Math.abs(F.bodies(next).reduce((n,b)=>n+b.n,0)-u.n)<1e-6);
});
test('only explicitly versioned shooting paths move: legacy shoot stays put',()=>{
 const s=battle(),F=E.forState(s),u=s.units.find(u=>u.side===0&&u.type==='archer');
 for(const v of s.units){v.order={kind:'hold',path:[],a:v.a};v.v=0}
 const path=[{x:u.x+100,y:u.y}],legacy=F.snapshot(s),intent=F.snapshot(s);
 F.prepare(legacy,{[u.id]:{kind:'shoot',path,a:u.a}});F.prepare(intent,{[u.id]:{kind:'shoot',path,a:u.a,intentVersion:1}});
 for(let i=0;i<20;i++){F.step(legacy);F.step(intent)}
 assert(F.dist(legacy.units.find(v=>v.id===u.id),u)<.01);assert(F.dist(intent.units.find(v=>v.id===u.id),u)>1);
});

// Actual physics fixtures: target relocation and rout are applied between steps.
function encounter(type='spear',distance=100){
 const s=battle(),F=E.forState(s),u=s.units.find(v=>v.side===0&&v.type===type),v=s.units.find(v=>v.side===1&&v.type==='spear');
 s.units=s.units.filter(q=>q===u||q===v||q.type==='guard');
 for(const q of s.units){q.order={kind:'hold',path:[],a:q.a};q.program=[];q.v=0;q.contact=0;q.rout=false;q.morale=90}
 Object.assign(u,{x:150,y:350,a:0,fatigue:40,cohesion:75});Object.assign(v,{x:150+distance,y:350,a:Math.PI});for(const q of s.units.filter(q=>q.type==='guard')){q.x=q.side?1000:100;q.y=650}
 return {s,F,u,v};
}
const authored=(F,u,v,options={})=>compileIntent({verb:'attack',prior:u.order,unit:u,spec:F.spec(u),target:v,options,angle:F.angle});
const ticks=(F,s,n)=>{for(let i=0;i<n;i++)F.step(s)};
test('v2 pursuit permission survives target rout, cautious advance retains moving target',()=>{
 for(const allow of [false,true]){const {s,F,u,v}=encounter();const o=authored(F,u,v,{pursuit:allow,intensity:'advance'});assert.equal(o.kind,'advance');assert.equal(o.target,v.id);assert.equal(o.allowPursuit,allow);F.prepare(s,{[u.id]:o});v.y+=45;ticks(F,s,16);assert(u.a>.05);v.rout=true;const x=u.x,y=u.y;ticks(F,s,20);const moved=Math.hypot(u.x-x,u.y-y);assert(allow?moved>1:moved<.01);}
});
test('v2 ranged approach reacquires visible moving target within fixed leash, stops on concealment',()=>{
 const {s,F,u,v}=encounter('archer',100),o=authored(F,u,v);F.prepare(s,{[u.id]:o});ticks(F,s,4);const x=u.x;v.x+=125;ticks(F,s,20);assert(u.x>x+1);assert.equal(u.order.kind,'shoot');assert(u.x-x<o.approachLimit+1);
 s.fog=true;s.vision=[s.units.filter(q=>q.side===0).map(q=>q.id),[]];s.visionTime=s.time+100;const px=u.x,py=u.y;ticks(F,s,8);assert(Math.hypot(u.x-px,u.y-py)<.01);
});
test('actual ammo silence and resume, stage inheritance and explicit stage override',()=>{
 const {s,F,u,v}=encounter('archer',60);const base=authored(F,u,v),off=changeFirePermission(base,false);F.prepare(s,{[u.id]:{...off,stages:[{kind:'hold',path:[],when:'time',seconds:2,intentVersion:2}]}});
 const ammo=u.ammo;ticks(F,s,20);assert.equal(u.ammo,ammo);assert.equal(u.order.fireAllowed,false);
 const restored=JSON.parse(JSON.stringify(s)),ru=restored.units.find(q=>q.id===u.id);F.prepare(restored,{[u.id]:changeFirePermission(ru.order,true)});ticks(F,restored,24);assert(ru.ammo<ammo);
 const other=encounter('archer',60);F.prepare(other.s,{[other.u.id]:{...changeFirePermission(authored(other.F,other.u,other.v),false),stages:[{kind:'hold',path:[],when:'time',seconds:2,intentVersion:2,firePolicyVersion:1,fireAllowed:true}]}});ticks(other.F,other.s,24);assert(other.u.ammo<ammo);
});
test('safe v2 holding restores condition without changing legacy hold; saved round is deterministic',()=>{
 const {s,F,u,v}=encounter('spear',350);const old=F.snapshot(s);F.prepare(s,{[u.id]:{kind:'hold',path:[],intentVersion:2,a:0}});ticks(F,s,40);ticks(F,old,40);const ou=old.units.find(q=>q.id===u.id);assert(u.cohesion>ou.cohesion);assert(u.fatigue<ou.fatigue);assert.equal(u.recovery,'rest');
 const restored=JSON.parse(JSON.stringify(s));const left=F.resolveHeadless(s,{},false),right=F.resolveHeadless(restored,{},false);assert.deepEqual(left,right);
});

test('v2 completion stage waits for tracked approach, then transitions on visible target in range',()=>{
 const {s,F,u,v}=encounter('archer',220),o=authored(F,u,v);F.prepare(s,{[u.id]:{...o,stages:[{kind:'hold',path:[],when:'complete',intentVersion:2}]}});ticks(F,s,8);assert.equal(u.order.kind,'shoot');assert.equal(u.program.length,1);v.x=u.x+100;v.y=u.y;ticks(F,s,8);assert.equal(u.order.kind,'hold');assert.equal(u.program.length,0);
 const other=encounter();const attack=authored(other.F,other.u,other.v,{intensity:'advance',pursuit:false});other.F.prepare(other.s,{[other.u.id]:{...attack,stages:[{kind:'brace',path:[],when:'complete',intentVersion:2}]}});ticks(other.F,other.s,8);assert.equal(other.u.order.kind,'advance');other.v.rout=true;ticks(other.F,other.s,8);assert.equal(other.u.order.kind,'brace');
});
