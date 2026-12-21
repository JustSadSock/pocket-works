import {openSetupOptions,choosePrepOption,startPreparedBattle} from './open-setup-options';
import {test,expect} from '@playwright/test';
import {atlasPosition,showWholeAtlas,openAtlasAction} from './atlas-position';
for(const field of ['wide','field'])test('Enemy Minds: staff delegation, manual undo and observed decisions · '+field,async({page},info)=>{
 test.setTimeout(180000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/apps/banners-of-war/');
 await openSetupOptions(page,'map');await choosePrepOption(page,'front',field);await openSetupOptions(page,'command');await choosePrepOption(page,'style','maneuver');await choosePrepOption(page,'difficulty','grandmaster');await page.screenshot({path:info.outputPath('minds-setup.png')});
 await startPreparedBattle(page);await page.locator('#confirm').click();await expect(page.locator('#minds')).toBeHidden();
 await showWholeAtlas(page);
 const canvas=page.locator('#map');const p=await atlasPosition(page,380,163);
 await canvas.click({position:p});await expect(page.locator('#staff')).toBeEnabled();await openAtlasAction(page,'staff');await page.locator('#staffTask').selectOption('reserve');await page.screenshot({path:info.outputPath('minds-staff.png')});await page.locator('#staffApply').click();
 // Assign a distinct field point clear of the selected regiment's phone card.
 await canvas.click({position:await atlasPosition(page,380,370)});await expect(page.locator('#maphint')).toContainText('Штаб подготовил');await page.locator('#undo').click();await page.locator('#redo').click();
 await openAtlasAction(page,'menu');await page.locator('#home').click();await expect(page.locator('#home-v6-native')).toBeVisible();await openSetupOptions(page,'command');await choosePrepOption(page,'mode','observer');await startPreparedBattle(page);await page.locator('#confirm').click();await page.locator('#confirm').click();await expect(page.locator('#playback')).toBeVisible({timeout:30000});await expect(page.locator('#pause')).toBeEnabled({timeout:60000});await page.locator('#pause').click();await openAtlasAction(page,'minds');await expect(page.locator('#mindDetail')).toContainText('Красный');await expect(page.locator('#mindDetail')).toContainText('Синий');
 const taskList=page.locator('#mindDetail [data-regiment-orders]').first();
 await taskList.locator('summary').click();
 await expect(taskList.locator('tbody tr').first()).toBeVisible();
 await expect(taskList).toContainText('Задача');
 await expect(taskList).not.toContainText('maintain front');
 await taskList.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath('minds-decision.png')});await page.locator('#close').click();await page.locator('#skip').click();await expect(page.locator('#round')).toContainText('2');expect(errors).toEqual([]);
});
