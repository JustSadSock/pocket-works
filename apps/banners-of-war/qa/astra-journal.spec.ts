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

test('Astra fighters and published adaptive Alder tiles coexist through a real round',async({page})=>{
 if((page.viewportSize()?.width||0)<700)await page.setViewportSize({width:844,height:390});
 test.setTimeout(120000);
 await page.goto('/apps/banners-of-war/');
 await page.locator('#home-v6-native').getByRole('button',{name:'Быстрая битва',exact:true}).click();
 // The first actor frame is drawn only after the up-to-20s field preparation.
 await expect(page.locator('#battle')).toBeVisible();
 await expect(page.locator('#atlas-preflight')).toBeHidden({timeout:25000});
 const check=async()=>await page.locator('#map').evaluate(map=>{
  const surface=map as HTMLCanvasElement;
  const stats=JSON.parse(surface.dataset.terrainPilot||'null');
  return stats?.source==='approved'&&stats.bytes>0&&!stats.error&&Number(surface.dataset.astraActors)>0;
 });
 const map=page.locator('#map');
 await expect.poll(async()=>await map.evaluate(el=>Number((el as HTMLCanvasElement).dataset.astraActors||0)),{timeout:20000}).toBeGreaterThan(0);
 // The fit-to-map view deliberately draws the authored 1× image without HD tiles.
 // Zoom over the blue deployment flank, leaving real soldiers in the viewport.
 await map.evaluate(el=>{
  const r=el.getBoundingClientRect();
  for(let i=0;i<6;i++)el.dispatchEvent(new WheelEvent('wheel',{
   bubbles:true,cancelable:true,deltaY:-120,clientX:r.left+r.width*.36,clientY:r.top+r.height*.50
  }));
 });
 await expect.poll(check,{timeout:35000}).toBe(true);
 await page.locator('#confirm').press('Enter');
 await page.locator('#confirm').press('Enter');
 await page.locator('#confirm').press('Enter');
 await expect(page.locator('#skip')).toBeEnabled({timeout:30000});
 await expect.poll(check,{timeout:35000}).toBe(true);
 await page.locator('#skip').press('Enter');
 await expect.poll(async()=>(await readAstra(page))?.state.round).toBe(2);
 await expect.poll(check,{timeout:35000}).toBe(true);
});
