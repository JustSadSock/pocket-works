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
