import test from 'node:test';
import assert from 'node:assert/strict';
import {FIRST_SEED,WEEKS,EDGES,CHARTERS,makeCampaign,createGame,activeJobs,route,delivery,
 crossingCost,step,restore,done,outcome} from './game.mjs';
const start=()=>createGame(FIRST_SEED);
const week=s=>step(s,{type:'week'});
const send=(s,id)=>step(s,{type:'deliver',id});
const fix=(s,id)=>step(s,{type:'repair',id});

test('same code reproduces all 8 weeks; different codes change markets',()=>{
 const a=makeCampaign(FIRST_SEED);
 assert.deepEqual(a,makeCampaign(FIRST_SEED));
 assert.notDeepEqual(a,makeCampaign(FIRST_SEED+1));
 assert.equal(a.calendar.length,WEEKS);
 assert.equal(new Set(Array.from({length:120},(_,i)=>makeCampaign(i).charter)).size,CHARTERS.length);
});
test('markets retain distinct towns per week and valid goods/deadlines',()=>{
 for(let seed=0;seed<200;seed++) for(const [i,w] of makeCampaign(seed).calendar.entries()){
   assert.equal(new Set(w.jobs.map(j=>j.town)).size,3);
   assert(w.jobs.every(j=>j.good>=0&&j.good<=2&&j.until===Math.min(i+1,7)));
   assert(w.stock.every(n=>n===1||n===2));
 }
});
test('delivery debits route cost and stock, credits margin and uses one order',()=>{
 const s=start(), job=activeJobs(s)[0], n=send(s,job.id);
 assert.equal(delivery(s,job).path.cost,1);
 assert.deepEqual([n.silver,n.orders,n.stock[0],n.served[0]],[14,1,1,3]);
 assert.deepEqual(s.stock,[2,1,1]);
 assert.equal(send(n,job.id),n);
});
test('shared producer, lack of silver and lack of orders prevent invalid delivery',()=>{
 const s=start(), j=activeJobs(s)[1], n=send(s,j.id);
 assert.equal(n.stock[j.good],0); assert.equal(send(n,2),n);
 assert.equal(send({...s,silver:0},j.id).silver,0);
 const spent=send(n,0);
 assert.equal(spent.orders,0);assert.equal(fix(spent,0),spent);
});
test('flood blocks ford and improvement yields affordable valid path',()=>{
 const s=week(start());
 assert.equal(crossingCost(s,0),null);
 assert(!route(s,0,3).edges.some(e=>EDGES[e.id][2]===-1));
 const fixed=fix(s,0);
 assert.equal(route(fixed,0,3).cost,1);
 assert.equal(fixed.silver,s.silver-4);assert.equal(fixed.orders,1);
 assert.equal(fix(fixed,0),fixed);
});
test('repaired bridge is 2, ferry 1, and repairs persist',()=>{
 const next=week(fix(fix(start(),1),2));
 assert.deepEqual([crossingCost(next,1),crossingCost(next,2),next.orders],[2,1,2]);
});
test('upkeep respects zero floor, overdue jobs expire once and stock refreshes',()=>{
 let s=week({...start(),silver:1});
 assert.equal(s.silver,0);assert(activeJobs(s).some(j=>j.id===0));
 s=week(s);assert(!activeJobs(s).some(j=>j.id===0));assert.equal(s.expired,3);
 assert.deepEqual(s.stock,s.campaign.calendar[2].stock);
});
test('towns remain reachable through at least one crossing in every weather',()=>{
 for(let seed=1;seed<=30;seed++){
  let s=createGame(seed);
  while(!done(s)){
   for(const j of activeJobs(s)) assert(Number.isFinite(delivery(s,j).path.cost));
   s=week(s);
  }
 }
});
test('winning introductory strategy can be replayed exactly after refresh',()=>{
 let s=fix(start(),0);
 while(!done(s)){
  while(s.orders){
   const jobs=activeJobs(s).filter(j=>!delivery(s,j).reason).sort((a,b)=>delivery(s,b).net-delivery(s,a).net);
   if(!jobs.length) break;
   s=send(s,jobs[0].id);
  }
  s=week(s);
 }
 assert(outcome(s).won,JSON.stringify(outcome(s)));
 assert.deepEqual(restore({version:1,seed:s.seed,history:s.history}),s);
 assert.equal(week(s),s);
});
test('passing all eight weeks loses and retires outstanding work',()=>{
 let s=createGame(8);
 for(let i=0;i<8;i++) s=week(s);
 assert.equal(done(s),true);assert.equal(outcome(s).won,false);
 assert.equal(outcome(s).score,0);assert.equal(s.expired,24);assert.deepEqual(activeJobs(s),[]);
});
test('invalid or injected saved actions are rejected',()=>{
 for(const history of [[{type:'repair',id:99}],[{},null],Array(30).fill({type:'week'})])
  assert.equal(restore({version:1,seed:1,history}),null);
 assert.equal(restore({version:1,seed:4294967296,history:[]}),null);
 assert.equal(restore({version:2,seed:1,history:[]}),null);
});
