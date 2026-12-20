import test from 'node:test';
import assert from 'node:assert/strict';
import {curve,defaults,engraving,inks,path,presets,settings} from './model.mjs';
test('input is bounded without coercion',()=>assert.deepEqual(settings({x:0,y:'2',phase:900,decay:null,ink:3}),defaults));
test('all configured modes are deterministic, distinct and bounded',()=>{
 const paths=new Set();
 for(const preset of presets){
  const points=curve(preset);assert.deepEqual(points,curve(preset));assert.equal(points.length,900);
  assert.ok(points.flat().every(n=>n>=51&&n<=389));paths.add(path(points));
 }
 assert.equal(paths.size,4);
});
test('damping shrinks the maximum terminal radius',()=>{
 const low=curve({...defaults,decay:12}),high=curve({...defaults,decay:70});
 const radius=([x,y])=>Math.hypot(x-220,y-220);
 assert.ok(radius(high.at(-1))<.35*radius(low.at(-1)));
});
test('download path equals preview trace and remains valid standalone',()=>{
 const s={...defaults,ink:2};
 const out=engraving(s);assert.ok(out.includes('xmlns="http://www.w3.org/2000/svg"'));assert.ok(out.includes(path(curve(s))));
 assert.ok(out.includes(inks[2]));assert.equal(path(curve(s),0),'');
});
