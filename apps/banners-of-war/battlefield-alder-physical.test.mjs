import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decodeAuthoredAlder} from './battlefield-authored-alder.mjs';
import {alderPhysicalSnapshot,trunkRadius} from './battlefield-alder-physical.mjs';
import {createPhysicalQuery,physicalSnapshot} from './battlefield-physical.mjs';
import {object} from './battlefield-components.mjs';
const load=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const m=load('./assets/alder-object-registry-v1/manifest.json'),rows=m.files.flatMap(f=>load('./assets/alder-object-registry-v1/'+f));
const registry=await decodeAuthoredAlder(m,rows);
const visual=JSON.parse(gunzipSync(Buffer.from(readFileSync(new URL('./research/adaptive-terrain/v71-visual-fixture.txt',import.meta.url),'utf8').trim(),'base64')));
console.log('V75 decoded authored registry',rows.length);
const key=row=>JSON.stringify(row.map(v=>typeof v==='number'?Math.round(v*1e9)/1e9:v));
const expected=new Set([...visual.trees,...visual.houses].map(key));
assert.equal(expected.size,5254);const missing=rows.filter(row=>!expected.has(key(row)));assert.equal(missing.length,0,'visual fixture geometry mismatch: '+JSON.stringify(missing.slice(0,3)));
console.log('V75 matched generator geometry',expected.size);
const s=alderPhysicalSnapshot(registry),query=createPhysicalQuery(s);console.log('V75 indexed physical snapshot',s.counts);
assert(Object.isFrozen(s)&&Object.isFrozen(s.objects)&&s.objects.every(Object.isFrozen));
assert.equal(s.counts.trees+s.counts.external,5240);assert.equal(s.counts.houses,14);
const origins=new Map(registry.objects.map(o=>[o.id,o]));
for(const o of s.objects){const v=origins.get(o.id);assert.equal(o.x,v.x);assert.equal(o.y,v.y);if(o.kind==='tree'){assert.equal(o.radius,trunkRadius(v.components.visual.radius));assert(o.radius<v.components.visual.radius);}else for(const p of ['length','width','angle'])assert.equal(o[p],v.components.visual[p]);}
assert.throws(()=>alderPhysicalSnapshot({...registry,geometrySha256:'wrong'}));assert.throws(()=>createPhysicalQuery({...s,model:'wrong'}));
let random=314159;const rnd=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
function brute(a,b,p){const dx=b.x-a.x,dy=b.y-a.y,A=dx*dx+dy*dy;return s.objects.filter(o=>{
 if(o.shape==='circle'){const t=A?Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.y-a.y)*dy)/A)):0;return Math.hypot(a.x+t*dx-o.x,a.y+t*dy-o.y)<=o.radius+p;}
 const c=Math.cos(o.angle),q=Math.sin(o.angle),u=[(a.x-o.x)*c+(a.y-o.y)*q,-(a.x-o.x)*q+(a.y-o.y)*c],v=[dx*c+dy*q,-dx*q+dy*c];let lo=0,hi=1;
 for(let i=0;i<2;i++){const h=(i?o.width:o.length)/2+p;if(Math.abs(v[i])<1e-12){if(Math.abs(u[i])>h)return false;}else{const p1=(-h-u[i])/v[i],p2=(h-u[i])/v[i];lo=Math.max(lo,Math.min(p1,p2));hi=Math.min(hi,Math.max(p1,p2));if(lo>hi)return false}}
 return true;
 }).map(o=>o.id).sort();}
let hits=0;const started=performance.now();
for(let i=0;i<1600;i++){const o=s.objects[Math.floor(rnd()*s.objects.length)],a={x:o.x+(rnd()-.5)*30,y:o.y+(rnd()-.5)*30},b=i%13?{x:a.x+(rnd()-.5)*60,y:a.y+(rnd()-.5)*60}:a,p=[0,.2,.35,.65][i%4];const actual=query.segment(a,b,p);assert.deepEqual(actual.map(h=>h.id).sort(),brute(a,b,p),'indexed query '+i);assert(actual.every(h=>h.t>=0&&h.t<=1));hits+=actual.length;}
const tree=s.objects.find(o=>o.kind==='tree'&&o.radius>.2);const v=origins.get(tree.id).components.visual.radius;
assert(query.segment({x:tree.x-2,y:tree.y},{x:tree.x+2,y:tree.y},0).some(h=>h.id===tree.id));
const x=tree.x+(v+tree.radius)/2;assert(!query.segment({x,y:tree.y},{x,y:tree.y},0).some(h=>h.id===tree.id));
const old=physicalSnapshot({schema:2,source:'native-atlas',seed:'old',bounds:{width:100,height:100},objects:[object('house:croft:0','house',40,40,{physical:{shape:'rect',length:8,width:4,angle:.2,authority:'existing-croft'}})]});
assert.equal(old.schema,1);assert(createPhysicalQuery(old).segment({x:35,y:40},{x:45,y:40}).length===1);
console.log('V75 PHYSICAL '+JSON.stringify({counts:s.counts,queries:1600,hits,bruteComparisonMs:performance.now()-started,treeRadius:[Math.min(...s.objects.filter(o=>o.kind==='tree').map(o=>o.radius)),Math.max(...s.objects.filter(o=>o.kind==='tree').map(o=>o.radius))],legacy:true}));
