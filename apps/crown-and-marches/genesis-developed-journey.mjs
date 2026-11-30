// Native paid development + original browser evidence. No debug state mutation.
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {grandCampaign,serialize,restore,step,build,buildConnection,investLand,constructionReadiness,controller,charted,freshIntel,pathfind,neighbors,landSurveyFrontier,expeditionReadiness,launchExpedition,hash} from './world.mjs';
import {humanEnvironment} from './atlas-human-geography.mjs';
import {planUrbanTown} from './atlas-urban-layout.mjs';
import {roadLink} from './atlas-urban-roads.mjs';
import {culturalParcels} from './atlas-cultural-landscape.mjs';
import {waitSurfaceFrame} from './genesis-frame-receipt.mjs';
const W=192,H=128,xy=i=>[i%W+.5,Math.floor(i/W)+.5],distance=(a,b)=>Math.hypot(xy(a)[0]-xy(b)[0],xy(a)[1]-xy(b)[1]),digest=raw=>hash(raw).toString(16).padStart(8,'0');
const savePayload=s=>JSON.stringify({format:2,campaign:serialize(s),battle:null,quality:'high'});
const climate=(s,f)=>humanEnvironment(s,i=>charted(s,f,i),i=>freshIntel(s,f,i),i=>s.owner[i]===f||s.discovery.charts[f][i]===s.day+1);
function options(s){
 const candidates=[];
 for(const cap of s.cities.filter(c=>c.capital)){
  const f=cap.f,owned=s.cities.filter(c=>c.f===f),st=s.states[f];if(owned.length<2||!constructionReadiness(s,cap,'fort').ok)continue;
  const env=climate(s,f),plan=planUrbanTown({...cap,fort:cap.fort+1},env,{candidate:'organic',refinedLandscape:true});if(!plan.walls.length||!plan.walls.some(w=>w.gates.length))continue;
  const farms=[];for(let i=0;i<s.map.land.length;i++){if(s.map.resource[i]!==0||!s.adminAccess[i]||controller(s,i)!==f||!charted(s,f,i)||distance(cap.i,i)>8||owned.some(c=>distance(c.i,i)<4))continue;const city=owned.find(c=>c.id===s.admin[i]);if(!city||city.stock[10]<2||city.stock[12]<.5||s.development[i]>=.99)continue;const parcels=culturalParcels(i,{...env,occupied:()=>false},Math.min(1,s.development[i]+.25),0);if(parcels.length)farms.push({i,city:city.id,parcels:parcels.length});}
  farms.sort((a,b)=>Number(s.district[b.i]===2)-Number(s.district[a.i]===2)||b.parcels-a.parcels||s.development[b.i]-s.development[a.i]||distance(cap.i,a.i)-distance(cap.i,b.i));if(!farms.length)continue;
  const targets=[...new Set([...owned.filter(c=>c!==cap).map(c=>c.i),...Array.from(s.map.river.keys()).filter(i=>s.map.river[i]&&controller(s,i)===f&&distance(cap.i,i)<=9&&charted(s,f,i)).flatMap(i=>[i,...neighbors(i).filter(j=>controller(s,j)===f&&s.map.land[j]&&charted(s,f,j))])])].filter(i=>i!==cap.i);
  for(const target of targets){const path=pathfind(s,cap.i,target,f,i=>controller(s,i)===f);if(!path.length||path.length>18||st.gold<55+10+path.length*2+24||cap.stock[10]<4+Math.ceil(path.length/3))continue;const cells=[cap.i,...path],bridges=[];let links=0;for(let k=1;k<cells.length;k++){const i=cells[k-1],j=cells[k];if(i===j)continue;const bridge=!!(s.map.river[i]||s.map.river[j]||s.bridge[i]||s.bridge[j]),link=roadLink(xy(i),xy(j),env,bridge);if(link){links++;if(bridge&&link.spans.length)bridges.push([i,j]);}}if(!bridges.some(([i,j])=>cells.some(k=>(k===i||k===j)&&s.map.river[k]&&!s.bridge[k]&&k!==cap.i)))continue;
   const score=links+farms.length*.08+bridges.length*5+(owned.some(c=>c.i===target)?10:0);candidates.push({f,capital:cap.i,city:cap.id,target,path,bridges,farms:farms.slice(0,5),score});
  }
 }
 return candidates.sort((a,b)=>b.score-a.score||a.f-b.f||a.target-b.target);
}
function develop(exemplars,evidence,report){
 const geography={revision:'genesis-3.4.0',detail:4,approach:'field',exemplars};
 for(const seed of ['atlas-mountain-173','living-atlas','atlas-river-173']){const cfg={seed,mapShape:'continents',worldSize:'standard',states:6,origins:'moderate',experimentalGeography:geography},probe=grandCampaign(cfg),list=options(probe);const search={seed,candidates:list.length,attempts:[]};evidence.search.push(search);report();const seen=new Set();let count=0;for(const chosen of list){const key=chosen.f+':'+chosen.target;if(seen.has(key))continue;seen.add(key);if(count++>=8)break;const attempt={f:chosen.f,target:chosen.target,actions:[]};search.attempts.push(attempt);report();try{const s=grandCampaign({...cfg,playerFaction:chosen.f});const result=developCandidate(s,chosen,geography,evidence,attempt,report);attempt.passed=true;report();return result;}catch(error){attempt.passed=false;attempt.error=String(error.stack||error);report();}}}
 throw Error('no legal developed-region candidate completed paid construction, cultivation and exact restore');
}
function developCandidate(s,chosen,geography,evidence,attempt,report){const cap=s.cities.find(c=>c.id===chosen.city),f=chosen.f;
 const actions=attempt.actions,pay=(label,city,fn,expected)=>{const before={gold:s.states[f].gold,stock:city.stock.slice(),fort:city.fort},message=fn(),after={gold:s.states[f].gold,stock:city.stock.slice(),fort:city.fort};actions.push({label,city:city.id,message,before,after});report();assert.ok(message.startsWith(expected),label+': '+message);assert.ok(after.gold<before.gold,label+' must be paid');return message;};
 pay('fort',cap,()=>build(s,cap,'fort'),'Построено');assert.ok(cap.fort>0);
 const beforeRoad=s.road.slice(),beforeBridge=s.bridge.slice();pay('connection',cap,()=>buildConnection(s,cap,chosen.target),'Дорога построена');
 assert.ok(chosen.path.some(i=>s.road[i]>beforeRoad[i]),'paid road must change actual state');assert.ok(chosen.bridges.some(([i,j])=>s.bridge[i]>beforeBridge[i]||s.bridge[j]>beforeBridge[j]),'paid bridge flag must change on a real fine crossing');
 const fieldActions=[];for(const q of chosen.farms){const city=s.cities.find(c=>c.id===q.city);if(s.states[f].gold<12||city.stock[10]<2||city.stock[12]<.5||s.development[q.i]>=.99)continue;const before=s.development[q.i];pay('farm:'+q.i,city,()=>investLand(s,city,q.i),'Освоение ускорено');assert.ok(s.development[q.i]>before);fieldActions.push(q.i);if(fieldActions.length>=3)break;}assert.ok(fieldActions.length>0);
 for(let i=0;i<4;i++)step(s);const cultivated=fieldActions.filter(i=>s.district[i]===2&&s.development[i]>.15);assert.ok(cultivated.length>0,'actual cultivated district required after economy');
 const bridge=chosen.bridges.find(([i,j])=>s.bridge[i]>beforeBridge[i]||s.bridge[j]>beforeBridge[j]);assert.ok(bridge);const raw=serialize(s);assert.equal(serialize(restore(raw)),raw,'developed save exact roundtrip');
 evidence.native={seed:s.seed,f,capital:cap.i,day:s.day,actions,roadChanges:chosen.path.filter(i=>s.road[i]>beforeRoad[i]),bridgeChanges:chosen.path.filter(i=>s.bridge[i]>beforeBridge[i]),bridge,cultivated,settlements:s.cities.filter(c=>c.f===f).map(c=>({id:c.id,cell:c.i,name:c.name,fort:c.fort})),hash:digest(raw)};
 return {state:s,raw,chosen,bridge,geography};
}
function surveyFixture(geography){
 // Use real frontier starts so an expedition reaches unknown rather than merely
 // refreshing old historical knowledge. Forecast is a separate restored copy.
 for(const seed of ['atlas-mountain-173','living-atlas'])for(const f of [0,1,2]){
  const s=grandCampaign({seed,mapShape:'continents',worldSize:'standard',states:6,playerFaction:f,experimentalGeography:geography}),c=s.cities.find(c=>c.f===f&&c.capital),target=landSurveyFrontier(s,c);if(target==null||charted(s,f,target)||expeditionReadiness(s,c,'land','survey',target).blockers.length)continue;
  const gold=s.states[f].gold,message=launchExpedition(s,c,target,'land','survey');if(message!=='Экспедиция отправлена')continue;assert.ok(s.states[f].gold<gold);const raw=serialize(s),known=Array.from(s.discovery.charts[f],Boolean),copy=restore(raw);let first=null;
  for(let k=0;k<36&&!first;k++){step(copy);const next=copy.discovery.charts[f].findIndex((v,i)=>v&&!known[i]);if(next>=0)first={day:copy.day,cell:next};}
  if(!first)continue;let center=neighbors(first.cell).find(i=>known[i]);if(center==null)center=known.map((q,i)=>q?i:-1).filter(i=>i>=0).sort((a,b)=>distance(a,first.cell)-distance(b,first.cell))[0];return {raw,center,first,target,f,seed,known:known.filter(Boolean).length,goldBefore:gold,goldAfter:s.states[f].gold};
 }
 throw Error('No paid real survey produced new charts in bounded native forecast');
}
// Original artifact 15331808555, exact ordinary save (not a synthetic fixture).
// The replay entry point is review-only; the mandatory smoke call never uses it.
const reference={artifact:15331808555,sha256:'78f161f12501dee6d1e412a605d3f5e033398d11633383c4e59bdb71435b4b08',hash:'1458f53b',seed:'atlas-mountain-173',day:4,f:4,capital:9918,bridge:[9720,9719],cultivated:[9922,10686,9730]};
function readReference(path){
 const bytes=readFileSync(path);assert.equal(createHash('sha256').update(bytes).digest('hex'),reference.sha256,'original developed fixture SHA-256');const payload=JSON.parse(bytes.toString('utf8')),raw=payload.campaign,state=restore(raw);
 assert.equal(payload.format,2);assert.equal(digest(raw),reference.hash);assert.equal(serialize(state),raw);assert.equal(state.day,reference.day);assert.equal(state.playerFaction,reference.f);assert.equal(state.seed,reference.seed);assert.ok(state.cities.some(c=>c.f===reference.f&&c.capital&&c.i===reference.capital&&c.fort>0));assert.ok(reference.bridge.some(i=>state.bridge[i]>0));assert.ok(reference.cultivated.every(i=>state.district[i]===2&&state.development[i]>.15));
 return {bytes,state,raw,chosen:{capital:reference.capital},bridge:reference.bridge,cultivated:reference.cultivated};
}
export async function runDevelopedLandscape(browser,url,output,exemplars){
 return developedLandscape(browser,url,output,exemplars,null);
}
async function developedLandscape(browser,url,output,exemplars,replayFile){
 const evidence={passed:false,reviewOnly:!!replayFile,search:[],pairs:[],touch:[],reveal:null,videos:[],errors:[],stages:[]},report=()=>writeFileSync(join(output,'developed-landscape.json'),JSON.stringify(evidence,null,2));report();let context=null,page=null;
 const close=async()=>{if(context){const video=page?.video();await context.close();if(video)evidence.videos.push(await video.path());context=null;page=null;report();}};
 try{
  const failures=[],stage=async(name,fn)=>{try{await fn();evidence.stages.push({name,passed:true});}catch(error){failures.push(error);evidence.stages.push({name,passed:false,error:String(error.stack||error)});}finally{report();}};let fixture=null;const saveFile=join(output,'developed-region-save.json');if(replayFile){await stage('reference-import',async()=>{fixture=readReference(replayFile);evidence.reference=reference;writeFileSync(saveFile,fixture.bytes);report();});}else await stage('paid-native',async()=>{fixture=develop(exemplars,evidence,report);writeFileSync(saveFile,savePayload(fixture.state));report();});
  const open=async(viewport,touch=false,ledgerStyle='current')=>{await close();context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:touch,isMobile:touch,acceptDownloads:true,serviceWorkers:'block',reducedMotion:'no-preference',recordVideo:{dir:join(output,'developed-motion'),size:viewport}});page=await context.newPage();page.on('pageerror',e=>evidence.errors.push(String(e.stack||e)));page.on('dialog',d=>d.accept());const target=new URL(url);if(ledgerStyle==='previous')target.searchParams.set('civic-ledger','previous');await page.goto(target.href);};
  const btn=(act,value)=>page.locator('[data-act="'+act+'"]'+(value==null?'':'[data-value="'+value+'"]')).first(),shot=name=>page.screenshot({path:join(output,'chromium-developed-'+name+'.png'),timeout:15000}),raw=()=>page.evaluate(()=>window.__grandJourneyReview.snapshot().raw);
  const ready=async(m=null)=>{const q=await waitSurfaceFrame(page,m);(evidence.presentationReceipts??=[]).push({id:q.request.id,intent:q.request.intent,frame:q.frame,raster:q.raster});return q.receipt;};
  const load=async(file,touch=false)=>{if(await btn('grandimport').count()===0)await btn('menu').click();const chooser=page.waitForEvent('filechooser');if(touch)await btn('grandimport').tap();else await btn('grandimport').click();await (await chooser).setFiles(file);await page.waitForFunction(()=>document.querySelector('.app-shell').dataset.mapVersion==='3'&&document.querySelector('#modal').hidden,null,{timeout:90000});await ready();};
  const pose=async(cell,scale,artStyle='current',interfaceStyle='current')=>{const m=await page.evaluate(q=>window.__atlasReview.genesisComparison(q),{cell,scale,artStyle,interfaceStyle});const receipt=await ready(m);return {pose:m.pose,scale:receipt.view.s,viewport:receipt.viewport,human:await page.evaluate(()=>JSON.parse(document.querySelector('#atlas').dataset.atlasHuman||'null'))};};
  let initial=fixture?.raw;await stage('developed-region',async()=>{assert.ok(fixture,'paid native or verified reference stage required');await open({width:1280,height:800});await load(saveFile);assert.equal(await raw(),initial,'real normal import preserves developed save');
  for(const [name,cell,scale] of [['region',fixture.chosen.capital,32],['capital',fixture.chosen.capital,95],['bridge',fixture.bridge[0],100],['fields',(fixture.cultivated??evidence.native.cultivated)[0],100]]){const pair=[];for(const artStyle of ['refined','current']){const q=await pose(cell,scale,artStyle);assert.equal(await raw(),initial);await shot(name+'-'+artStyle);pair.push({name,artStyle,cell,...q,hash:digest(initial)});evidence.pairs.push(pair.at(-1));report();}assert.deepEqual(pair[0].pose,pair[1].pose);assert.equal(pair[0].scale,pair[1].scale);}
  const current=evidence.pairs.filter(q=>q.artStyle==='current'),sum=k=>current.reduce((a,q)=>a+(q.human?.[k]||0),0);
  assert.ok(sum('fields')>0&&sum('roads')>0&&sum('physicalDecks')>0&&sum('alignedGates')>0,'actual rendered fields, roads, bridge and gates required');assert.ok(current.some(q=>q.human?.towns>=2),'two settlements required in region');assert.ok(current.every(q=>q.human?.rasterExtent?.width===q.viewport.canvasWidth&&q.human?.rasterExtent?.height===q.viewport.canvasHeight),'full raster extent required; safe camera viewport retained');await btn('menu').click();await btn('save').click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Кампания Genesis сохранена'));await page.reload();await page.waitForFunction(()=>{const b=document.querySelector('[data-act="genesisgrandload"]');return !!b&&!b.disabled;});await btn('genesisgrandload').click();await ready();assert.equal(await raw(),initial,'developed region exact UI reload');evidence.saveReload=true;});
  if(replayFile){assert.deepEqual(evidence.errors,[]);if(failures.length)throw new AggregateError(failures,'Reference review failed');evidence.reviewPassed=true;report();return;}
  // Select a genuine native economic problem; never overwrite stocks or coverage.
  let economicCase=null;
  await stage('living-realm-interface',async()=>{
   const root=restore(initial),f=root.playerFaction;
   const measure=(raw,id)=>{const s=JSON.parse(raw),c=s.cities.find(c=>c.id===id);return {day:s.day,gold:s.states[f].gold,stock:c.stock.slice(),build:c.build[0],orders:c.orders.filter(o=>o.kind===0),output:c.output[9],pop:c.pop,coverage:c.lastFoodRatio,need:c.pop/320,work:{...c.work},occupation:c.occupation,specialization:c.specialization};};
   const score=c=>c.lastFoodRatio<.85?3:(c.stock[9]+c.stock[0]/1.2)/(c.pop/320)<1?2:c.output[9]+.05<c.pop/320?1:0;
   const pick=base=>base.cities.filter(c=>c.f===f&&constructionReadiness(base,c,0).ok&&c.stock[0]>=1&&!c.orders.some(o=>o.kind===0)&&score(c)>0).sort((a,b)=>score(b)-score(a)||Number(b.capital)-Number(a.capital))[0];
   let candidate=pick(root),baseRaw=candidate?serialize(root):null,bestScore=candidate?score(candidate):0;
   // Look for actual scarcity through ordinary time; keep the best real state,
   // including a documented output gap if no crisis is found.
   const search=restore(initial);
   for(let t=0;t<40&&bestScore<3&&!search.battle;t++){step(search);if(search.battle)break;if(search.day%4)continue;const c=pick(search);if(c&&score(c)>bestScore){candidate=c;baseRaw=serialize(search);bestScore=score(c);}}
   assert.ok(candidate&&baseRaw,'native affordable problem required');const id=candidate.id,cell=candidate.i,before=measure(baseRaw,id),file=join(output,'civic-ledger-economic-save.json');
   writeFileSync(file,JSON.stringify({format:2,campaign:baseRaw,battle:null,quality:'high'}));economicCase={id,cell,file,raw:baseRaw,before,problem:bestScore};evidence.livingRealm={city:id,problem:['none','output-gap','reserve-risk','food-deficit'][bestScore],before,comparisons:[]};report();
   // Matched tasks: same native save, camera and goal, previous vs current.
   // Capture actual events; automated task metrics do NOT measure understanding.
   const task=async(style,viewport,touch)=>{
    await open(viewport,touch,style);await load(file,touch);await pose(cell,35);assert.equal(await raw(),baseRaw);
    await page.evaluate(()=>{const p=document.querySelector('#panel'),log={clicks:0,keyboardActions:0,scrollEvents:0,scrollPixels:0,misses:0,last:p.scrollTop};window.__civicTask=log;document.addEventListener('click',e=>{log.clicks++;if(e.target.closest('button:disabled'))log.misses++;},true);document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')log.keyboardActions++;},true);p.addEventListener('scroll',()=>{const n=p.scrollTop;log.scrollEvents++;log.scrollPixels+=Math.abs(n-log.last);log.last=n;});});
    const started=Date.now();let captureMs=0;const capture=async name=>{const t=Date.now();await shot(name);captureMs+=Date.now()-t;};const pt=await page.evaluate(i=>window.__grandJourneyReview.point(i),cell);if(touch)await page.touchscreen.tap(pt.x,pt.y);else await page.mouse.click(pt.x,pt.y);
    const ledger=page.locator('[data-realm-ledger]');await ledger.waitFor({state:'visible'});assert.equal(await raw(),baseRaw);
    const buy=ledger.locator('[data-act="build"][data-value="0"]'),cost=ledger.locator('details[data-disclosure="realm-cost"]>summary');
    const visible=async el=>el.evaluate(b=>{const r=b.getBoundingClientRect(),p=document.querySelector('#panel').getBoundingClientRect(),h=document.querySelector('#panel .panelhead').getBoundingClientRect();return r.top>=h.bottom&&r.bottom<=p.bottom&&r.left>=p.left&&r.right<=p.right;});
    const initialVisible=await visible(buy),rect=await buy.boundingBox();assert.ok(rect.width>=44&&rect.height>=44);if(style==='current'&&touch)assert.ok(initialVisible,'portrait primary action visible without scroll');
    await capture('civic-'+style+'-'+(touch?'portrait':'desktop')+'-opening');
    let scrollActions=0,interactionErrors=0;const interact=async el=>{if(!await visible(el)){scrollActions++;await el.scrollIntoViewIfNeeded();}try{if(touch)await el.tap({timeout:10000});else await el.click({timeout:10000});}catch(e){interactionErrors++;throw e;}};
    // Common task: inspect the actual cost, then buy. Same actions on both variants.
    if(touch)await interact(cost);else{if(!await visible(cost)){scrollActions++;await cost.scrollIntoViewIfNeeded();}await cost.focus();await cost.press('Enter');}assert.ok(await ledger.locator('details[data-disclosure="realm-cost"]').evaluate(el=>el.open));await interact(ledger.locator('details[data-disclosure="realm-production"]>summary'));assert.ok(await ledger.locator('details[data-disclosure="realm-production"]').evaluate(el=>el.open));await capture('civic-'+style+'-'+(touch?'portrait':'desktop')+'-cost');
    await interact(buy);const paid=measure(await raw(),id);assert.equal(paid.gold,before.gold-20);for(const [g,n] of [[10,4],[2,3],[12,1]])assert.equal(paid.stock[g],before.stock[g]-n);
    assert.equal(paid.build,before.build+1);assert.equal(paid.orders.length,before.orders.length+1);
    const receipt=ledger.locator('[data-realm-receipt]');await receipt.waitFor();await receipt.scrollIntoViewIfNeeded();await capture('civic-'+style+'-'+(touch?'portrait':'desktop')+'-paid');
    const metrics=await page.evaluate(()=>({...window.__civicTask}));evidence.livingRealm.comparisons.push({style,viewport,initialVisible,button:rect,scrollActions,interactionErrors,elapsedMs:Date.now()-started-captureMs,captureMs,...metrics,paid});report();
    if(style==='current'){assert.equal(await receipt.getAttribute('data-phase'),'building');assert.equal(await page.locator('#notice').textContent(),'');assert.equal(await ledger.locator('[data-act="build"][data-value="0"]').count(),0,'do not repeat paid offer');}
    return {receipt,paid,ledger};
   };
   await task('previous',{width:390,height:844},true);
   await task('current',{width:390,height:844},true);
   await task('previous',{width:1280,height:800},false);
   const {receipt,paid,ledger}=await task('current',{width:1280,height:800},false);
   // Use actual controls to observe the full order, without changing the engine.
   const samples=[];let observed=paid;await receipt.locator('[data-act="speed"]').click();
   for(let k=0;k<240;k++){
    observed=measure(await raw(),id);
    if(samples.at(-1)?.day!==observed.day)samples.push(observed);
    if(!observed.orders.length||observed.day>=paid.day+80||observed.occupation>=0)break;
    if(!(await page.evaluate(()=>window.__grandJourneyReview.status().speed)))await btn('speed',3).click();else if(k===0)await btn('speed',3).click();
    await page.waitForTimeout(250);
   }
   await btn('speed',0).click();observed=measure(await raw(),id);evidence.livingRealm.observed=observed;evidence.livingRealm.samples=samples;report();
   assert.ok(observed.day>paid.day&&samples.some(x=>x.orders.length===0||x.orders[0].remaining<paid.orders[0].remaining),'paid work must advance');
   await page.waitForFunction(()=>document.querySelector('[data-realm-receipt]')?.dataset.phase==='complete',null,{timeout:5000}).catch(()=>{});
   await receipt.scrollIntoViewIfNeeded();await shot('ledger-desktop-consequence');
   // Native matched counterfactuals at the same day, not artificial benefits.
   const compare=mode=>{const sim=restore(baseRaw),c=sim.cities.find(c=>c.id===id);if(mode==='farming')c.specialization='farming';if(mode==='mill')assert.equal(build(sim,c,0),'Построено');while(sim.day<observed.day&&!sim.battle)step(sim);return measure(serialize(sim),id);};
   evidence.livingRealm.outcomes={noInvestment:compare('reserve'),farming:compare('farming'),mill:compare('mill')};
   evidence.livingRealm.complete=observed.orders.length===0&&observed.build===paid.build;report();
   assert.ok(evidence.livingRealm.complete,'construction did not complete within the bounded real simulation; see samples and blockers');
   assert.equal(await receipt.getAttribute('data-phase'),'complete');assert.equal(await receipt.locator('progress').evaluate(e=>e.value),1);
   assert.ok(Number.isFinite(observed.output));assert.equal(await ledger.locator('[data-act="build"][data-value="0"]').count(),0);
   await open({width:390,height:844},true);await load(file,true);await pose(cell,35);const point=await page.evaluate(i=>window.__grandJourneyReview.point(i),cell);await page.touchscreen.tap(point.x,point.y);const alt=page.locator('details[data-disclosure="realm-alternatives"]');await alt.locator('summary').tap();assert.ok(await alt.evaluate(e=>e.open));await shot('civic-alternatives-portrait');const farm=alt.locator('[data-act="specialize"][data-value="farming"]');if(await farm.isEnabled())await farm.tap();const chosen=measure(await raw(),id);assert.equal(chosen.specialization,'farming');assert.equal(chosen.gold,before.gold);assert.deepEqual(chosen.stock,before.stock);evidence.livingRealm.alternativeInteraction=chosen;report();
  });
  await stage('touch',async()=>{assert.ok(fixture,'paid native stage required');await open({width:844,height:390},true);await load(saveFile,true);const touchRaw=await raw();assert.equal(touchRaw,initial);
  const ui=async(style)=>{await pose(fixture.chosen.capital,35,'current',style);await btn('home').tap();if(style==='current'){await page.locator('[data-realm-ledger]').waitFor();await shot('ledger-landscape-overview');}await btn('citypage','economy').tap();await ready();const metrics=await page.evaluate(()=>{const v=JSON.parse(document.querySelector('#atlas').dataset.atlasViewport||'null');return {width:innerWidth,height:innerHeight,touch:navigator.maxTouchPoints,coarse:matchMedia('(pointer:coarse)').matches,mapFraction:v.width*v.height/(innerWidth*innerHeight),overflow:document.documentElement.scrollWidth>innerWidth,viewport:v,hud:document.querySelector('#hud').getBoundingClientRect().height,hudButtons:[...document.querySelectorAll('#hud button')].filter(b=>b.getClientRects().length).map(b=>{const r=b.getBoundingClientRect();return {label:b.textContent,w:r.width,h:r.height};}),buttons:[...document.querySelectorAll('#dock button')].map(b=>{const r=b.getBoundingClientRect();return {label:b.textContent,w:r.width,h:r.height};})};});assert.ok(metrics.touch>0&&metrics.coarse&&!metrics.overflow);assert.ok(await btn('build',1).isEnabled());await shot('touch-landscape-'+style);evidence.touch.push({style,...metrics,actions:2});report();};
  await ui('refined');await ui('current');
  await pose(fixture.chosen.capital,45);const pt=await page.evaluate(i=>window.__grandJourneyReview.point(i),fixture.chosen.capital);await page.touchscreen.tap(pt.x,pt.y);await page.waitForFunction(()=>window.__grandJourneyReview.settlements().selection?.kind==='city');await pose(fixture.chosen.capital,45);const start=await page.evaluate(()=>window.__grandJourneyReview.settlements()),v=start.presented.viewport,x=v.centerX,y=v.centerY,cdp=await context.newCDPSession(page);
  const touch=async(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id,radiusX:5,radiusY:5,force:1}))});
  await touch('touchStart',[[x,y]]);for(const dx of [10,25,45,65])await touch('touchMove',[[x+dx,y+dx*.22]]);await touch('touchEnd',[]);await page.waitForFunction(p=>{const q=window.__grandJourneyReview.settlements();return q.pose.x!==p.x&&q.presented?.x===q.pose.x&&q.presented?.y===q.pose.y;},start.pose,{timeout:30000});const panned=await page.evaluate(()=>window.__grandJourneyReview.settlements());
  await touch('touchStart',[[x-35,y],[x+35,y]]);for(const d of [44,53,64,76])await touch('touchMove',[[x-d,y],[x+d,y]]);await touch('touchEnd',[]);await page.waitForFunction(z=>{const q=window.__grandJourneyReview.settlements();return q.pose.zoom>z&&q.presented?.zoom===q.pose.zoom;},panned.pose.zoom,{timeout:30000});const pinched=await page.evaluate(()=>window.__grandJourneyReview.settlements());await cdp.detach();assert.equal(await raw(),touchRaw,'touch presentation actions must not change game state');evidence.gestures={tap:true,pan:{before:start.pose,after:panned.pose},pinch:{before:panned.pose.zoom,after:pinched.pose.zoom}};await shot('touch-after-pinch');report();
  await page.setViewportSize({width:390,height:844});await pose(fixture.chosen.capital,35);await btn('home').tap();await page.locator('[data-realm-ledger]').waitFor();await shot('ledger-portrait-overview');const clearance=await page.evaluate(()=>{const h=document.querySelector('#hud').getBoundingClientRect(),l=document.querySelector('#layers').getBoundingClientRect(),army=document.querySelectorAll('#stats .realm-metric')[2]?.getBoundingClientRect();return {hudBottom:h.bottom,layersTop:l.top,armyBottom:army?.bottom??0};});assert.ok(clearance.layersTop>=clearance.hudBottom&&clearance.layersTop>=clearance.armyBottom,'portrait layers must not overlap HUD or army metric');evidence.portraitClearance=clearance;await btn('citypage','economy').tap();await ready();await shot('touch-portrait-current');assert.equal(await raw(),touchRaw);report();assert.ok(evidence.touch[1].mapFraction>=evidence.touch[0].mapFraction,'landscape usable map must not regress');assert.ok(evidence.touch[1].mapFraction>=.4590872410074128,'preserve accepted landscape area');assert.ok(evidence.touch[1].hudButtons.every(b=>b.w>=44&&b.h>=44),'current landscape HUD targets must be at least 44px');});
  // A separate fresh portrait context: touch selection and actual economic payment.
  await stage('living-realm-touch-decision',async()=>{
   const base=restore(economicCase?.raw??initial),f=base.playerFaction,candidate=base.cities.find(c=>c.id===economicCase?.id)??base.cities.filter(c=>c.f===f&&constructionReadiness(base,c,0).ok).sort((a,b)=>Number(b.capital)-Number(a.capital))[0];assert.ok(candidate,'affordable native touch decision required');
   await open({width:390,height:844},true);await load(economicCase?.file??saveFile,true);await pose(candidate.i,35);const pt=await page.evaluate(i=>window.__grandJourneyReview.point(i),candidate.i);await page.touchscreen.tap(pt.x,pt.y);
   const ledger=page.locator('[data-realm-ledger]');await ledger.waitFor();await shot('ledger-touch-portrait-selection');const buy=ledger.locator('[data-act="build"][data-value="0"]');assert.ok(await buy.evaluate(b=>{const r=b.getBoundingClientRect(),p=document.querySelector('#panel').getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom;}),'primary action above fold');const rect=await buy.boundingBox();assert.ok(rect.width>=44&&rect.height>=44);await shot('ledger-touch-portrait-price');await buy.tap();
   const rawPaid=JSON.parse(await raw()),c=rawPaid.cities.find(c=>c.id===candidate.id),receipt=ledger.locator('[data-realm-receipt]');await receipt.waitFor();assert.equal(rawPaid.states[f].gold,base.states[f].gold-20);assert.equal(c.orders.length,candidate.orders.length+1);assert.equal(c.stock[10],candidate.stock[10]-4);assert.equal(c.stock[2],candidate.stock[2]-3);assert.equal(c.stock[12],candidate.stock[12]-1);
   await receipt.scrollIntoViewIfNeeded();await shot('ledger-touch-portrait-paid');await receipt.locator('[data-act="speed"]').tap();for(let k=0;k<100;k++){if((await receipt.locator('progress').evaluate(el=>el.value))>0)break;if(!(await page.evaluate(()=>window.__grandJourneyReview.status().speed)))await btn('speed',1).tap();await page.waitForTimeout(250);}await btn('speed',0).tap();assert.ok((await receipt.locator('progress').evaluate(el=>el.value))>0,'specific construction advances through touch controls');await receipt.scrollIntoViewIfNeeded();await shot('ledger-touch-portrait-consequence');evidence.livingRealmTouch={city:candidate.id,paidGold:rawPaid.states[f].gold,button:rect,progress:await receipt.locator('progress').evaluate(el=>el.value)};report();
  });
  // Survey: paid on a real frontier save, then advance via normal UI.
  await stage('survey',async()=>{const survey=surveyFixture(fixture?.geography??{revision:'genesis-3.4.0',detail:4,approach:'field',exemplars}),surveyFile=join(output,'paid-survey-save.json');writeFileSync(surveyFile,JSON.stringify({format:2,campaign:survey.raw,battle:null,quality:'high'}));evidence.reveal={...survey,raw:undefined,frames:[]};report();
  await open({width:1280,height:800});await load(surveyFile);await pose(survey.center,28);await shot('reveal-before');const initialChart=JSON.parse(await raw()).discovery.charts[survey.f].filter(Boolean).length;
  await page.evaluate(()=>{const samples=[],bins=new Set();window.__developedRevealFrames=samples;function sample(){const c=document.querySelector('#atlas'),q=JSON.parse(c.dataset.landscapeReveal||'null');if(q?.visible&&q.ready&&q.alpha>0&&q.alpha<1){const bin=Math.min(4,Math.floor(q.alpha*5));if(!bins.has(bin)){bins.add(bin);samples.push({alpha:q.alpha,pending:q.pending,visible:q.visible,day:Number(document.querySelector('.app-shell').dataset.day),png:c.toDataURL('image/png')});}}if(samples.length<5)requestAnimationFrame(sample);}requestAnimationFrame(sample);});
  await btn('speed',1).click();for(let k=0;k<120;k++){await page.waitForTimeout(250);const status=await page.evaluate(()=>({n:window.__developedRevealFrames.length,...window.__grandJourneyReview.status()}));if(status.n>=3)break;if(status.day>survey.first.day+8)break;if(!status.speed)await btn('speed',1).click();}
  await btn('speed',0).click();await ready();const frames=await page.evaluate(()=>window.__developedRevealFrames);for(const [i,q] of frames.entries()){const name='chromium-developed-reveal-intermediate-'+i+'.png';writeFileSync(join(output,name),Buffer.from(q.png.split(',')[1],'base64'));evidence.reveal.frames.push({alpha:q.alpha,day:q.day,pending:q.pending,visible:q.visible,name});}const finalChart=JSON.parse(await raw()).discovery.charts[survey.f].filter(Boolean).length;evidence.reveal.initialChart=initialChart;evidence.reveal.finalChart=finalChart;await shot('reveal-after');report();assert.ok(finalChart>initialChart&&frames.length>=2,'real chart growth and two distinct intermediate reveal frames required');});assert.deepEqual(evidence.errors,[]);if(failures.length)throw new AggregateError(failures,'Mandatory developed region stage failure');evidence.passed=true;
 }catch(error){evidence.error=String(error.stack||error);report();if(page)await page.screenshot({path:join(output,'chromium-developed-failure.png')}).catch(()=>{});throw error;}finally{await close();report();}
}

/** Independent art-only review against the verified original. Start the
 * normal Pocket Works preview server first; this never admits smoke QA. */
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [file,output,base='http://127.0.0.1:4189/apps/crown-and-marches/']=process.argv.slice(2);
 if(!file||!output)throw Error('usage: node genesis-developed-journey.mjs <original-save.json> <review-output> [preview-url]');
 mkdirSync(output,{recursive:true});const {chromium}=await import('@playwright/test'),browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{const url=new URL(base);url.searchParams.set('atlas-review','1');url.searchParams.set('grand-journey-review','1');await developedLandscape(browser,url.href,output,null,file);}finally{await browser.close();}
}
