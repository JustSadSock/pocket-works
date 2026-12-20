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
