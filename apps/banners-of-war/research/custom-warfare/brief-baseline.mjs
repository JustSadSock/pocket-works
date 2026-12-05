import {chromium,webkit} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {startPreview} from '../integrated-agincourt/server.mjs';
import {saved,receipt} from './browser-helpers.mjs';
const root=process.cwd(),out=resolve('quality-artifacts/brief-baseline'),empty=await mkdtemp(resolve(tmpdir(),'bow-brief-')),rows=[];
await mkdir(out,{recursive:true});
const old=resolve(process.env.BOW_LEGACY_ROOT,'2d9968313b67755f2ccb292ca86b5d1218d17009');
process.chdir(old);let host;try{host=await startPreview(empty)}finally{process.chdir(root)}
try{for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await engine.launch();try{
  const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await p.goto(host.url+'?view=schematic&commandStyle=field&commandLayout=compact');await p.waitForFunction(()=>window.integratedQA?.ready);
  for(const side of [0,1]){await p.locator('#army-side').selectOption(String(side));await p.locator('#compact').tap()}
  await p.locator('#army-side').selectOption('0');await p.locator('#seed').fill('Playable qualification mobile');await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption('dry-plain');await p.locator('#objective').selectOption('time');await p.locator('#duration').selectOption('360');
  await p.locator('#start').tap();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy');await p.locator('#confirm').tap();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');
  // Native hold round; no artificial state, layout diagnostic only.
  await p.locator('#continue-plan').tap();await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('8');await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});await p.locator('#skip').tap();
  await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');
  const metrics=await p.evaluate(()=>{const desk=document.getElementById('desk');const desc=e=>{const c=getComputedStyle(e),b=e.getBoundingClientRect();return {id:e.id||e.className,hidden:e.hidden,rect:b.toJSON(),display:c.display,overflow:c.overflow,flexShrink:c.flexShrink,flexBasis:c.flexBasis,minHeight:c.minHeight,maxHeight:c.maxHeight,clientHeight:e.clientHeight,scrollHeight:e.scrollHeight,text:e.id==='round-brief'?e.textContent:undefined}};return {desk:desc(desk),children:[...desk.children].map(desc),brief:desc(document.getElementById('round-brief'))}});
  const state=await saved(p);assert.equal(state.state.round,2);rows.push({name,metrics,visible:await p.locator('#round-brief').isVisible(),receipt:{phase:(await receipt(p)).phase,round:state.state.round,time:state.state.time}});
  await p.screenshot({path:resolve(out,name+'-baseline.png')});
 }catch(e){rows.push({name,error:e.stack})}finally{await browser.close()}
}}finally{await writeFile(resolve(out,'baseline.json'),JSON.stringify(rows,null,2));await new Promise(ok=>host.server.close(ok))}
