import {chromium} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {saved,receipt,withPreview} from './browser-helpers.mjs';
const out=resolve(process.env.BOW_INTEGRATED_OUTPUT),assets=process.env.BOW_ART_OUTPUT;
await mkdir(out,{recursive:true});
const records=[];
await withPreview(assets,chromium,async({browser,url})=>{
try{for(let layout of ['desktop','portrait','landscape'])for(let style of layout==='desktop'?['field','ledger']:['field']){
 let viewport=layout==='desktop'?{width:1440,height:900}:layout==='portrait'?{width:390,height:844}:{width:844,height:390},context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:layout!=='desktop',isMobile:layout!=='desktop'}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try {
 const tap=async selector=>{let el=p.locator(selector);await el.scrollIntoViewIfNeeded();if(layout==='desktop')await el.click();else await el.tap()};
 await p.goto(url+'?view=schematic&commandStyle='+style);await p.waitForFunction(()=>window.integratedQA?.ready===true);await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption('dry-plain');await p.locator('#duration').selectOption('360');await p.locator('#objective').selectOption('time');
 await tap('summary:has-text("Армии сопоставимой стоимости")');await p.locator('#army-doctrine').selectOption('hybrid');await tap('#apply-doctrine');assert((await p.locator('#budget').innerText()).includes('1201'));await p.screenshot({path:out+'/'+layout+'-'+style+'-muster.png'});
 for(let side of [0,1]){await p.locator('#army-side').selectOption(String(side));await tap('#compact')}
 await tap('#start');await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='deploy');await p.screenshot({path:out+'/'+layout+'-'+style+'-deploy.png'});await tap('#confirm');await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='plan');
 await tap('#regiment-panel');await tap('[data-role-pick="foot"]');await p.screenshot({path:out+'/'+layout+'-'+style+'-group.png'});await tap('#command-roster-apply');await p.waitForFunction(()=>window.integratedQA.receipt()?.selected?.length===2);let r=await receipt(p),u=r.units.find(v=>r.selected.includes(v.id)),s=(await saved(p)).state;
 await tap('#fit');await p.waitForTimeout(150);r=await receipt(p);let target={x:u.x+80,y:u.y+20},cam=r.camera,q=cam.portrait?{x:cam.o.x+(900-target.y)*cam.k,y:cam.o.y+target.x*cam.k}:{x:cam.o.x+target.x*cam.k,y:cam.o.y+target.y*cam.k};
 await tap('#orders [data-kind="move"]');let box=await p.locator('#map').boundingBox();if(layout==='desktop')await p.locator('#map').click({position:q});else await p.touchscreen.tap(box.x+q.x,box.y+q.y);let planned=(await saved(p)).orders;assert.equal(Object.keys(planned).length,2);assert(Object.values(planned).every(o=>o.kind==='move'&&o.path.length));assert((await p.locator('#command-next').innerText()).includes('2'));await p.screenshot({path:out+'/'+layout+'-'+style+'-orders.png'});
 await tap('#undo');assert.deepEqual((await saved(p)).orders,{});await tap('#redo');assert.deepEqual((await saved(p)).orders,planned);await tap('#clear');await tap('#plus');await p.waitForTimeout(200);let zoom=(await receipt(p)).camera.k;await tap('#fit');await p.waitForTimeout(150);assert(zoom>(await receipt(p)).camera.k);
 await tap('#confirm');await tap('#confirm');await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.waitForFunction(()=>window.integratedQA.receipt()?.phase==='play');await p.screenshot({path:out+'/'+layout+'-'+style+'-playback.png'});await p.locator('#speed').selectOption('8');await p.waitForFunction(()=>{const r=window.integratedQA.receipt();return r&&r.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});await tap('#skip');await p.locator('#playback').waitFor({state:'hidden'});assert((await saved(p)).state.round===2);assert(await p.locator('#round-brief').isVisible());
 let sizes=await p.evaluate(()=>({viewport:[innerWidth,innerHeight],desk:document.querySelector('#desk').getBoundingClientRect().toJSON(),map:document.querySelector('#map').getBoundingClientRect().toJSON(),regiments:document.querySelector('#regiment-panel').getBoundingClientRect().toJSON(),horizontalOverflow:document.documentElement.scrollWidth>innerWidth}));assert(!sizes.horizontalOverflow);records.push({layout,style,planned,sizes,errors});assert.equal(errors.length,0);
 }catch(e){await p.screenshot({path:out+'/'+layout+'-'+style+'-failure.png'}).catch(()=>{});records.push({layout,style,error:e.stack,errors,receipt:await receipt(p).catch(()=>null)});throw e}finally{await context.close()}
 }}finally{await writeFile(out+'/command-experience.json',JSON.stringify(records,null,2));}
});
