import {readAstra} from './astra-save';
import {waitForField,openSetupOptions,choosePrepOption,startPreparedBattle as startPreparedAstraBattle,startPreparedClassicBattle as startPreparedBattle} from './open-setup-options';
import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {setAtlasDisclosure,showWholeAtlas} from './atlas-position';
const KEY='pocket-works:banners-of-war:battle:1';
const URL='/apps/banners-of-war/';
const hash=(v:unknown)=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
test('3A3 parity: native side buttons and radial gesture, identical save and completed round',async({page,context,browserName},info)=>{
 test.setTimeout(240000);
 const mobile=info.project.name!=='desktop-chromium';
 await page.setViewportSize(mobile?{width:844,height:390}:{width:1440,height:900});
 const touch=mobile&&browserName==='chromium';
 const cdp=touch?await context.newCDPSession(page):null;
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const log:any[]=[];
 const get=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),KEY);
 const camera=()=>page.evaluate(()=>{const c=(document.querySelector('#map') as any).paintedCamera;return {o:c.o,k:c.k,H:c.H,W:c.W,portrait:c.portrait,tactical:c.tactical,area:c.area}});
 const project=async(u:{x:number,y:number})=>page.evaluate(u=>{const m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect();return {x:r.left+c.o.x+(c.portrait?c.H-u.y:u.x)*c.k,y:r.top+c.o.y+(c.portrait?u.x:u.y)*c.k}},u);
 const visiblePoint=async(p:{x:number,y:number})=>page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='map',p);
 const send=async(type:string,p?:{x:number,y:number},radial=false)=>{const button=radial?'right':'left';if(cdp){await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p.x,y:p.y,id:1}]:[]})}else if(type==='touchStart'){await page.mouse.move(p!.x,p!.y);await page.mouse.down({button})}else if(type==='touchMove'){await page.mouse.move(p!.x,p!.y)}else{await page.mouse.up({button})}};
 const start=async()=>{await page.goto(URL);await openSetupOptions(page,'map');await choosePrepOption(page,'visibility','open');await startPreparedBattle(page);await expect(page.locator('#phase')).toContainText('Развёртывание');await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');await showWholeAtlas(page);await page.waitForFunction(()=>!!(document.querySelector('#map') as any).paintedCamera)};
 const select=async(id:number)=>{await setAtlasDisclosure(page,'orders');if(await page.locator('#desk').getAttribute('data-page')==='commands')await page.locator('#atlas-parameters').click();await page.locator('#regiment-panel').click();await page.locator('[data-role-pick=none]').click();await page.locator(`#command-roster [data-unit="${id}"]`).check();await page.locator('#command-roster-apply').click();await setAtlasDisclosure(page,'orders',false);await page.waitForTimeout(100);await expect(page.locator('#unitname')).not.toContainText('Выберите');};
 const at=async(id:number)=>project((await get()).state.units.find((u:any)=>u.id===id));
 const empty=async(edge=false)=>{const candidate=await page.evaluate(({key,edge})=>{const s=JSON.parse(localStorage.getItem(key)!).state,m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect(),candidates:any[]=[];for(let y=30;y<c.H-20;y+=35)for(let x=30;x<c.W-20;x+=35){if(s.units.some((u:any)=>Math.hypot(x-u.x,y-u.y)<Math.max(22/c.k,110)))continue;const p={x:r.left+c.o.x+(c.portrait?c.H-y:x)*c.k,y:r.top+c.o.y+(c.portrait?x:y)*c.k};const d=Math.min(p.x,p.y,innerWidth-p.x,innerHeight-p.y);if((edge?d<85:d>=94)&&document.elementFromPoint(p.x,p.y)?.id==='map')candidates.push({p,d})}candidates.sort((a,b)=>edge?a.d-b.d:b.d-a.d);return candidates[0]?.p},{key:KEY,edge});expect(candidate).toBeTruthy();return candidate!};
 const boxes=()=>page.locator('#bow-radial .qualification-hit').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}}));
 const center=async(i:number)=>{const b=(await boxes())[i];return{x:b.x+b.w/2,y:b.y+b.h/2}};
 const open=async(id:number,p:{x:number,y:number},sign:string,label:string)=>{
  const from=await at(id);expect(await visiblePoint(from)).toBeTruthy();expect(await visiblePoint(p)).toBeTruthy();const before=await get(),cam=await camera();await send('touchStart',cdp?from:p,true);if(cdp)await send('touchMove',p,true);
  await expect(page.locator('#bow-radial')).toBeVisible();const group=page.locator('#bow-radial [data-choice="1"]');await expect(group.locator('use')).toHaveAttribute('href','#'+sign);await expect(group).not.toHaveClass(/\bsel\b/);
  const mark=await page.locator('#bow-radial [data-center]').evaluate(n=>({x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy'))}));expect(Math.hypot(mark.x-p.x,mark.y-p.y)).toBeLessThanOrEqual(1.5);expect(await camera()).toEqual(cam);expect(await get()).toEqual(before);
  const hit=await boxes();expect(hit).toHaveLength(3);for(let i=0;i<3;i++){const q=hit[i];expect(q.w).toBeGreaterThanOrEqual(43.999);expect(q.h).toBeGreaterThanOrEqual(43.999);expect(q.x).toBeGreaterThanOrEqual(0);expect(q.y).toBeGreaterThanOrEqual(0);expect(q.x+q.w).toBeLessThanOrEqual(mobile?844:1440);expect(q.y+q.h).toBeLessThanOrEqual(mobile?390:900);for(let j=0;j<i;j++)expect(Math.abs(q.x-hit[j].x)>=43.999||Math.abs(q.y-hit[j].y)>=43.999).toBeTruthy()}
  await page.screenshot({path:info.outputPath(label+'-neutral.png')});log.push({label,sign,mark,hit,camera:cam,gesture:touch?'CDP touch':'right mouse'});return {before,cam,group};
 };
 const cancel=async(p:{x:number,y:number},before:any)=>{await send('touchMove',p,true);await send('touchEnd',undefined,true);await expect(page.locator('#bow-radial')).toBeHidden();expect(await get()).toEqual(before)};

 await start();
 const originalSave=await page.evaluate(key=>localStorage.getItem(key)!,KEY);
 const base=JSON.parse(originalSave),s=base.state;
 expect(s.custom.version).toBe(2);expect(s.custom.campaign).toBeUndefined();expect(s.time).toBe(0);
 const unit=(type:string)=>s.units.find((u:any)=>u.side===0&&u.type===type);
 const spear=unit('spear'),melee=unit('sword'),bow=unit('archer'),enemy=s.units.find((u:any)=>u.side===1&&u.type==='sword');
 expect(spear&&melee&&bow&&enemy).toBeTruthy();
 const cases=[{id:spear.id,kind:'move',sign:'review-move-banner'},{id:melee.id,kind:'attack',sign:'attack-blade'},{id:bow.id,kind:'shoot',sign:'review-shoot-recurve'}];
 const fixed=(p:{x:number,y:number})=>({x:Math.round(p.x),y:Math.round(p.y)});
 const restore=async()=>{await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:KEY,value:originalSave});await page.reload();await page.locator('#home-v6-native').getByRole('button',{name:'Продолжить',exact:true}).click();await expect(page.locator('#phase')).toContainText('Планирование');await showWholeAtlas(page);await page.waitForFunction(()=>!!(document.querySelector('#map') as any).paintedCamera);expect(await get()).toEqual(base)};
 const round=async(label:string)=>{await page.locator('#confirm').click();await page.locator('#confirm').click();await expect(page.locator('#playback')).toBeVisible({timeout:60000});await page.screenshot({path:info.outputPath(label+'-playback.png')});await page.locator('#skip').click();await expect(page.locator('#round')).toContainText('2');const done=await get();expect(done.state.time).toBeGreaterThanOrEqual(30);expect(done.state.round).toBe(2);expect(done.orders).toEqual({});return done};
 const oldOrders:any[]=[],points:any[]=[],cameras:any[]=[];
 await restore();
 for(const c of cases){
  await select(c.id);
  await setAtlasDisclosure(page,'orders');if(await page.locator('#desk').getAttribute('data-page')==='tools')await page.locator('#atlas-parameters').click();await page.locator('#orders [data-kind="'+c.kind+'"]').click();
  const p=fixed(c.kind==='move'?await empty():await at(enemy.id));expect(await visiblePoint(p)).toBeTruthy();
  points.push(p);cameras.push(await camera());
  await send('touchStart',p);await send('touchEnd');
  const v=await get();expect(v.state).toEqual(s);expect(v.orders[c.id].kind).toBe(c.kind);if(c.kind!=='move')expect(v.orders[c.id].target).toBe(enemy.id);
  oldOrders.push(v.orders);
 }
 const oldDraft=await get();expect(Object.keys(oldDraft.orders)).toHaveLength(3);
 const oldAfter=await round('side');
 await restore();
 for(let i=0;i<cases.length;i++){
  const c=cases[i];await select(c.id);expect(await camera()).toEqual(cameras[i]);
  const p=points[i],m=await open(c.id,p,c.sign,'parity-'+c.kind);await send('touchMove',await center(1),true);await expect(m.group).toHaveClass(/\bsel\b/);await send('touchEnd',undefined,true);await expect(page.locator('#bow-radial')).toBeHidden();
  const v=await get();expect(v.state).toEqual(s);expect(v.orders).toEqual(oldOrders[i]);
 }
 const newDraft=await get();expect(newDraft.orders).toEqual(oldDraft.orders);expect(newDraft.state).toEqual(oldDraft.state);
 const newAfter=await round('radial');
 expect(newAfter.state).toEqual(oldAfter.state);expect(newAfter.orders).toEqual(oldAfter.orders);expect(newAfter.historyGraph).toEqual(oldAfter.historyGraph);
 expect(errors).toEqual([]);
 await writeFile(info.outputPath('parity-receipt.json'),JSON.stringify({browser:browserName,viewport:page.viewportSize(),gesture:touch?'CDP touch':'right mouse',initialSaveSHA256:hash(originalSave),orders:cases.map((c,i)=>({kind:c.kind,id:c.id,side:oldDraft.orders[c.id],radial:newDraft.orders[c.id],equal:true})),sideDraftSHA256:hash(oldDraft.orders),radialDraftSHA256:hash(newDraft.orders),sideStateSHA256:hash(oldAfter.state),radialStateSHA256:hash(newAfter.state),sideHistorySHA256:hash(oldAfter.historyGraph),radialHistorySHA256:hash(newAfter.historyGraph),time:oldAfter.state.time,round:oldAfter.state.round,fullStateEqual:true,historyEqual:true,errors},null,2));
});
test('3A3 scope: local custom and authored battles only, actual mode launches',async({page,context,browserName},info)=>{
 test.setTimeout(240000);
 const mobile=info.project.name!=='desktop-chromium';
 await page.setViewportSize(mobile?{width:844,height:390}:{width:1440,height:900});
 const touch=mobile&&browserName==='chromium';
 const cdp=touch?await context.newCDPSession(page):null;
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const log:any[]=[];
 const get=()=>readAstra(page);
 const camera=()=>page.evaluate(()=>{const c=(document.querySelector('#map') as any).paintedCamera;return {o:c.o,k:c.k,H:c.H,W:c.W,portrait:c.portrait,tactical:c.tactical,area:c.area}});
 const project=async(u:{x:number,y:number})=>page.evaluate(u=>{const m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect();return {x:r.left+c.o.x+(c.portrait?c.H-u.y:u.x)*c.k,y:r.top+c.o.y+(c.portrait?u.x:u.y)*c.k}},u);
 const visiblePoint=async(p:{x:number,y:number})=>page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='map',p);
 const send=async(type:string,p?:{x:number,y:number},radial=false)=>{const button=radial?'right':'left';if(cdp){await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p.x,y:p.y,id:1}]:[]})}else if(type==='touchStart'){await page.mouse.move(p!.x,p!.y);await page.mouse.down({button})}else if(type==='touchMove'){await page.mouse.move(p!.x,p!.y)}else{await page.mouse.up({button})}};
 const start=async()=>{await page.goto(URL);await openSetupOptions(page,'map');await choosePrepOption(page,'visibility','open');await startPreparedAstraBattle(page);await expect(page.locator('#phase')).toContainText('Развёртывание');await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');await page.waitForFunction(()=>!!(document.querySelector('#map') as any).paintedCamera)};
 const select=async(id:number)=>{await setAtlasDisclosure(page,'orders');if(await page.locator('#desk').getAttribute('data-page')==='commands')await page.locator('#atlas-parameters').click();await page.locator('#regiment-panel').click();await page.locator('[data-role-pick=none]').click();await page.locator(`#command-roster [data-unit="${id}"]`).check();await page.locator('#command-roster-apply').click();await setAtlasDisclosure(page,'orders',false);await page.waitForTimeout(100);await expect(page.locator('#unitname')).not.toContainText('Выберите');};
 const at=async(id:number)=>project((await get()).state.units.find((u:any)=>u.id===id));
 const empty=async(edge=false)=>{const candidate=await page.evaluate(({s,edge})=>{const m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect(),candidates:any[]=[];for(let y=30;y<c.H-20;y+=35)for(let x=30;x<c.W-20;x+=35){if(s.units.some((u:any)=>Math.hypot(x-u.x,y-u.y)<Math.max(22/c.k,110)))continue;const p={x:r.left+c.o.x+(c.portrait?c.H-y:x)*c.k,y:r.top+c.o.y+(c.portrait?x:y)*c.k};const d=Math.min(p.x,p.y,innerWidth-p.x,innerHeight-p.y);if((edge?d<85:d>=94)&&document.elementFromPoint(p.x,p.y)?.id==='map')candidates.push({p,d})}candidates.sort((a,b)=>edge?a.d-b.d:b.d-a.d);return candidates[0]?.p},{s:(await get()).state,edge});expect(candidate).toBeTruthy();return candidate!};
 const boxes=()=>page.locator('#bow-radial .qualification-hit').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}}));
 const center=async(i:number)=>{const b=(await boxes())[i];return{x:b.x+b.w/2,y:b.y+b.h/2}};
 const open=async(id:number,p:{x:number,y:number},sign:string,label:string)=>{
  const from=await at(id);expect(await visiblePoint(from)).toBeTruthy();expect(await visiblePoint(p)).toBeTruthy();const before=await get(),cam=await camera();await send('touchStart',cdp?from:p,true);if(cdp)await send('touchMove',p,true);
  await expect(page.locator('#bow-radial')).toBeVisible();const group=page.locator('#bow-radial [data-choice="1"]');await expect(group.locator('use')).toHaveAttribute('href','#'+sign);await expect(group).not.toHaveClass(/\bsel\b/);
  const mark=await page.locator('#bow-radial [data-center]').evaluate(n=>({x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy'))}));expect(Math.hypot(mark.x-p.x,mark.y-p.y)).toBeLessThanOrEqual(1.5);expect(await camera()).toEqual(cam);expect(await get()).toEqual(before);
  const hit=await boxes();expect(hit).toHaveLength(3);for(let i=0;i<3;i++){const q=hit[i];expect(q.w).toBeGreaterThanOrEqual(43.999);expect(q.h).toBeGreaterThanOrEqual(43.999);expect(q.x).toBeGreaterThanOrEqual(0);expect(q.y).toBeGreaterThanOrEqual(0);expect(q.x+q.w).toBeLessThanOrEqual(mobile?844:1440);expect(q.y+q.h).toBeLessThanOrEqual(mobile?390:900);for(let j=0;j<i;j++)expect(Math.abs(q.x-hit[j].x)>=43.999||Math.abs(q.y-hit[j].y)>=43.999).toBeTruthy()}
  await page.screenshot({path:info.outputPath(label+'-neutral.png')});log.push({label,sign,mark,hit,camera:cam,gesture:touch?'CDP touch':'right mouse'});return {before,cam,group};
 };
 const cancel=async(p:{x:number,y:number},before:any)=>{await send('touchMove',p,true);await send('touchEnd',undefined,true);await expect(page.locator('#bow-radial')).toBeHidden();expect(await get()).toEqual(before)};

 const outcomes:any[]=[];
 const fresh=async()=>{await page.goto(URL);await expect(page.locator('#home-v6-native').getByRole('button',{name:'Быстрая битва',exact:true})).toBeEnabled();await openSetupOptions(page,'map');await choosePrepOption(page,'visibility','open')};
 const ready=async()=>{await expect(page.locator('#map')).toBeVisible();await page.waitForFunction(()=>!!(document.querySelector('#map') as any).paintedCamera);await page.waitForTimeout(100)};
 const ownVisible=async()=>{const s=(await get()).state;for(const u of s.units.filter((u:any)=>u.side===0&&!u.rout&&u.n>=1)){const p=await at(u.id);if(await visiblePoint(p))return u}throw Error('No own visible map unit')};
 const choose=async()=>{const u=await ownVisible();if(await page.locator('#regiment-panel').isVisible())await select(u.id);else {const p=await at(u.id);await send('touchStart',p);await send('touchEnd');await expect(page.locator('#unitname')).not.toContainText('Выберите');await page.waitForTimeout(100)}return u};
 const freshMenu=async()=>{await fresh();await page.locator('#setup-map-options').getByRole('button',{name:'Закрыть',exact:true}).click();await page.locator('#setup-preparation .setup-return').click();await expect(page.locator('#setup-preparation')).not.toHaveAttribute('open','');};
 const check=async(label:string,allowed:boolean,verify:(v:any)=>void)=>{
  await ready();verify(await get());const u=await choose();const before=await get(),from=await at(u.id),p=await empty();
  expect(await visiblePoint(from)).toBeTruthy();await send('touchStart',cdp?from:p,true);if(cdp)await send('touchMove',p,true);
  if(allowed){await expect(page.locator('#bow-radial')).toBeVisible();await cancel(p,before)}
  else{
   // A click now places a regiment during desktop deployment. Move far
   // enough to test the denied radial drag rather than activating placement.
   if(!cdp&&before.phase==='deploy')await send('touchMove',{x:p.x+16,y:p.y},true);
   await page.waitForTimeout(650);await expect(page.locator('#bow-radial')).toBeHidden();await send('touchEnd',undefined,true);expect(await get()).toEqual(before)
  }
  outcomes.push({label,allowed,observed:allowed?'opened and cancelled':'stayed closed',phase:before.phase,custom:!!before.state.custom,campaign:!!before.state.custom?.campaign,historical:!!before.state.historical,lab:!!before.state.lab,observer:before.observer});
 };
 const custom=(v:any)=>{expect(v.state.custom.version).toBe(2);expect(v.state.custom.campaign).toBeUndefined();expect(v.observer).toBe(false)};
 await fresh();await startPreparedAstraBattle(page);await expect(page.locator('#phase')).toContainText('Развёртывание');
 await check('custom deployment',false,v=>{custom(v);expect(v.phase).toBe('deploy')});
 await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');
 // Relaunch to restore the baseline camera after the denied deployment drag.
 await start();await check('custom planning',true,v=>{custom(v);expect(v.phase).toBe('plan')});
 for(const name of ['ford','ridge']){
  await freshMenu();await page.locator('#home-v6-native .home-v6-special > summary').click();await page.locator('#home-v6-native').getByRole('button',{name:name==='ford'?'Штурм переправы':'Штурм хребта',exact:true}).click();await page.locator('#'+name+'-assault-deploy').click();await waitForField(page,true);await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');
  await check(name+' authored planning',true,v=>{custom(v);expect(v.phase).toBe('plan');expect(v.state.custom.config.scenario).toBeTruthy()});
 }
 await fresh();await openSetupOptions(page,'command');await page.locator('#campaign').check();await startPreparedAstraBattle(page);await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');await check('campaign planning',false,v=>expect(v.state.custom.campaign).toBeTruthy());
 await freshMenu();await page.locator('#home-v6-native').getByRole('button',{name:'Исторические сражения',exact:true}).click();await page.locator('#chronicle-id').selectOption('hastings');await page.locator('#chronicle-launch').click();await waitForField(page,true);await expect(page.locator('#phase')).toContainText('Планирование');await check('chronicles planning',false,v=>expect(v.state.historical).toBeTruthy());
 await freshMenu();await page.locator('#home-v6-native').getByRole('button',{name:'Редактор',exact:true}).click();await page.locator('#lab-check').click();await expect(page.locator('#lab-status')).toContainText('физически допустим');await page.locator('#lab-launch').click();await waitForField(page,true);await expect(page.locator('#phase')).toContainText('Планирование');await check('laboratory planning',false,v=>expect(v.state.lab).toBeTruthy());
 await fresh();await openSetupOptions(page,'command');await choosePrepOption(page,'mode','observer');await startPreparedAstraBattle(page);await expect(page.locator('#phase')).toContainText('ИИ · ожидание');await check('observer planning',false,v=>{expect(v.observer).toBe(true);expect(v.phase).toBe('plan')});
 expect(errors).toEqual([]);await writeFile(info.outputPath('scope-receipt.json'),JSON.stringify({browser:browserName,viewport:page.viewportSize(),gesture:touch?'CDP touch':'right mouse',outcomes,errors},null,2));
});
