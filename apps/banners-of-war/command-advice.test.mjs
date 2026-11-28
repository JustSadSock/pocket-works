import test from 'node:test';
import assert from 'node:assert/strict';
import {E} from './engine.js';
import {createCustom,PRESETS,nextCampaign,campaignOptions,campaignOutcome} from './custom-battle.js';
import {marchGroup,groupArrivalIssue,regimentReview,objectiveText,campaignContinuity,campaignAvailabilityText,campaignOutcomeText} from './command-advice.js';
const army={roster:[...PRESETS.compact],size:1,quality:'regular'};
const config={seed:'Ashford muster',front:'field',landscape:'plain',objective:'time',seconds:360,armies:[army,army],style:'adaptive',difficulty:'commander',fog:false,campaign:false,observer:false};
test('identical actual paths, optional independent march preserves movement and physics',()=>{
 const s=createCustom(config),F=E.forState(s),units=s.units.filter(u=>u.side===0&&['spear','lightHorse'].includes(u.type)),ids=units.map(u=>u.id),a=units[0],paths=F.groupPaths(units,[{x:a.x+240,y:a.y}]),initial=JSON.stringify(s);
 const run=independent=>F.resolve(F.snapshot(s),Object.fromEntries(units.map(u=>[u.id,{kind:'move',path:paths[u.id],group:marchGroup(ids,independent)}])),false).state;
 let sync=run(false),free=run(true),distance=(s,u)=>F.dist(s.units.find(v=>v.id===u.id),u);
 assert.equal(JSON.stringify(s),initial);assert.equal(sync.time,30);assert.equal(free.time,30);assert(Math.abs(distance(sync,units[0])-distance(free,units[0]))<.001);
 assert(distance(free,units[1])>distance(sync,units[1])*2);assert.equal(marchGroup(ids,true,'groupReady'),marchGroup(ids,false));assert.equal(marchGroup([0],true),undefined);
 console.log(JSON.stringify({sync:units.map(u=>distance(sync,u)),independent:units.map(u=>distance(free,u))}));
});
test('attention uses observable facts and does not turn intentional hold into error',()=>{
 const s=createCustom(config),F=E.forState(s),u=s.units.find(u=>u.type==='spear'&&u.side===0),enemy=s.units.find(u=>u.side===1),prev=F.snapshot(s);
 let v=regimentReview(F,s,u,prev,null,()=>true);assert(v.waiting&&!v.attention);
 u.order={kind:'attack',target:enemy.id,path:[]};enemy.rout=true;s.fog=true;
 assert(!regimentReview(F,s,u,prev,null,()=>false).attention);
 assert(regimentReview(F,s,u,prev,null,()=>true).attention);
 u.order={kind:'move',path:[{x:u.x+100,y:u.y}]};u.delay='group';assert(regimentReview(F,s,u,prev,null,()=>false).attention);
 assert(!regimentReview(F,s,u,prev,{kind:'hold',path:[]},()=>false).attention);
 u.morale=25;assert(regimentReview(F,s,u,prev,null,()=>false).attention);u.rout=true;assert(!regimentReview(F,s,u,prev,null,()=>false).active);
});
test('campaign identity and actual supply readout remain derived from unchanged transition',()=>{
 const s=createCustom({...config,campaign:true,campaignLength:5,campaignRules:'mission-v2'});s.units[0].n-=45;s.units[1].n=0;s.result='win';
 const before=JSON.stringify(s),n=nextCampaign(s,'reinforce','secure','R0'),l=campaignContinuity(n);
 assert.equal(JSON.stringify(s),before);assert(l.lost.some(v=>v.id==='R1'));assert.equal(l.rows.find(v=>v.id==='R0').added,45);assert.equal(l.prev.spent,45);
 assert.match(objectiveText({mission:'withdrawal'}),/65%/);assert.match(objectiveText({mission:'crossing'}),/90 секунд/);
});

test('groupReady synchronizes the first route and persists across a serialized round; interruption releases the remaining participant',()=>{
 const s=createCustom(config),F=E.forState(s),us=s.units.filter(u=>u.side===0&&['spear','lightHorse'].includes(u.type)),ids=us.map(u=>u.id),g=marchGroup(ids,true,'groupReady'),paths=F.groupPaths(us,[{x:us[0].x+60,y:us[0].y}]);
 const independent=us.map(u=>({kind:'move',path:paths[u.id]}));assert.equal(groupArrivalIssue(independent,g),'');
 const orders=Object.fromEntries(us.map(u=>[u.id,{kind:'move',path:paths[u.id],group:g,stages:[{kind:'brace',path:[],when:'groupReady',group:g}]}]));
 let first=F.resolve(s,orders,false).state;assert(first.units.filter(u=>ids.includes(u.id)).every(u=>u.program.length===1&&u.order.group===g&&u.order.kind==='move'));
 let restore=JSON.parse(JSON.stringify(first)),next=F.resolve(restore,{},false);
 assert(next.state.units.filter(u=>ids.includes(u.id)).every(u=>u.order.kind==='brace'&&!u.program.length));
 const activation=ids.map(id=>next.frames.find(f=>f.units.find(u=>u.id===id).stageIndex===1)?.time);assert.equal(activation[0],39);assert.equal(activation[1],39);
 const interrupted=F.resolve(restore,{[ids[1]]:{kind:'hold',path:[]}},false).state;
 assert.equal(interrupted.units.find(u=>u.id===ids[0]).order.kind,'brace');assert.equal(interrupted.units.find(u=>u.id===ids[1]).order.group,undefined);
 // Explicit fixture of imminent rout, then real engine handles the rout.
 let danger=F.snapshot(restore);danger.units.find(u=>u.id===ids[1]).morale=0;
 let fled=F.resolve(danger,{},false).state;assert(fled.units.find(u=>u.id===ids[1]).rout);assert.equal(fled.units.find(u=>u.id===ids[0]).order.kind,'brace');
 const different=marchGroup([ids[0],1]);assert(different!==g);let changed=F.resolve(restore,{[ids[0]]:{kind:'hold',path:[],group:different},1:{kind:'hold',path:[],group:different}},false).state;
 assert.equal(changed.units.find(u=>u.id===ids[1]).order.kind,'brace');assert.equal(changed.units.find(u=>u.id===ids[0]).order.group,different);
 // The engine checks the immediately active group's membership, not the root
 // group. A later independent predecessor has no valid groupReady barrier.
 let broken=Object.fromEntries(us.map(u=>[u.id,{kind:'hold',path:[],group:g,stages:[{kind:'move',path:[{x:u.x+12,y:u.y}],when:'time',seconds:1},{kind:'brace',path:[],when:'groupReady',group:g}]}]));
 assert(groupArrivalIssue(Object.values(broken).map(o=>({...o,stages:o.stages.slice(0,1)})),g));
 let stuck=F.resolve(s,broken,false).state;assert(stuck.units.filter(u=>ids.includes(u.id)).every(u=>!u.order.group&&u.program.length===1));
 assert.equal(groupArrivalIssue(Object.values(orders),g),'');console.log(JSON.stringify({activation,interruption:true,rout:true,membershipChange:true,laterIndependentRejected:true}));
});
test('actual two tactical comparisons: early position and costly unsupported contact',()=>{
 let receipts=[];
 for(let q of [{id:'A',seed:'Ashford muster',landscape:'plain',enemy:'compact',distance:200},{id:'B',seed:'Ridge of banners',landscape:'ridge',enemy:'infantry',distance:340}]){
  let s=createCustom({...config,seed:q.seed,landscape:q.landscape,objective:'territory',armies:[army,{...army,roster:[...PRESETS[q.enemy]]}]}),F=E.forState(s),us=s.units.filter(u=>u.side===0&&['spear','lightHorse'].includes(u.type)),ids=us.map(u=>u.id),paths=F.groupPaths(us,[{x:us[0].x+q.distance,y:us[0].y}]);
  for(let independent of [false,true]){
   let state=F.snapshot(s),first={},rounds=[];
   for(let i=0;i<6&&!state.result;i++){let rr=F.resolve(state,i?{}:Object.fromEntries(us.map(u=>[u.id,{kind:'move',path:paths[u.id],group:marchGroup(ids,independent)}])),false);
    for(let f of rr.frames){for(let u of us){let v=f.units.find(v=>v.id===u.id);if(first[u.type+'Arrival']===undefined&&F.dist(v,paths[u.id].at(-1))<5)first[u.type+'Arrival']=f.time;if(first[u.type+'Contact']===undefined&&v.contact>0)first[u.type+'Contact']=f.time}}
    state=rr.state;rounds.push({time:state.time,units:us.map(u=>{let v=state.units.find(v=>v.id===u.id);return {id:v.id,type:v.type,x:v.x,y:v.y,n:v.n,morale:v.morale,cohesion:v.cohesion,fatigue:v.fatigue,rout:v.rout,isolation:v.link?.isolation,contact:v.contact}}),enemyLoss:state.units.filter(v=>v.side===1).reduce((n,v)=>n+(s.units.find(u=>u.id===v.id).n-v.n),0),control:F.control(state).tiles});
   }receipts.push({case:q.id,independent,first,paths,rounds,result:state.result});
  }
 }
 assert.equal(receipts[1].first.lightHorseArrival,36);assert.equal(receipts[0].first.lightHorseArrival,undefined);assert.equal(receipts[3].first.lightHorseContact,90);assert(receipts[3].rounds.at(-1).units[1].rout);assert(!receipts[2].rounds.at(-1).units[1].rout);
 console.log('COMMAND_CONSEQUENCES '+JSON.stringify(receipts));
});
test('campaign explanations use actual historical rules, fill and reserve, not individual survival',()=>{
 for(let [length,rules] of [[3,undefined],[5,undefined],[5,'mission-v2']]){
  let s=createCustom({...config,campaign:true,campaignLength:length,campaignRules:rules});
  assert.equal(campaignContinuity(s).reserve,160);assert.equal(campaignContinuity(s).originalFill,1);
  s.result='loss';let opts=campaignOptions(s),txt=campaignAvailabilityText(s,opts);
  if(length===3){assert.match(txt,/Прежний горизонт/);assert.deepEqual(Object.keys(opts.routes),['secure','bold']);}
  s.result='win';s.units[0].n-=45;s.units[1].n=0;let next=nextCampaign(s,'reinforce','secure','R0'),a=campaignContinuity(next);
  assert.equal(a.rows.find(v=>v.id==='R0').added,45);assert(a.lost.some(v=>v.id==='R1'));assert.equal(a.reserve,next.custom.campaign.resource);assert(a.originalFill<1);
  s.result='win';let recruited=nextCampaign(s,'recruit','secure');assert(recruited.units.some(u=>u.campaignId==='R1000'));assert(campaignContinuity(recruited).rows.find(u=>u.id==='R1000').recruited);
  let outcome=campaignOutcome(s),explanation=campaignOutcomeText(s,campaignOptions(s),outcome);
  assert.equal(explanation.includes('не ниже 60%'),rules==='mission-v2');assert.match(explanation,/не является долей выживших/);
  assert.equal(objectiveText({mission:'withdrawal'},rules).includes('с передовых позиций'),rules==='mission-v2');
 }
 const s=createCustom(config),u=s.units.find(v=>v.side===0&&v.type==='spear');u.order={kind:'move',path:[]};u.delay='group';
 assert(!regimentReview(E,s,u,E.snapshot(s),null,()=>true).attention);
});
