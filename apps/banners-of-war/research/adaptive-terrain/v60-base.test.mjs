import assert from 'node:assert/strict';
import {LayeredTerrain} from './layered-terrain-v52.mjs';
import {tilesFor} from './adaptive-tiles.mjs';
const width=512,height=512,base={sx:0,sy:0,ex:512,ey:512},left={sx:0,sy:0,ex:32,ey:32},right={sx:480,sy:480,ex:512,ey:512};
const tiles={};for(const level of [2,4,8,16,32])for(const t of tilesFor(base,width,height,level))tiles[t.id]={ground:{},foliage:t.i%2?{}:null,buildings:null};
const pack={revision:'v60',width,height,core:512,gutter:4,tiles};
const budget=16*1048576;let open=0;
const load=async(t,r)=>Object.fromEntries(Object.entries(r).map(([p,v])=>[p,v?{width:t.w*t.level+8,height:t.h*t.level+8,close(){open--}}:null]).map(([p,v])=>{if(v)open++;return [p,v]}));
const r=new LayeredTerrain({width,height,budget,load,warmBase:true});r.setPack(pack);
const settle=async(rect,d)=>{for(let i=0;i<200;i++){r.update(rect,d);await new Promise(q=>setImmediate(q));if(!r.active)break}return r.status()};
let s=await settle(left,32);assert.equal(s.baseTotal,4);assert.equal(s.baseReady,4);assert.equal(s.covered,s.total);assert(s.peakAccounted<=budget);
for(let i=0;i<10;i++){const rect=i%2?left:right;r.update(rect,32);s=r.status();assert.equal(s.covered,s.total);assert.equal(s.baseReady,4);await settle(rect,32);assert(r.status().peakAccounted<=budget)}
r.reset();await new Promise(q=>setImmediate(q));assert.equal(open,0);assert.equal(r.bytes,0);
const partial=new LayeredTerrain({width,height,budget,load,warmBase:true});partial.setPack({...pack,tiles:{'2/0/0':tiles['2/0/0']}});assert.equal(partial.status().baseTotal,0);partial.reset();
const small=new LayeredTerrain({width,height,budget:4*1048576,load,warmBase:true});small.setPack(pack);assert.equal(small.status().baseTotal,0);small.reset();
console.log('V60 PASS: complete base warmed, retained across pans, bounded cache, cleanup, sparse and low-budget fallback');
