import {test,expect} from '@playwright/test';
import {atlasPosition,setAtlasDisclosure,showWholeAtlas} from './atlas-position';
for(const field of ['wide','field'])test('Enemy Minds: staff delegation, manual undo and observed decisions · '+field,async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/apps/banners-of-war/');
 await page.locator('#front').selectOption(field);await page.locator('#style').selectOption('maneuver');await page.locator('#difficulty').selectOption('grandmaster');await page.screenshot({path:info.outputPath('minds-setup.png')});
 await page.locator('#start').click();await page.locator('#confirm').click();await expect(page.locator('#minds')).toBeHidden();
 await showWholeAtlas(page);
 const canvas=page.locator('#map');const p=await atlasPosition(page,380,163);
 await canvas.click({position:p});await setAtlasDisclosure(page,'orders');await expect(page.locator('#staff')).toBeEnabled();await page.locator('#staff').click();await page.locator('#staffTask').selectOption('reserve');await page.screenshot({path:info.outputPath('minds-staff.png')});await page.locator('#staffApply').click();await canvas.click({position:await atlasPosition(page,380,163)});await expect(page.locator('#maphint')).toContainText('Штаб подготовил');await page.locator('#undo').click();await page.locator('#redo').click();
 await page.locator('#menu').click();await page.locator('#home').click();await page.locator('#mode').selectOption('observer');await page.locator('#start').click();await page.locator('#confirm').click();await page.locator('#confirm').click();await expect(page.locator('#playback')).toBeVisible({timeout:30000});await page.locator('#pause').click();await page.locator('#minds').click();await expect(page.locator('#mindDetail')).toContainText('Красный');await expect(page.locator('#mindDetail')).toContainText('Синий');await page.screenshot({path:info.outputPath('minds-decision.png')});await page.locator('#close').click();await page.locator('#skip').click();await expect(page.locator('#round')).toContainText('2');expect(errors).toEqual([]);
});
