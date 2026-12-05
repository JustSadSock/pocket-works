import {chromium} from '@playwright/test';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {withPreview,saved,receipt,waitReceipt} from '../custom-warfare/browser-helpers.mjs';
const dir=resolve(process.env.BOW_DIORAMA_OUT),source=resolve(process.env.BOW_DIORAMA_SOURCE),assets=resolve(process.env.BOW_ART_OUTPUT),url=process.env.BOW_DIORAMA_URL;
await mkdir(dir,{recursive:true});const raw=await readFile(resolve(source,'scene.json'));assert.equal(createHash('sha256').update(raw).digest('hex'),'68d5d8db81c2fada70e8c89e36780fcfe605a64f13199317e702819f6396af58');const atlasMeta=await readFile(resolve(assets,'mixed-atlas.json'));assert.equal(createHash('sha256').update(atlasMeta).digest('hex'),'b23e2134d3365c8980ba4d07d208ea3c561fa516fcb5da694c531a8cf469b58d');const archive=JSON.parse(raw),images=[],measurements=[];
const native=archive.evidence.filter(e=>e.label.startsWith('crafted-battlefield'));
for(const e of native){const png=await readFile(resolve(source,e.label+'.png'));assert.equal(createHash('sha256').update(png).digest('hex'),e.sha256);await copyFile(resolve(source,e.label+'.png'),resolve(dir,e.label+'.png'))}
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let reviewPage=null;const errors=[],consoleMessages=[];
try{
 const p=reviewPage=await browser.newPage({viewport:{width:1440,height:800},deviceScaleFactor:1});p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')consoleMessages.push(m.text().slice(0,1800))});await p.goto(url+'?evidence=1');await p.waitForFunction(()=>!!window.dioramaReceipt?.().ready,{},{timeout:180000});
 for(const name of ['strategic','tactical','close','ford','preferred']){
  const button=p.locator('[data-view="'+name+'"]'); // native button remains available outside evidence mode
  await p.evaluate(()=>document.body.classList.remove('evidence'));await button.click();const initial=await p.evaluate(()=>window.dioramaReceipt());if(['strategic','tactical','close'].includes(name))await p.setViewportSize({width:Math.round(initial.camera.sourceWidth),height:Math.round(initial.camera.sourceHeight)});
  else await p.setViewportSize({width:1440,height:800});
  await p.evaluate(()=>document.body.classList.add('evidence'));await p.waitForTimeout(1800);const rr=await p.evaluate(()=>window.dioramaReceipt());
  assert.equal(rr.source.signature,archive.found.signature);assert.equal(rr.source.terrainHash,archive.found.terrainHash);assert.equal(rr.source.time,archive.found.time);assert(rr.surface.terrainUnchanged);assert(rr.environment.trees>0&&rr.environment.roadSegments>0&&rr.environment.waterSegments>0);assert.equal(rr.represented,native[0].units.reduce((n,u)=>n+Math.round(u.n),0));for(const u of native[0].units){const a=rr.counts[u.id];assert.deepEqual([a.x,a.y,a.a,a.n,a.type,a.side],[u.x,u.y,u.a,Math.round(u.n),u.type,u.side])}
  const png=await p.screenshot({path:resolve(dir,'diorama-'+name+'.png')});images.push({name,sha256:createHash('sha256').update(png).digest('hex'),width:rr.width,height:rr.height,camera:rr.camera});measurements.push({name,...rr});
 }
 assert.equal(errors.length,0);await writeFile(resolve(dir,'spatial-receipt.json'),JSON.stringify({source:archive.found,images,measurements,errors},null,2));
 const sheet=await browser.newPage({viewport:{width:1460,height:1650},deviceScaleFactor:1});try{
 const img=async name=>'<figure><figcaption>'+name+'</figcaption><img src="data:image/png;base64,'+(await readFile(resolve(dir,name+'.png'))).toString('base64')+'"></figure>';
 let html='';for(const view of ['strategic','tactical','close'])html+='<section>'+await img('crafted-battlefield-combat-'+view)+await img('diorama-'+view)+'</section>';html+='<section>'+await img('diorama-ford')+await img('diorama-preferred')+'</section>';
 await sheet.setContent('<!doctype html><meta charset=utf-8><style>body{margin:10px;background:#e9e5d7;color:#25352b;font:14px system-ui}h1{font:24px Georgia}section{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}figure{margin:0}figcaption{font-weight:600;margin:3px 0}img{display:block;width:100%;height:auto}</style><h1>Greyford — archived round 3, 82 s · identical physical snapshot</h1>'+html);await sheet.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await sheet.screenshot({path:resolve(dir,'spatial-contact-sheet.png'),fullPage:true});
 }finally{await sheet.close()}
 // Existing UI before/after: real browser, actual muster and one native plan.
 await withPreview(assets,chromium,async({browser,url})=>{const c=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1}),p=await c.newPage();try{
 await p.goto(url+'?view=schematic&review=1');await p.waitForFunction(()=>window.integratedQA?.ready===true);await p.addStyleTag({url:new URL('../diorama-3d/interface.css',url).href});
 async function pair(stage){const before=await saved(p);for(const style of ['field','ledger']){await p.locator('#review-style').selectOption(style);for(const finish of ['source','finished']){await p.evaluate(f=>document.documentElement.dataset.interfaceArt=f,finish);await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await p.screenshot({path:resolve(dir,'interface-'+stage+'-'+style+'-'+finish+'.png')});assert.deepEqual(await saved(p),before)}}}
 await pair('muster');await p.locator('#start').click();await p.locator('#confirm').click();await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');await p.locator('#regiment-panel').click();await p.locator('[data-role-pick="foot"]').click();await p.locator('#command-roster-apply').click();await pair('planning');await p.locator('#orders [data-kind="brace"]').click();await p.locator('#confirm').click();await p.locator('#confirm').click();await p.locator('#playback').waitFor({state:'visible',timeout:120000});if(await p.locator('#pause').innerText()==='Пауза')await p.locator('#pause').click();await pair('replay');await p.locator('#skip').click();await p.locator('#round-brief').waitFor({state:'visible'});await pair('brief');
 }finally{await c.close()}});
}catch(e){await writeFile(resolve(dir,'failure.json'),JSON.stringify({error:e.stack,errors,consoleMessages,receipt:await reviewPage?.evaluate(()=>window.dioramaReceipt?.()||null).catch(()=>null)},null,2));if(reviewPage)await reviewPage.screenshot({path:resolve(dir,'failure.png')}).catch(()=>{});throw e}finally{await browser.close()}
