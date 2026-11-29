import {chromium,webkit} from '@playwright/test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {runDiscoveryJourneys} from './discovery-journeys.mjs';
import {runGrandCausalityJourney} from './grand-causality-browser-qa.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {balanceJourneyMode} from './balance-journey-shards.mjs';
const mode=balanceJourneyMode(process.argv[2]??'all');
const output=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/balance-ui';mkdirSync(output,{recursive:true});
const url='http://127.0.0.1:4189/apps/crown-and-marches/',key='pocket-works:crown-and-marches:campaign:diplomacy-lab';
const server=spawn(process.execPath,['scripts/serve-site.mjs'],{env:{...process.env,PORT:'4189',POCKET_WORKS_SITE_ROOT:process.env.PW_QA_SITE_ROOT||process.cwd()},stdio:['ignore','inherit','inherit']});
const reports=[];let serverError=null;server.on('error',error=>{serverError=error;});
try{let ready=false,last='no response';for(let i=0;i<80;i++){if(serverError||server.exitCode!==null)throw Error('Preview exited: '+(serverError||server.exitCode)+' cwd='+process.cwd()+' root='+process.env.PW_QA_SITE_ROOT);try{const response=await fetch(url);last='HTTP '+response.status;if(response.ok){ready=true;break;}}catch(e){last=String(e);}await new Promise(r=>setTimeout(r,250));}assert.ok(ready,'Preview '+url+' '+last+' cwd='+process.cwd()+' root='+process.env.PW_QA_SITE_ROOT);
 if(['all','0'].includes(mode))for(const [engine,browserType] of [['chromium',chromium],['webkit',webkit]]){const browser=await browserType.launch({headless:true});try{const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});try{
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const tap=(a,v,scope='')=>p.locator(scope+' [data-act="'+a+'"]'+(v==null?'':'[data-value="'+v+'"]')).first().tap();
 const save=async()=>{await tap('menu');await tap('dipsave',null,'#modalbody');const raw=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);await tap('resume');return JSON.parse(raw.state);};
 await p.goto(url,{waitUntil:'domcontentloaded'});await tap('diplab',null,'#modalbody');await p.locator('#dseed').fill('balance-1080');await p.locator('#dhuman').selectOption('0');await p.locator('#dstates').fill('3');await p.locator('#dinitial').selectOption('peace');await tap('dipstart',null,'#modalbody');
 await p.locator('#panel [data-act="dipexport"]').waitFor({state:'visible'});let data=await save();assert.equal(data.sandboxKind,'diplomacy');assert.equal(data.playerFaction,0);
 await tap('dipeditor',1,'#panel');await p.locator('#dkind').selectOption('trade');await tap('dipadd',null,'#modalbody');await p.locator('#dkind').selectOption('aid');await p.locator('#damount').fill('8');await tap('dipadd',null,'#modalbody');await tap('dipsend',null,'#modalbody');
 data=await save();assert.ok(data.politics.offers.some(o=>o.a===0&&o.b===1&&o.clauses.length===2&&o.status==='accepted'));assert.ok(data.politics.contracts.some(t=>t.clauses.some(c=>c.kind==='trade')));assert.ok(data.states[0].budget.diplomacyOut>=8);
 await tap('layer','interests','#panel');await p.screenshot({path:join(output,engine+'-interests.png')});await tap('layer','influence','#panel');await p.screenshot({path:join(output,engine+'-influence.png')});
 await p.reload({waitUntil:'domcontentloaded'});await tap('dipload',null,'#modalbody');data=await save();assert.ok(data.politics.contracts.some(t=>t.clauses.some(c=>c.kind==='trade')));
 await tap('dipterminate',data.politics.contracts.find(t=>t.clauses.some(c=>c.kind==='trade')).id,'#panel');data=await save();assert.ok(data.politics.events.some(e=>e.kind==='breach'));
 await tap('dipplayer',2,'#panel');data=await save();assert.equal(data.playerFaction,2);await tap('dipobserve',null,'#panel');await tap('speed',8);await p.waitForTimeout(1200);await tap('speed',0);data=await save();assert.ok(data.day>0);await p.screenshot({path:join(output,engine+'-council.png')});assert.deepEqual(errors,[]);reports.push({engine,day:data.day,offers:data.politics.offers.length,contracts:data.politics.contracts.length});
 await tap('diphistory','history','#panel');await p.getByText('Сравнение опытов',{exact:true}).waitFor({state:'visible'});await tap('diplab',null,'#panel');assert.equal(await p.locator('#dseed').inputValue(),'balance-1080');await p.locator('#dstates').fill('6');await p.locator('#dhuman').selectOption('-1');await p.locator('#dgeography').selectOption('world');await tap('dipstart',null,'#modalbody');data=await save();assert.equal(data.states.length,6);const archived=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).runs,key);assert.ok(archived.length>=1&&archived[0].config.seed==='balance-1080');
 await tap('speed',8);const frames=await p.evaluate(()=>new Promise(resolve=>{const intervals=[];let previous=performance.now(),start=previous;const frame=t=>{intervals.push(t-previous);previous=t;if(t-start<4500)requestAnimationFrame(frame);else{intervals.sort((a,b)=>a-b);resolve({frames:intervals.length,p95:intervals[Math.floor(intervals.length*.95)],max:intervals.at(-1),over50:intervals.filter(v=>v>50).length});}};requestAnimationFrame(frame);}));await tap('speed',0);data=await save();assert.ok(data.day>0);await tap('diphistory','history','#panel');await p.screenshot({path:join(output,engine+'-history.png')});
 const timing=await p.evaluate(async()=>{const w=await import('/apps/crown-and-marches/world.mjs');const out=[];for(const n of [3,6]){const s=w.diplomacySandbox({seed:'balance-20-4',states:n,geography:'world',population:1000,stockScale:2,cityLimit:3,sea:false});const trace={timings:{},only:['economy','territory','strategicAI','diplomacy','politicalReview']};const review=[];for(let i=0;i<480;i++){const t=performance.now();w.step(s,trace);if(s.day%80===0)review.push(performance.now()-t);if(i%20===19)await new Promise(r=>setTimeout(r,0));}const percentile=a=>{a.sort((a,b)=>a-b);return a[Math.floor(a.length*.95)];};out.push({states:n,reviewTickP95:percentile(review),phaseP95:Object.fromEntries(Object.entries(trace.timings).map(([k,a])=>[k,percentile(a)]))});}return out;});reports.at(-1).frameTiming=frames;reports.at(-1).phaseTiming=timing;console.log(JSON.stringify({engine,frameTiming:frames,phaseTiming:timing}));assert.deepEqual(errors,[]);
 await tap('econexit',null,'#panel');await p.locator('#modalbody [data-act="diplab"]').waitFor({state:'visible'});
 }finally{await context.close();}}finally{await browser.close();}}
 if(['all','1'].includes(mode))await runDiscoveryJourneys(url);
 if(['all','0'].includes(mode))await runGrandCausalityJourney(url,'agrarian');
 if(['all','1'].includes(mode))await runGrandCausalityJourney(url,'maritime');
 if(mode==='all'){await runGrandCausalityJourney(url,'connected-land');await runGrandCausalityJourney(url,'maritime-natural');}else if(mode.startsWith('connected-'))await runGrandCausalityJourney(url,'connected-land',mode.slice(10));else if(mode.startsWith('maritime-'))await runGrandCausalityJourney(url,'maritime-natural',mode.slice(9));
 if(mode==='all'||mode.startsWith('genesis-')){const {runGenesisGrandJourney}=await import('./genesis-grand-journey.mjs');for(const engine of mode==='all'?['chromium','webkit']:[mode.slice(8)])await runGenesisGrandJourney(url,engine,mode==='all'?join(output,'genesis-'+engine):output);}
}finally{if(server.exitCode===null){server.kill('SIGTERM');await Promise.race([once(server,'exit'),new Promise(r=>setTimeout(r,2000))]);}writeFileSync(join(output,'journeys.json'),JSON.stringify(reports,null,2));}

