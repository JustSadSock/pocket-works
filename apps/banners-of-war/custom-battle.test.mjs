import test from 'node:test';
import assert from 'node:assert/strict';
import {E} from './engine.js';
import {createCustom,createFordAssault,PRESETS,armyCost,validArmy,armyPopulation,campaignSummary,nextCampaign,regiment,regimentCost,campaignOptions,campaignLength,campaignOutcome,ARMY_RECIPES} from './custom-battle.js';
import {extent,project,unproject} from './research/integrated-agincourt/tactical-camera.js';
const army=(preset,size=1,quality='regular')=>({roster:[...PRESETS[preset]],size,quality});
const base={seed:'Custom causal test',armies:[army('compact'),army('levy',.75,'levy')],landscape:'valley',objective:'defend',seconds:360,difficulty:'commander',style:'adaptive',fog:false,campaign:true};
test('custom army pricing, physical counts, terrain seed and constraints',()=>{
 assert(validArmy(base.armies[0])&&validArmy(base.armies[1]));assert(!validArmy(army('mounted',1.25,'veteran')));
 let a=createCustom(base),b=createCustom(base);assert.deepEqual(a,b);
 assert.equal(a.units.filter(u=>u.side===0).reduce((n,u)=>n+u.n,0),armyPopulation(base.armies[0]));
 assert.equal(a.units.filter(u=>u.side===1).reduce((n,u)=>n+u.n,0),armyPopulation(base.armies[1]));
 assert.notDeepEqual(createCustom({...base,seed:'Different'}).terrain,a.terrain);
 assert.throws(()=>createCustom({...base,armies:[army('mounted',1.25,'veteran'),base.armies[1]]}));
 assert.equal(a.objective.kind,'zones');assert.equal(a.objective.zones.length,1);
});
test('campaign carries identities and casualties; two bounded alternatives, final stage',()=>{
 let s=createCustom(base),F=E.forState(s);s.units[0].n-=45;s.units[1].n-=25;s.units[2].n=0;s.result='win';
 let old=JSON.stringify(s),rec=campaignSummary(s),a=nextCampaign(s,'reinforce'),b=nextCampaign(s,'recruit');
 assert.equal(JSON.stringify(s),old);assert.equal(rec.loss,150);
 let pop=t=>t.units.filter(u=>u.side===0).reduce((n,u)=>n+u.n,0),before=rec.men.reduce((n,u)=>n+u.n,0);
 assert.equal(pop(a)-before,70);assert.equal(pop(b)-before,80);
 assert(!a.units.some(u=>u.campaignId==='R2'));assert(b.units.some(u=>u.campaignId==='R1000'));
 assert.equal(a.custom.campaign.records[0].loss,150);assert.equal(a.custom.campaign.stage,2);
 a.result='loss';let c=nextCampaign(a,'recruit');assert.equal(c.custom.campaign.stage,3);assert.equal(c.custom.campaign.records.length,2);
 c.result='draw';assert.throws(()=>nextCampaign(c,'reinforce'));
});
for(let land of ['plain','valley','ridge','marsh','dry-plain','dry-ridge','forest'])test('custom terrain camera '+land,()=>{
 let s=createCustom({...base,landscape:land}),F=E.forState(s),e=extent(s),o={x:80,y:21},k=2.1;
 for(let x=0;x<=F.W;x+=19)for(let y=0;y<=F.H;y+=19){let q={x,y},p=project(s,q,o,k),r=unproject(s,p,o,k);assert(Math.hypot(q.x-r.x,q.y-r.y)<.01,JSON.stringify({q,r,land}));assert(p.y>=o.y+e.top*k&&p.y<=o.y+(e.top+e.h)*k)}
});

test('mixed regiment properties and budget use actual physical counts',()=>{
 let a=army('compact');a.overrides=[{size:1.25,quality:'levy',form:'spears'},{size:.75,quality:'veteran',form:'shield'},{form:'loose'},{form:'wedge'}];
 assert(validArmy(a));let s=createCustom({...base,armies:[a,base.armies[1]]});
 assert.equal(s.units[0].n,150);assert.equal(s.units[0].form,'spears');assert.equal(s.units[1].n,75);assert.equal(s.units[1].form,'shield');assert(E.spec(s.units[1]).skill>E.types.sword.skill);
 assert.equal(armyCost(a),a.roster.reduce((n,t,i)=>n+regimentCost(regiment(a,i)),0));assert.equal(armyPopulation(a),s.units.filter(u=>u.side===0).reduce((n,u)=>n+u.n,0));
 assert(!validArmy({...a,overrides:[{form:'wedge'}]}));
});
test('dry fields have no physical river, forest is real cover, legacy terrain unchanged',()=>{
 let counts={};for(let kind of ['dry-plain','dry-ridge','forest','valley']){let s=createCustom({...base,landscape:kind}),F=E.forState(s),wet=0,wood=0;
 for(let x=0;x<=F.W;x+=10)for(let y=0;y<=F.H;y+=10){let q=F.sample(s.terrain,x,y);wet+=+q.water;wood+=+q.wood}
 counts[kind]={wet,wood};if(kind!=='valley'){assert.equal(s.terrain.hasRiver,false);assert.equal(wet,0)}
 }assert(counts.forest.wood>counts['dry-plain'].wood);assert(counts.valley.wet>0)
});
test('campaign has finite resource, alternative route, bounded experience, no free replacements',()=>{
 let s=createCustom(base);s.result='loss';s.units[0].n-=55;s.units[0].causes={melee:5};let a=nextCampaign(s,'reinforce','bold');assert.equal(a.custom.campaign.resource,105);assert.equal(a.custom.campaign.route,'bold');assert.equal(a.terrain.kind,'forest');assert.equal(a.units.find(u=>u.campaignId==='R0').campaignExperience,1);assert(E.spec(a.units.find(u=>u.campaignId==='R0')).skill>E.types.spear.skill);
 a.result='loss';let b=nextCampaign(a,'recruit','secure');assert.equal(b.custom.campaign.resource,25);assert.equal(b.custom.campaign.records[1].spent,80);assert.equal(b.terrain.kind,'dry-ridge');assert.equal(b.custom.campaign.stage,3);
 let exhausted=E.snapshot(s);exhausted.custom.campaign.resource=40;assert(!campaignOptions(exhausted).recruit);assert.throws(()=>nextCampaign(exhausted,'recruit'));
 let destroyed=E.snapshot(s);for(let u of destroyed.units.filter(u=>u.side===0&&u.type!=='guard'))u.n=0;assert.throws(()=>nextCampaign(destroyed,'rest'));
});

test('field width keeps physical unit specs, deterministic geometry and non-overlap',()=>{
 let wide=createCustom({...base,front:'wide'}),field=createCustom({...base,front:'field'}),close=createCustom({...base,front:'close'});
 for(let [s,width] of [[wide,1400],[field,1200],[close,1000]]){let F=E.forState(s);assert.equal(F.W,width);assert.deepEqual(s.units.map(u=>[u.type,u.n,F.spec(u).speed,F.spec(u).range]),wide.units.map(u=>[u.type,u.n,E.spec(u).speed,E.spec(u).range]));assert(!s.units.some((u,i)=>s.units.slice(i+1).some(v=>F.overlap(u,v))));assert.equal(s.terrain.cols,width/20+1);assert(s.terrain.river>width*.4&&s.terrain.river<width*.6)}
});
test('five-operation routes depend on outcome and retain resources and width',()=>{
 let s=createCustom({...base,front:'field',campaignLength:5});assert.equal(campaignLength(s),5);s.result='loss';s.units[0].n-=20;
 assert(!campaignOptions(s).routes.assault);assert(campaignOptions(s).routes.withdraw);assert.throws(()=>nextCampaign(s,'rest','assault'));
 let a=nextCampaign(s,'reinforce','withdraw','R0');assert.equal(a.custom.campaign.resource,140);assert.equal(a.objective.mission,'withdrawal');assert.equal(E.forState(a).W,1200);a.result='win';assert(!campaignOptions(a).routes.withdraw);assert.throws(()=>nextCampaign(a,'rest','withdraw'));
 let b=nextCampaign(a,'rest','assault');assert.equal(b.custom.campaign.resource,140);assert.equal(b.objective.mission,'assault');b.result='win';
 let c=nextCampaign(b,'rest','crossing');assert.equal(c.custom.campaign.resource,175);assert.equal(c.objective.mission,'crossing');assert.equal(c.objective.zones[0].x,E.forState(c).riverX(c.terrain,c.terrain.ford));c.result='draw';
 let d=nextCampaign(c,'rest','secure');assert.equal(d.custom.campaign.stage,5);d.result='win';assert(campaignOutcome(d).complete);assert.equal(campaignOutcome(d).points,6);assert.throws(()=>nextCampaign(d,'rest','secure'));
});
test('withdrawal requires actual rear-line survival and cannot end before 120s',()=>{
 let s=createCustom({...base,front:'close',landscape:'dry-plain',objective:'withdrawal',campaign:false}),F=E.forState(s);
 for(let u of s.units.filter(u=>u.side===0)){u.x=170;u.y=100+(u.id%100)*100}for(let u of s.units.filter(u=>u.side===1)){u.x=850;u.y=100+(u.id%100)*60}
 for(let i=0;i<479;i++)F.step(s);assert(!s.result);F.step(s);assert.equal(s.result,'win');assert.equal(s.resultReason,'operation-withdrawal');
});

test('five comparable-budget doctrine presets use the same individual-regiment rules',()=>{let costs=Object.values(ARMY_RECIPES).map(armyCost);assert(costs.every(v=>v>=1150&&v<=1300));for(let a of Object.values(ARMY_RECIPES)){assert(validArmy(a));let s=createCustom({...base,armies:[a,base.armies[1]],front:'field'});assert.equal(armyPopulation(a),s.units.filter(u=>u.side===0).reduce((n,u)=>n+u.n,0))}});

test('new five-operation qualification rejects passive rear deployment and empty ammunition experience',()=>{
 let s=createCustom({...base,front:'close',campaignLength:5,campaignRules:'mission-v2'});s.result='loss';s.units[2].ammo=0;let a=nextCampaign(s,'rest','withdraw');assert.equal(a.units.find(u=>u.campaignId==='R2').campaignExperience,0);
 let F=E.forState(a);for(let u of a.units.filter(u=>u.side===0)){u.x=170;u.y=100+(u.id%100)*100}for(let u of a.units.filter(u=>u.side===1)){u.x=850;u.y=100+(u.id%100)*60}
 while(!a.result&&a.time<360)F.step(a);assert.equal(a.result,'loss');assert.equal(a.missionProgress.eligible.length,0);
 let b=nextCampaign(a,'rest','secure');assert.equal(b.custom.campaign.resource,160);assert.equal(campaignOutcome(a).points,0);
});
test('withdrawal qualification recognizes a real rear crossing, not merely starting at rear',()=>{
 let s=createCustom({...base,front:'close',landscape:'dry-plain',objective:'withdrawal',campaignRules:'mission-v2',campaign:false}),F=E.forState(s);for(let u of s.units.filter(u=>u.side===1)){u.x=850;u.y=100+(u.id%100)*60}let own=s.units.filter(u=>u.side===0);
 F.prepare(s,Object.fromEntries(own.map(u=>[u.id,{kind:'retreat',path:[{x:180,y:u.y}]}])));while(!s.result&&s.time<360)F.step(s);assert.equal(s.result,'win');assert.equal(s.resultReason,'operation-withdrawal');assert(s.time>=120);assert(s.objectiveResult.safe>=.65)
});


test('Ford Assault requires east-bank control and lets new battles finish capture after collapse',()=>{
 const fixture=x=>{
  const s=createFordAssault(),F=E.forState(s),zone=s.objective.zones[0];
  s.time=30;
  for(const u of s.units){
   u.x=u.side===0?350:880;
   u.y=120+(u.id%100)*110;
   u.ammo=0;
  }
  Object.assign(s.units[1],{x,y:zone.y});
  Object.assign(s.units.find(u=>u.id===100),{x:zone.x+145,y:zone.y});
  return {s,F,zone};
 };
 const east=fixture(638);
 assert.equal(east.s.objective.seconds,480);
 assert.equal(east.zone.x,east.F.riverX(east.s.terrain,east.s.terrain.ford));
 assert.equal(east.zone.y,east.s.terrain.ford);
 for(let i=0;!east.s.result&&i<361;i++)east.F.step(east.s);
 assert.equal(east.s.resultReason,'operation-secured');
 assert.equal(east.s.missionProgress.held,90);
 const west=fixture(548),channel=fixture(608);
 for(const {s,F} of [west,channel]){
  for(let i=0;i<361;i++)F.step(s);
  assert.equal(s.missionProgress.held,0);
  assert.equal(s.result,null);
 }
 const expiry=fixture(350);
 expiry.s.time=479.75;
 expiry.s.units.find(u=>u.id===100).x=665;
 expiry.F.step(expiry.s);
 assert.equal(expiry.s.result,'loss');
 assert.equal(expiry.s.resultReason,'time-limit');
 const collapse=fixture(350);
 for(const u of collapse.s.units.filter(u=>u.side===1))u.n=0;
 collapse.F.step(collapse.s);
 assert.equal(collapse.s.result,null);
 collapse.s.time=480;
 collapse.F.checkVictory(collapse.s);
 assert.equal(collapse.s.result,'draw');
 const secured=fixture(638);
 for(const u of secured.s.units.filter(u=>u.side===1))u.n=0;
 secured.s.missionProgress={opposed:false,held:0};
 for(let i=0;i<360;i++)secured.F.step(secured.s);
 assert.equal(secured.s.resultReason,'operation-secured');
 const legacy=fixture(350);
 delete legacy.s.objective.finishCapture;
 for(const u of legacy.s.units.filter(u=>u.side===1))u.n=0;
 legacy.F.step(legacy.s);
 assert.equal(legacy.s.resultReason,'combat-readiness');
 assert.equal(legacy.s.result,'draw');
 assert.equal(createCustom({...base,seconds:480}).objective.seconds,360);
});

test('the march alone cannot decide either battle type and old saves keep their scoring',()=>{
 for(const objective of ['battle','time']){
  const s=createCustom({...base,objective,campaign:false,armies:[army('compact'),army('balanced')]});
  const F=E.forState(s);
  s.time=360;
  for(const u of s.units){u.cohesion=u.side?60:100;u.morale=100}
  const legacy=F.snapshot(s);
  delete legacy.objective.scoring;
  F.checkVictory(legacy);
  assert.equal(legacy.result,'win');
  for(const [loss,expected] of [[0,'draw'],[.029,'draw'],[.03,objective==='time'?'win':'draw'],[.08,'win']]){
   const copy=F.snapshot(s);
   for(const u of copy.units)if(u.side)u.n=u.initial*(1-loss);
   F.checkVictory(copy);
   assert.equal(copy.result,expected);
   const mirror=F.snapshot(s);
   for(const u of mirror.units){u.side=1-u.side;if(!u.side)u.n=u.initial*(1-loss)}
   F.checkVictory(mirror);
   assert.equal(mirror.result,expected==='win'?'loss':'draw');
  }
 }
});
test('a larger force can flank a stationary enemy after consecutive sightings',()=>{
 const s=createCustom({...base,campaign:false,objective:'time',armies:[army('compact'),army('balanced')]});
 const F=E.forState(s);
 s.aiIntent={1:F.command(s,1).intent};
 s.time=30;s.round++;
 const flank=()=>Object.values(F.command(s,1).intent.reasons).some(reason=>reason.includes('Обход края'));
 assert.ok(flank());
 for(const u of s.units)if(!u.side)u.x+=40;
 assert.ok(!flank());
});

test('holding notices distinguish the strict inner ring from control and formation losses',()=>{
 const s=createCustom({...base,campaign:false,objective:'assault',landscape:'dry-plain',front:'field'});
 const F=E.forState(s),z=s.objective.zones[0];
 for(const u of s.units)Object.assign(u,{x:u.side?1150:50,y:z.y});
 const line=s.units[0];
 Object.assign(line,{x:z.x+z.r*.5-.01,cohesion:100});
 s.time=150;s.missionProgress={opposed:true,held:89.5};
 F.checkVictory(s);
 assert.equal(s.missionProgress.held,89.75);
 line.x=z.x+z.r*.5;s.time+=F.DT;F.checkVictory(s);
 assert.deepEqual(s.missionProgress.reset,{time:s.time,seconds:89.75,reason:'core'});
 line.x=z.x;line.cohesion=39;s.time+=F.DT;F.checkVictory(s);
 assert.equal(s.missionProgress.blocked,'cohesion');
 line.cohesion=40;s.time+=F.DT;F.checkVictory(s);
 assert.equal(s.missionProgress.held,F.DT);
 assert.equal(s.missionProgress.blocked,null);
});
