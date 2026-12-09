import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
const path='/apps/shuttle-loom/';
test('thread, undo, solve, continue, reload and recover',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(path);const press=(selector:string)=>info.project.name.includes('mobile')?page.locator(selector).tap():page.locator(selector).click();
 await expect(page.locator('#progress')).toHaveText('17 / 25');
 await page.screenshot({path:info.outputPath('first.png')});
 await press('#weft-2');await expect(page.locator('#progress')).toHaveText('20 / 25');
 await page.screenshot({path:info.outputPath('response.png')});
 await press('#undo');await expect(page.locator('#progress')).toHaveText('17 / 25');
 await press('#hint');await expect(page.locator('#instruction')).toContainText('2.');
 await press('#weft-2');await page.reload();await expect(page.locator('#progress')).toHaveText('20 / 25');
 await press('#warp-3');await expect(page.locator('#progress')).toHaveText('25 / 25');await expect(page.locator('#next')).toBeVisible();
 await page.screenshot({path:info.outputPath('settled.png')});
 await press('#next');await expect(page.locator('#folio')).toHaveText('Узор 2');
 await press('#open-help');await expect(page.locator('dialog')).toBeVisible();await press('#close-help');await expect(page.locator('dialog')).not.toBeVisible();
 expect(errors).toEqual([]);
});
test('restores the cloth with the local HTTP origin actually disconnected',async({page},info)=>{
 const upstream='http://127.0.0.1:4173';const server=createServer(async(req,res)=>{try{const r=await fetch(new URL(req.url||'/',upstream));const headers=Object.fromEntries(r.headers);delete headers['content-encoding'];delete headers['content-length'];res.writeHead(r.status,headers);res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(502);res.end();}});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const a=server.address();if(!a||typeof a==='string')throw Error('Missing local origin');
 const local='http://127.0.0.1:'+a.port;
 try{
 await page.goto(local+path);
 const press=(sel:string)=>info.project.name.includes('mobile')?page.locator(sel).tap():page.locator(sel).click();
 await press('#weft-2');await expect(page.locator('#progress')).toHaveText('20 / 25');
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:18000});
 await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});
 await expect(fetch(local+path)).rejects.toThrow();await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('#progress')).toHaveText('20 / 25');await press('#warp-3');await expect(page.locator('#progress')).toHaveText('25 / 25');
 }finally{if(server.listening){server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}}
});
test('small portrait and landscape keep physical controls reachable',async({page},info)=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height] of [[320,568],[844,390]]){
  await page.setViewportSize({width,height});await page.goto(path);
  for(const selector of ['#weft-2','#warp-3','#diag-a','#hint']){
   const e=page.locator(selector);await expect(e).toBeVisible();const box=await e.boundingBox();expect(box?.height).toBeGreaterThanOrEqual(44);expect(box?.width).toBeGreaterThanOrEqual(43.9);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if(width===320)await expect(page.locator('#hint')).toBeInViewport();
  await page.screenshot({path:info.outputPath(width+'x'+height+'.png')});
 }
});
