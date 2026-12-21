import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {E} from './engine.js';
import {historicalScore} from './chronicles.js';
import {createCustom,createFordAssault,armyCost,armyPopulation,validArmy} from './custom-battle.js';
import {theRidge} from './the-ridge.mjs';
import {createRidgeAssault} from './ridge-assault.mjs';

const BASE='ec28b68a22c5312242359314a18801164bf3236c';
const BASE_BLOB='8f3dcb8bb5b803fb9abcb1fdb9d6e5dc66ac228d';
const sha256=data=>createHash('sha256').update(data).digest('hex');
const fixtureBytes=readFileSync(new URL('./research/the-ridge/scenario.json',import.meta.url));
const fixture=JSON.parse(fixtureBytes);
const sortedIds=units=>units.map(u=>u.id).sort((a,b)=>a-b);

test('Ridge: deterministic, fresh, stock custom state',()=>{
 const a=createRidgeAssault(),b=createRidgeAssault();
 assert.deepEqual(a,b);
 assert.notStrictEqual(a.terrain,b.terrain);
 assert.notStrictEqual(a.terrain.height,b.terrain.height);
 assert.notStrictEqual(a.units,b.units);
 assert.notStrictEqual(a.units[0],b.units[0]);
 assert.notStrictEqual(a.custom.config.armies,b.custom.config.armies);
 assert.equal(a.round,1);
 assert.equal(a.time,0);
 assert.equal(a.result,null);
 assert.equal(a.physicsVersion,2);
 assert.deepEqual(a.bounds,{width:1200,height:900});
 assert.equal(a.seed,fixture.config.seed);
 assert.equal(a.custom.version,2);
 assert.equal(a.custom.rules,'coordinated');
 assert.deepEqual(a.custom.config,fixture.config);
 assert.equal(a.custom.campaign,undefined);
 assert.equal(a.aiVersion,4);
 assert.equal(a.style,'defensive');
 assert.equal(a.difficulty,'commander');
 assert.equal(a.fog,true);
});

test('Ridge: frozen #066 geography and unchanged #067 fixture bytes',()=>{
 const terrain=createRidgeAssault().terrain;
 assert.equal(sha256(fixtureBytes),'b5bf610d3aff2346f99547b4e66f6772c2a1b7ec5126d966b4be171dac3c3518');
 assert.equal(sha256(readFileSync(new URL('./the-ridge.mjs',import.meta.url))),'786aa32b5f34e213324deedb36f610d9eba57052cf89df2f39d909485e5baff2');
 assert.deepEqual(terrain,theRidge());
 assert.equal(sha256(JSON.stringify(terrain)),fixture.terrain.sha256);
 assert.equal(terrain.lab,true);
 assert.equal(terrain.hasRiver,false);
 assert.equal(terrain.cols,61);
 assert.equal(terrain.rows,46);
 for(const layer of ['height','moisture','canopy','roadMask','waterMask','crossingMask','villageMask','obstacleMask'])assert.equal(terrain[layer].length,2806);
});

test('Ridge: all 13 native units, equipment, initial orders and positions',()=>{
 const s=createRidgeAssault(),F=E.forState(s);
 assert.equal(s.units.length,13);
 assert.deepEqual(s.units.map(({id,side,type,x,y,a})=>({id,side,type,x,y,a})),fixture.deployment);
 const sizes=[588,548],costs=[740,660];
 for(let side=0;side<2;side++){
  const army=fixture.config.armies[side],units=s.units.filter(u=>u.side===side);
  assert(validArmy(army));
  assert.equal(armyCost(army),costs[side]);
  assert.equal(armyPopulation(army),sizes[side]);
  assert.equal(units.reduce((sum,u)=>sum+u.n,0),sizes[side]);
  for(const u of units){
   const spec=F.types[u.type],isGuard=u.type==='guard';
   const form=isGuard?'wedge':army.overrides[u.id%100].form;
   assert.equal(u.n,spec.n);
   assert.equal(u.initial,spec.n);
   assert.equal(u.form,form);
   assert.equal(u.cols,F.forms[form].cols);
   assert.equal(u.morale,spec.morale);
   assert.equal(u.cohesion,100);
   assert.equal(u.fatigue,0);
   assert.equal(u.rout,false);
   assert.equal(u.escaped,false);
   assert.equal(u.ammo,spec.ammo||0);
   assert.deepEqual(u.order,{kind:'hold',path:[]});
   assert.equal(u.customSpec,undefined);
   if(!isGuard){assert.equal(u.regimentSize,1);assert.equal(u.regimentQuality,'regular')}
   if(u.type==='crossbow')assert.equal(F.spec(u).speed,1.48);
   const d=F.dims(u);
   for(const x of [-d.d/2,d.d/2])for(const y of [-d.w/2,d.w/2]){
    const px=u.x+x*Math.cos(u.a)-y*Math.sin(u.a),py=u.y+x*Math.sin(u.a)+y*Math.cos(u.a);
    assert(px>=0&&px<=F.W&&py>=0&&py<=F.H);
    assert(F.sample(s.terrain,px,py).move>.35);
   }
  }
 }
 for(let i=0;i<s.units.length;i++)for(let j=i+1;j<s.units.length;j++)assert.equal(F.overlap(s.units[i],s.units[j]),null,`overlap ${s.units[i].id}/${s.units[j].id}`);
});

test('Ridge: stock Assault, red control, fresh native fog after authored placement',()=>{
 const s=createRidgeAssault(),F=E.forState(s);
 assert.deepEqual(s.objective,fixture.objective);
 assert.equal(s.objective.requireFarBank,undefined);
 assert.equal(s.objective.seconds,900);
 assert.equal(s.missionProgress,undefined);
 assert.equal(historicalScore(F,s).zones[0].control,-1);
 assert.equal(s.visionTime,0);
 for(const side of [0,1]){
  const own=sortedIds(s.units.filter(u=>u.side===side));
  assert.deepEqual(s.vision[side],own);
  assert.deepEqual(F.visibility(s,side),own);
  assert.deepEqual(s.known[side],{});
 }
});

// A real regression comparison, not a comparison of the new implementation to itself.
// The exact BASE source is retained as a byte-authenticated fixture for shallow CI checkouts.
// No fallback or silent skip; the reference blob identity stays frozen.
async function loadReference(){
 const bytes=readFileSync(new URL(`./qa/fixtures/custom-battle.${BASE}.js.txt`,import.meta.url));
 const blob=createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
 assert.equal(blob,BASE_BLOB,'Reference source must be the exact read-only base blob');
 const source=bytes.toString('utf8');
 const statement="import {E} from './engine.js';";
 assert(source.startsWith(statement));
 // Only the import locator changes, to resolve the same unchanged engine in a data module.
 const resolved=source.replace(statement,`import {E} from ${JSON.stringify(new URL('./engine.js',import.meta.url).href)};`);
 return import(`data:text/javascript;base64,${Buffer.from(resolved).toString('base64')}`);
}

test('Regression: authored/campaign geography is exact; fresh generated terrain remains deterministic',async()=>{
 const local=readFileSync(new URL('./custom-battle.js',import.meta.url),'utf8');
 // Byte-lock all original custom battle logic outside these precise scoring and terrain
 // installation hooks. Keep authored and excluded cases state-exact.
 const naturalImport='import {prepareFreshTerrain} from "./fresh-terrain.js";\nimport {boardCheck} from "./map-library.js";\n';
 const alderImport='import {applyApprovedAlder} from "./approved-alder.js";\n';
 const afterAuthored='\n if(authored)s.terrain=alderReach();';
 const freshHook='\n else if(!applyApprovedAlder(s,config))prepareFreshTerrain(s,F,config,boardCheck);';
 const added=naturalImport+alderImport;
 assert(local.startsWith(added));
 assert(local.includes(afterAuthored+freshHook));
 const unchanged=Buffer.from(local.slice(added.length).replace(afterAuthored+freshHook,afterAuthored)
  .replace(",scoring:kind==='time'?'readiness':'strength'","")
  .replace("\n  s.objective.finishCapture=true;",""));
 assert.equal(createHash('sha1').update(`blob ${unchanged.length}\0`).update(unchanged).digest('hex'),BASE_BLOB,'Existing custom battle code outside the explicit terrain and victory hooks must remain byte-identical');
 const ref=await loadReference();
 const {scenario,...ordinary}=fixture.config;
 const cases=[
  ...['plain','valley','ridge','marsh','dry-plain','dry-ridge','forest'].map(landscape=>({...ordinary,landscape,seed:`Ridge regression ${landscape}`,objective:'battle'})),
  {...ordinary,landscape:'valley',objective:'crossing',fog:false,front:'close',seconds:360},
  {...ordinary,landscape:'dry-ridge',objective:'assault',fog:true,front:'wide',seconds:1800},
  {...ordinary,landscape:'dry-ridge',objective:'defend',campaign:true,campaignLength:5,campaignRules:'mission-v2'},
  {...ordinary,landscape:'plain',objective:'battle',observer:true,fog:false,seconds:480},
  {...ordinary,seed:'alder-season-15',landscape:'valley',front:'wide'},
  {...ordinary,seed:'alder-season-15',landscape:'valley',front:'field',campaign:true},
  {...ordinary,seed:'alder-season-15',landscape:'plain',front:'field'},
  ...['battle','time','territory','crossing'].map(objective=>({...ordinary,landscape:'alder-reach',objective,fog:true}))
 ];
 for(const c of cases){
  const label=`${c.landscape}/${c.objective}/${c.front}`,cur=createCustom(c),old=ref.createCustom(c);
  if(old.objective.kind==='power')old.objective.scoring=c.objective==='time'?'readiness':'strength';
  if(c.campaign||c.landscape==='alder-reach'||c.seed==='alder-season-15'){
   assert.deepEqual(cur,old,label);continue;
  }
  assert.equal(cur.terrain.alderFreshV1,1,label);
  assert.deepEqual(cur,createCustom(c),label+' stable repeat');
  for(const k of ['height','moisture','settlements','fields','channel','ford','kind'])
   assert.deepEqual(cur.terrain[k],old.terrain[k],label+' '+k);
  for(const k of ['objective','bounds','custom','seed'])
   assert.deepEqual(cur[k],old[k],label+' '+k);
 }
 const ford=ref.createFordAssault();
 ford.objective.finishCapture=true;
 assert.deepEqual(createFordAssault(),ford);
 // New scenario remains available only via its dedicated factory; generic rejection unchanged.
 assert.throws(()=>ref.createCustom(fixture.config),/Неизвестные условия боя/);
 assert.throws(()=>createCustom(fixture.config),/Неизвестные условия боя/);
});

test('Approved Alder Valley changes only the authored canopy and its version marker',async()=>{
 const ref=await loadReference();
 const {scenario,...ordinary}=fixture.config;
 const config={...ordinary,seed:'alder-season-15',landscape:'valley',front:'field'};
 const old=ref.createCustom(config),next=createCustom(config);
 const {canopy,approvedAlder,...terrain}=next.terrain;
 assert.equal(approvedAlder,1);
 assert.equal(canopy.length,old.terrain.canopy.length);
 assert.notDeepEqual(canopy,old.terrain.canopy);
 assert(canopy.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 // Compare the remaining state with fog disabled, since canopy can affect visibility.
 const uncontrolled=createCustom({...config,fog:false});
 const open=ref.createCustom({...config,fog:false});
 assert.deepEqual({...uncontrolled,terrain:{...terrain,canopy:open.terrain.canopy}},open);
 assert.deepEqual(next,createCustom(config));
});
