import {test,expect} from '@playwright/test';
import {readAstra,writeAstra} from './astra-save';
import {waitForField} from './open-setup-options';

test('Episode replay returns to the same verdict without changing the journal',async({page},info)=>{
 test.setTimeout(230000);
 const multi=info.project.name.includes('chromium');
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/banners-of-war/');
 await page.locator('#home-v6-native [data-page="Быстрая битва"]').click();
 await waitForField(page);
 await page.locator('#confirm').click();
 await expect.poll(async()=> (await readAstra(page))?.phase).toBe('plan');
 const save=await readAstra(page);
 const u=save.state.units.find((v:any)=>v.id===2);
 u.order={kind:'move',path:[{x:u.x+8,y:u.y},{x:u.x+18,y:u.y}],a:0};
 save.state.objective.seconds=multi?60:30;
 await writeAstra(page,save);
 await page.reload();
 await page.locator('#home-v6-native').getByRole('button',{name:/^Продолжить/}).click();
 await waitForField(page);
 await page.locator('#confirm').click();
 await page.locator('#confirm').click();
 await expect(page.locator('#skip')).toBeEnabled({timeout:75000});
 await page.locator('#skip').click();
 if(multi){
  await expect.poll(async()=> (await readAstra(page))?.state.round).toBe(2);
  const next=await readAstra(page);
  const unit=next.state.units.find((v:any)=>v.id===2);
  next.orders[unit.id]={kind:'move',path:[{x:unit.x+14,y:unit.y}],a:0};
  await writeAstra(page,next);
  await page.reload();
  await page.locator('#home-v6-native').getByRole('button',{name:/^Продолжить/}).click();
  await waitForField(page);
  await page.locator('#confirm').click();
  await page.locator('#confirm').click();
  await expect(page.locator('#skip')).toBeEnabled({timeout:75000});
  await page.locator('#skip').click();
 }
 const card=page.locator('.battle-episode');
 await expect(card).toContainText('Ключевой эпизод',{timeout:15000});
 const final=await readAstra(page);
 expect(final.state.result).toBeTruthy();
 await expect(card).toContainText('Маршрут завершён');
 const pick=card.locator('select');
 if(multi){
  await pick.selectOption('1');
  await expect(card).toContainText('Новый приказ');
 }else await expect(pick).toHaveCount(0);
 for(const [width,height] of [[1200,700],[390,844],[844,390]]){
  await page.setViewportSize({width,height});
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('review-'+width+'.png')});
  expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
 }
 const watch=card.getByRole('button',{name:'Смотреть эпизод'});
 if(multi)await pick.selectOption('0');
 await watch.click();
 await expect(page.locator('#maphint')).toContainText('после повтора',{timeout:75000});
 await page.screenshot({path:info.outputPath('replay.png')});
 await page.locator('#skip').click();
 await expect(watch).toBeVisible();
 if(multi)await expect(pick).toHaveValue('0');
 expect(await readAstra(page)).toEqual(final);
 expect(errors).toEqual([]);
});
