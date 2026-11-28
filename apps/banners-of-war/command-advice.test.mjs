import test from 'node:test';
import assert from 'node:assert/strict';
import {E} from './engine.js';
import {createCustom,PRESETS,nextCampaign} from './custom-battle.js';
import {marchGroup,regimentReview,objectiveText,campaignContinuity} from './command-advice.js';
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
