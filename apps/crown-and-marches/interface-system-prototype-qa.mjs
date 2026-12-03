import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {loadLibrary} from './geographic-dem-library.mjs';
import {packExemplars} from './genesis-natural.mjs';

const output=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/crown-interface-system';
mkdirSync(output,{recursive:true});
const url='http://127.0.0.1:4189/apps/crown-and-marches/?atlas-review=1&grand-journey-review=1&interface-prototype=royal-field-atlas';
const server=spawn(process.execPath,['scripts/serve-site.mjs'],{env:{...process.env,PORT:'4189',POCKET_WORKS_SITE_ROOT:process.env.PW_QA_SITE_ROOT||process.cwd()},stdio:['ignore','inherit','inherit']});
const report={schema:1,passed:false,viewports:[],errors:[],screenshots:[]};
let browser=null,context=null,page=null,serverError=null;
server.on('error',error=>{serverError=error;});
const save=()=>writeFileSync(join(output,'interface-system-evidence.json'),JSON.stringify(report,null,2));
const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
const visible=e=>{if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&getComputedStyle(e).visibility!=='hidden';};
async function startServer(){
 let ready=false,last='no response';
 for(let i=0;i<80;i++){
  if(serverError||server.exitCode!==null)throw Error('Preview server exited: '+(serverError||server.exitCode));
  try{const response=await fetch('http://127.0.0.1:4189/apps/crown-and-marches/');last='HTTP '+response.status;if(response.ok){ready=true;break;}}catch(error){last=String(error);}
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 assert.ok(ready,'Preview did not become ready: '+last);
}
async function audit(mode,state,viewport){
 const result=await page.evaluate(({mode,state,viewport})=>{
  const $=selector=>document.querySelector(selector),r=e=>{if(!e)return null;const q=e.getBoundingClientRect();return {left:q.left,top:q.top,right:q.right,bottom:q.bottom,width:q.width,height:q.height};};
  const visible=e=>{if(!e)return false;const q=e.getBoundingClientRect();return q.width>0&&q.height>0&&q.left>=-1&&q.top>=-1&&q.right<=innerWidth+1&&q.bottom<=innerHeight+1&&getComputedStyle(e).visibility!=='hidden';};
  const panel=$('#panel'),hud=$('#hud'),dock=$('#dock'),scroll=panel?.querySelector('.realm-scroll'),market=panel?.querySelector('.market-ledger'),army=(panel?.querySelector('.panelhead h2')?.textContent.trim()||'').startsWith('Армия');
  const overlap=(a,b)=>!!a&&!!b&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  const targets=[...document.querySelectorAll('#hud button,#dock button,#layers button,#zoom button,#panel button,#panel summary')].filter(visible).map(e=>({label:e.getAttribute('aria-label')||e.textContent.trim(),...r(e)}));
  const badTargets=targets.filter(q=>q.width<44||q.height<44);
  const layers=$('#layers');
  const mapLeft=viewport.name==='desktop'?r(layers).right:0;
  const mapRight=viewport.name==='portrait'?innerWidth:r(panel).left;
  const mapTop=r(hud).bottom;
  const mapBottom=viewport.name==='desktop'?innerHeight:viewport.name==='portrait'?r(panel).top:r(dock).top;
  const mapFraction=Math.max(0,mapRight-mapLeft)*Math.max(0,mapBottom-mapTop)/(innerWidth*innerHeight);
  const marketFields=market?{
   heading:visible(market.querySelector('.market-heading')),
   shortage:visible(market.querySelector('.market-summary-shortage')),
   supplier:visible(market.querySelector('.market-summary-source')),
   cargo:visible(market.querySelector('.market-cargo-state')),
   materials:visible(market.querySelector('.market-materials')),
   construction:visible(market.querySelector('.realm-primary')),
   sourceText:market.querySelector('.market-summary-source b')?.textContent.trim()||'',
   shortageText:market.querySelector('.market-summary-shortage b')?.textContent.trim()||'',
   cargoText:market.querySelector('.market-cargo-state')?.textContent.trim()||'',
   materialCount:market.querySelectorAll('.market-material').length,
   scroll:scroll?{...r(scroll),scrollHeight:scroll.scrollHeight,clientHeight:scroll.clientHeight,scrollTop:scroll.scrollTop}:null,
   fieldsInsideScroll:scroll?['.market-summary','.market-materials'].every(s=>{const e=market.querySelector(s),a=r(e),b=r(scroll);return !!a&&!!b&&a.top>=b.top-8&&a.bottom<=b.bottom+8;}):false,
   scrollChecks:scroll?{scroll:r(scroll),summary:r(market.querySelector('.market-summary')),materials:r(market.querySelector('.market-materials'))}:null
  }:null;
  const armyFields=army?{
   title:panel.querySelector('.panelhead h2')?.textContent.trim()||'',
   metricRows:panel.querySelectorAll('.rows').length,
   unitCount:(()=>{const rows=[...panel.querySelectorAll('.rows')];return rows.length?rows[rows.length-1].children.length:0;})(),
   commandCount:panel.querySelectorAll('.actions button').length,
   visibleCommands:[...panel.querySelectorAll('.actions button')].filter(visible).length
  }:null;
  const panelRect=r(panel),hudRect=r(hud),dockRect=r(dock),layersRect=r(layers),atlasRect=r($('#atlas'));
  return {mode,state,viewport:{width:innerWidth,height:innerHeight},panel:panelRect,hud:hudRect,dock:dockRect,layers:layersRect,atlas:atlasRect,overlapPanelDock:overlap(panelRect,dockRect),mapFraction,documentOverflow:document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight,badTargets,targets:targets.length,marketFields,armyFields};
 },{mode,state,viewport});
 if(mode==='royal-field-atlas'){
  assert.ok(result.panel&&result.panel.width>200&&result.panel.height>180,'Context panel is not usefully visible: '+JSON.stringify(result.panel));
  assert.ok(!result.overlapPanelDock,'Context panel overlaps navigation dock: '+JSON.stringify(result));
  assert.ok(!result.documentOverflow,'Document overflow: '+JSON.stringify(result));
  assert.ok(result.mapFraction>.25,'Map is not sufficiently visible: '+result.mapFraction);
  assert.equal(result.badTargets.length,0,'Touch targets below 44px: '+JSON.stringify(result.badTargets));
  if(state==='settlement'){
   assert.ok(result.marketFields,'Settlement market panel missing');
   for(const key of ['heading','shortage','supplier','cargo','materials','construction'])assert.ok(result.marketFields[key],key+' is clipped or hidden: '+JSON.stringify(result.marketFields));
   assert.ok(result.marketFields.sourceText&&result.marketFields.sourceText!=='Поставщик не найден','No actual supplier is represented');
   assert.ok(result.marketFields.shortageText.includes('Дефицит'),'A real construction-material deficit must be visible');
   assert.equal(result.marketFields.materialCount,3,'All three construction material balances must be present');
   assert.ok(result.marketFields.fieldsInsideScroll,'Market information extends outside its scrollport');
  }else{
   assert.ok(result.armyFields&&result.armyFields.title.startsWith('Армия'),'Army context missing');
   assert.ok(result.armyFields.metricRows>=2,'Army state and composition are incomplete');
   assert.ok(result.armyFields.unitCount>=1,'Army composition is missing');
   assert.ok(result.armyFields.commandCount>=5,'Army commands are missing');
  }
 }
 return result;
}
try{
 await startServer();
 const exemplars=packExemplars(await loadLibrary(join(tmpdir(),'crown-dem-library')));
 const payload=join(output,'frozen-exemplars.json');
 writeFileSync(payload,JSON.stringify(exemplars));
 browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,hasTouch:true,isMobile:false,serviceWorkers:'block',reducedMotion:'reduce'});
 page=await context.newPage();
 page.on('pageerror',error=>report.errors.push(String(error.stack||error)));
 page.on('console',message=>{if(message.type()==='error')report.errors.push('console: '+message.text());});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.locator('[data-act="genesisgrand"]').click();
 await page.locator('#atlasseed').fill('atlas-mountain-173');
 await page.locator('#atlasshape').selectOption('continents');
 await page.locator('#genesisplayer').selectOption('0');
 await page.locator('#genesisorigins').selectOption('moderate');
 await page.locator('#atlasdem').setInputFiles(payload);
 await page.locator('[data-act="genesisgrandstart"]').click();
 await page.waitForFunction(()=>document.querySelector('.app-shell')?.dataset.atlasStage==='active',null,{timeout:90000});
 await page.waitForFunction(()=>window.__grandJourneyReview&&window.__crownInterfaceReview&&window.__royalFieldAtlas,null,{timeout:15000});
 await page.waitForFunction(()=>document.querySelector('link[data-royal-field-styles]')?.sheet,null,{timeout:10000});
 const army=await page.evaluate(()=>window.__crownInterfaceReview.selectArmy());
 report.armyFixture=army;
 report.marketAdvance=await page.evaluate(()=>window.__crownInterfaceReview.advanceMarket(48));
 report.shortageFixture=await page.evaluate(()=>window.__crownInterfaceReview.prepareShortageSettlement());
 const viewports=[
  {name:'portrait',width:390,height:844,touch:true},
  {name:'landscape',width:844,height:390,touch:true},
  {name:'desktop',width:1440,height:900,touch:false}
 ];
 for(const viewport of viewports){
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  await page.evaluate(height=>{document.documentElement.style.setProperty('--app-viewport-height',height+'px');document.querySelector('.app-shell').style.setProperty('--app-viewport-height',height+'px');},viewport.height);
  await page.evaluate(()=>window.__crownInterfaceReview.mode(false));
  await page.waitForFunction(()=>!document.querySelector('.app-shell').classList.contains('royal-field-atlas'));
  for(const state of ['settlement','army']){
   const selection=await page.evaluate(s=>s==='settlement'?window.__crownInterfaceReview.selectSettlement('market'):window.__crownInterfaceReview.selectArmy(),state);
   await page.waitForFunction(s=>s==='settlement'?!!document.querySelector('#panel .market-ledger'):document.querySelector('#panel .panelhead h2')?.textContent.startsWith('Армия'),state,{timeout:10000});
   const baseline=await audit('original',state,viewport);
   const baseName='original-'+viewport.name+'-'+state+'.png';
   await page.screenshot({path:join(output,baseName),timeout:15000});
   report.screenshots.push(baseName);
   report.viewports.push({...baseline,selection});
  }
  await page.evaluate(()=>window.__crownInterfaceReview.mode(true));
  await page.waitForFunction(()=>document.querySelector('.app-shell').classList.contains('royal-field-atlas')&&document.querySelector('#panel .royal-panel-kicker'));
  for(const state of ['settlement','army']){
   const selection=await page.evaluate(s=>s==='settlement'?window.__crownInterfaceReview.selectSettlement('market'):window.__crownInterfaceReview.selectArmy(),state);
   await page.waitForFunction(s=>s==='settlement'?!!document.querySelector('#panel .market-ledger'):document.querySelector('#panel .panelhead h2')?.textContent.startsWith('Армия'),state,{timeout:10000});
   const filename='prototype-'+viewport.name+'-'+state+'.png';
   await page.screenshot({path:join(output,filename),timeout:15000});
   report.screenshots.push(filename);
   const geometry=await audit('royal-field-atlas',state,viewport);
   report.viewports.push({...geometry,selection});
  }
 }
 assert.deepEqual(report.errors,[],'Browser console/page errors');
 assert.equal(report.screenshots.length,12,'Expected six original and six prototype screenshots');
 report.passed=true;
 save();
} catch(error){
 report.error=String(error.stack||error);
 save();
 throw error;
} finally {
 if(context)await context.close().catch(()=>{});
 if(browser)await browser.close().catch(()=>{});
 if(server.exitCode===null){server.kill('SIGTERM');await Promise.race([once(server,'exit'),new Promise(resolve=>setTimeout(resolve,2000))]);}
 save();
}
