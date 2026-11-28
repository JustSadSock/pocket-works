import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {key,saved,receipt,waitReceipt,switchView,tactical,clearSelection,command,withPreview} from './browser-helpers.mjs';
const out=resolve(process.env.BOW_INTEGRATED_OUTPUT),assets=process.env.BOW_ART_OUTPUT;
await mkdir(out,{recursive:true});
const scenario=process.env.BOW_SCENE||'plain',terrain={plain:'dry-plain',ford:'valley',woods:'forest'}[scenario];
assert(terrain,'Unknown scene '+scenario);
await withPreview(assets,chromium,async({browser,url})=>{
const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,recordVideo:{dir:out+'/video',size:{width:1440,height:900}}}),p=await context.newPage(),errors=[],evidence=[];
try {
p.on('pageerror',e=>errors.push(e.message));
async function scrub(p,frame){await p.locator('#scrub').evaluate((e,frame)=>{e.value=String(frame);e.dispatchEvent(new Event('input',{bubbles:true}))},frame);await p.waitForFunction(frame=>{const r=window.integratedQA.receipt();return r?.frame===frame&&!r.playing},frame);}
async function setup(){await p.goto(url+'?view=candidate');await p.waitForFunction(()=>window.integratedQA?.ready===true);await p.locator('#seed').fill('Living field '+scenario);await p.locator('#front').selectOption('close');await p.locator('#landscape').selectOption(terrain);await p.locator('#objective').selectOption(scenario==='ford'?'crossing':'time');await p.locator('#duration').selectOption('900');
 for(let side of [0,1]){await p.locator('#army-side').selectOption(String(side));await p.locator('#compact').click()}
 await p.locator('#start').click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy');}
async function stable(p){await p.waitForTimeout(350);return waitReceipt(p,true)}
async function capture(label){let r=await stable(p);await p.screenshot({path:out+'/'+label+'.png'});evidence.push({label,signature:r.signature,terrainHash:r.terrainHash,camera:r.camera,time:r.time,units:r.units,covered:r.covered,fallback:r.fallback,stats:r.stats,frame:r.frame,round:r.round,phase:r.phase});assert.equal(r.art,true);assert.deepEqual([...r.covered,...r.fallback].sort((a,b)=>a-b),r.units.map(u=>u.id).sort((a,b)=>a-b));return r}
async function views(style,stage){await switchView(p,true);await tactical(p,false);await p.locator('#fit').click();let wide=await capture(style+'-'+stage+'-strategic');await tactical(p,true);await p.locator('#fit').click();await capture(style+'-'+stage+'-tactical');await p.locator('#focus').click();await capture(style+'-'+stage+'-close');return wide}
async function reopen(style,phase){await p.goto(url+'?view=candidate&fieldArt='+style);await p.waitForFunction(()=>window.integratedQA?.ready===true);await p.locator('#resume').click();await p.waitForFunction(phase=>window.integratedQA.receipt()?.phase===phase,phase);await stable(p)}
async function routeGroup(p){let before=(await saved(p)).state;await p.locator('#regiment-panel').click();await p.locator('[data-role-pick="foot"]').click();await p.locator('#command-roster-apply').click();let r=await stable(p);assert(r.selected.length>=2);let group=r.units.filter(u=>r.selected.includes(u.id)),leader=group[0],z=before.objective?.zones?.[0],target={x:z?.x??before.bounds.width*.53,y:z?.y??leader.y},q=await p.evaluate(async({target,key})=>{let r=window.integratedQA.receipt(),s=JSON.parse(localStorage.getItem(key)).state,{o,k,portrait,tactical}=r.camera;if(tactical){let m=await import('/apps/banners-of-war/research/integrated-agincourt/tactical-camera.js');return m.project(s,target,o,k)}return portrait?{x:o.x+(900-target.y)*k,y:o.y+target.x*k}:{x:o.x+target.x*k,y:o.y+target.y*k}},{target,key});await p.locator('#orders [data-kind="advance"]').click();await p.locator('#map').click({position:q});let orders=(await saved(p)).orders;assert(group.every(u=>orders[u.id]?.kind==='advance'));await clearSelection(p);return orders}
try{
 await setup();let before=(await saved(p)).state;await views('after','deploy');await reopen('study','deploy');await views('before','deploy');assert.deepEqual((await saved(p)).state,before);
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
 for(let style of ['study','composition']){await reopen(style,phase);if(await p.locator('#dialog').isVisible())await p.locator('#close').click();await p.locator('#replay').click();await p.locator('#playback').waitFor({state:'visible',timeout:120000});if(await p.locator('#pause').innerText()==='Пауза')await p.locator('#pause').click();
 const sourceRound=await p.evaluate(async key=>{const v=JSON.parse(localStorage.getItem(key)),{unpackHistoryGraph}=await import('/apps/banners-of-war/chronicles.js');return (v.format===5?unpackHistoryGraph(v.historyGraph,v.state.terrain).history:v.history).at(-1).before.round},key);assert.equal(sourceRound,found.sourceRound,'Replay is not the captured source round');await scrub(p,found.frame);let replay=await receipt(p);assert.equal(replay.phase,'replay');assert.equal(replay.round,found.round);assert.equal(replay.time,found.time);assert.equal(replay.signature,found.signature);assert.equal(replay.terrainHash,found.terrainHash);await views(style==='study'?'before':'after','combat');await p.locator('#skip').click();assert.deepEqual((await saved(p)).state,final)}
 for(let stage of ['deploy','combat'])for(let view of ['strategic','tactical','close']){let a=evidence.find(r=>r.label==='before-'+stage+'-'+view),b=evidence.find(r=>r.label==='after-'+stage+'-'+view);assert.equal(a.signature,b.signature);assert.equal(a.round,b.round);assert.equal(a.frame,b.frame);assert.equal(a.time,b.time);assert.equal(a.terrainHash,b.terrainHash);assert.deepEqual(a.camera,b.camera);assert.deepEqual(a.units,b.units);assert.deepEqual(a.covered,b.covered);assert.deepEqual(a.fallback,b.fallback)}
 for(const shot of evidence.filter(e=>e.label.includes('-combat-'))){assert.equal(shot.signature,found.signature);assert.equal(shot.frame,found.frame);assert.equal(shot.round,found.round);assert.equal(shot.time,found.time);}
 assert.equal(evidence.length,12);assert.equal(new Set(evidence.map(e=>e.label)).size,12);assert.equal(errors.length,0);await writeFile(out+'/scene.json',JSON.stringify({scenario,found,rounds,evidence,errors},null,2));console.log(JSON.stringify({scene:scenario,found,rounds:rounds.length,frames:evidence.map(r=>({label:r.label,time:r.time,signature:r.signature,represented:r.stats?.represented}))}))
}catch(e){await p.screenshot({path:out+'/failure.png'}).catch(()=>{});await writeFile(out+'/failure.json',JSON.stringify({error:e.stack,evidence,errors},null,2));throw e}}
finally{await context.close()}
});
