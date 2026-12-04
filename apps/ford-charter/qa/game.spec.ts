import {test,expect} from '@playwright/test';
const URL='/apps/ford-charter/';
const order=(selector:string,id:number)=>selector+' [data-id="'+id+'"]';

test('shipment, blocked ford, permanent repair and offline reload',async({page,context,browserName})=>{
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(URL);
 await expect(page.locator('#primary-action')).toBeEnabled();
 await expect(page.locator('#trace path')).not.toHaveCount(0);
 await page.locator('#primary-action').click();
 await expect(page.locator('#last-event')).toContainText('товар доставлен');
 await page.locator('#end-week').click();
 await expect(page.locator('#edge-6')).toHaveAttribute('data-closed','true');
 await page.locator(order('#routes',0)).click();
 await expect(page.locator('#action')).toContainText('Сейчас закрыто');
 await page.locator('#primary-action').click();
 await expect(page.locator('#edge-6')).toHaveAttribute('data-closed','false');
 await expect(page.locator('#edge-6')).toHaveAttribute('data-repaired','true');
 await page.reload();
 await expect(page.locator('#edge-6')).toHaveAttribute('data-repaired','true');
 await page.evaluate(async()=>{
   await navigator.serviceWorker.ready;
   if(!navigator.serviceWorker.controller)
    await new Promise<void>(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(),{once:true}));
 });
 if(browserName==='chromium'){
  await context.setOffline(true);
  await page.reload();
 }
 await expect(page.locator('#week')).toContainText('2 / 8');
 await expect(page.locator('#edge-6')).toHaveAttribute('data-repaired','true');
 expect(errors).toEqual([]);
});
test('book numbers, accessible rules, full losing season and replay',async({page})=>{
 await page.goto(URL);
 await page.getByRole('button',{name:'Правила'}).click();
 await expect(page.getByRole('dialog',{name:'Как сохранить хартию'})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.locator('#help')).toBeHidden();
 await page.locator('#book-button').click();
 await page.locator('#seed-input').fill('5000000000');
 await page.getByRole('button',{name:'Открыть',exact:true}).click();
 await expect(page.locator('#seed-error')).toContainText('4294967295');
 await page.locator('#seed-input').fill('1729');
 await page.getByRole('button',{name:'Открыть',exact:true}).click();
 await expect(page.locator('#series')).toContainText('1729');
 for(let i=0;i<8;i++) await page.locator('#end-week').click();
 await expect(page.locator('#result-title')).toHaveText('Хартию не продлили');
 await page.getByRole('button',{name:'Переиграть эту'}).click();
 await expect(page.locator('#series')).toContainText('1729');
 await expect(page.locator('#week')).toContainText('1 / 8');
});


test('first book can be won by opening the ford and committing 15 orders',async({page})=>{
 await page.goto(URL);
 await page.locator(order('#routes',0)).click();
 await page.locator('#primary-action').click();
 for(const ids of [[0],[1,3],[7,4],[9,11],[14,10],[15,16],[18,19],[21,22]]){
  for(const id of ids){
   await page.locator(order('#jobs',id)).click();
   await page.locator('#primary-action').click();
  }
  await page.locator('#end-week').click();
 }
 await expect(page.locator('#result-title')).toHaveText('Печать остаётся у тебя');
 await expect(page.locator('.result-score')).toHaveText('125 очк.');
});
