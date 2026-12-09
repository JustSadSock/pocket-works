import {test,expect} from '@playwright/test';
import {openSetupOptions} from './open-setup-options';
import {showWholeAtlas} from './atlas-position';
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
 await page.goto('/apps/banners-of-war/');await openSetupOptions(page,'map');await page.locator('#visibility').selectOption('open');await page.locator('#start').click();await press('#confirm');
 await expect(page.locator('#phase')).toContainText('Планирование');await showWholeAtlas(page);
 await expect(page.locator('#regimentToggle')).toBeHidden();
 const units=()=>page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k)!).state,m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect();return s.units.map((u:any)=>({id:u.id,side:u.side,x:Math.round(r.x+c.o.x+(c.portrait?c.H-u.y:u.x)*c.k),y:Math.round(r.y+c.o.y+(c.portrait?u.x:u.y)*c.k)})).filter((p:any)=>document.elementFromPoint(p.x,p.y)?.id==='map');},KEY);
 const pick=async(side:number,skip?:number)=>{const u=(await units()).find((p:any)=>p.side===side&&p.id!==skip);expect(u).toBeTruthy();return u;};
 const aboard=async(u:any)=>{await page.mouse.click(u.x,u.y);await expect(page.locator('#regiment')).toBeVisible();};
 const hostile=await pick(1);await aboard(hostile);
 const a=await pick(0);await aboard(a);await expect(page.locator('#regNumber')).toHaveText('№'+(a.id%100+1));
 const b=await pick(0,a.id);await aboard(b);await expect(page.locator('#regNumber')).toHaveText('№'+(b.id%100+1));
 await expect(page.locator('#reg-form')).toBeVisible();
 const current=await page.locator('#reg-form').inputValue();
 const alternate=await page.locator('#reg-form option').evaluateAll((nodes,now)=>nodes.map(n=>(n as HTMLOptionElement).value).find(s=>s!==now),current);
 expect(alternate).toBeTruthy();
 await page.locator('#reg-form').selectOption(alternate!);
 const withForm=await get();expect(withForm.orders[b.id].form).toBe(alternate);
 await page.screenshot({path:info.outputPath('regiment-real.png')});
 await press('#regClose');await expect(page.locator('#regiment')).toBeHidden();
 expect((await get()).orders).toEqual(withForm.orders);
 if(!mobile&&browserName==='chromium'){
  const p=await pick(0);await aboard(p);const q=await pick(0,p.id);
  await page.keyboard.down('Shift');await page.mouse.click(q.x,q.y);await page.keyboard.up('Shift');
  await expect(page.locator('#regNumber')).toHaveText('');
  await expect(page.locator('#reg-form')).toBeHidden();
  const r=await pick(0);await aboard(r);await expect(page.locator('#regNumber')).toHaveText('№'+(r.id%100+1));
  await press('#regClose');
 }
 await press('#confirm');await press('#confirm');
 await expect(page.locator('#skip')).toBeEnabled({timeout:60000});await press('#skip');
 await expect(page.locator('#round')).toContainText('2');const saved=await get();const savedCam=await cam();
 const speed=await page.locator('#speed').boundingBox(),pause=await page.locator('#pause').boundingBox();expect(speed&&pause&&speed.x<pause.x).toBeTruthy();
 await page.locator('#speed').selectOption('4');
 await press('#pause');
 await expect(page.locator('#playback')).toHaveAttribute('data-view','past',{timeout:60000});
 await expect(page.locator('#skip')).toHaveAccessibleName('К концу');await expect(page.locator('#replay-end')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('replay-real.png')});
 await press('#skip');await expect(page.locator('#playback')).toHaveAttribute('data-view','live');
 expect(await get()).toEqual(saved);expect(await cam()).toEqual(savedCam);expect(errors).toEqual([]);
});
