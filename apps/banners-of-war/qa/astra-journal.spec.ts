import {test} from '@playwright/test';
import {qualifyJournal} from './astra-journal.cjs';

test('Astra preserves 14 complete historical rounds and named branches on quota denial',async({page,baseURL})=>{
 test.setTimeout(120000);
 await qualifyJournal(page,(baseURL||'http://127.0.0.1:4173')+'/apps/banners-of-war/');
});

import {expect} from '@playwright/test';
import {readAstra} from './astra-save';
import {openSetupOptions,startPreparedBattle} from './open-setup-options';
test('Astra defaults through campaign, direct operations and editor entry',async({page})=>{
 test.setTimeout(100000);
 const base='/apps/banners-of-war/';
 const home=(name:string)=>page.locator('#home-v6-native').getByRole('button',{name,exact:true});
 const expectCurrent=async(predicate:(save:any)=>boolean)=>{
  await expect.poll(async()=>{const save=await readAstra(page);return !!save?.state?.astra&&predicate(save)}).toBe(true);
 };
 await page.goto(base);
 await openSetupOptions(page,'command');
 await page.locator('#campaign').check();
 await startPreparedBattle(page);
 await expectCurrent(save=>save.state.custom?.campaign?.stage===1);
 for(const [id,title] of [['ford','Штурм переправы'],['ridge','Штурм хребта']]){
  await page.reload();
  await page.locator('#home-v6-native .home-v6-special > summary').click();
  await home(title).click();
  await page.locator('#'+id+'-assault-deploy').click();
  await expectCurrent(save=>save.state.custom?.config?.scenario===(id==='ridge'?'the-ridge-assault':'ford-assault'));
 }
 await page.reload();
 await home('Редактор').click();
 await page.locator('#lab-launch').click();
 await expectCurrent(save=>!!save.state.lab);
});
