import test from 'node:test';
import assert from 'node:assert/strict';
import {radialChoices} from './radial-orders.js';
const cases=[
 [false,false,false,['advance','move','run'],[true,true,true],'review-move-banner'],
 [false,true,true,['advance','move','run'],[true,true,true],'review-move-banner'],
 [true,false,false,['advance','attack','charge'],[true,true,true],'attack-blade'],
 [true,true,true,[null,'shoot',null],[false,true,false],'review-shoot-recurve'],
 [true,true,false,[null,'shoot',null],[false,false,false],'review-shoot-recurve']
];
for(const [enemy,ranged,ammo,kinds,enabled,sign] of cases)test(`3A3 native choices ${enemy}/${ranged}/${ammo}`,()=>{const r=radialChoices(enemy,ranged,ammo);assert.deepEqual(r.map(x=>x.kind),kinds);assert.deepEqual(r.map(x=>x.enabled),enabled);assert.equal(r[1].sign,sign)});

import {approachBends,approachOrder} from './radial-orders.js';
import {E} from './engine.js';
test('a drawn attack preserves its bend, then activates the moving target',()=>{
 const s=E.create('curve',['spear'],['sword'],'adaptive','dry-plain');
 const unit=s.units.find(u=>u.id===0),enemy=s.units.find(u=>u.id===100);
 Object.assign(unit,{x:100,y:200});Object.assign(enemy,{x:400,y:200});
 assert.deepEqual(approachBends(unit,[{x:250,y:205}],enemy),[]);
 const bend={x:240,y:300},path=approachBends(unit,[bend,{x:320,y:250}],enemy);
 assert.deepEqual(path,[bend]);
 const order=approachOrder(unit,path,{kind:'attack',target:enemy.id,path:[]},E.angle);
 E.prepare(s,{[unit.id]:order});
 assert.equal(unit.order.kind,'move');
 assert.equal(unit.order.target,undefined);
 assert.equal(E.condition(s,unit,s.units,unit.program[0]),false);
 unit.order.path=[];enemy.y+=50;
 E.step(s);
 assert.equal(unit.order.kind,'attack');
 assert.equal(unit.order.target,enemy.id);
});
