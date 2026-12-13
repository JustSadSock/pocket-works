import {test, expect} from '@playwright/test';

test('Launch, skim, ring, rise and resume in landscape', async ({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/apps/tsuru/');
  await expect(page.locator('#start')).toBeVisible();
  await page.locator('#start').click();
  await expect(page.locator('#pause')).toBeVisible();
  await page.mouse.move(105,195);
  await page.mouse.down();
  await page.waitForFunction(()=>document.getElementById('count')?.textContent==='1 / 5',undefined,{timeout:16000});
  await page.mouse.up();
  await expect(page.locator('#count')).toHaveText('2 / 5',{timeout:8000});
  await page.locator('#pause').click();
  await page.setViewportSize({width:844,height:390});
  await page.locator('#settings').click();
  await page.locator('#detail').selectOption('low');
  await page.locator('#primary').click();
  await page.locator('#primary').click();
  await page.locator('#pause').click();
  await page.locator('#menu').click();
  await page.reload();
  await page.locator('#tune').click();
  await expect(page.locator('#detail')).toHaveValue('low');
  await expect(page.locator('#exit')).toHaveAttribute('href','../../');
  expect(errors).toEqual([]);
});
