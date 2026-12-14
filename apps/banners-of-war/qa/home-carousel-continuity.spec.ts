import {readAstra} from './astra-save';
import {test,expect} from '@playwright/test';

test('native preparation supersedes the last carousel choice',async({page})=>{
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
 expect((await readAstra(page)).state.seed).toBe('atlas1-ajw485jrx');
});

test('all six native map previews use their own baked HD terrain',async({page})=>{
 const previews=page.locator('#home-v6-native'),canvas=previews.locator('canvas');
 const keys=['alder','marsh','meadow','gate','forest','river'];
 const paints=new Set<string>();
 const fetched=new Map<string, number>();
 page.on('response',response=>{
  const hit=new URL(response.url()).pathname.match(/\/assets\/home-v6\/([a-z]+)\.webp$/);
  if(hit)fetched.set(hit[1],response.status());
 });
 await page.goto('/apps/banners-of-war/');
 for(const [i,key] of keys.entries()){
  if(i)await previews.getByRole('button',{name:'Следующая карта',exact:true}).click();
  await expect(canvas).toHaveAttribute('data-field',key);
  expect(fetched.get(key)).toBe(200);
  const restored=await canvas.evaluate(async(_,k)=>{
   const img=new Image();img.src='./assets/home-v6/'+k+'.webp';await img.decode();
   return [img.naturalWidth,img.naturalHeight];
  },key);
  expect(restored).toEqual([2400,1800]);
  paints.add(await canvas.evaluate(el=>(el as HTMLCanvasElement).toDataURL()));
 }
 expect(paints.size).toBe(6);
 await previews.getByRole('button',{name:'Следующая карта',exact:true}).click();
 await expect(canvas).toHaveAttribute('data-field','alder');
 const original=await canvas.getAttribute('data-camera');
 await canvas.focus();await canvas.press('=');
 await expect(canvas).not.toHaveAttribute('data-camera',original!);
 await canvas.press('Home');await expect(canvas).toHaveAttribute('data-camera',original!);
});
