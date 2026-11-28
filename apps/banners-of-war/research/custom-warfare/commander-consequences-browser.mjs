// Exactly three original cases, two command policies each. Existing native
// UI and actual save snapshots only. No state injection, renderer/engine edits,
// retry loops, outcome requirements, or human-playtest claims.
import {chromium,webkit} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {withPreview,saved,receipt,command,clearSelection} from './browser-helpers.mjs';
import {configurations} from './configurations.mjs';
import {E} from '../../engine.js';
const which=process.env.BOW_CONSEQUENCES_CASE,source=resolve(process.env.BOW_CONSEQUENCES_SOURCE),out=resolve(process.env.BOW_INTEGRATED_OUTPUT),assets=process.env.BOW_ART_OUTPUT;
await mkdir(out,{recursive:true});const bytes=await readFile(source),original=JSON.parse(bytes),campaign=which==='campaign',baseline=campaign?original.stages[1]:original,engine=which==='defence'?webkit:chromium,records=[];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const originalState=q=>q.state;
async function ready(p,url,resume=false){await p.goto(url+'?view=schematic');await p.waitForFunction(()=>window.integratedQA?.ready===true);if(resume){await p.locator('#resume').click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy')}}
async function planPhase(p){await p.locator('#confirm').click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan')}
async function prepare(p,url){
 await ready(p,url);const cfg=campaign?original.stages[0].initial.custom.config:baseline.rounds[0].state.custom.config,recipe=campaign?null:configurations.find(c=>c.id===(which==='defence'?'defence':'equal'));
 await p.locator('#seed').fill(cfg.seed);await p.locator('#front').selectOption(cfg.front);await p.locator('#landscape').selectOption(cfg.landscape);await p.locator('#objective').selectOption(cfg.objective);await p.locator('#duration').selectOption(String(cfg.seconds));await p.locator('#visibility').selectOption(cfg.fog?'fog':'open');await p.locator('#campaign-length').selectOption(String(cfg.campaignLength));await p.locator('#style').selectOption(cfg.style);await p.locator('#difficulty').selectOption(cfg.difficulty);if(campaign)await p.locator('#campaign').check();
 for(let side of [0,1]){let a=cfg.armies[side];await p.locator('#army-side').selectOption(String(side));await p.locator('#'+(campaign?'compact':recipe.armies[side].preset)).click();await p.locator('#army-size').selectOption(String(a.size));await p.locator('#army-quality').selectOption(a.quality)}
 if(campaign){await p.locator('#army-side').selectOption('0');await p.locator('#regiment-details summary').click();await p.locator('#regiment-0-size').selectOption('1.25');await p.locator('#regiment-1-quality').selectOption('veteran')}
 await p.locator('#start').click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy');const s=(await saved(p)).state;
 assert.deepEqual(s.custom.config,cfg);if(campaign)assert.deepEqual(s,original.stages[0].initial);else{await p.waitForFunction(signature=>window.integratedQA.receipt()?.signature===signature,baseline.pairs[0].signature,{timeout:10000});assert.deepEqual(s.terrain,baseline.rounds[0].state.terrain)}
 return s;
}
async function executeRound(p,index){
 let t=Date.now(),continued=false;if(await p.locator('#continue-plan').isVisible()){await p.locator('#continue-plan').click();continued=true}else{await p.locator('#confirm').click();await p.locator('#confirm').click()}
 await p.locator('#playback').waitFor({state:'visible',timeout:120000});let computeMs=Date.now()-t,start=Date.now(),speed=index===0?2:8;await p.locator('#speed').selectOption(String(speed));await p.waitForFunction(()=>{let e=document.querySelector('#scrub');return +e.max>0&&+e.value===+e.max&&document.querySelector('#pause').textContent==='Играть'},{},{timeout:120000});
 await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r&&r.frame===r.lastFrame&&!r.playing});let end=await receipt(p),playbackMs=Date.now()-start;await p.locator('#skip').click();await p.locator('#playback').waitFor({state:'hidden'});return {state:(await saved(p)).state,signature:end.signature,computeMs,playbackMs,speed,continued};
}
async function originalRound(p,i,ref){
 const t=Date.now(),order=await command(p,ref.order.executed);const planMs=Date.now()-t;
 assert.deepEqual(order.orders,ref.order.orders,'Exact old native order payload');let rr=await executeRound(p,i);assert.deepEqual(rr.state,ref.state,'Exact original authoritative state');assert.equal(rr.signature,ref.signature);
 return {order,planMs,...rr};
}
async function idleManeuver(p,s){
 const ids=which==='defence'?[1,3]:[0,3],units=s.units.filter(u=>ids.includes(u.id)&&u.side===0),a=units[0];assert.equal(units.length,2);
 await clearSelection(p);await p.locator('#regiment-panel').click();await p.locator('[data-role-pick="waiting"]').click();
 for(const el of await p.locator('#command-roster input[data-unit]').all()){let id=+(await el.getAttribute('data-unit'));if(ids.includes(id))assert(await el.isChecked(),'Chosen actual holding reserve');await el.setChecked(ids.includes(id))}
 if(which!=='defence')await p.locator('#independent-march').check();await p.locator('#command-roster-apply').click();await p.locator('#fit').click();await p.locator('#orders [data-kind="move"]').click();
 const target=which==='equal'?{x:a.x+200,y:a.y}:which==='defence'?{x:s.objective.zones[0].x,y:a.y+85}:{x:s.objective.zones[0].x,y:a.y+85};
 let q=await p.evaluate(async target=>{await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));let el=document.getElementById('map'),cam=el.paintedCamera,rect=el.getBoundingClientRect(),x=Math.round(rect.left+cam.o.x+(cam.portrait?cam.H-target.y:target.x)*cam.k),y=Math.round(rect.top+cam.o.y+(cam.portrait?target.x:target.y)*cam.k);return {x,y,clear:document.elementFromPoint(x,y)===el}},target);assert(q.clear,'Native route visible');await p.mouse.click(q.x,q.y);let orders=(await saved(p)).orders;assert(ids.every(id=>orders[id]?.kind==='move'&&orders[id].path.length&&!!orders[id].group===(which==='defence')));assert(Math.hypot(orders[a.id].path.at(-1).x-target.x,orders[a.id].path.at(-1).y-target.y)<5);await clearSelection(p);return {ids,target,orders:Object.fromEntries(ids.map(id=>[id,orders[id]]))};
}
function desired(r){let own=r.units.filter(u=>u.side===0&&u.type!=='guard'&&u.n>=1&&!u.rout&&!u.escaped),enemy=r.units.filter(u=>u.side===1);return own.filter(u=>['sword','archer','crossbow','knight'].includes(u.type)).slice(0,5).map(u=>({id:u.id,kind:enemy.length?['archer','crossbow'].includes(u.type)?'shoot':'attack':'brace',target:enemy.slice().sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y)||a.id-b.id)[0]?.id}))}
async function alternativeRound(p,i,pre){
 let t=Date.now(),attention=[],maneuver=null;
 if(i>0){await p.locator('#log').click();await p.locator('#review-attention').click();attention=await p.locator('#command-roster input:checked').evaluateAll(es=>es.map(e=>+e.dataset.unit));await p.locator('#close').click()}
 const r=await receipt(p),candidates=desired(r),repeat=candidates.filter(q=>{let u=pre.units.find(v=>v.id===q.id);return u.order.kind===q.kind&&u.order.target===q.target&&!u.order.path.length&&!u.program?.length});
 const changes=candidates.filter(q=>!repeat.includes(q));let ordinary=changes.length?await command(p,changes):{executed:[],orders:{},diagnostics:[]};if(i===0)maneuver=await idleManeuver(p,pre);
 const orders=(await saved(p)).orders,planMs=Date.now()-t;
 return {order:{executed:ordinary.executed,orders,attention,skippedRedundant:repeat,maneuver},planMs,...await executeRound(p,i)};
}
// Summarize actual saved state/cumulative counters, never infer inactivity
// from end contact alone. Keep the old kind/target/path repeat definition
// as a separate comparison; group/stages are additional semantic dimensions.
function metrics(initial,rounds){
 let firstLoss=null,firstEndContact=null,firstContactRound=null,firstContactEvent=null,quiet=0,changes=0,repeats=0,semanticChanges=0,semanticRepeats=0,old={},oldSemantic={},prev=initial,insideEvidence=[],noNewOrders=0,noNewSemantic=0,noMeleeOrAmmo=0;
 const F=E.forState(initial),readiness=s=>[0,1].map(side=>F.power(s,side)/Math.max(1,F.total(s,side)));
 for(let q of rounds){let s=q.state,loss=s.units.some(u=>u.n<(prev.units.find(v=>v.id===u.id)?.n??u.n)-.01),contact=s.units.some(u=>u.contact>0),events=s.events.filter(e=>e.time>=prev.time&&e.time<=s.time),engagement=events.filter(e=>e.text==='Вступил в рукопашную').sort((a,b)=>a.time-b.time)[0];if(firstLoss===null&&loss)firstLoss=prev.round;if(firstEndContact===null&&contact)firstEndContact=prev.round;
 const cumulativeContact=s.units.reduce((n,u)=>n+Math.max(0,(u.combatSeconds||0)-(prev.units.find(v=>v.id===u.id)?.combatSeconds||0)),0),rangedAmmoUsed=s.units.reduce((n,u)=>n+Math.max(0,(prev.units.find(v=>v.id===u.id)?.ammo||0)-(u.ammo||0)),0);
 if(firstContactRound===null&&cumulativeContact>0)firstContactRound=prev.round;
 if(firstContactEvent===null&&engagement)firstContactEvent=engagement.time;
 if(!loss&&!contact)quiet++;if(!cumulativeContact&&!rangedAmmoUsed)noMeleeOrAmmo++;
 let semanticNew=0;
 for(const [id,o] of Object.entries(q.order.orders)){let key=JSON.stringify([o.kind,o.target,o.path]);if(old[id]===key)repeats++;else changes++;old[id]=key;
  let semantic=JSON.stringify([o.kind,o.target,o.path,o.group??null,o.form??null,o.cols??null,o.nav??false,o.stages||[]]);if(oldSemantic[id]===semantic)semanticRepeats++;else{semanticChanges++;semanticNew++}oldSemantic[id]=semantic;
 }
 if(!Object.keys(q.order.orders).length)noNewOrders++;
 if(!semanticNew)noNewSemantic++;
 insideEvidence.push({round:prev.round,interval:[prev.time,s.time],cumulativeContactSeconds:cumulativeContact,rangedAmmoUsed,lossAtEnd:loss,contactAtEnd:contact,territory:F.control(s),readiness:readiness(s),losses:[0,1].map(side=>s.units.filter(u=>u.side===side).reduce((n,u)=>n+u.initial-u.n,0)),newOrders:Object.keys(q.order.orders).length,semanticNew});
 prev=s;
 }return {rounds:rounds.length,firstLoss,firstLossInterval:insideEvidence.find(r=>r.round===firstLoss)?.interval??null,firstContactRound,firstEndContact,firstContactEvent,firstContactInterval:insideEvidence.find(r=>r.round===firstContactRound)?.interval??null,endpointQuietRounds:quiet,noMeleeOrAmmoRounds:noMeleeOrAmmo,roundsWithoutNewOrders:noNewOrders,roundsWithoutNewSemanticPayload:noNewSemantic,changedOrFirst:changes,repeats,semanticChanges,semanticRepeats,totalRegimentContactSeconds:insideEvidence.reduce((n,r)=>n+r.cumulativeContactSeconds,0),ammoUsed:insideEvidence.reduce((n,r)=>n+r.rangedAmmoUsed,0),territory:F.control(prev),readiness:readiness(prev),automatedPlanMs:rounds.reduce((n,r)=>n+r.planMs,0),skippedRedundant:rounds.reduce((n,r)=>n+(r.order.skippedRedundant?.length||0),0),insideEvidence,result:prev.result,reason:prev.resultReason,ownLoss:prev.units.filter(u=>u.side===0).reduce((n,u)=>n+u.initial-u.n,0),enemyLoss:prev.units.filter(u=>u.side===1).reduce((n,u)=>n+u.initial-u.n,0),interpretation:'No new orders/no new semantic payload describe this specific policy, not absence of meaningful human choices. First loss/contact intervals are round-bracketed; journal contact time is rounded. Sum of contact seconds is regiment-seconds, not wall-clock seconds.'};
}
await withPreview(assets,engine,async({browser,url})=>{
 let c=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));let initial,storage;
 try{initial=await prepare(p,url);
  if(campaign){await planPhase(p);let prior=original.stages[0];for(let i=0;i<prior.rounds.length;i++)await originalRound(p,i,prior.rounds[i]);let last=prior.next.custom.campaign.records.at(-1);await p.locator('#campaign-route').selectOption(last.route);if(last.priority)await p.locator('#campaign-priority').selectOption(last.priority);await p.locator('#campaign-'+last.decision).click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy');initial=(await saved(p)).state;assert.deepEqual(initial,baseline.initial,'Authentic prior operation and transition reproduced');}
  storage=await c.storageState();assert.equal(errors.length,0);
 }finally{await c.close()}
 for(const policy of ['control','alternative']){
  c=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,storageState:storage});p=await c.newPage();errors=[];p.on('pageerror',e=>errors.push(e.message));let rounds=[];
  try{await ready(p,url,true);assert.deepEqual((await saved(p)).state,initial,'Both native contexts load the exact same UI-authored save');await planPhase(p);
   for(let i=0;i<13;i++){let pre=(await saved(p)).state;if(pre.result)break;rounds.push(policy==='control'?await originalRound(p,i,baseline.rounds[i]):await alternativeRound(p,i,pre))}
   assert(rounds.at(-1).state.result,'Complete native battle');if(policy==='control')assert.equal(rounds.length,baseline.rounds.length);assert.equal(errors.length,0);await p.screenshot({path:out+'/'+policy+'-result.png'});records.push({policy,initialHash:hash(initial),metrics:metrics(initial,rounds),rounds});await writeFile(out+'/comparison.json',JSON.stringify({case:which,originalSHA256:createHash('sha256').update(bytes).digest('hex'),initialHash:hash(initial),records,interpretation:'Control reproduces exact old authority. Alternative changes automated order policy and uses native filters, not engine rules; it is not human timing or isolated UI causal effect.'},null,2));
  }catch(e){await writeFile(out+'/failure.json',JSON.stringify({policy,error:e.stack,rounds,errors,receipt:await receipt(p).catch(()=>null)},null,2));await p.screenshot({path:out+'/'+policy+'-failure.png'}).catch(()=>{});throw e}finally{await c.close()}
 }
 assert.equal(records[0].initialHash,records[1].initialHash);console.log(JSON.stringify(records.map(r=>({policy:r.policy,metrics:r.metrics}))));
});
