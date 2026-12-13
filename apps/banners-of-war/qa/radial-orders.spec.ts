import {openSetupOptions,choosePrepOption,startPreparedBattle} from './open-setup-options';
import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {setAtlasDisclosure,showWholeAtlas} from './atlas-position';
const KEY='pocket-works:banners-of-war:battle:1';
const URL='/apps/banners-of-war/';

test('3A3 native planning, cancellation and WEGO',async({page,context,browserName},info)=>{
 test.setTimeout(180000);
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
 const send=async(type:string,p?:{x:number,y:number})=>{if(cdp){await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p.x,y:p.y,id:1}]:[]})}else if(type==='touchStart'){await page.mouse.move(p!.x,p!.y);await page.mouse.down({button:"right"})}else if(type==='touchMove'){await page.mouse.move(p!.x,p!.y)}else{await page.mouse.up({button:"right"})}};
 const start=async()=>{await page.goto(URL);await openSetupOptions(page,'map');await choosePrepOption(page,'visibility','open');await startPreparedBattle(page);await expect(page.locator('#phase')).toContainText('Развёртывание');await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');await showWholeAtlas(page);await page.waitForFunction(()=>!!(document.querySelector('#map') as any).paintedCamera)};
 const select=async(id:number)=>{await setAtlasDisclosure(page,'orders');if(await page.locator('#desk').getAttribute('data-page')==='commands')await page.locator('#atlas-parameters').click();await page.locator('#regiment-panel').click();await page.locator('[data-role-pick=none]').click();await page.locator(`#command-roster [data-unit="${id}"]`).check();await page.locator('#command-roster-apply').click();await setAtlasDisclosure(page,'orders',false);await page.waitForTimeout(100);await expect(page.locator('#unitname')).not.toContainText('Выберите');};
 const at=async(id:number)=>project((await get()).state.units.find((u:any)=>u.id===id));
 const empty=async(edge=false)=>{const candidate=await page.evaluate(({key,edge})=>{const s=JSON.parse(localStorage.getItem(key)!).state,m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect(),candidates:any[]=[];for(let y=30;y<c.H-20;y+=35)for(let x=30;x<c.W-20;x+=35){if(s.units.some((u:any)=>Math.hypot(x-u.x,y-u.y)<Math.max(22/c.k,110)))continue;const p={x:r.left+c.o.x+(c.portrait?c.H-y:x)*c.k,y:r.top+c.o.y+(c.portrait?x:y)*c.k};const d=Math.min(p.x,p.y,innerWidth-p.x,innerHeight-p.y);if((edge?d<85:d>=94)&&document.elementFromPoint(p.x,p.y)?.id==='map')candidates.push({p,d})}candidates.sort((a,b)=>edge?a.d-b.d:b.d-a.d);return candidates[0]?.p},{key:KEY,edge});expect(candidate).toBeTruthy();return candidate!};
 const boxes=()=>page.locator('#bow-radial .qualification-hit').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}}));
 const center=async(i:number)=>{const b=(await boxes())[i];return{x:b.x+b.w/2,y:b.y+b.h/2}};
 const open=async(id:number,p:{x:number,y:number},sign:string,label:string)=>{
  const from=await at(id);expect(await visiblePoint(from)).toBeTruthy();expect(await visiblePoint(p)).toBeTruthy();const before=await get(),cam=await camera();await send('touchStart',cdp?from:p);if(cdp)await send('touchMove',p);
  await expect(page.locator('#bow-radial')).toBeVisible();const group=page.locator('#bow-radial [data-choice="1"]');await expect(group.locator('use')).toHaveAttribute('href','#'+sign);await expect(group).not.toHaveClass(/\bsel\b/);
  const mark=await page.locator('#bow-radial [data-center]').evaluate(n=>({x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy'))}));expect(Math.hypot(mark.x-p.x,mark.y-p.y)).toBeLessThanOrEqual(1.5);expect(await camera()).toEqual(cam);expect(await get()).toEqual(before);
  const hit=await boxes();expect(hit).toHaveLength(3);for(let i=0;i<3;i++){const q=hit[i];expect(q.w).toBeGreaterThanOrEqual(43.999);expect(q.h).toBeGreaterThanOrEqual(43.999);expect(q.x).toBeGreaterThanOrEqual(0);expect(q.y).toBeGreaterThanOrEqual(0);expect(q.x+q.w).toBeLessThanOrEqual(mobile?844:1440);expect(q.y+q.h).toBeLessThanOrEqual(mobile?390:900);for(let j=0;j<i;j++)expect(Math.abs(q.x-hit[j].x)>=43.999||Math.abs(q.y-hit[j].y)>=43.999).toBeTruthy()}
  await page.screenshot({path:info.outputPath(label+'-neutral.png')});log.push({label,sign,mark,hit,camera:cam,gesture:touch?'CDP touch':'right mouse'});return {before,cam,group};
 };
 const cancel=async(p:{x:number,y:number},before:any)=>{await send('touchMove',p);await send('touchEnd');await expect(page.locator('#bow-radial')).toBeHidden();expect(await get()).toEqual(before)};
 await start();const st=(await get()).state,melee=st.units.find((u:any)=>u.side===0&&u.type==='sword'),bow=st.units.find((u:any)=>u.side===0&&u.type==='archer'),enemy=st.units.find((u:any)=>u.side===1&&u.type==='sword');expect(melee&&bow&&enemy).toBeTruthy();
 await select(melee.id);
 // Short drag uses the real native touch gesture / right mouse route without committing the round.
 const p=await empty(),a=await at(melee.id);await send('touchStart',a);await send('touchMove',p);await send('touchEnd');let saved=await get();expect(saved.orders[melee.id].kind).toBe('move');expect(saved.state.round).toBe(1);expect(saved.state.time).toBe(0);
 // Open at an edge with a pre-existing draft, then release at the neutral centre.
 const edge=await empty(true),m=await open(melee.id,edge,'review-move-banner','move-edge');await send('touchMove',await center(1));await expect(m.group).toHaveClass(/\bsel\b/);await page.screenshot({path:info.outputPath('move-edge-highlight.png')});await cancel(edge,m.before);
 // Real melee target, one native attack, one undo must restore the exact previous draft.
 const ep=await at(enemy.id),ma=await open(melee.id,ep,'attack-blade','melee');await send('touchMove',await center(1));await expect(ma.group).toHaveClass(/\bsel\b/);await page.screenshot({path:info.outputPath('melee-highlight.png')});await send('touchEnd');await expect(page.locator('#bow-radial')).toBeHidden();saved=await get();expect(saved.orders[melee.id].kind).toBe('attack');expect(saved.orders[melee.id].target).toBe(enemy.id);expect(saved.state).toEqual(ma.before.state);await setAtlasDisclosure(page,'orders');await page.locator('#undo').click();await setAtlasDisclosure(page,'orders',false);expect((await get()).orders).toEqual(ma.before.orders);
 // Real ranged target. Nonexistent intensity variants remain unavailable and cannot change the draft.
 await select(bow.id);const bp=await at(enemy.id),br=await open(bow.id,bp,'review-shoot-recurve','bow');await expect(page.locator('#bow-radial [data-choice="0"]')).toHaveAttribute('aria-disabled','true');await cancel(await center(0),br.before);
 const b2=await open(bow.id,bp,'review-shoot-recurve','bow-available');await send('touchMove',await center(1));await expect(b2.group).toHaveClass(/\bsel\b/);await page.screenshot({path:info.outputPath('bow-highlight.png')});await send('touchEnd');saved=await get();expect(saved.orders[bow.id].kind).toBe('shoot');expect(saved.orders[bow.id].target).toBe(enemy.id);expect(saved.state).toEqual(b2.before.state);
 // Native round is actually started via the existing two-step confirmation.
 await page.locator('#confirm').click();await page.locator('#confirm').click();await expect(page.locator('#playback')).toBeVisible({timeout:60000});await page.screenshot({path:info.outputPath('native-round.png')});await page.locator('#skip').click();await expect(page.locator('#round')).toContainText('2');expect((await get()).state.time).toBeGreaterThanOrEqual(30);
 // Separate fixture: take a genuine game save and exhaust one ranged unit's ammunition, then resume normally.
 await page.evaluate(key=>{const v=JSON.parse(localStorage.getItem(key)!);const u=v.state.units.find((u:any)=>u.side===0&&u.type==='archer');u.ammo=0;localStorage.setItem(key,JSON.stringify(v))},KEY);await page.reload();await page.locator('#home-v6-native').getByRole('button',{name:'Продолжить',exact:true}).click();await expect(page.locator('#phase')).toContainText('Планирование');await select(bow.id);const noammo=await open(bow.id,await at(enemy.id),'review-shoot-recurve','bow-unavailable');await expect(noammo.group).toHaveAttribute('aria-disabled','true');await cancel(await center(1),noammo.before);
 expect(errors).toEqual([]);await writeFile(info.outputPath('radial-receipt.json'),JSON.stringify({browser:browserName,viewport:page.viewportSize(),gesture:touch?'CDP touch':'right mouse',log,errors},null,2));
});
