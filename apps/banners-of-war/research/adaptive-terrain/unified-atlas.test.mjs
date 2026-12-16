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

import {TilePool,terrainLanes} from './layered-terrain-v52.mjs';
test('worker caps leave capacity for gameplay',()=>{
 for(const [cores,ram,mobile,n] of [[1,8,false,1],[2,8,false,1],[8,8,false,6],[20,8,false,8],[12,2,false,1],[8,8,true,3]])
  assert.equal(terrainLanes({hardwareConcurrency:cores,deviceMemory:ram,maxTouchPoints:mobile?5:0}),n);
});
test('parallel slots deduplicate, drain during compute and discard stale results',async()=>{
 const pending=[],seen=new Set();let lanes=4,closed=0;
 const pool=new TilePool(()=>({dispose(){},load(t){
  assert(!seen.has(t.id));seen.add(t.id);
  return new Promise(resolve=>pending.push(()=>resolve({ground:{width:t.w*t.level+8,height:t.h*t.level+8,close(){closed++}}})));
 }}));
 const cache=new LayeredTerrain({concurrency:()=>lanes,budget:64*1048576,generatedRecord:()=>({generated:true,ground:true}),load:(...a)=>pool.load(...a)});
 cache.setPack({revision:'a',width:1200,height:900,core:512,gutter:4,tiles:{}});
 const r={sx:0,sy:0,ex:1200,ey:900};
 cache.update(r,2);cache.update(r,2);await idle();
 assert.equal(pending.length,4);assert.equal(pool.stats.instances,4);assert.equal(cache.accounted,4*520**2*4);
 lanes=1;pending.pop()();pending.shift()();pending.pop()();await idle();
 assert.equal(cache.jobs.size,1);assert.equal(cache.cache.size,3);
 assert.equal(cache.snapshot().filter(t=>t.entry).length,0);
 cache.reset();pending.shift()();await idle();
 assert.equal(cache.accounted,0);assert.equal(closed,4);assert.equal(cache.cache.size,0);pool.dispose();
});
test('desktop prepares the full 4x overview and zoom displays immediately',async()=>{
 const all={sx:0,sy:0,ex:1200,ey:900},started=[];
 const cache=new LayeredTerrain({budget:256*1048576,concurrency:6,prewarm:()=>true,warmBase:true,
  generatedRecord:()=>({generated:true,ground:true,foliage:true}),
  load:async t=>{started.push(t.id);const bmp=()=>({width:t.w*t.level+8,height:t.h*t.level+8,close(){}});
   return {ground:bmp(),foliage:bmp()}}
 });
 cache.setPack({revision:'desktop',width:1200,height:900,core:512,gutter:4,tiles:{}});
 cache.update(all,1);await idle();
 assert.equal(cache.status().baseReady,20);
 assert.equal(cache.status().prefetched,tilesFor(all,1200,900,4).length);
 assert.equal(started.length,new Set(started).size);
 assert(started.slice(0,20).every(id=>id.startsWith('2/')));
 cache.update(rect,4);assert.equal(cache.status().displayLevel,4);
 assert(cache.stats.peakAccounted<=cache.budget);
 cache.reset();await idle();
});
test('still camera reuses a complete frame until camera, memory or scene changes',async()=>{
 let warmed=false,closed=0;
 const cache=new LayeredTerrain({budget:112*1048576,warmBase:true,concurrency:3,prewarm:()=>warmed,
  generatedRecord:()=>({generated:true,ground:true}),load:async t=>({ground:{width:t.w*t.level+8,height:t.h*t.level+8,close(){closed++}}})});
 const pack={revision:'a',width:1200,height:900,core:512,gutter:4,tiles:{}};
 cache.setPack(pack);cache.update(rect,2);await idle();
 cache.update(rect,2);const a=cache.snapshot();
 cache.update(rect,2);assert.equal(cache.snapshot(),a);
 warmed=true;cache.update(rect,2);await idle();assert(cache.status().prefetched>0);
 const b=cache.snapshot();cache.budget=64*1048576;cache.update(rect,2);assert.notEqual(cache.snapshot(),b);
 cache.update({sx:0,sy:0,ex:256,ey:256},2);assert.equal(cache.snapshot()[0].core.x,0);
 cache.setPack({...pack,revision:'b'});assert(closed>0);assert.equal(cache.snapshot().length,0);
 cache.update(rect,2);assert.equal(cache.snapshot()[0].entry,null);await idle();assert(cache.snapshot()[0].entry);
 cache.reset();
});
test('field preparation reserves the overview, survives layer changes and avoids visible waits',async()=>{
 let paused=false;
 const cache=new LayeredTerrain({warmBase:true,paused:()=>paused,budget:256*1048576,concurrency:6,
  generatedRecord:()=>({generated:true,ground:true,foliage:true}),load:async t=>{
   const bmp=()=>({width:t.w*t.level+8,height:t.h*t.level+8,close(){}});
   return {ground:bmp(),foliage:bmp()};
  }});
 cache.setPack({revision:'ready',width:1200,height:900,core:512,gutter:4,tiles:{}});
 assert(cache.prepareField([{x:240,y:420},{x:950,y:430}]));
 assert.equal(cache.progress().ready,0);await idle();
 const p=cache.progress();
 assert.equal(p.base,20);assert.equal(p.detail,80);assert.equal(p.ready,p.total);
 assert(cache.stats.peakAccounted<cache.budget);cache.endPreparation();
 paused=true;const loaded=cache.stats.loaded;
 for(const level of [2,4])for(let x=0;x<=900;x+=100)for(let y=0;y<=600;y+=100){
  cache.update({sx:x,ex:x+300,sy:y,ey:y+300},level);
  assert.equal(cache.status().displayLevel,level);assert.equal(cache.jobs.size,0);
 }
 assert.equal(cache.stats.loaded,loaded);cache.update(rect,16);assert.equal(cache.jobs.size,0);
 assert(cache.snapshot().every(t=>t.entry));
 paused=false;cache.update(rect,16);assert(cache.jobs.size>0);
 await idle();cache.reset();
});
test('low-memory fallback and aborted preparation leave controls free to request tiles',async()=>{
 const cache=new LayeredTerrain({warmBase:true,budget:64*1048576,concurrency:2,
  generatedRecord:()=>({generated:true,ground:true,foliage:true}),
  load:async(t,r,p,signal)=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)))});
 cache.setPack({revision:'skip',width:1200,height:900,core:512,gutter:4,tiles:{}});
 assert(cache.prepareField());await idle();assert.equal(cache.jobs.size,2);
 cache.endPreparation();await idle();assert.equal(cache.jobs.size,0);assert.equal(cache.accounted,0);
 assert.equal(cache.progress(),null);cache.update(rect,2);assert(cache.jobs.size>0);cache.reset();
});

test('preflight reserves complete camera frames for rapid zoom across screen sizes',async()=>{
 for(const [width,height,dpr,x,y] of [[1440,900,1,600,450],[844,390,2,600,450],[844,390,2,715,381],[900,600,1.5,1150,850]]){
  const cache=new LayeredTerrain({warmBase:true,limit:32,budget:112*1048576,concurrency:3,
   generatedRecord:()=>({generated:true,ground:true,foliage:true}),
   load:async t=>{
    const bmp=()=>({width:t.w*t.level+8,height:t.h*t.level+8,close(){}});
    return {ground:bmp(),foliage:bmp()};
   }});
  cache.setPack({revision:'zoom',width:1200,height:900,core:512,gutter:4,tiles:{}});
  const k=Math.min(width/1200,height/900);
  assert(cache.prepareField([{x:240,y:420},{x:950,y:430}],{x,y,width:width/k,height:height/k,density:k*dpr}));
  await idle();const p=cache.progress();assert.equal(p.ready,p.total);
  assert(p.detail>0);assert.equal(p.base,20);
  assert(cache.stats.peakAccounted<=cache.budget*.8);cache.endPreparation();
  const z=1.3**9,dx=width/(2*k*z),dy=height/(2*k*z);
  cache.update({sx:Math.max(0,Math.floor(x-dx)),sy:Math.max(0,Math.floor(y-dy)),
   ex:Math.min(1200,Math.ceil(x+dx)),ey:Math.min(900,Math.ceil(y+dy))},k*z*dpr);
  const s=cache.status();
  console.log({width,height,x,y,ready:s.ready,total:s.total,level:s.level});
  assert.equal(s.ready,s.total);assert.equal(s.displayLevel,s.level);
  cache.reset();
 }
});

test('desktop cover camera keeps the entire 4x field and a complete 16x zoom together',async()=>{
 const cache=new LayeredTerrain({warmBase:true,limit:32,budget:256*1048576,concurrency:6,
  generatedRecord:()=>({generated:true,ground:true,foliage:true}),
  load:async t=>{
   const bmp=()=>({width:t.w*t.level+8,height:t.h*t.level+8,close(){}});
   return {ground:bmp(),foliage:bmp()};
  }});
 cache.setPack({revision:'cover',width:1200,height:900,core:512,gutter:4,tiles:{}});
 const camera={x:600,y:450,width:1200,height:750,density:1.2};
 assert(cache.prepareField([{x:220,y:440},{x:975,y:455}],camera));
 await idle();
 const p=cache.progress();
 assert.equal(p.ready,p.total);
 assert.equal(p.detail,80);
 assert(cache.stats.peakAccounted<=cache.budget-40*1048576);
 cache.endPreparation();
 for(let x=0;x<=900;x+=100)for(let y=0;y<=600;y+=100){
  cache.update({sx:x,ex:x+300,sy:y,ey:y+300},4);
  assert.equal(cache.status().displayLevel,4);
  assert.equal(cache.jobs.size,0);
 }
 const z=1.3**9,dx=600/z,dy=375/z;
 cache.update({sx:Math.floor(600-dx),sy:Math.floor(450-dy),ex:Math.ceil(600+dx),ey:Math.ceil(450+dy)},1.2*z);
 assert.equal(cache.status().displayLevel,16);
 assert.equal(cache.status().ready,cache.status().total);
 cache.reset();
});

test('wide camera pans prefetch the entire incoming column before side tiles',()=>{
 const cache=new LayeredTerrain({limit:16,budget:256*1048576,paused:()=>true,load:()=>assert.fail(),
  generatedRecord:()=>({generated:true,ground:true,foliage:true})});
 cache.setPack({revision:'pan',width:1200,height:900,core:512,gutter:4,tiles:{}});
 let previousX;
 for(const x of [128,192,128]){
  cache.update({sx:x,sy:256,ex:x+512,ey:448},8);
  if(previousX!==undefined){
   const incoming=x>previousX?x+512:x-64;
   assert.deepEqual(cache.halo.slice(0,3).map(t=>t.x),Array(3).fill(incoming));
  }
  previousX=x;
 }
 cache.reset();
});

test('stationary overview anticipates distant orders without evicting base or regenerating tiles',async()=>{
 let planning=true;
 const loads=new Map();
 const cache=new LayeredTerrain({warmBase:true,budget:256*1048576,limit:16,
  prewarm:()=>planning,concurrency:4,
  generatedRecord:()=>({generated:true,ground:true,foliage:true}),
  load:async t=>{
   loads.set(t.id,(loads.get(t.id)??0)+1);
   const plane=()=>({width:t.w*t.level+8,height:t.h*t.level+8,close(){}});
   return {ground:plane(),foliage:plane()};
  }});
 cache.setPack({revision:'orders',width:1200,height:900,core:512,gutter:4,tiles:{}});
 const all={sx:0,sy:0,ex:1200,ey:900};
 cache.update(all,1);await idle();
 for(const x of [180,980,180]){
  cache.anticipate({x,y:730},1024,640);
  cache.update(all,1);await idle();
  assert.equal(cache.status().baseReady,20);
  const target={sx:x-32,ex:x+32,sy:710,ey:750};
  assert(tilesFor(target,1200,900,16).every(t=>cache.cache.has(t.id)));
  assert.equal(cache.status().displayLevel,2);
 }
 assert.equal(Math.max(...loads.values()),1);
 assert(cache.stats.peakAccounted<=cache.budget);
 planning=false;cache.anticipate({x:600,y:200},1024,640);
 cache.update(all,1);await idle();
 assert.equal(cache.focusTiles.length,0);
 cache.reset();
});

import {blurRGBA,blurWeights} from './v70-shadow.mjs';
test('shadow blur matches scalar edge replication on both axes and all detail levels',()=>{
 for(const [w,h] of [[1,7],[2,1],[9,11],[32,31]])for(const sigma of [.5,.68,1.36,1.45]){
  const raw=Uint8Array.from({length:w*h*4},(_,i)=>i%3===0?255:Math.imul(1664525,i*i+3)>>>24);
  const {r,ww,fw}=blurWeights(sigma);
  let ref=raw;
  for(const vertical of [false,true])for(let n=0;n<3;n++){
   ref=ref.map((_,i)=>{
    const step=vertical?w:1,p=Math.floor(i/4),k=vertical?Math.floor(p/w):p%w,length=vertical?h:w;
    const at=d=>ref[i+4*step*Math.max(-k,Math.min(length-k-1,d))];
    let sum=(at(-r-1)+at(r+1))*fw;
    for(let d=-r;d<=r;d++)sum+=at(d)*ww;
    return Math.round(sum/16777216);
   });
  }
  assert.deepEqual(blurRGBA(raw,w,h,sigma),ref);
 }
});

test('repeated off-centre wheel targets retire only old HD tiles',async()=>{
 const cache=new LayeredTerrain({warmBase:true,limit:16,budget:256*1048576,concurrency:6,
  prewarm:()=>true,generatedRecord:()=>({generated:true,ground:true,foliage:true}),
  load:async t=>{
   const plane=()=>({width:t.w*t.level+8,height:t.h*t.level+8,close(){}});
   return {ground:plane(),foliage:plane()};
  }});
 cache.setPack({revision:'wheel',width:1200,height:900,core:512,gutter:4,tiles:{}});
 const all={sx:0,sy:0,ex:1200,ey:900};
 cache.update(all,1);await idle();
 for(let x=90;x<1060;x+=110){
  cache.anticipate({x,y:640},1440,896,.2,.75);
  cache.update(all,1);await idle();
  const target={sx:x-18,ex:x+72,sy:598,ey:654};
  assert(tilesFor(target,1200,900,16).every(t=>cache.cache.has(t.id)));
  assert(tilesFor(all,1200,900,4).every(t=>cache.cache.has(t.id)));
  assert.equal(cache.status().baseReady,20);
  assert(cache.accounted<=cache.budget);
 }
 assert(cache.stats.evicted>0);
 cache.reset();
});
