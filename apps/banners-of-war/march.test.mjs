import {createCustom} from './custom-battle.js';
import {resolveAstra} from './astra/resolve.js';
import {ATLAS_PROFILE} from './battlefield-physical.mjs';
import {E} from './engine.js';
const army={roster:['pike','spear','sword','archer'],size:.75,quality:'regular'};
function setup(){
 const s=createCustom({landscape:'dry-plain',seed:'atlas1-k3zuf8dmg8qhr',objective:'battle',armies:[army,army],style:'adaptive',difficulty:'commander',rules:'coordinated',front:'field',seconds:360,observer:false,campaign:false});
 Object.assign(s,{marchAssist:1,astra:true,astraEngineProfile:ATLAS_PROFILE,aiTactics:'field-v1'});
 for(const u of s.units.filter(u=>!u.side))Object.assign(u,{x:[240,274,190,190,160][u.id],y:[450,450,550,350,450][u.id],a:0,order:{kind:'hold',path:[],a:0}});
 return s;
}
import test from 'node:test';
import assert from 'node:assert/strict';
import {guide} from './astra/orders.js';
import {marchNotice} from './command-advice.js';

test('Astra bypasses stationary spears without pushing them or losing the next attack',()=>{
 let s=setup();
 const path=[{x:350,y:450}],attack={kind:'attack',target:100,when:'complete',path:[]};
 for(let i=0;i<5;i++){
  const orders=i?{}:{0:{kind:'move',path,stages:[attack]}};
  s=resolveAstra(s,orders,false,{},false,true).state;
  const [u,v]=s.units;
  assert.ok(Math.hypot(v.x-274,v.y-450)<2);
  if(!i){
   assert.match(marchNotice(u),/Обходит свой полк №2/);
   assert.deepEqual(u.order.path,path);
   assert.equal(u.program[0].target,100);
   s=structuredClone(s);
  }
  if(u.order.kind==='attack')break;
 }
 assert.equal(s.units[0].order.kind,'attack');
 assert.equal(s.units[0].order.target,100);
 assert.equal(s.units[0].march,undefined);
});
test('Crossing traffic yields briefly then seeks a bypass without editing waypoints',()=>{
 const s=setup(),F=E.forState(s),[u,v]=s.units;
 F.prepare(s,{1:{kind:'move',path:[{x:400,y:450}]}});
 Object.assign(v,{x:240});Object.assign(u,{x:274,order:{kind:'move',path:[{x:274,y:520}]}});
 guide(s,F,v,.2);
 assert.match(marchNotice(v),/Уступает дорогу полку №1/);
 s.time+=6;
 guide(s,F,v,.2);
 assert.equal(v.navStatus,'detour');
 u.y=540;s.time+=2;
 guide(s,F,v,.2);
 assert.equal(v.navStatus,'free');
 assert.deepEqual(v.order.path,[{x:400,y:450}]);
});
test('No safe flank means wait, then resume on a clear corridor',()=>{
 const s=setup(),F=E.forState(s),u=s.units[0];
 F.prepare(s,{0:{kind:'advance',path:[{x:340,y:450}]}});
 const wet={...F,sample:()=>({water:true,move:.2})};
 assert.ok(guide(s,wet,u,.2).hold);
 assert.match(marchNotice(u),/Проход закрыт полком №2/);
 s.units[1].y=550;s.time+=2;
 assert.ok(guide(s,F,u,.2).vx>0);
 assert.equal(marchNotice(u),'');
});
test('Reissuing a form preserves progress, cancellation stops the pending change and width persists',()=>{
 const s=setup(),F=E.forState(s),u=s.units[0],cols=u.cols,form=u.form;
 const set=form=>F.prepare(s,{0:{kind:'hold',path:[],form,cols}});
 set('block');guide(s,F,u,.2);
 const left=u.reshape;
 assert.ok(left>0);set('block');assert.equal(u.reshape,left);
 set(form);assert.equal(u.reshape,0);assert.equal(u.nextForm,undefined);
 set('block');guide(s,F,u,20);
 assert.equal(u.form,'block');assert.equal(u.cols,cols);
});

test('A physically stalled detour tries the opposite flank after eight seconds',()=>{
 const s=setup(),F=E.forState(s),u=s.units[0];
 F.prepare(s,{0:{kind:'move',path:[{x:350,y:450}]}});
 guide(s,F,u,.2);
 const first=u.march.point.flank;
 s.time=4;guide(s,F,u,.2);
 assert.equal(u.march.point.flank,first);
 s.time=8;guide(s,F,u,.2);
 assert.equal(u.march.point.flank,-first);
});
