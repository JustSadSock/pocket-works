import {test,expect} from '@playwright/test';
test('make, persist, anneal and sell a real piece',async({page},testInfo)=>{
 test.setTimeout(70000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/the-art-of-glassmaking/');await expect(page.locator('#gather')).toBeVisible();await expect.poll(async()=>page.locator('#room-preview').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>100)).toBe(true);const colorCount=await page.locator('#room').evaluate((canvas:HTMLCanvasElement)=>{const ctx=canvas.getContext('2d')!;const colors=new Set<string>();for(let y=1;y<5;y++)for(let x=1;x<5;x++){const p=ctx.getImageData(Math.floor(canvas.width*x/5),Math.floor(canvas.height*y/5),1,1).data;colors.add(Array.from(p).join(','))}return colors.size});expect(colorCount).toBeGreaterThan(5);await page.locator('#gather').click();
 const state=()=>page.evaluate(()=> (window as any).__AI_TEST_STATE__);
 await expect.poll(async()=> (await state())?.material?.mass||0).toBeGreaterThan(0);
 const before=(await state()).material;await testInfo.attach('01-gather',{body:await page.screenshot(),contentType:'image/png'});
 await page.locator('#act').focus();await page.keyboard.down('Space');await page.waitForTimeout(2400);await page.keyboard.up('Space');
 await expect.poll(async()=> (await state()).material.cavity).toBeGreaterThan(.10);
 const blown=(await state()).material;await testInfo.attach('02-blown',{body:await page.screenshot(),contentType:'image/png'});expect(blown.mass).toBeCloseTo(before.mass,8);expect(blown.wall).toBeLessThan(before.wall);
 await page.locator('#open').click();await expect.poll(async()=> (await state()).material.mouth).toBe(true);
 await page.reload();await expect.poll(async()=> (await state())?.material?.mouth).toBe(true);
 await page.locator('#anneal').click();await expect(page.locator('#finish')).toBeEnabled({timeout:45000});await testInfo.attach('03-cooled',{body:await page.screenshot(),contentType:'image/png'});await page.locator('#finish').click();
 await expect(page.getByRole('heading',{name:'Осмотр готовой работы'})).toBeVisible();
 await testInfo.attach('04-report',{body:await page.screenshot(),contentType:'image/png'});const money=(await state()).money;await page.getByRole('button',{name:'Продать',exact:true}).click();
 await expect.poll(async()=> (await state()).money).toBeGreaterThan(money);await expect(page.locator('#gather')).toBeVisible();
 expect(errors).toEqual([]);
});
