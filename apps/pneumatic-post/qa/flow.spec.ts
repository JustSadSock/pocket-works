import {test,expect} from '@playwright/test';
test('route, dispatch, recover and advance',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/pneumatic-post/');
 await expect(page.locator('#shift')).toHaveText('Партия 01');
 await page.locator('#send').click();
 await expect(page.locator('#result')).toContainText('Не все капсулы');
 await page.locator('#gate-0').click();
 await expect(page.locator('#gate-0')).toHaveAttribute('aria-pressed','true');
 await page.locator('#send').click();
 await expect(page.locator('#next')).toBeVisible();
 await page.reload();
 await page.locator('#next').click();
 await expect(page.locator('#shift')).toHaveText('Партия 02');
 expect(errors).toEqual([]);
});
