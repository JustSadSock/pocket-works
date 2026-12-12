import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
const route='/apps/echo-fold/';
test('select, cancel, fail, undo, solve and reload',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(route);await expect(page.locator('#serial')).toHaveText('Лист 01');
 await page.locator('#guide').click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'К листу'}).click();
 await page.locator('#line-y1').click();await expect(page.locator('#apply')).toBeEnabled();
 await page.locator('#line-y1').click();await expect(page.locator('#apply')).toBeDisabled();
 await page.locator('#line-y1').click();await page.locator('#apply').click();await expect(page.locator('#state')).toContainText('Не совпало');
 await page.locator('#undo').click();await expect(page.locator('#line-x2')).toBeVisible();
 await page.locator('#line-x2').click();await expect(page.locator('#state')).toContainText('3 × 5');
 await page.locator('#apply').click();await expect(page.locator('#next')).toBeVisible();
 await page.reload();await expect(page.locator('#next')).toBeVisible();
 await page.locator('#next').click();await expect(page.locator('#serial')).toHaveText('Лист 02');expect(errors).toEqual([]);
});
test('real disconnected origin works after install',async({page})=>{
 const upstream='http://127.0.0.1:4173';
 const server=createServer(async(req,res)=>{try{const r=await fetch(new URL(req.url||'/',upstream));const headers=Object.fromEntries(r.headers);delete headers['content-encoding'];delete headers['content-length'];res.writeHead(r.status,headers);res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(502);res.end();}});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const addr=server.address();if(!addr||typeof addr==='string')throw Error('Missing HTTP origin');
 const url='http://127.0.0.1:'+addr.port+route;
 try{
  await page.goto(url);await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:18000});
  await page.locator('#line-x2').click();await page.locator('#apply').click();await expect(page.locator('#next')).toBeVisible();
  await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});
  await expect(fetch(url)).rejects.toThrow();await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#next').click();await expect(page.locator('#serial')).toHaveText('Лист 02');
 }finally{if(server.listening){server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}}
});
test('small and wide controls, reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height] of [[320,568],[390,844],[844,390],[1366,768]]){
  await page.setViewportSize({width,height});await page.goto(route);
  for(const s of ['#line-x2','#line-y2','#apply']){await expect(page.locator(s)).toBeInViewport();expect((await page.locator(s).boundingBox())?.height).toBeGreaterThanOrEqual(43.5);}
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.locator('#line-x2').click();await page.locator('#apply').click();await expect(page.locator('#next')).toBeVisible();await expect(page.locator('#overlay .paper')).toHaveCount(0);await page.locator('#restart').click();
 }
});
