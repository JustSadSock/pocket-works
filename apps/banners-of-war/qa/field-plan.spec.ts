import {openAtlasAction} from './atlas-position';
import {test,expect} from '@playwright/test';
import {openSetupOptions,choosePrepOption,startPreparedBattle,waitForField} from './open-setup-options';
import {readAstra} from './astra-save';

test('New field commander keeps its orders and memory across a saved turn',async({page},info)=>{
 test.setTimeout(180000);
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/banners-of-war/');
 await openSetupOptions(page,'map');
 await choosePrepOption(page,'map-preset','forest');
 await startPreparedBattle(page);
 const play=async(n:number)=>{
  await page.evaluate(n=>{for(let i=0;i<n;i++)document.getElementById('confirm')!.click()},n);
  await expect(page.locator('#skip')).toBeEnabled({timeout:75000});
  await info.attach('orders-'+n,{body:await page.screenshot(),contentType:'image/png'});
  await page.locator('#skip').press('Enter');
 };
 await play(3);
 await expect(page.locator('#round')).toContainText('2');
 await expect.poll(async()=>(await readAstra(page))?.state?.round).toBe(2);
 const state=(await readAstra(page)).state;
 expect(state.aiTactics).toBe('field-v1');
 expect(state.marchAssist).toBe(1);
 const command=state.aiIntent[1];
 expect(command.field).toBeTruthy();
 expect(command.roles[command.reserve]).toBe('reserve');
 await page.reload();
 await page.locator('#home-v6-native').getByRole('button',{name:/^Продолжить/}).press('Enter');
 await waitForField(page);
 expect((await readAstra(page)).state.aiIntent[1]).toEqual(command);
 await play(2);
 await expect.poll(async()=>(await readAstra(page))?.state?.round).toBe(3);
 const next=(await readAstra(page)).state.aiIntent[1];
 expect(next.round).toBe(2);expect(next.field).toBeTruthy();
 expect(errors).toEqual([]);
});

test('Mobile field orders in fog on a random territory map',async({page},info)=>{
 test.setTimeout(180000);
 await page.setViewportSize({width:844,height:390});
 await page.goto('/apps/banners-of-war/');
 await openSetupOptions(page,'map');
 await choosePrepOption(page,'visibility','fog');
 await choosePrepOption(page,'objective','territory');
 await page.locator('#prep-landscape-toggle').click();
 await page.locator('#map-random').click();
 await expect(page.locator('#seed')).toHaveValue(/^atlas1-/);
 const seed=await page.locator('#seed').inputValue();
 info.annotations.push({type:'map',description:seed});
 await openSetupOptions(page,'command');
 await choosePrepOption(page,'mode','observer');
 await expect(page.locator('#seed')).toHaveValue(seed);
 await expect(page.locator('#visibility')).toHaveValue('fog');
 await expect(page.locator('#objective')).toHaveValue('territory');
 await startPreparedBattle(page);
 await page.locator('#confirm').click();
 await page.locator('#confirm').click();
 await expect(page.locator('#pause')).toBeEnabled({timeout:75000});
 await page.locator('#pause').click();
 await openAtlasAction(page,'minds');
 const orders=page.locator('#mindDetail [data-regiment-orders]');
 await expect(orders).toHaveCount(2);
 await orders.first().locator('summary').click();
 await expect(orders.first()).toContainText('Участок');
 for(const [width,height] of [[844,390],[390,844]]){
  await page.setViewportSize({width,height});
  await orders.first().scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('territory-'+width+'.png')});
  expect(await page.locator('#mindDetail').evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
 }
 await page.locator('#close').click();
});
