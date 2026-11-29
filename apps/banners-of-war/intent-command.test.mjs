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
