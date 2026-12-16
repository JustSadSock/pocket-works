import {test,expect} from '@playwright/test';
import {openSetupOptions,choosePrepOption,startPreparedBattle} from './open-setup-options';
import {readAstra} from './astra-save';
test('Unified atlas: full field, coherent zoom and physical round',async({page},info)=>{
 test.setTimeout(210000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  localStorage.setItem('pocket-works:banners-of-war:terrain-quality:1','standard');
  const send=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(m:any,...args:any[]){
   if(m?.before?.astraEngineProfile)this.addEventListener('message',({data})=>{(window as any).__atlasReply={profile:data.profile?.terrainPhysicsSummary,error:data.error}},{once:true});
   return (send as any).apply(this,[m,...args]);
  };
 });
 await page.goto('/apps/banners-of-war/');
 await page.locator('#home-v6-native').getByRole('button',{name:'Настройки',exact:true}).click();
 const select=page.locator('#terrain-quality-choice');
 await expect(select).toHaveValue('auto');
 expect(await select.locator('option').allTextContents()).toEqual(['Авто','Низкая','Средняя','Высокая','Ультра','Максимальная']);
 await select.selectOption('high');await page.locator('#close').click();
 await openSetupOptions(page,'map');await choosePrepOption(page,'map-preset','forest');await startPreparedBattle(page);
 const map=page.locator('#map'),status=()=>map.evaluate(c=>JSON.parse((c as HTMLElement).dataset.layeredTerrain||'{}'));
 await expect.poll(async()=>{const s=await status();return s.active&&s.baseTotal>0&&s.baseReady===s.baseTotal},{timeout:45000}).toBe(true);
 expect((await readAstra(page)).state.astraEngineProfile).toBe('astra-vii-atlas-v1');
 await info.attach('full',{body:await page.screenshot(),contentType:'image/png'});
 await page.evaluate(()=>{for(let i=0;i<9;i++)document.getElementById('plus')!.click()});
 await expect.poll(async()=>{const s=await status();return s.displayLevel>2&&s.displayLevel===s.level&&s.ready===s.total},{timeout:65000}).toBe(true);
 const detail=await status();console.log('ATLAS DETAIL',JSON.stringify(detail));expect(detail.errors).toBe(0);
 await info.attach('detail',{body:await page.screenshot(),contentType:'image/png'});
 await page.evaluate(()=>{for(let i=0;i<3;i++)document.getElementById('confirm')!.click()});
 await expect(page.locator('#skip')).toBeEnabled({timeout:90000});
 const reply=await page.evaluate(()=>(window as any).__atlasReply);
 expect(reply.error).toBeUndefined();expect(reply.profile.mode).toBe('individualPassage');expect(reply.profile.objects).toBeGreaterThan(0);
 await page.locator('#skip').press('Enter');await expect(page.locator('#round')).toContainText('2');
 expect(errors).toEqual([]);
});
for(const name of ['history','editor'])test('Field coverage '+name,async({page},info)=>{
 test.setTimeout(90000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/banners-of-war/');
 await page.locator('#home-v6-native').getByRole('button',{name:name==='history'?'Исторические сражения':'Редактор',exact:true}).click();
 if(name==='history'){await page.locator('#chronicle-id').selectOption('agincourt');await page.locator('#chronicle-launch').click()}
 else await page.locator('#lab-launch').click();
 await expect.poll(async()=>page.locator('#map').evaluate(c=>{const s=JSON.parse((c as HTMLElement).dataset.layeredTerrain||'{}');return s.active&&s.covered===s.total&&s.errors===0}),{timeout:60000}).toBe(true);
 expect((await readAstra(page)).state.astraEngineProfile).toBe('astra-vii-atlas-v1');
 await info.attach(name,{body:await page.screenshot(),contentType:'image/png'});expect(errors).toEqual([]);
});
