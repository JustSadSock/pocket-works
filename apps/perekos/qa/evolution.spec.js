import {openHistory} from './history/fixture.js';
import {test,expect} from '@playwright/test';
test('Historical engine / new rupture grants real mutation, keeps rune slots and shows upgraded spell on court',async({page})=>{
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.locator('#mode-rupture').click();await page.locator('#primary-action').click();
 await page.evaluate(()=>{const s=window.__perekosTest.state;s.remaining=540+1/120;window.__perekosTest.step();window.__perekosTest.step()});
 await expect(page.locator('#draft')).toBeVisible();
 await page.locator('#evo-path-mutate').click();
 await expect(page.locator('.evo-offer')).toHaveCount(3);
 await page.locator('.evo-offer-beam').click();
 await expect(page.locator('#build')).toBeVisible();
 await expect(page.locator('#evo-readout')).toContainText('Разящий луч');
 expect(await page.evaluate(()=>window.__perekosTest.state.actors[0].evolution)).toEqual({form:'beam',level:1});
 await page.locator('#bench-fight').click();
 await expect(page.locator('#hud')).toBeVisible();
 await page.evaluate(()=>{const s=window.__perekosTest.state;s.actors[0].cast=0;for(let i=0;i<4;i++)window.__perekosTest.step()});
 expect(await page.evaluate(()=>window.__perekosTest.state.beams.some(b=>b.style==='evo-beam'))).toBe(true);
});
test('Historical engine / fusion tab tells player exact live prerequisites and fuses an assembled chain',async({page})=>{
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.locator('#mode-rupture').click();await page.locator('#primary-action').click();
 await page.evaluate(()=>{const s=window.__perekosTest.state;s.remaining=540+1/120;window.__perekosTest.step();window.__perekosTest.step()});
 await expect(page.locator('#draft')).toBeVisible();
 await page.locator('#evo-path-fuse').click();
 await expect(page.locator('.evo-empty')).toContainText('цепочку');
 await page.evaluate(()=>{window.__perekosTest.state.actors[0].runes=['on_cast','ball','as_storm']});
 await page.locator('#evo-path-add').click();await page.locator('#evo-path-fuse').click();
 await expect(page.locator('.evo-offer-storm_lattice')).toBeVisible();
 await page.locator('.evo-offer-storm_lattice').click();
 await expect(page.locator('#build')).toBeVisible();
 await expect(page.locator('#evo-readout')).toContainText('Грозовая решётка');
 expect(await page.evaluate(()=>window.__perekosTest.state.actors[0].fusions)).toContain('storm_lattice');
});
test('Historical engine / classic duel keeps its original single-route rune draft',async({page})=>{
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.locator('#mode-duel').click();await page.locator('#primary-action').click();
 await page.evaluate(()=>{const s=window.__perekosTest.state;s.remaining=1/120;window.__perekosTest.step()});
 await expect(page.locator('#draft')).toBeVisible();await expect(page.locator('#draft-path')).toBeHidden();
});

test('Historical engine / grimoire retains the evolved form and can replay it offline',async({page})=>{
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.locator('#mode-rupture').click();await page.locator('#primary-action').click();
 await page.evaluate(()=>{const s=window.__perekosTest.state;s.remaining=540+1/120;window.__perekosTest.step();window.__perekosTest.step()});
 await expect(page.locator('#draft')).toBeVisible();
 await page.locator('#evo-path-mutate').click();await page.locator('.evo-offer-beam').click();
 await expect(page.locator('#build')).toBeVisible();
 await page.locator('#bench-save').click();
 await page.locator('#bench-fight').click();await expect(page.locator('#hud')).toBeVisible();
 await page.locator('#pause-btn').click();await page.locator('#quit').click();await page.locator('#quit-yes').click();
 await page.locator('#open-grimoire').click();await expect(page.locator('#books')).toBeVisible();
 await expect(page.locator('#book-list')).toContainText('Разящий луч');
 await page.locator('#book-list .book-row button').first().click();
 await expect(page.locator('#hud')).toBeVisible();
 expect(await page.evaluate(()=>window.__perekosTest.state.actors[0].evolution)).toEqual({form:'beam',level:1});
});

test('Historical engine / forge is perpetual, edits physical runes and permits another combat trial',async({page})=>{
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.locator('#open-forge').click();
 await expect(page.locator('#build')).toBeVisible();
 await expect(page.locator('#forge-lab')).toBeVisible();
 expect(await page.evaluate(()=>window.__perekosTest.state.gameMode)).toBe('forge');
 await page.locator('#forge-runes button').filter({hasText:'При выстреле'}).click();
 await page.locator('#forge-runes button').filter({hasText:'Выпустить шар'}).click();
 await page.locator('#forge-runes button').filter({hasText:'Дать разряд'}).click();
 await expect(page.locator('#forge-status')).toContainText('5/9');
 await page.locator('#forge-fusions button').filter({hasText:'Грозовая решётка'}).click();
 await page.locator('#forge-mutations button').filter({hasText:'Искровой рой'}).click();
 await expect(page.locator('#evo-readout')).toContainText('Искровой рой');
 await page.locator('#bench-fight').click();
 await expect(page.locator('#forge-edit')).toBeVisible();
 await expect(page.locator('#clock')).toContainText('∞');
 await page.evaluate(()=>{for(let i=0;i<70;i++)window.__perekosTest.step()});
 expect(await page.evaluate(()=>window.__perekosTest.state.phase)).toBe('fight');
 await page.locator('#forge-edit').click();
 await expect(page.locator('#build')).toBeVisible();
 await expect(page.locator('#forge-status')).toContainText('5/9');
 await page.locator('#forge-reset').click();
 await expect(page.locator('#forge-reset-confirm')).toBeVisible();
 await page.locator('#forge-reset-no').click();
 await expect(page.locator('#forge-status')).toContainText('5/9');
 await page.locator('#forge-reset').click();
 await page.locator('#forge-reset-yes').click();
 await expect(page.locator('#forge-status')).toContainText('2/9');
});
test('Historical engine / player can pick archetype and the selected class reaches the real combat state',async({page})=>{
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.locator('#choose-mage').click();
 await page.locator('#archetype-options button').filter({hasText:'Формирователь'}).click();
 await page.locator('#mage-confirm').click();
 await expect(page.locator('#chosen-archetype-name')).toHaveText('Формирователь');
 await page.locator('#mode-rupture').click();await page.locator('#primary-action').click();
 expect(await page.evaluate(()=>window.__perekosTest.state.actors[0].archetype)).toBe('shaper');
});

test('Historical engine / class ability button fires an actual attack or creates a wall with cooldown',async({page})=>{
 for(const [archetype,effect] of [['striker','shot'],['shaper','wall'],['distorter','phase']]){
  await openHistory(page,'',{waitUntil:'domcontentloaded'});
  await page.locator('#choose-mage').click();
  await page.locator('#archetype-options button').filter({hasText:({striker:'Стрелок',shaper:'Формирователь',distorter:'Искажатель'})[archetype]}).click();
  await page.locator('#mage-confirm').click();
  await page.locator('#mode-duel').click();await page.locator('#primary-action').click();
  if(await page.locator('#special-btn').isVisible())await page.locator('#special-btn').click();
  else await page.keyboard.press('r'); // Desktop uses R; touch devices use the on-screen key.
  await expect.poll(()=>page.evaluate(()=>window.__perekosTest.state.actors[0].specialCd),{timeout:4000}).toBeGreaterThan(0);
  const result=await page.evaluate(()=>{
   const s=window.__perekosTest.state;
   return {shots:s.shots.filter(q=>q.owner===0).map(q=>({bounces:q.bounces,phase:q.phase})),walls:s.barriers.filter(b=>b.owner===0).map(b=>({aperture:b.aperture}))};
  });
  if(effect==='shot')expect(result.shots.some(q=>q.bounces===2)).toBe(true);
  if(effect==='wall')expect(result.walls.some(b=>b.aperture===true)).toBe(true);
  if(effect==='phase')expect(result.shots.some(q=>q.phase===1)).toBe(true);
 }
});
