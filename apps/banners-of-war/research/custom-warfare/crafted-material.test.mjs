import {test} from 'node:test';
import assert from 'node:assert/strict';
import {E} from '../../engine.js';
import {TerrainTiles,renderHeight} from '../battlefield-identity/terrain-tiles.js';
function fixtures(){const result={};for(const kind of ['grass','sparse','road','stone'])result[kind]=[{n:2,a:Uint8ClampedArray.from(Array(4).fill([kind==='stone'?129:110,122,87,255]).flat())}];return result}
for(const [name,kind] of [['plain','dry-plain'],['ford','valley'],['woods','forest']])test('crafted material, physical vegetation and immutable terrain: '+name,()=>{
 const F=E.forMap(1000,900),t=F.landscape('Living field '+name,kind),before=JSON.stringify(t),textures=fixtures(),tiles=new TerrainTiles(F,t,textures,{},'crafted-battlefield');
 let finite=0,wood=0,trees=0,bank=0;
 for(const k of [.5,1,4,8])for(let x=15;x<F.W;x+=29)for(let y=15;y<F.H;y+=31){const color=tiles.pixel(x,y,k,'wide');assert(color.length===3&&color.every(v=>Number.isFinite(v)&&v>=0&&v<=255));finite++}
 for(let x=0;x<=F.W;x+=20)for(let y=0;y<=F.H;y+=20){const q=F.sample(t,x,y);if(q.wood)wood++;assert(Math.abs(renderHeight(F,t,x,y)-q.h)<1e-8)}
 const props=tiles.vegetation({axis:'wide',x:F.W/2,y:F.H/2,k:1},F.W,F.H);
 for(const p of props){const q=F.sample(t,p.x,p.y);assert(!q.road&&!q.water&&!q.village);if(p.kind.startsWith('tree')){assert(q.wood,'tree outside authoritative wood');trees++}else if(!q.wood){const r=tiles.water(p.x,p.y,q);assert(r.shore>=0&&r.shore<10);bank++}}
 assert.deepEqual(tiles.vegetation({axis:'wide',x:F.W/2,y:F.H/2,k:1},F.W,F.H),props);
 if(name==='ford'){const x=F.riverX(t,t.ford),y=t.ford;assert(!F.sample(t,x,y).water);assert(F.sample(t,x,y+80).water=== (Math.abs(x-F.riverX(t,y+80))<11));const q=F.sample(t,F.riverX(t,y+80),y+80);assert(q.water);const ford=tiles.pixel(x,y,4,'wide'),water=tiles.pixel(F.riverX(t,y+80),y+80,4,'wide');assert.notDeepEqual(ford,water)}
 assert.equal(JSON.stringify(t),before);console.log(JSON.stringify({name,finite,wood,trees,bank,props:props.length}));
});
