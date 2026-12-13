import {test,expect} from '@playwright/test';

test('native preparation supersedes the last carousel choice',async({page})=>{
 const s='pocket-works:banners-of-war:battle:1';
 const h=page.locator('#home-v6-native'), prep=page.locator('#setup-preparation');
 const btn=(name:string)=>h.getByRole('button',{name,exact:true});
 const preset=page.locator('#map-preset');
 const choose=async(title:string,res:string)=>{
  await prep.getByRole('button',{name:/^Готовая карта:/}).click();
  await page.getByRole('option',{name:title,exact:true}).click();
  await expect(preset).toHaveValue(res);
 };
 const returnHome=async()=>prep.getByRole('link',{name:'Главное меню',exact:true}).click();
 await page.goto('/apps/banners-of-war/');
 await btn('Следующая карта').click();
 await expect(h.locator('canvas')).toHaveAttribute('data-field','marsh');
 await btn('Настроить битву').click();
 await expect(preset).toHaveValue('marsh');
 await choose('Клеверные поля','meadow');
 await returnHome();
 await expect(h.locator('#menu-v6-field')).toHaveText('Клеверные поля');
 await expect(h.locator('canvas')).toHaveAttribute('data-field','meadow');
 await btn('Настроить битву').click();
 await expect(preset).toHaveValue('meadow');
 await returnHome();
 await btn('Быстрая битва').click();
 await expect(page.locator('#phase')).toHaveText('Развёртывание');
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).state.seed,s)).toBe('atlas1-ajw485jrx');
});
