import assert from 'node:assert/strict';
import {startPreview} from '../integrated-agincourt/server.mjs';
export const key='pocket-works:banners-of-war:battle:1';
export const saved=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
export const receipt=p=>p.evaluate(()=>window.integratedQA.receipt());
export async function waitReceipt(p,art){await p.waitForFunction(art=>{const r=window.integratedQA?.receipt();return r&&r.art===art},art,{timeout:120000});return receipt(p)}
export async function switchView(p,art){
 await p.waitForFunction(()=>['Схема','Диорама'].includes(document.querySelector('#integrated-view').textContent));
 let active=(await p.locator('#integrated-view').getAttribute('aria-pressed'))==='true';
 if(active!==art)await p.locator('#integrated-view').click();
 return waitReceipt(p,art);
}
export async function tactical(p,on){let r=await receipt(p);if(!!r.camera.tactical!==on){await p.locator('#integrated-camera').click();await p.waitForFunction(on=>!!window.integratedQA.receipt()?.camera?.tactical===on,on,{timeout:120000});r=await waitReceipt(p,true)}assert(r.roundTripMax<.01);return r}
export async function clearSelection(p){if(await p.locator('#clear').isEnabled())await p.locator('#clear').click();await p.waitForFunction(()=>!window.integratedQA.receipt()?.selected?.length);await p.waitForTimeout(80)}
export async function clickUnit(p,u){
 u=(await receipt(p)).units.find(v=>v.id===u.id);if(!u||u.rout||u.escaped)return false;
 let box=await p.locator('#map').boundingBox(),{x,y}=u.projected;
 if(x<12||y<12||x>box.width-12||y>box.height-12)return false;
 let clear=await p.evaluate(({x,y})=>{let el=document.getElementById('map'),b=el.getBoundingClientRect();return document.elementFromPoint(b.left+x,b.top+y)===el},{x,y});if(!clear)return false;
 await p.locator('#map').click({position:{x,y}});try{await p.waitForFunction(id=>{let r=window.integratedQA.receipt();return r?.selected?.includes(id)&&r?.commandable?.includes(id)&&r?.phase==='plan'},u.id,{timeout:1600});return true}catch{return false}
}
export async function command(p,reference,{side=1,configuration=null}={}){
 // Native selection/command controls only. No QA state setter, localStorage injection or AI observer.
 await p.locator('#fit').click();await p.waitForTimeout(150);
 const r=await receipt(p),own=r.units.filter(u=>u.side===0&&u.type!=='guard'&&u.n>=1&&!u.rout&&!u.escaped),enemy=r.units.filter(u=>u.side===1);
 const instructions=reference||own.filter(u=>u.type==='sword'||u.type==='archer'||u.type==='crossbow'||u.type==='knight').slice(0,5).map(u=>({id:u.id,kind:configuration&&!enemy.length?'brace':u.type==='archer'||u.type==='crossbow'?'shoot':side===0?'brace':'attack',target:enemy.slice().sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y)||a.id-b.id)[0]?.id}));
 let executed=[],diagnostics=[];
 for(const ins of instructions){
  const u=own.find(u=>u.id===ins.id),v=enemy.find(v=>v.id===ins.target);
  if(!u||(['shoot','attack'].includes(ins.kind)&&!v))continue;
  await clearSelection(p);
  if(!await clickUnit(p,u))continue;
  const control=p.locator('#orders [data-kind="'+ins.kind+'"]');if(!await control.isVisible()||!await control.isEnabled()){diagnostics.push({unit:u.id,kind:ins.kind,receipt:await receipt(p),unitstats:await p.locator('#unitstats').innerText()});throw Error('Commandable unit has hidden/disabled native command '+JSON.stringify(diagnostics.at(-1)))}await control.click();
  if(ins.kind!=='brace'){
    await p.waitForTimeout(80);const box=await p.locator('#map').boundingBox(),target=(await receipt(p)).units.find(q=>q.id===v.id);if(!target){await clearSelection(p);continue}const pos=target.projected;
    if(pos.x<12||pos.y<12||pos.x>box.width-12||pos.y>box.height-12){await p.locator('#clear').click();continue}
    const clear=await p.evaluate(({x,y})=>{let el=document.getElementById('map'),b=el.getBoundingClientRect();return document.elementFromPoint(b.left+x,b.top+y)===el},pos);
    if(!clear){await p.locator('#clear').click();continue}
    await p.locator('#map').click({position:pos});
  }
  const state=await saved(p),order=state.orders[u.id];if(order?.kind===ins.kind&&(ins.kind==='brace'||order.target===ins.target))executed.push(ins);
 }
 if(!executed.length&&!reference){
  for(let u of own){await clearSelection(p);if(!await clickUnit(p,u))continue;await p.locator('#orders [data-kind="brace"]').click();if((await saved(p)).orders[u.id]?.kind==='brace'){executed.push({id:u.id,kind:'brace'});break}}
 }
 if(!executed.length&&own.length)throw Error('No native player order committed; eligible '+JSON.stringify(own.map(u=>u.id)));
 if(reference)assert.deepEqual(executed,reference,'Native commands diverged');
 return {executed,orders:(await saved(p)).orders,diagnostics,uncommandable:r.units.filter(u=>u.side===0&&u.rout).map(u=>u.id)};
}
export async function withPreview(assets,engine,task){
 const {server,url}=await startPreview(assets);
 let browser;
 try {
  browser=await engine.launch();
  const smoke=await browser.newContext();
  try {
   const p=await smoke.newPage();
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const response=await p.goto(url+'?view=schematic');
   assert(response?.ok(),'Loopback preview HTTP failure');
   await p.waitForFunction(()=>window.integratedQA?.ready===true);
   await p.locator('#setup').waitFor({state:'visible'});
   assert.equal(errors.length,0,'Preview startup errors');
  } finally {await smoke.close()}
  return await task({browser,url});
 } finally {
  try {await browser?.close()} finally {await new Promise((ok,fail)=>server.close(e=>e?fail(e):ok()))}
 }
}
