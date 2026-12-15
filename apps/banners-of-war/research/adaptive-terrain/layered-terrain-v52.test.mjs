import assert from 'node:assert/strict';
import {LayeredTerrain} from './layered-terrain-v52.mjs';
import {tilesFor} from './adaptive-tiles.mjs';
const tests=[];const check=async(name,fn)=>{await fn();tests.push(name);console.log('PASS '+name)};
const W=1200,H=900,MiB=1048576,rect={sx:0,sy:0,ex:32,ey:32};
const makePack=(revision='a',levels=[2,4,8,16,32])=>({revision,width:W,height:H,core:512,gutter:4,tiles:Object.fromEntries(levels.flatMap(l=>tilesFor({sx:0,sy:0,ex:W,ey:H},W,H,l).map(t=>[t.id,{ground:{},foliage:{},buildings:{}}])))});
const objects=[];function bundle(t,rev){return Object.fromEntries(['ground','foliage','buildings'].map(p=>{let v={p,id:t.id,rev,width:t.w*t.level+8,height:t.h*t.level+8,closed:0,close(){assert.equal(++this.closed,1)}};objects.push(v);return[p,v]}))}
const deferred=[];const load=(t,r,p,s)=>new Promise((resolve,reject)=>deferred.push({t,p,s,resolve,reject}));
const tick=()=>new Promise(r=>setImmediate(r));
async function settle(m){for(let i=0;i<100&&m.active;i++){await tick();const j=deferred.shift();assert(j);j.resolve(bundle(j.t,j.p.revision));await tick()}assert(!m.active,'queue did not settle')}
function make(budget=24*MiB){let m=new LayeredTerrain({load,budget});m.setPack(makePack());return m}
function context(){const events=[],clips=[];return {events,clips,save(){},restore(){},getTransform(){return {a:1.5,b:0,c:0,d:1.5,e:.2,f:.3}},setTransform(){},beginPath(){},rect(...v){clips.push(v)},clip(){},drawImage(b){assert.equal(b.closed,0);events.push(b.p+':'+b.id+':'+b.rev)}}}
await check('coarse coverage before exact 32x, atomic completion',async()=>{
 const m=make();m.update(rect,32);await tick();assert.equal(deferred[0].t.level,2);assert.equal(m.status().covered,0);await settle(m);assert.equal(m.status().ready,m.status().total);assert(m.stats.peakAccounted<=m.budget);m.reset()
});
await check('missing high LOD resolves nearest authored parent, no false ready',async()=>{
 const m=make();m.setPack(makePack('partial',[2,4,8]));m.update(rect,32);await settle(m);assert.equal(m.status().covered,m.status().total);assert.equal(m.status().ready,0);assert(m.snapshot().every(x=>x.entry.tile.level===8));m.reset()
});
await check('one partition across all three planes and actor pass',async()=>{
 const m=make();m.update(rect,32);await settle(m);let c=context();let status=m.draw(c,{rect,density:32,actors:()=>c.events.push('actor')});assert.equal(status.ready,4);
 const i=c.events.indexOf('actor');assert.equal(i,4);assert(c.events.slice(0,i).every(v=>v.startsWith('ground:')));assert(c.events.slice(i+1,i+5).every(v=>v.startsWith('foliage:')));assert(c.events.slice(i+5).every(v=>v.startsWith('buildings:')));assert.deepEqual(c.clips.slice(0,4),c.clips.slice(4,8));assert.deepEqual(c.clips.slice(0,4),c.clips.slice(8));m.reset()
});
await check('new map rejects stale completion and closes all planes',async()=>{
 const m=make();m.update(rect,32);await tick();let j=deferred.shift();m.setPack(makePack('b'));m.update(rect,32);assert(j.s.aborted);let old=bundle(j.t,'a');j.resolve(old);await tick();assert(Object.values(old).every(v=>v.closed===1));await settle(m);assert(m.snapshot().every(x=>x.entry.bundle.ground.rev==='b'));m.reset()
});
await check('failed upper plane does not publish partial tile',async()=>{
 const m=make();m.update(rect,32);await tick();let j=deferred.shift(),b=bundle(j.t,'a');b.foliage.close();delete b.foliage;j.resolve(b);await tick();assert.equal(m.stats.errors,1);assert.equal(m.cache.size,0);assert.equal(b.ground.closed,1);await settle(m);m.reset()
});
await check('byte budget during pan, evictions and final cleanup',async()=>{
 const m=make(16*MiB);for(let x=0;x<480;x+=48){m.update({sx:x,sy:10,ex:x+32,ey:42},32);await settle(m);assert(m.accounted<=m.budget);assert(m.stats.peakAccounted<=m.budget)}assert(m.stats.evicted>0);m.reset();assert.equal(m.bytes,0);assert(objects.every(v=>v.closed===1))
});
await check('incomplete manifest rejected',async()=>{
 const m=make(),p=makePack();delete p.tiles['2/0/0'].foliage;assert.throws(()=>m.setPack(p));m.reset()
});
console.log('V52 '+JSON.stringify({passed:tests.length,tests}));
