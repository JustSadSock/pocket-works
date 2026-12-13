import {test,expect} from '@playwright/test';
import {openSetupOptions,choosePrepOption,startPreparedBattle} from './open-setup-options';
import {showWholeAtlas,chooseAtlasOption} from './atlas-position';
const KEY='pocket-works:banners-of-war:battle:1';
test('battle HUD: exclusive selection, explicit Shift, editable formation, one-step replay end',async({page,browserName},info)=>{
 test.setTimeout(180000);
 const mobile=info.project.name.includes('mobile');
 await page.setViewportSize(mobile?{width:844,height:390}:{width:1440,height:900});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const get=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),KEY);
 const press=async(sel:string)=>{
  const button=page.locator(sel);
  if(!mobile){await button.click();return;}
  await expect(button).toBeVisible();await expect(button).toBeEnabled();
  const box=await button.boundingBox();expect(box).toBeTruthy();
  const x=box!.x+box!.width/2,y=box!.y+box!.height/2;
  expect(await page.evaluate(({sel,x,y})=>!!document.elementFromPoint(x,y)?.closest(sel),{sel,x,y})).toBe(true);
  await page.touchscreen.tap(x,y);
 };
 const cam=()=>page.locator('#map').evaluate((m:any)=>{const c=m.paintedCamera;return {o:c.o,k:c.k}});
 await page.goto('/apps/banners-of-war/');await openSetupOptions(page,'map');await choosePrepOption(page,'visibility','open');await startPreparedBattle(page);await press('#confirm');
 await expect(page.locator('#phase')).toContainText('Планирование');await showWholeAtlas(page);
 await expect(page.locator('#regimentToggle')).toBeHidden();
 const units=()=>page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k)!).state,m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect();return s.units.map((u:any)=>({id:u.id,side:u.side,x:Math.round(r.x+c.o.x+(c.portrait?c.H-u.y:u.x)*c.k),y:Math.round(r.y+c.o.y+(c.portrait?u.x:u.y)*c.k)})).filter((p:any)=>document.elementFromPoint(p.x,p.y)?.id==='map');},KEY);
 const pick=async(side:number,skip?:number)=>{const u=(await units()).find((p:any)=>p.side===side&&p.id!==skip);expect(u).toBeTruthy();return u;};
 const aboard=async(u:any)=>{await page.mouse.click(u.x,u.y);await expect(page.locator('#regiment')).toBeVisible();};
 const hostile=await pick(1);await aboard(hostile);
 await expect(page.locator('#regFormationName')).toHaveText(/\S/);
 await expect(page.locator('#reg-form-toggle')).toBeDisabled();
 await expect(page.locator('#reg-form-options')).toBeHidden();
 const a=await pick(0);await aboard(a);await expect(page.locator('#regNumber')).toHaveText('№'+(a.id%100+1));
 const b=await pick(0,a.id);await aboard(b);await expect(page.locator('#regNumber')).toHaveText('№'+(b.id%100+1));
 const toggle=page.locator('#reg-form-toggle'), menu=page.locator('#reg-form-options');
 await expect(toggle).toBeEnabled();await expect(menu).toBeHidden();
 await page.screenshot({path:info.outputPath('regiment-closed.png')});
 await press('#reg-form-toggle');await expect(menu).toBeVisible();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 const dims=await menu.boundingBox(),dock=await page.locator('#dock').boundingBox();expect(dims&&dock&&dims.x>=0&&dims.y+dims.height<=dock.y).toBeTruthy();
 if(!mobile){
  await page.keyboard.press('Escape');await expect(menu).toBeHidden();await expect(toggle).toBeFocused();
  await toggle.press('Enter');await expect(menu).toBeVisible();
  await page.keyboard.press('ArrowDown');expect(await menu.evaluate(e=>e.contains(document.activeElement))).toBe(true);
 }
 const alternate=menu.locator('button[aria-pressed="false"]').first();
 const alternative=await alternate.getAttribute('data-form');
 expect(alternative).toBeTruthy();
 await alternate.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('formation-expanded.png')});
 await press('#reg-form-options button[data-form="'+alternative+'"]');
 await expect(menu).toBeHidden();await expect(toggle).toHaveAttribute('aria-expanded','false');
 const withForm=await get();expect(withForm.orders[b.id].form).toBe(alternative);
 await press('#reg-form-toggle');
 await expect(menu.locator('button[data-form="'+alternative+'"]')).toHaveAttribute('aria-pressed','true');
 await press('#regClose');await expect(page.locator('#regiment')).toBeHidden();
 expect((await get()).orders).toEqual(withForm.orders);
 if(!mobile&&browserName==='chromium'){
  const p=await pick(0);await aboard(p);const q=await pick(0,p.id);
  await page.keyboard.down('Shift');await page.mouse.click(q.x,q.y);await page.keyboard.up('Shift');
  await expect(page.locator('#regNumber')).toHaveText('');
  await expect(toggle).toBeDisabled();await expect(menu).toBeHidden();
  const r=await pick(0);await aboard(r);await expect(page.locator('#regNumber')).toHaveText('№'+(r.id%100+1));
  await press('#regClose');
 }
 await press('#confirm');await press('#confirm');
 await expect(page.locator('#skip')).toBeEnabled({timeout:60000});await press('#skip');
 await expect(page.locator('#round')).toContainText('2');const saved=await get();const savedCam=await cam();
 const speedTrigger=page.locator('#speed + .fa-control > .fa-trigger');
 const speed=await speedTrigger.boundingBox(),pause=await page.locator('#pause').boundingBox();expect(speed&&pause&&speed.x<pause.x).toBeTruthy();
 expect(speed?.height).toBeGreaterThanOrEqual(44);
 await chooseAtlasOption(page,'speed','4');
 await expect(speedTrigger).toHaveAccessibleName('Скорость повтора: 4×');
 const speedArt=decodeURIComponent(await speedTrigger.evaluate(el=>getComputedStyle(el,'::before').backgroundImage));
 expect(speedArt).toContain('viewBox="0 0 110 42"');
 expect(speedArt).toContain('<linearGradient');
 expect(speedArt).toContain('#a38452'); // engraved inner line on the compact action plate
 await press('#pause');
 await expect(page.locator('#playback')).toHaveAttribute('data-view','past',{timeout:60000});
 await expect(page.locator('#skip')).toHaveAccessibleName('К концу');await expect(page.locator('#replay-end')).toHaveCount(0);
 await expect(menu).toBeHidden();await expect(toggle).toBeDisabled();
 const keys=await page.evaluate(()=>Object.fromEntries(['undo','redo','pause','skip','confirm'].map(id=>{
  const el=document.getElementById(id)!;
  const face=getComputedStyle(el,'::before');
  return [id,{image:face.backgroundImage,filter:face.filter}];
 })));
 for(const id of ['undo','redo','pause','skip']){
  expect(decodeURIComponent(keys[id].image)).toContain('viewBox="0 0 52 44"');
  expect(keys[id].filter).toBe('none');
 }
 expect(decodeURIComponent(keys.confirm.image)).toContain('viewBox="0 0 110 42"');
 expect(keys.confirm.filter).not.toContain('brightness');
 await page.screenshot({path:info.outputPath('replay-real.png')});
 await press('#skip');await expect(page.locator('#playback')).toHaveAttribute('data-view','live');
 expect(await get()).toEqual(saved);expect(await cam()).toEqual(savedCam);expect(errors).toEqual([]);
});
