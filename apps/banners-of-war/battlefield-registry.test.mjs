import assert from 'node:assert/strict';
import {E} from './engine.js';
import {chronicles,createHistorical} from './chronicles.js';
import {mapPresets,boardCheck} from './map-library.js';
import {prepareFreshTerrain} from './fresh-terrain.js';
import {applyApprovedAlder} from './approved-alder.js';
import {alderForestCrowns} from './landscape-forest.js';
import {getBattlefieldRegistry,treePaintRows} from './battlefield-registry.mjs';
let cases=0,trees=0,houses=0;
function verify(s,F){
 const before=JSON.stringify(s.terrain),r=getBattlefieldRegistry(s,F);
 if(s.terrain.approvedAlder){assert.equal(r.source,'unresolved');assert.equal(r.trees.length,0);return}
 assert.equal(r.source,'native-atlas');assert.strictEqual(r,getBattlefieldRegistry(s,F));
 assert.deepEqual(r,getBattlefieldRegistry({...s,terrain:JSON.parse(before)},F));
 const all=[...r.trees,...r.houses,...r.stakes];assert.equal(new Set(all.map(o=>o.id)).size,all.length);
 for(const t of r.trees){assert(t.x>=0&&t.y>=0&&t.x<=F.W&&t.y<=F.H);assert(t.canopyRadius>0);assert(Object.isFrozen(t.paint));const q=F.sample(s.terrain,t.x,t.y);assert(q.wood&&!q.water&&!q.road&&!q.village&&!q.stakes)}
 const fresh=alderForestCrowns(s,F);
 if(fresh)assert.deepEqual(r.trees.map(o=>o.paint),fresh);
 if(s.terrain.crofts)assert.deepEqual(r.houses.map(h=>[h.x,h.y,h.length,h.width,h.angle]),s.terrain.crofts.homes.map(h=>[h.x,h.y,h.l,h.w,h.a]));
 else assert.equal(r.houses.length,4*(s.terrain.settlements?.length??0));
 assert.equal(JSON.stringify(s.terrain),before);
 for(const box of [[0,0,F.W,F.H],[80,120,128,128],[F.W-125,F.H-100,125,100],[17.2,42.8,160,130]]){const rows=treePaintRows(r,box);assert(rows.every(o=>r.trees.some(t=>t.paint===o)))}
 cases++;trees+=r.trees.length;houses+=r.houses.length;
}
for(const p of mapPresets){const F=E.forMap(1200,900),s=F.create(p.seed,['sword'],['sword'],'adaptive',p.kind);if(!applyApprovedAlder(s,{campaign:false}))prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);verify(s,F)}
for(const kind of ['plain','valley','ridge','marsh','dry-plain','dry-ridge','forest'])for(const width of [1000,1200,1400]){const F=E.forMap(width,900),seed='registry-v33-'+kind+'-'+width,s=F.create(seed,['sword'],['sword'],'adaptive',kind);prepareFreshTerrain(s,F,{landscape:kind,seed},boardCheck);verify(s,F)}
for(const d of chronicles)for(const side of [0,1]){const s=createHistorical(E,d.id,{scale:'compact',side});verify(s,E.forState(s))}
assert.equal(cases,50);console.log('V33_REGISTRY '+JSON.stringify({cases,trees,houses,approvedAlder:'unresolved'}));
