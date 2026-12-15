import test from 'node:test';import assert from 'node:assert/strict';
import {HumanObstacleIndex} from './atlas-human-obstacle-index.mjs';
import {FieldRenderBank,unifiedFieldGeometry} from './atlas-human-field-render.mjs';
import {culturalParcels} from './atlas-cultural-landscape.mjs';
test('field-local obstacle signature ignores distant towns but detects all local geometry changes',()=>{
 const build=(nearX,farX,reverse=false)=>{const z=new HumanObstacleIndex();const items=[()=>z.circle('building',nearX,3.4,.08),()=>z.circle('building',farX,12,.4),()=>z.segment('street',[2.95,3.5],[3.03,3.5]),()=>z.circle('wall',3.5,3.5,.5)];for(const fn of reverse?items.reverse():items)fn();return z;};
 const a=build(3.5,12),b=build(3.5,15,true),c=build(3.6,12);
 assert.deepEqual(a.fieldOccupancy(3,3),b.fieldOccupancy(3,3));assert.notDeepEqual(a.fieldOccupancy(3,3),c.fieldOccupancy(3,3));
 for(let y=3;y<4;y+=.02)for(let x=3;x<4;x+=.02)for(const [kind,margin] of [['building',.04],['street',.07]])assert.equal(a.near(kind,x,y,margin),b.near(kind,x,y,margin));
 const boundary=new HumanObstacleIndex();boundary.circle('building',2.92,3.5,.07);assert.ok(boundary.fieldOccupancy(3,3).length);assert.equal(boundary.fieldOccupancy(8,8).length,0);
});
test('cached render geometry is exactly equal to fresh geometry and keyed by cell and plan identity',()=>{
 const i=27,env={width:8,eligible:()=>true,dry:()=>true,occupied:()=>false,grade:()=>0};
 const fields=culturalParcels(i,env,.7,0),bank=new FieldRenderBank();
 assert.ok(fields.length);
 for(const f of fields){const a=bank.get(f,i),b=unifiedFieldGeometry(f,i);assert.deepEqual(a,b);assert.equal(bank.get(f,i),a);assert.deepEqual(bank.get(f,i+1),unifiedFieldGeometry(f,i+1));assert.notEqual(bank.get({...f},i),a);assert.equal(unifiedFieldGeometry(f,i,false).rows.length,0);}
 assert.equal(bank.report().hits,fields.length);assert.equal(bank.report().misses,fields.length*3);
});
