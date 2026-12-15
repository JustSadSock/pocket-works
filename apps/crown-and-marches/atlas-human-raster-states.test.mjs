import test from 'node:test';import assert from 'node:assert/strict';
import {RasterStateBank} from './atlas-human-raster-states.mjs';
import {regionalVisualSnapshot} from './atlas-human-regional-bake.mjs';
test('returning visibility state reuses only exact authorized image; mutation, scope, coverage and memory fail closed',()=>{
 const s={map:{land:new Uint8Array(64),resource:new Uint8Array(64)},road:new Uint8Array(64),bridge:new Uint8Array(64),district:new Uint8Array(64),development:new Float64Array(64)};
 const known=new Uint8Array(64).fill(1),fresh=known.slice(),infra=known.slice(),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i],cities:[],fog:true};
 const bank=new RasterStateBank(2,2*140*140*4),terrain={},geography={},visible=[27],current={a:2,d:2,e:0,f:0,origin:[0,0]};
 const snapshotOf=e=>regionalVisualSnapshot(s,opts,e.visible,8,e.snapshot.scopeCells);
 const make=()=>({...current,width:140,height:140,pad:20,project:(x,y)=>[x,y],camScale:50,scope:'p',terrain,geography,rasterRatio:1,visible,cells:new Set(visible),canvas:{width:140,height:140},snapshot:regionalVisualSnapshot(s,opts,visible,8,new Set([26,27,28]))});
 const args={scope:'p',terrain,geography,current,width:100,height:100,visible,scale:50,snapshotOf},a=make();bank.remember(a);
 infra[27]=0;assert.equal(bank.find(args),null);const b=make();bank.remember(b);
 infra[27]=1;assert.equal(bank.find(args),a);infra[27]=0;assert.equal(bank.find(args),b);
 assert.equal(bank.find({...args,scope:'q'}),null);assert.equal(bank.find({...args,terrain:{}}),null);assert.equal(bank.find({...args,visible:[40]}),null);assert.equal(bank.find({...args,scale:70}),null);
 s.road[27]=1;assert.equal(bank.find(args),null);const c=make();bank.remember(c);assert.equal(bank.entries.length,2);assert.ok(!bank.entries.includes(a));assert.ok(bank.byteLength()<=bank.maxBytes);
 known[28]=0;assert.equal(bank.find(args),null);known[28]=1;assert.equal(bank.find(args),c);
 bank.clear();assert.equal(bank.byteLength(),0);assert.equal(bank.find(args),null);
});
test('reduced-resolution and over-budget images are never retained',()=>{const bank=new RasterStateBank(2,400);bank.remember({rasterRatio:.85,canvas:{width:5,height:5}});bank.remember({rasterRatio:1,canvas:{width:11,height:10}});assert.equal(bank.entries.length,0);});
