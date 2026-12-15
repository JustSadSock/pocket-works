// Normal entry, no review commands or injected game state. Real pointer input.
import {chromium,webkit} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';import {join} from 'node:path';import assert from 'node:assert/strict';
const engine=process.env.GENESIS_ENGINE||'chromium',suite=process.env.GENESIS_SUITE||'mobile',width=Number(process.env.GENESIS_WIDTH||844),height=Number(process.env.GENESIS_HEIGHT||390),dpr=Number(process.env.GENESIS_DPR||2),root=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration',fixture=process.env.GENESIS_DEM_FIXTURE||join(root,'frozen-exemplars.json'),output=join(root,'genesis-stage-v');mkdirSync(output,{recursive:true});assert.ok(existsSync(fixture));
const result={engine,suite,width,height,dpr,rows:[],errors:[]},save=()=>writeFileSync(join(output,engine+'-'+suite+'-release-native.json'),JSON.stringify(result,null,2));
let browser,page;try{
 for(const variant of ['control','release']){
  browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{args:['--no-sandbox']}:{});
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'});page=await context.newPage();page.on('pageerror',e=>result.errors.push(String(e.stack||e)));
  const row={variant,errors:[]};result.rows.push(row);save();
  await page.goto('http://127.0.0.1:4210/apps/crown-and-marches/'+(variant==='control'?'?atlas-review=1':''));
  await page.locator('[data-act="genesisgrand"]').click();await page.locator('#atlasseed').fill(suite==='alternate'?'atlas-coast-291':'atlas-mountain-173');await page.locator('#atlasshape').selectOption(suite==='alternate'?'inland-sea':'continents');await page.locator('#genesisplayer').selectOption('0');await page.locator('#genesisorigins').selectOption(suite==='alternate'?'moderate':'frontier');await page.locator('#atlasdem').setInputFiles(fixture);await page.locator('[data-act="genesisgrandstart"]').click();
  const ready=()=>page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.atlasSurface==='ready'&&d.atlasReadyId===d.atlasRequestId&&!!d.atlasReadyId;},null,{timeout:120000});
  await page.waitForFunction(()=>document.querySelector('.app-shell')?.dataset.campaign==='main'&&document.querySelector('.app-shell')?.dataset.mapVersion==='3'&&document.querySelector('#modal')?.hidden,null,{timeout:120000});await ready();
  await page.keyboard.press('Escape');await page.locator('#genesis-image-quality').waitFor({state:'visible'});await page.locator('#genesis-image-quality').selectOption(engine==='webkit'?'balanced':'original');await page.locator('#genesis-land-quality').selectOption('full');await page.locator('[data-act="resume"]').click();await ready();
  const center=await page.evaluate(()=>{const c=document.querySelector('#atlas'),r=c.getBoundingClientRect();for(const y of [.5,.4,.6,.3,.7])for(const x of [.5,.4,.6,.3,.7]){const a=r.left+r.width*x,b=r.top+r.height*y;if(document.elementFromPoint(a,b)===c)return {x:a,y:b};}throw Error('No native map hit');});
  await page.mouse.move(center.x,center.y);await page.mouse.wheel(0,-1200);await ready();
  if(variant==='release')await page.waitForFunction(()=>{const d=document.querySelector('#atlas')?.dataset;return d?.genesisRelease==='ready'&&JSON.parse(d.genesisReleaseAdmission||'{}').armed;},null,{timeout:60000});
  row.initial=await page.locator('#atlas').evaluate(c=>({release:c.dataset.genesisRelease??null,composition:c.dataset.atlasCompositionActive,request:c.dataset.atlasRequestId,admission:JSON.parse(c.dataset.genesisReleaseAdmission||'null')}));save();
  for(const speed of [0,1,8]){
   await page.locator('#hud .speed button[data-value="'+speed+'"]:visible').click();
   await page.evaluate(()=>{const c=document.querySelector('#atlas'),a={gaps:[],map:[],preview:0,errors:[],last:performance.now(),previous:Number(c.dataset.atlasFrame)||0,previousPreview:''};window.__nativePerf=a;const tick=now=>{if(window.__nativePerf!==a||a.stop)return;a.gaps.push(now-a.last);a.last=now;const d=c.dataset,f=Number(d.atlasFrame)||0;const p=d.atlasProjectedPan||'',changed=p&&p!==a.previousPreview;if(f!==a.previous||changed){a.map.push(now);a.previous=f;if(changed)a.preview++;if(d.settlementError)a.errors.push(d.settlementError);}a.previousPreview=p;requestAnimationFrame(tick);};requestAnimationFrame(tick);});
   await page.mouse.move(center.x,center.y);await page.mouse.down();const start=Date.now();
   for(let k=0;k<100&&Date.now()-start<6500;k++){const t=k/100;await page.mouse.move(center.x+Math.sin(t*Math.PI*4)*9,center.y+Math.sin(t*Math.PI*2)*6);await page.waitForTimeout(35);}
   await page.mouse.up();await page.mouse.wheel(0,-100);await page.mouse.wheel(0,100);
   const perf=await page.evaluate(()=>{const a=window.__nativePerf;a.stop=true;const stat=v=>{const q=v.slice().sort((x,y)=>x-y);return q[Math.ceil(q.length*.95)-1]??null;};const elapsed=a.gaps.reduce((n,x)=>n+x,0);return {elapsed,rafFps:a.gaps.length*1000/elapsed,mapFps:a.map.length*1000/elapsed,p95:stat(a.gaps),over100:a.gaps.filter(x=>x>=100).length,preview:a.preview,errors:a.errors};});
   assert.ok(perf.mapFps>0,'Map did not advance');assert.equal(perf.errors.length,0);row['speed'+speed]=perf;save();
   await page.locator('#hud .speed button[data-value="0"]:visible').click();await ready();
  }
  if(variant==='release')assert.ok([0,1,8].some(n=>row['speed'+n].preview>0),'Automatic production preview never exercised');
  row.settled=await page.locator('#atlas').evaluate(c=>({ready:c.dataset.atlasReadyId===c.dataset.atlasRequestId,preview:!!c.dataset.atlasProjectedPan,error:c.dataset.settlementError??null}));assert.ok(row.settled.ready&&!row.settled.preview&&!row.settled.error);
  await page.screenshot({path:join(output,engine+'-'+suite+'-'+variant+'-native.png')});save();await context.close();await browser.close();browser=null;
 }
 assert.equal(result.errors.length,0);result.complete=true;save();
}catch(e){result.error=String(e.stack||e);if(page&&!page.isClosed()){try{result.failure=await page.evaluate(()=>({canvas:{...document.querySelector('#atlas').dataset},shell:{...document.querySelector('.app-shell').dataset},modal:document.querySelector('#modal')?.hidden,notice:document.querySelector('#notice')?.textContent}));await page.screenshot({path:join(output,engine+'-'+suite+'-failure.png')});console.error('Admission diagnostics',JSON.stringify({release:result.failure.canvas.genesisRelease,error:result.failure.canvas.genesisReleaseError,admission:result.failure.canvas.genesisReleaseAdmission,surface:result.failure.canvas.atlasSurface,fallback:result.failure.canvas.atlasCompositionFallback,settlement:result.failure.canvas.settlementError}));}catch(diag){result.diagnosticError=String(diag);}}save();throw e;}finally{if(browser)await browser.close();}
