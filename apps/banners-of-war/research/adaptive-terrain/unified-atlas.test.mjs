import test from 'node:test';
import assert from 'node:assert/strict';
import {LayeredTerrain} from './layered-terrain-v52.mjs';
import {tilesFor} from './adaptive-tiles.mjs';
import {selectTerrainSource} from './terrain-pipeline.mjs';

const rect={sx:256,sy:256,ex:512,ey:512};
const idle=()=>new Promise(resolve=>setImmediate(resolve));
test('a zoom never publishes an incomplete set of sharper tiles',async()=>{
 const observations=[];
 const cache=new LayeredTerrain({width:1200,height:900,warmBase:true,limit:32,budget:112*1048576,
  generatedRecord:()=>({ground:true,foliage:true,buildings:false,generated:true}),
  load:async t=>{const bmp=()=>({width:t.w*t.level+8,height:t.h*t.level+8,close(){}});
   return {ground:bmp(),foliage:bmp()}},
  wake:()=>{const frame=cache.snapshot();observations.push([...new Set(frame.map(e=>e.entry?.tile.level??0))])}
 });
 cache.setPack({revision:'test',width:1200,height:900,core:512,gutter:4,tiles:{}});
 cache.update({sx:0,sy:0,ex:1200,ey:900},1);await idle();
 assert.equal(cache.status().baseReady,20);
 cache.update(rect,7);await idle();
 assert.equal(cache.status().displayLevel,8);
 assert.equal(cache.status().ready,tilesFor(rect,1200,900,8).length);
 assert(observations.every(levels=>levels.length===1));
 assert(cache.halo.length>0&&cache.halo.some(t=>cache.cache.has(t.id)));
 assert(cache.accounted<=cache.budget);
 cache.update({sx:300,sy:250,ex:450,ey:450},29);
 const frame=cache.snapshot();assert.equal(new Set(frame.map(x=>x.entry?.tile.level)).size,1);
 assert(frame.every(x=>x.entry));
 await idle();assert(cache.accounted<=cache.budget);
 cache.reset();assert.equal(cache.bytes,0);
});
test('quality never selects a map family',()=>{
 for(const t of [{height:[1]},{lab:true,height:[1]},{historical:true,height:[1]}]){
  assert.equal(selectTerrainSource({terrain:t},1200,900,'normal'),'native');
  assert.equal(selectTerrainSource({terrain:t},1200,900,'pass'),'stock');
 }
});
