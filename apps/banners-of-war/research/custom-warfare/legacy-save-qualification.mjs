import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir,writeFile,mkdtemp} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {startPreview} from '../integrated-agincourt/server.mjs';
import {saved,receipt,key,clickUnit} from './browser-helpers.mjs';
const current=process.cwd(),out=resolve(process.env.BOW_INTEGRATED_OUTPUT||'quality-artifacts/legacy-saves'),empty=await mkdtemp(resolve(tmpdir(),'bow-legacy-'));
const sources=[{name:'custom',sha:'d9d938bc7d40480c9c2efe9d970780a23f881ff2',length:0},{name:'three',sha:'d9d938bc7d40480c9c2efe9d970780a23f881ff2',length:3},{name:'five-pre-v2',sha:'b9074d622becdd28ce3e3be4507648cf63aef318',length:5},{name:'five-v2',sha:'148273b5425e941ce6a15285a53af0bc08219f8b',length:5,v2:true}];
await mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[];
const close=server=>new Promise((ok,fail)=>server.close(e=>e?fail(e):ok()));
const open=async(root,port=0)=>{process.chdir(root);try{return await startPreview(empty,port)}finally{process.chdir(current)}};
const phase=(p,value)=>p.waitForFunction(v=>window.integratedQA?.receipt()?.phase===v,value,{timeout:120000});
const digest=s=>createHash('sha256').update(s).digest('hex');
try{
 for(const fixture of sources){
  const oldRoot=resolve(process.env.BOW_LEGACY_ROOT,fixture.sha);
  assert.equal(execFileSync('git',['-C',oldRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),fixture.sha);
  let host=null,context=await browser.newContext({viewport:{width:1440,height:900}}),p=await context.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{
   host=await open(oldRoot);const port=host.server.address().port;
   await p.goto(host.url+'?view=schematic');await p.waitForFunction(()=>window.integratedQA?.ready===true);
   await p.locator('#seed').fill('Authentic legacy '+fixture.name);await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption('dry-plain');await p.locator('#objective').selectOption('time');await p.locator('#duration').selectOption('360');
   for(const side of [0,1]){await p.locator('#army-side').selectOption(String(side));await p.locator('#compact').click()}
   await p.locator('#army-side').selectOption('0');
   if(fixture.length){await p.locator('#campaign').check();await p.locator('#campaign-length').selectOption(String(fixture.length))}
   await p.locator('#start').click();await phase(p,'deploy');await p.locator('#confirm').click();await phase(p,'plan');
   async function order(kind){await p.locator('#fit').click();await p.waitForTimeout(250);let u=(await receipt(p)).units.find(u=>u.side===0&&u.n>=1&&!u.rout&&!u.escaped&&u.type!=='guard');assert(u);assert(await clickUnit(p,u),'Native map selection failed');await p.locator('#orders [data-kind="'+kind+'"]').click();assert.equal((await saved(p)).orders[u.id]?.kind,kind);return u.id}
   await order('brace');await p.locator('#confirm').click();await p.locator('#confirm').click();await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('8');
   await p.waitForFunction(()=>{const r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});await p.locator('#skip').click();await phase(p,'plan');await order('hold');
   const raw=await p.evaluate(k=>localStorage.getItem(k),key),before=JSON.parse(raw);
   assert.equal(before.format,5);assert(before.state.round>=2);assert(Object.keys(before.orders).length);assert(before.historyGraph);
   assert.equal(before.state.custom.config.campaignRules,fixture.v2?'mission-v2':undefined);
   if(fixture.length)assert.equal(before.state.custom.campaign.length??3,fixture.length);else assert(!before.state.custom.campaign);
   await writeFile(resolve(out,fixture.name+'-original.json'),raw);
   const originalReceipt=await receipt(p);await p.screenshot({path:resolve(out,fixture.name+'-original.png')});
   await p.goto('about:blank');await close(host.server);host=await open(current,port);
   await p.goto(host.url+'?view=schematic');await p.waitForFunction(()=>window.integratedQA?.ready===true);await p.locator('#resume').click();await phase(p,'plan');
   assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),raw,'Original local save changed merely by reading it');
   const restored=await receipt(p);assert.equal(restored.signature,originalReceipt.signature);assert.deepEqual(restored.orders,before.orders);
   // A real new order followed by undo forces the new version to repack loaded history.
   await order('brace');await p.locator('#undo').click();const repacked=await saved(p);
   assert.deepEqual(repacked.state,before.state);assert.deepEqual(repacked.orders,before.orders);assert.deepEqual(repacked.historyGraph,before.historyGraph);
   assert.equal(repacked.state.custom.config.campaignRules,before.state.custom.config.campaignRules);
   // The source is a real native format-5 save from the pinned old worktree.
   // Inspect current rendered campaign continuity without changing the save.
   let explanation=null;
   if(fixture.length){
    const frozen=await p.evaluate(k=>localStorage.getItem(k),key);
    await p.locator('#menu').click();await p.locator('#army-continuity summary').click();
    const pane=p.locator('#army-continuity'),text=await pane.innerText();
    assert(text.includes('Резерв перед начислением текущей награды'));
    assert(text.includes('не число выживших первоначальных бойцов'));
    assert(text.includes('160'));
    assert.equal(await pane.locator('[data-campaign-regiment]').count(),before.state.units.filter(u=>u.side===0&&u.type!=='guard').length);
    assert((await p.locator('#dialogbody').innerText()).includes('боеспособности своей армии'));
    explanation={rules:fixture.v2?'mission-v2':'legacy',length:fixture.length,text};
    await p.screenshot({path:resolve(out,fixture.name+'-continuity.png')});await p.locator('#close').click();
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),frozen,'Opening continuity must not rewrite legacy authority');
   }
   await writeFile(resolve(out,fixture.name+'-restored.json'),JSON.stringify(repacked));
   await p.screenshot({path:resolve(out,fixture.name+'-restored.png')});assert.equal(errors.length,0);
   results.push({fixture,format:before.format,sha256:digest(raw),round:before.state.round,resource:before.state.custom.campaign?.resource,signature:restored.signature,identicalState:true,identicalOrders:true,identicalHistory:true,unchangedRules:true,explanation});
  }catch(e){results.push({fixture,error:e.stack,errors,receipt:await receipt(p).catch(()=>null)});throw e}finally{await context.close();if(host?.server.listening)await close(host.server)}
 }
}finally{await writeFile(resolve(out,'qualification.json'),JSON.stringify(results,null,2));await browser.close()}
