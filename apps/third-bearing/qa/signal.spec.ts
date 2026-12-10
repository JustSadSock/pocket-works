import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
const path='/apps/third-bearing/';
test('from first signal through a wrong pin, restored win and next case',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(path);const press=(sel:string)=>info.project.name.includes('mobile')?page.locator(sel).tap():page.locator(sel).click();
 await expect(page.locator('#signal')).toContainText('Нажми радиостанцию');
 await page.screenshot({path:info.outputPath('first.png')});
 await press('#beacon-1');await expect(page.locator('.ring.line')).toHaveCount(1);
 await page.screenshot({path:info.outputPath('response.png')});
 await press('#point-D4');await press('#check');await expect(page.locator('#signal')).toContainText('зонда нет');
 await press('#beacon-3');await press('#point-C4');await page.reload();
 await expect(page.locator('.ring.line')).toHaveCount(2);await expect(page.locator('#point-C4')).toHaveAttribute('aria-pressed','true');
 await press('#check');await expect(page.locator('#signal')).toContainText('Зонд найден: C4');
 await page.screenshot({path:info.outputPath('settled.png')});
 await press('#next');await expect(page.locator('#case')).toHaveText('ПОИСК 02');
 await press('#help-open');await expect(page.locator('dialog')).toBeVisible();await press('#help-close');await expect(page.locator('dialog')).not.toBeVisible();
 expect(errors).toEqual([]);
});
test('reload and complete a search after disconnecting the local HTTP origin',async({page},info)=>{
 const upstream='http://127.0.0.1:4173';const server=createServer(async(req,res)=>{try{const r=await fetch(new URL(req.url||'/',upstream));const headers=Object.fromEntries(r.headers);delete headers['content-encoding'];delete headers['content-length'];res.writeHead(r.status,headers);res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(502);res.end();}});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const a=server.address();if(!a||typeof a==='string')throw Error('Missing local origin');const local='http://127.0.0.1:'+a.port;
 try{
 await page.goto(local+path);
 const press=(sel:string)=>info.project.name.includes('mobile')?page.locator(sel).tap():page.locator(sel).click();
 await press('#beacon-1');await expect(page.locator('.ring.line')).toHaveCount(1);
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:18000});
 await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});
 await expect(fetch(local+path)).rejects.toThrow();await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('.ring.line')).toHaveCount(1);await press('#beacon-3');await press('#point-C4');await press('#check');
 await expect(page.locator('#signal')).toContainText('Чистый поиск');
 }finally{if(server.listening){server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}}
});
test('compact viewports retain a reachable map, feedback and controls',async({page},info)=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height] of [[320,568],[844,390]]){
  await page.setViewportSize({width,height});await page.goto(path);
  for(const selector of ['#beacon-1','#point-C4','#check']){
   const el=page.locator(selector);await expect(el).toBeVisible();const box=await el.boundingBox();expect(box?.height).toBeGreaterThanOrEqual(43.5);expect(box?.width).toBeGreaterThanOrEqual(43.5);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await expect(page.locator('#check')).toBeInViewport();
  await page.screenshot({path:info.outputPath(width+'x'+height+'.png')});
 }
});
