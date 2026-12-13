import {openSetupOptions,choosePrepOption,startPreparedBattle} from './open-setup-options';
import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {showWholeAtlas} from './atlas-position';
const KEY='pocket-works:banners-of-war:battle:1';
const chapters=['first','orders','regiments','terrain','morale','layers'];

test('Field book: original two states, six chapters, native modal isolation and focus',async({page,context,browserName},info)=>{
 test.setTimeout(180000);
 const desktop=info.project.name==='desktop-chromium';
 await page.setViewportSize(desktop?{width:1440,height:900}:{width:844,height:390});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const get=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!),KEY);
 const frames=()=>page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 const camera=()=>page.evaluate(()=>{const c=(document.querySelector('#map') as any).paintedCamera;return {o:c.o,k:c.k,H:c.H,W:c.W,portrait:c.portrait,tactical:c.tactical,area:c.area}});
 const opener=page.locator('#field-book-open'),book=page.locator('#field-book'),article=page.locator('#field-book-page');
 const title=page.locator('#field-book-title'),close=page.locator('#field-book-close'),menu=page.locator('#atlas-battle-menu'),drawer=page.locator('#atlas-orders'),desk=page.locator('#desk');
 const nav=(id:string)=>book.locator(`.book-nav [data-book-page="${id}"]`);
 const hit=async(b:typeof opener)=>{await b.scrollIntoViewIfNeeded();const r=await b.boundingBox();expect(r).toBeTruthy();expect(r!.width).toBeGreaterThanOrEqual(44);expect(r!.height).toBeGreaterThanOrEqual(44);expect(await b.evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})).toBeTruthy();return r};
 const keyOpenOrders=async()=>{await page.locator('#confirm').focus();for(let i=0;i<12&&await page.evaluate(()=>document.activeElement?.id)!=='atlas-orders';i++)await page.keyboard.press('Shift+Tab');await expect(drawer).toBeFocused();await page.keyboard.press('Enter');await expect(desk).toBeVisible();};
 const closeOrders=async()=>{await page.keyboard.press('Escape');await expect(desk).toBeHidden();await expect(drawer).toHaveAttribute('aria-expanded','false')};
 await page.goto('/apps/banners-of-war/');
 await openSetupOptions(page,'map');await choosePrepOption(page,'visibility','open');await startPreparedBattle(page);await page.locator('#confirm').click();await expect(page.locator('#phase')).toContainText('Планирование');
 await showWholeAtlas(page);await frames();
 const u=(await get()).state.units.find((v:any)=>v.side===0&&v.type==='crossbow');expect(u).toBeTruthy();
 await keyOpenOrders();if(await desk.getAttribute('data-page')==='commands')await page.locator('#atlas-parameters').click();await page.locator('#regiment-panel').click();await page.locator('[data-role-pick=none]').click();await page.locator(`#command-roster [data-unit="${u.id}"]`).check();await page.locator('#command-roster-apply').click();await page.locator('#regiment-panel').focus();await closeOrders();
 await expect(page.locator('#regiment')).toBeVisible();await expect(page.locator('#regNumber')).toHaveText('№'+(u.id%100+1));
 const selected=await page.locator('#regName').innerText();
 // Use the existing keyboard-only order list to prepare a real draft before opening the handbook.
 await keyOpenOrders();const move=page.locator('#orders button[data-kind=move]');await expect(move).toBeEnabled();await move.focus();await page.keyboard.press('Enter');await expect(desk).toBeHidden();
 await frames();
 const point=await page.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key)!).state,m=document.querySelector<HTMLCanvasElement>('#map')!,c=(m as any).paintedCamera,r=m.getBoundingClientRect();for(let y=40;y<c.H-40;y+=30)for(let x=40;x<c.W-40;x+=30){if(s.units.some((v:any)=>Math.hypot(x-v.x,y-v.y)<Math.max(22/c.k,110)))continue;const p={x:r.left+c.o.x+(c.portrait?c.H-y:x)*c.k,y:r.top+c.o.y+(c.portrait?x:y)*c.k};if(document.elementFromPoint(p.x,p.y)===m)return p}return null},KEY);expect(point).toBeTruthy();await page.mouse.click(point!.x,point!.y);await expect.poll(async()=>(await get()).orders[u.id]?.kind).toBe('move');await frames();
 const before=await get(),cam=await camera();const bounds=await hit(opener);
 const menuBounds=await menu.boundingBox();expect(menuBounds).toBeTruthy();expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(menuBounds!.x+.01);
 await menu.focus();await page.keyboard.press('Shift+Tab');await expect(opener).toBeFocused();await page.keyboard.press('Enter');await expect(book).toBeVisible();await expect(article).toHaveAttribute('data-chapter','contents');await expect(title).toBeFocused();
 expect(await book.evaluate(n=>n.matches(':modal'))).toBeTruthy();
 const geometry=await book.evaluate(n=>{const r=n.getBoundingClientRect(),p=n.querySelector('.book-paper')!.getBoundingClientRect();return {frame:{x:r.x,y:r.y,w:r.width,h:r.height},paper:{x:p.x-r.x,y:p.y-r.y,w:p.width,h:p.height}}});
 expect(geometry.frame.w).toBeCloseTo(646,0);expect(geometry.frame.h).toBeCloseTo(346,0);expect(geometry.paper.x).toBeCloseTo(172,0);expect(geometry.paper.y).toBeCloseTo(46,0);expect(geometry.paper.w).toBeCloseTo(457,0);expect(geometry.paper.h).toBeCloseTo(279,0);
 const lastTile=article.locator('[data-book-page="layers"]');await page.keyboard.press('Shift+Tab');await expect(lastTile).toBeFocused();await page.keyboard.press('Tab');await expect(title).toBeFocused();
 for(let i=0;i<18;i++){await page.keyboard.press('Tab');expect(await book.evaluate(n=>n.contains(document.activeElement))).toBeTruthy()}
 await title.focus();await page.keyboard.press('Enter');await expect(article).toHaveAttribute('data-chapter','contents');
 // The two approved states, without moving the camera or touching the battle underneath.
 await page.screenshot({path:info.outputPath('field-book-contents.png')});
 for(const id of chapters){const b=nav(id);await hit(b);await b.click();await expect(article).toHaveAttribute('data-chapter',id);await expect(b).toHaveAttribute('aria-current','page');await expect(article.locator('h2')).toBeVisible();
  if(id==='regiments'){
   await expect(article.locator('[data-book-unit]')).toHaveCount(10);
   const data=await page.evaluate(async()=>{const {E}=await import('/apps/banners-of-war/engine.js');return Object.keys(E.types)});expect((await article.locator('[data-book-unit]').evaluateAll(n=>n.map(el=>el.getAttribute('data-book-unit')))).sort()).toEqual(data.sort());
   expect(await article.evaluate(n=>n.scrollHeight>n.clientHeight)).toBeTruthy();
   const last=article.locator('[data-book-unit]').last();await last.scrollIntoViewIfNeeded();expect(await article.evaluate(n=>n.scrollTop)).toBeGreaterThan(0);
   await expect(last).toBeInViewport();
  }
  if(id==='terrain'){
   await expect(article.locator('.book-mini')).toHaveCount(3);await page.screenshot({path:info.outputPath('field-book-terrain.png')});
   await hit(article.locator('.book-next'));await article.locator('.book-next').click();await expect(article).toHaveAttribute('data-chapter','layers');
  }
 }
 // A real pointer, drag and wheel against the backdrop must not reach the map.
 const bg={x:5,y:Math.round(geometry.frame.y+geometry.frame.h/2)};
 expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id,bg)).not.toBe('map');
 await page.mouse.move(bg.x,bg.y);await page.mouse.down();await page.mouse.move(bg.x+30,bg.y+30,{steps:5});await page.mouse.up();if(desktop||browserName!=='webkit')await page.mouse.wheel(0,160);
 if(!desktop){await page.touchscreen.tap(bg.x,bg.y);if(browserName==='chromium'){
  const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bg.x,y:bg.y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bg.x+30,y:bg.y+30,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
 }}
 await expect(book).toBeVisible();await frames();expect(await get()).toEqual(before);expect(await camera()).toEqual(cam);await expect(page.locator('#regName')).toHaveText(selected);await expect(page.locator('#bow-radial')).toBeHidden();
 await page.keyboard.press('Escape');await expect(book).toBeHidden();await expect(opener).toBeFocused();await frames();expect(await get()).toEqual(before);expect(await camera()).toEqual(cam);await expect(page.locator('#regName')).toHaveText(selected);
 await page.keyboard.press('Space');await expect(article).toHaveAttribute('data-chapter','contents');await hit(close);await close.click();await expect(book).toBeHidden();await expect(opener).toBeFocused();
 await opener.click();await nav('regiments').click();await hit(book.locator('#field-book-return'));await book.locator('#field-book-return').click();await expect(book).toBeHidden();await expect(opener).toBeFocused();
 expect(await get()).toEqual(before);expect(await camera()).toEqual(cam);await page.locator('#undo').click();expect((await get()).orders[u.id]).toBeUndefined();
 expect(errors).toEqual([]);
 await writeFile(info.outputPath('field-book-receipt.json'),JSON.stringify({profile:info.project.name,geometry,chapters,keyboard:['Shift+Tab','Enter','Tab','Escape','Space'],nativeModal:true,backgroundInput:'blocked',selection:'preserved',camera:'preserved',draft:'preserved then undone',errors},null,2));
});
