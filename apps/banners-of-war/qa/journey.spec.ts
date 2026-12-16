import {readAstra} from './astra-save';
import {openSetupOptions,choosePrepOption,startPreparedBattle} from './open-setup-options';
import {test,expect} from '@playwright/test';
import {atlasPosition,atlasPoint,setAtlasDisclosure,showWholeAtlas,openAtlasAction} from './atlas-position';
for(const field of ['wide','field'])test('muster, deploy, issue orders, WEGO, replay and reload · '+field,async({page})=>{
 test.setTimeout(180000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/banners-of-war/');await expect(page.locator('#home-v6-native').getByRole('button',{name:'Быстрая битва',exact:true})).toBeEnabled();await openSetupOptions(page,'map');await choosePrepOption(page,'front',field);
 await startPreparedBattle(page);await expect(page.locator('#phase')).toContainText('Развёртывание');
 await page.screenshot({path:test.info().outputPath('deployment.png')});
 await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');
 await showWholeAtlas(page);
 const c=page.locator('#map'),b=await c.boundingBox();if(!b)throw new Error('Map unavailable');
 const position=(wx:number,wy:number)=>atlasPosition(page,wx,wy);
 await c.click({position:await position(380,163)});await expect(page.locator('#unitname')).toContainText('Копейщики');
 await setAtlasDisclosure(page,'orders');
 await page.locator('[data-kind=move]').click();
 // One deliberate zoom if the current CSS pixel lattice cannot resolve a 5m
 // destination with margin. No random retry; the actual native route is checked.
 let point=await atlasPoint(page,490,163);
 if(point.predictedError>=4.5||Math.SQRT1_2/point.camera.k>=4.5){await setAtlasDisclosure(page,'tools');await page.locator('#plus').click();await setAtlasDisclosure(page,'tools',false);point=await atlasPoint(page,490,163)}
 expect(point.predictedError).toBeLessThan(5);
 await page.evaluate(()=>{const canvas=document.querySelector<HTMLCanvasElement&{paintedCamera:unknown}>('#map')!;const data:unknown[]=[];Object.defineProperty(window,'__journeyInput',{value:data,configurable:true});for(const type of ['pointerdown','pointerup'])canvas.addEventListener(type,e=>{const p=e as PointerEvent,r=canvas.getBoundingClientRect();data.push({event:type,trusted:p.isTrusted,pointerType:p.pointerType,client:{x:p.clientX,y:p.clientY},rect:{left:r.left,top:r.top},camera:canvas.paintedCamera})},{capture:true,once:true})});
 await page.mouse.click(point.client.x,point.client.y);
 await expect(page.locator('#maphint')).toContainText('Приказ записан');
 const target=(await readAstra(page)).orders[0]?.path?.at(-1);expect(target).toBeTruthy();
 const input=await page.evaluate(()=>(window as unknown as {__journeyInput:Array<{event:string;trusted:boolean;client:{x:number;y:number};rect:{left:number;top:number};camera:{o:{x:number;y:number};k:number;portrait:boolean;H:number}}>}).__journeyInput);
 const down=input.find(e=>e.event==='pointerdown')!,up=input.find(e=>e.event==='pointerup')!;expect(down?.trusted&&up?.trusted).toBe(true);
 const a=down.camera,lx=up.client.x-up.rect.left,ly=up.client.y-up.rect.top,actual=a.portrait?{x:(ly-a.o.y)/a.k,y:a.H-(lx-a.o.x)/a.k}:{x:(lx-a.o.x)/a.k,y:(ly-a.o.y)/a.k};
 const error=Math.hypot(target.x-490,target.y-163),inputError=Math.hypot(actual.x-target.x,actual.y-target.y);
 await test.info().attach('native-route-projection',{body:JSON.stringify({requested:{x:490,y:163},point,input,actual,target,error,inputError},null,2),contentType:'application/json'});
 expect(inputError).toBeLessThan(.01);expect(error).toBeLessThan(5);
 await openAtlasAction(page,'program');await page.locator('#condition').selectOption('time');await page.locator('#threshold').fill('12');await page.locator('#addStage').click();await page.locator('[data-kind=brace]').click();await expect(page.locator('#program')).toContainText('1');
 await openAtlasAction(page,'program');await page.locator('[data-edit-stage="0"]').click();await page.locator('#threshold').fill('15');await page.locator('#addStage').click();await page.locator('[data-kind=hold]').click();
 await page.locator('#undo').click();await page.locator('#redo').click();await openAtlasAction(page,'program');await expect(page.locator('#dialogbody')).toContainText('15');await page.locator('#close').click();
 await page.locator('#sheet').click();await expect(page.locator('#planning')).toBeHidden();await page.locator('#sheet').click();await expect(page.locator('#planning')).toBeVisible();
 await page.screenshot({path:test.info().outputPath('orders.png')});
 await page.locator('#confirm').click();await page.locator('#confirm').click();
 await expect(page.locator('#playback')).toBeVisible();await expect(page.locator('#pause')).toBeEnabled({timeout:60000});await page.locator('#pause').click();
 await expect(page.locator('#pause')).toHaveText('Пуск');await expect(page.locator('#skip')).toBeEnabled({timeout:60000});await page.locator('#skip').click();
 await expect(page.locator('#round')).toContainText('2');await openAtlasAction(page,'replay');
 await expect(page.locator('#phase')).toContainText('Просмотр повтора');await expect(page.locator('#skip')).toBeEnabled({timeout:60000});await page.locator('#skip').click();
 await page.reload();await expect(page.locator('#home-v6-native').getByRole('button',{name:'Продолжить · Astra',exact:true})).toBeVisible();await page.locator('#home-v6-native').getByRole('button',{name:'Продолжить · Astra',exact:true}).click();await expect(page.locator('#round')).toContainText('2');await expect(page.locator('#continue-plan')).toBeVisible();await page.locator('#continue-plan').click();await expect(page.locator('#playback')).toBeVisible();await expect(page.locator('#skip')).toBeEnabled({timeout:60000});await page.locator('#skip').click();await expect(page.locator('#round')).toContainText('3');
 expect(errors).toEqual([]);
});
