import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildPresence,masks,planeMask} from './v74-presence.mjs';
import {planLayered} from './v74-plan.mjs';
import {generatedRecord,runtimePack} from './v72-source.mjs';
import {planTiles,tilesFor} from './adaptive-tiles.mjs';
import {LayeredTerrain} from './layered-terrain-v52.mjs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const visual=JSON.parse(gunzipSync(Buffer.from(read('v71-visual-fixture.txt').trim(),'base64')));
const rows=[...visual.trees,...visual.houses];
for(const k of [4,8,16,32,64,128])assert.equal(buildPresence(rows,k),masks[k],'actual generator geometry '+k);
let checked=0;for(const c of [...JSON.parse(read('v71-references.json')),...JSON.parse(read('v72-coarse-references.json'))]){
 const k=Number(c.key.split('/')[0]),t={id:c.key,level:k},r=generatedRecord(t,runtimePack());
 assert(r,c.key);if(c.presence?.foliage||c.foliageVisible>0)assert(r.foliage,'false absent foliage '+c.key);
 if(c.presence?.buildings||c.buildingsVisible>0)assert(r.buildings,'false absent buildings '+c.key);
 checked++;
}
const world={sx:0,sy:0,ex:1200,ey:900},pack=runtimePack(),record=t=>generatedRecord(t,pack),base=tilesFor(world,1200,900,2).reduce((n,t)=>{const r=record(t);return n+t.bytes*(1+Number(r.foliage)+Number(r.buildings))},0);
let improved=0,unchanged=0,lower=0,largest=0;
for(const budget of [64,96].map(m=>m*1048576))for(const dpr of [1,2,3])for(const density of [4,8,16,32,64,128])for(let y=5;y<900;y+=41)for(let x=5;x<1200;x+=53){
 const w=844*dpr/density,h=390*dpr/density,rect={sx:Math.max(0,x-w/2),sy:Math.max(0,y-h/2),ex:Math.min(1200,x+w/2),ey:Math.min(900,y+h/2)};
 const desired=density,old=planTiles(rect,1200,900,desired,(budget-base)/3),p=planLayered(rect,1200,900,desired,budget,base,record);
 if(p.level>old.level)improved++;else if(p.level===old.level)unchanged++;else lower++;
 if(p.level>2)assert(p.reserve<=.8*(budget-base));largest=Math.max(largest,p.reserve);
}
assert(improved>0);assert.equal(lower,0);
assert.equal(planeMask({id:'128/300/0',level:128}),null);
assert.equal(planeMask({id:'64/01/2',level:64}),null);
console.log('V74 PLAN '+JSON.stringify({checked,improved,unchanged,lower,largest,base,budgetsMiB:[64,96],dpr:[1,2,3]}));
