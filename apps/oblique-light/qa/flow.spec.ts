import {test,expect} from '@playwright/test';
test('turn, solve, reload, select and reset',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/oblique-light/');
 await expect(page.locator('#folio')).toHaveText('ПЛАСТИНА 01 / 06');
 await expect(page.locator('#next')).toBeHidden();
 await page.locator('#mirror-0').click();
 await expect(page.locator('#state')).toHaveText('Приёмник зажжён.');
 await page.reload();
 await page.locator('#next').click();
 await expect(page.locator('#folio')).toHaveText('ПЛАСТИНА 02 / 06');
 await page.getByRole('button',{name:/Пластина 6:/}).click();
 await expect(page.locator('#state')).toContainText('0/4');
 await page.locator('#reset').click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
 expect(errors).toEqual([]);
});
