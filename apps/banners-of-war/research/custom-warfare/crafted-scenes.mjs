import {chromium} from '@playwright/test';
import {writeFile,mkdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {key,saved,receipt,waitReceipt,switchView,tactical,clearSelection,command,withPreview} from './browser-helpers.mjs';
const out=resolve(process.env.BOW_INTEGRATED_OUTPUT),assets=process.env.BOW_ART_OUTPUT;
await mkdir(out,{recursive:true});
const scenario=process.env.BOW_SCENE||'plain',terrain={plain:'dry-plain',ford:'valley',woods:'forest'}[scenario];
assert(terrain,'Unknown scene '+scenario);
await withPreview(assets,chromium,async({browser,url})=>{
const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1}),p=await context.newPage(),errors=[],evidence=[];
try {
p.on('pageerror',e=>errors.push(e.message));
async function scrub(p,frame){await p.locator('#scrub').evaluate((e,frame)=>{e.value=String(frame);e.dispatchEvent(new Event('input',{bubbles:true}))},frame);await p.waitForFunction(frame=>{const r=window.integratedQA.receipt();return r?.frame===frame&&!r.playing},frame);}
async function setup(){await p.goto(url+'?view=candidate');await p.waitForFunction(()=>window.integratedQA?.ready===true);await p.locator('#seed').fill('Living field '+scenario);await p.locator('#front').selectOption('close');await p.locator('#landscape').selectOption(terrain);await p.locator('#objective').selectOption(scenario==='ford'?'crossing':'time');await p.locator('#duration').selectOption('900');
 for(let side of [0,1]){await p.locator('#army-side').selectOption(String(side));await p.locator('#compact').click()}
 await p.locator('#start').click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy');}
async function stable(p){await p.waitForTimeout(350);return waitReceipt(p,true)}
async function settledCamera(control){
 const start=Date.now();let r=await stable(p);
 while(!r.art||r.stats.terrain.miss||r.stats.terrain.pending||r.stats.zoomHold){
  if(Date.now()-start>180000)throw Error('Settled tile evidence not available for '+control+': '+JSON.stringify(r.stats?.terrain));
  await p.waitForTimeout(700);await p.locator(control).click();r=await stable(p);
 }
 return r;
}
async function capture(label,control){let r=await settledCamera(control);const png=await p.screenshot({path:out+'/'+label+'.png'});evidence.push({label,sha256:createHash('sha256').update(png).digest('hex'),signature:r.signature,terrainHash:r.terrainHash,camera:r.camera,time:r.time,units:r.units,covered:r.covered,fallback:r.fallback,stats:r.stats,frame:r.frame,round:r.round,phase:r.phase});assert.equal(r.art,true);assert.deepEqual([...r.covered,...r.fallback].sort((a,b)=>a-b),r.units.map(u=>u.id).sort((a,b)=>a-b));return r}
const performancePairs=[];
async function benchmark(style,camera,control){
 const baseline=await settledCamera(control),samples=[];
 // Native camera actions on the same paused frame. Capture settled terrain
 // and actual paint work, not an estimated FPS or a forced renderer policy.
 for(let i=0;i<6;i++){const previous=(await receipt(p)).paintSequence;await p.locator(control).click();await p.waitForFunction(previous=>window.integratedQA.receipt()?.paintSequence>previous,previous);const r=await settledCamera(control);assert.equal(r.signature,baseline.signature);assert.deepEqual(r.camera,baseline.camera);samples.push({drawMs:r.stats.drawMs,groundMs:r.stats.groundMs,composeMs:r.stats.composeMs,represented:r.stats.represented,sprites:r.stats.sprites,terrain:r.stats.terrain,fieldStyle:r.stats.fieldStyle})}
 const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
 // Native replay cadence, separate from the settled JS submission timings.
 // Same saved round, camera and deterministic 4-second window. Record actual
 // display-frame intervals and completed draws; no renderer policy override.
 const startFrame=Math.max(0,Math.min(baseline.frame,baseline.lastFrame-6));
 await scrub(p,startFrame);await p.locator('#speed').selectOption('1');await p.locator(control).click();await settledCamera(control);
 const begin=await receipt(p);
 const cadence=p.evaluate(()=>new Promise((resolve,reject)=>{
  const armed=performance.now();let started=null,last=null,intervals=[],frames=[],draws=new Map();
  function tick(now){
   const r=window.integratedQA.receipt();if(started===null){if(!r?.playing){if(now-armed>10000)return reject(Error('Replay did not start'));requestAnimationFrame(tick);return}started=now;last=now}
   else{intervals.push(now-last);last=now}
   if(r?.art&&!draws.has(r.paintSequence)){draws.set(r.paintSequence,{frame:r.frame,dpr:r.camera.dpr,drawMs:r.stats.drawMs,represented:r.stats.represented,miss:r.stats.terrain.miss});frames.push(r.frame)}
   if(now-started>=4000){let sorted=[...intervals].sort((a,b)=>a-b);resolve({elapsedMs:now-started,rafCount:intervals.length,rafFps:intervals.length*1000/(now-started),p95Ms:sorted[Math.floor(sorted.length*.95)],draws:[...draws.values()],frames});return}requestAnimationFrame(tick);
  }requestAnimationFrame(tick);
 }));
 await p.locator('#pause').click();const dynamic=await cadence;if(await p.locator('#pause').innerText()==='Пауза')await p.locator('#pause').click();const end=await receipt(p);
 await scrub(p,baseline.frame);await p.locator(control).click();await settledCamera(control);
 performancePairs.push({style,camera,samples,medianDrawMs:median(samples.map(s=>s.drawMs)),medianGroundMs:median(samples.map(s=>s.groundMs)),dynamic:{...dynamic,startFrame:begin.frame,endFrame:end.frame,initialCamera:begin.camera,finalCamera:end.camera}});

}
async function views(style,stage){
 await switchView(p,true);await tactical(p,false);await p.locator('#fit').click();let wide=await capture(style+'-'+stage+'-strategic','#fit');
 await tactical(p,true);await p.locator('#fit').click();await capture(style+'-'+stage+'-tactical','#fit');
 // Use the same actual combat regiment for both variants, not the arbitrary
 // first unit. For crossing prefer the own unit nearest the real ford.
 const s=(await saved(p)).state,r=await settledCamera('#fit'),own=r.units.filter(u=>u.side===0&&!u.escaped&&u.n>=1),ford=s.terrain.hasRiver!==false?{x:s.terrain.channel[Math.round(s.terrain.ford/s.terrain.cell)],y:s.terrain.ford}:null;
 let ranked=[...own].sort((a,b)=>scenario==='ford'&&ford?Math.hypot(a.x-ford.x,a.y-ford.y)-Math.hypot(b.x-ford.x,b.y-ford.y):b.contact-a.contact||a.id-b.id);
 let focus=null;for(const u of ranked){const pos=u.projected,box=await p.locator('#map').boundingBox();if(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='map',{x:box.x+pos.x,y:box.y+pos.y})){focus=u;break}}
 assert(focus,'No visible own combat unit in tactical camera');await p.locator('#map').click({position:focus.projected});await p.waitForFunction(id=>window.integratedQA.receipt()?.selected?.includes(id),focus.id);await p.locator('#focus').click();
 await capture(style+'-'+stage+'-close','#focus');await benchmark(style,'close','#focus');await clearSelection(p);await p.locator('#fit').click();await benchmark(style,'tactical','#fit');await tactical(p,false);await p.locator('#fit').click();await benchmark(style,'strategic','#fit');return wide
}
async function reopen(style,phase){await p.goto(url+'?view=candidate&fieldArt='+style);await p.waitForFunction(()=>window.integratedQA?.ready===true);await p.locator('#resume').click();await p.waitForFunction(phase=>window.integratedQA.receipt()?.phase===phase,phase);await stable(p)}
async function routeGroup(p){let before=(await saved(p)).state;await p.locator('#regiment-panel').click();await p.locator('[data-role-pick="foot"]').click();await p.locator('#command-roster-apply').click();let r=await stable(p);assert(r.selected.length>=2);let group=r.units.filter(u=>r.selected.includes(u.id)),leader=group[0],z=before.objective?.zones?.[0],target={x:z?.x??before.bounds.width*.53,y:z?.y??leader.y},q=await p.evaluate(async({target,key})=>{let r=window.integratedQA.receipt(),s=JSON.parse(localStorage.getItem(key)).state,{o,k,portrait,tactical}=r.camera;if(tactical){let m=await import('/apps/banners-of-war/research/integrated-agincourt/tactical-camera.js');return m.project(s,target,o,k)}return portrait?{x:o.x+(900-target.y)*k,y:o.y+target.x*k}:{x:o.x+target.x*k,y:o.y+target.y*k}},{target,key});await p.locator('#orders [data-kind="advance"]').click();await p.locator('#map').click({position:q});let orders=(await saved(p)).orders;assert(group.every(u=>orders[u.id]?.kind==='advance'));await clearSelection(p);return orders}
try{
 await setup();
 await reopen('composition','deploy');await p.locator('#confirm').click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');await p.locator('#fit').click();await routeGroup(p);let found=null,rounds=[];
 for(let i=0;i<30&&!found;i++){let pre=(await saved(p)).state;if(pre.result)break;await command(p,null);await p.locator('#confirm').click();await p.locator('#confirm').click();await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('8');
 await p.waitForFunction(()=>{let e=document.querySelector('#scrub');return +e.max>0&&+e.value===+e.max&&document.querySelector('#pause').textContent==='Играть'},{},{timeout:120000});await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r&&r.frame===r.lastFrame&&!r.playing});let r=await receipt(p);
 if(r.markers.infantry!==undefined||r.markers.ranged!==undefined){
   const frame=r.markers.infantry??r.markers.ranged,kind=r.markers.infantry!==undefined?'melee':'ranged';
   await scrub(p,frame);const actual=await receipt(p);
   assert.equal(actual.phase,'play');assert.equal(actual.frame,frame);
   assert(actual.combat[kind],'Marker lacks actual '+kind+' interaction');
   found={frame,kind,round:actual.round,time:actual.time,signature:actual.signature,terrainHash:actual.terrainHash,sourceRound:pre.round};
  }
 await p.locator('#skip').click();await p.locator('#playback').waitFor({state:'hidden'});let after=(await saved(p)).state;rounds.push({before:pre,after});if(after.result)await p.locator('#close').click().catch(()=>{});
 }
 assert(found,'No actual native combat marker');let final=(await saved(p)).state,phase=final.result?'result':'plan';
 for(let style of ['composition','crafted-battlefield']){await reopen(style,phase);if(await p.locator('#dialog').isVisible())await p.locator('#close').click();await p.locator('#replay').click();await p.locator('#playback').waitFor({state:'visible',timeout:120000});if(await p.locator('#pause').innerText()==='Пауза')await p.locator('#pause').click();
 const sourceRound=await p.evaluate(async key=>{const v=JSON.parse(localStorage.getItem(key)),{unpackHistoryGraph}=await import('/apps/banners-of-war/chronicles.js');return (v.format===5?unpackHistoryGraph(v.historyGraph,v.state.terrain).history:v.history).at(-1).before.round},key);assert.equal(sourceRound,found.sourceRound,'Replay is not the captured source round');await scrub(p,found.frame);let replay=await receipt(p);assert.equal(replay.phase,'replay');assert.equal(replay.round,found.round);assert.equal(replay.time,found.time);assert.equal(replay.signature,found.signature);assert.equal(replay.terrainHash,found.terrainHash);await views(style,'combat');await p.locator('#skip').click();assert.deepEqual((await saved(p)).state,final)}
 for(let stage of ['combat'])for(let view of ['strategic','tactical','close']){let a=evidence.find(r=>r.label==='composition-'+stage+'-'+view),b=evidence.find(r=>r.label==='crafted-battlefield-'+stage+'-'+view);assert.equal(a.stats.fieldStyle,'field-composition');assert.equal(b.stats.fieldStyle,'crafted-battlefield');assert.equal(a.signature,b.signature);assert.equal(a.round,b.round);assert.equal(a.frame,b.frame);assert.equal(a.time,b.time);assert.equal(a.terrainHash,b.terrainHash);assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.units,b.units);assert.deepEqual(a.covered,b.covered);assert.deepEqual(a.fallback,b.fallback);assert.deepEqual(a.stats.regiments,b.stats.regiments);assert.equal(a.stats.represented,b.stats.represented);assert.equal(a.stats.sprites,b.stats.sprites)}
 for(const shot of evidence.filter(e=>e.label.includes('-combat-'))){assert.equal(shot.signature,found.signature);assert.equal(shot.frame,found.frame);assert.equal(shot.round,found.round);assert.equal(shot.time,found.time);}
 assert.equal(evidence.length,6);assert.equal(new Set(evidence.map(e=>e.label)).size,6);assert.equal(errors.length,0);
 const performance= ['strategic','tactical','close'].map(camera=>{let a=performancePairs.find(v=>v.camera===camera&&v.style==='composition'),b=performancePairs.find(v=>v.camera===camera&&v.style==='crafted-battlefield');assert(a&&b);return {camera,compositionMs:a.medianDrawMs,craftedMs:b.medianDrawMs,ratio:b.medianDrawMs/Math.max(.01,a.medianDrawMs),groundRatio:b.medianGroundMs/Math.max(.01,a.medianGroundMs),compositionRafFps:a.dynamic.rafFps,craftedRafFps:b.dynamic.rafFps,compositionFrameProgress:a.dynamic.endFrame-a.dynamic.startFrame,craftedFrameProgress:b.dynamic.endFrame-b.dynamic.startFrame,dprComparable:a.dynamic.initialCamera.dpr===b.dynamic.initialCamera.dpr&&a.dynamic.finalCamera.dpr===b.dynamic.finalCamera.dpr,substantialRegression:b.medianDrawMs>a.medianDrawMs*1.20+1||(a.dynamic.initialCamera.dpr===b.dynamic.initialCamera.dpr&&a.dynamic.finalCamera.dpr===b.dynamic.finalCamera.dpr&&b.dynamic.rafFps<a.dynamic.rafFps*.8&&a.dynamic.rafFps-b.dynamic.rafFps>3),dynamicComparable:a.dynamic.initialCamera.dpr===b.dynamic.initialCamera.dpr&&a.dynamic.finalCamera.dpr===b.dynamic.finalCamera.dpr};});
 await writeFile(out+'/scene.json',JSON.stringify({scenario,found,rounds,evidence,performancePairs,performance,errors},null,2));
 const sheet=await context.newPage();try{let rows=[];for(const camera of ['strategic','tactical','close']){let imgs=[];for(const style of ['composition','crafted-battlefield']){let label=style+'-combat-'+camera;let bytes=await readFile(out+'/'+label+'.png');imgs.push('<figure><figcaption>'+style+' / '+camera+'</figcaption><img src="data:image/png;base64,'+bytes.toString('base64')+'"></figure>')}rows.push('<section>'+imgs.join('')+'</section>')}
 await sheet.setViewportSize({width:1460,height:1480});await sheet.setContent('<!doctype html><meta charset=utf-8><style>body{margin:10px;background:#eee9dc;color:#263b36;font:14px system-ui}h1{font-size:22px;margin:4px 0 8px}section{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0}figure{margin:0}figcaption{font-weight:650;margin:2px 0}img{display:block;width:100%;height:auto}</style><h1>'+scenario+' — matched native combat, same camera and state</h1>'+rows.join(''));await sheet.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await sheet.screenshot({path:out+'/contact-sheet.png',fullPage:true});}finally{await sheet.close()}
 // Retain evidence even when the comparative draw-cost guard fails.
 assert(!performance.some(v=>v.substantialRegression),'Crafted comparative draw/cadence guard failed; inspect paired DPR and frame progression');console.log(JSON.stringify({scene:scenario,found,rounds:rounds.length,frames:evidence.map(r=>({label:r.label,time:r.time,signature:r.signature,represented:r.stats?.represented}))}))
}catch(e){await p.screenshot({path:out+'/failure.png'}).catch(()=>{});await writeFile(out+'/failure.json',JSON.stringify({error:e.stack,evidence,performancePairs,errors},null,2));throw e}}
finally{await context.close()}
});
