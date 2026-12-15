import {test,expect} from '@playwright/test';
test('fits, rejects bad print, aligns, persists and advances',async({page})=>{
 const errors:string[]=[]; page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/moire-register/');
 await expect(page.locator('#edition')).toHaveText('01 / 06');
 await page.locator('#proof').click();
 await expect(page.locator('#status')).toContainText('ещё расходятся');
 await page.locator('#move-0-minus').click();
 await page.locator('#undo').click();
 await expect(page.locator('#moves')).toContainText('0');
 await page.locator('#move-0-minus').click();await page.locator('#move-0-minus').click();
 await page.locator('#proof').click();await expect(page.locator('#status')).toContainText('Оттиск принят');
 await page.reload();await page.locator('#next').click();await expect(page.locator('#edition')).toHaveText('02 / 06');
 await page.getByRole('button',{name:'Киноварь'}).click();await page.locator('#move-1-plus').click();
 await expect(page.locator('#moves')).toContainText('1');
 expect(errors).toEqual([]);
});
