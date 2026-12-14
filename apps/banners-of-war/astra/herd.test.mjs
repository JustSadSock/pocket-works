import {test} from 'node:test';
import assert from 'node:assert/strict';
import {E} from '../engine.js';
import {fixture} from './scenarios.mjs';
import {muster,checkpoint} from './state.js';
import {resolveAstra} from './resolve.js';
import {recover,unseat,LOOSE,FLEEING,FALLEN,OCCUPIED} from './herd.js';
import {Grid} from './grid.js';

function run(name,v){
 const {before,orders}=fixture(name,v);
 for(const u of fixture('swords').before.units){
  u.x=u.side?850:150;u.y=200;u.id+=1;
  before.units.push(u);orders[u.id]={kind:'hold',path:[]};
 }
 return resolveAstra(before,orders);
}

test('two dismounted allies cannot acquire the same horse, including after a save',()=>{
 const {before:s}=fixture('archers'),F=E.forState(s),b=muster(s,F);
 const grid=new Grid(F,b,s.terrain),stats={dismounts:0,runaways:0,remounts:0,horsesLost:0},w={b,grid,stats};
 for(const field of ['damage','ax','ay','oldX','oldY','move'])b[field]=new Float32Array(b.capacity);
 const [a,c,d]=b.rider,h=b.mount[d];
 b.damage[b.mount[a]]=b.damage[b.mount[c]]=2;b.hp[d]=0;
 unseat(w);
 assert.equal(b.mode[0],FALLEN);assert.equal(b.hp[a],1);
 assert.equal(b.mode[2],FLEEING);assert.equal(b.hp[h],1);
 assert.deepEqual(stats,{dismounts:2,runaways:1,remounts:0,horsesLost:2});
 for(const i of [a,c]){
  b.shock[i]=b.lock[i]=0;b.a[i]=b.a[h];
  b.x[i]=b.x[h]+(i===a?1.58:-1.58);b.y[i]=b.y[h];
 }
 assert.equal(recover(w,a,h,false,10),false);
 b.mode[2]=LOOSE;
 for(let t=0;t<6;t++)recover(w,a,h,false,10);
 assert.equal(recover(w,a,h,false,2),false);
 assert.equal(b.climb[0],0);
 for(let t=0;t<9;t++)for(const i of [a,c])recover(w,i,h,false,10);
 assert.equal(stats.remounts,1);assert.equal(b.owner[2],a);
 assert.equal(b.mount[c],0);assert.equal(b.claim[1],-1);
 const restored=muster({...s,astra:checkpoint(b,1,[])},F);
 assert.deepEqual(restored.mount,b.mount);
 b.mode[1]=OCCUPIED;b.owner[1]=a;b.hp[b.count+1]=1;
 assert.throws(()=>muster({...s,astra:checkpoint(b,1,[])},F),/связь/);
});

for(const [name,v] of [['archers',2],['infantry',0]])test('mounted lifecycle in native round and replay: '+name,()=>{
 const {trace,state,stats}=run(name,v);
 const {actors,data,horses:{data:h,count:n}}=trace,stride=actors.length*5;
 assert.ok(stats.dismounts&&stats.remounts&&stats.footAttacks&&stats.runaways);
 assert.equal(h.length,301*n*5);
 let changes=0,climbs=0;
 for(let t=0;t<=300;t++){
  let mounted=0,occupied=0;
  for(let i=0;i<actors.length;i++){
   const s=actors[i].seat;
   if(s===undefined)continue;
   const k=(t*n+s)*5,j=t*stride+i*5,flags=h[k+3];
   if((flags&7)===OCCUPIED)occupied++;
   if(!(flags&8)){
    assert.notEqual(data[j+3],6);mounted++;
    if(t&&(h[k+3-5*n]&8)){
     const prev=j-stride;
     assert.ok(h[k+3-5*n]&16);
     assert.ok(Math.hypot(data[j]-data[prev],data[j+1]-data[prev+1])/20<1.4);
     climbs++;
    }
   }
   if(t&&(flags&7)===OCCUPIED&&(h[k+3-5*n]&7)!==OCCUPIED){
    assert.equal(h[k+3-5*n]&7,LOOSE);changes++;
   }
  }
  assert.equal(occupied,mounted);
 }
 assert.equal(changes,stats.remounts);assert.equal(climbs,changes);
 const again=run(name,v);
 assert.deepEqual(again.trace.horses.data,h);
 assert.equal(state.astra.packed,again.state.astra.packed);
 const next=resolveAstra(JSON.parse(JSON.stringify(state)));
 assert.deepEqual(next.trace.horses.data.slice(0,5*n),h.slice(-5*n));
 assert.deepEqual(next.trace.data.slice(0,stride),data.slice(-stride));
});

test('Astra II restores mounted survivors without resurrecting their dead',()=>{
 const {before}=fixture('pikes'),F=E.forState(before);
 const b=muster(before,F),fallen=b.rider[1];
 b.hp[fallen]=0;
 // Legacy buffers have 25 tightly packed columns, none for horses.
 const packed=Buffer.concat(['x','y','a','vx','vy','hp','nerve','ammo','cool','target','act','age','lock','stride','panic','shock','impact','mark','pose','progress','duel','quarry','runout','guard','reaction']
  .map(key=>Buffer.from(b.buffer,b[key].byteOffset,b.count*4))).toString('base64');
 const migrated=muster({...before,astra:{version:2,packed}},F);
 assert.equal(migrated.mount[fallen],0);assert.equal(migrated.owner[1],-1);
 assert.equal(migrated.mount[b.rider[0]],b.count);
 assert.deepEqual(migrated.hp.slice(0,b.count),b.hp.slice(0,b.count));
 assert.deepEqual(migrated.stride.slice(0,b.count),b.stride.slice(0,b.count));
});
