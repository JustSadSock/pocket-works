import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
const route='/apps/counterweight/';
test('first two loads, rules and preserved ledger',async({page})=>{
 const failures:string[]=[];page.on('pageerror',e=>failures.push(e.message));
 await page.goto(route);await expect(page.locator('#amount')).toHaveText('0');
 await page.locator('#guide').click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'К станку'}).click();
 await page.locator('#pin-1').click();await expect(page.locator('#amount')).toHaveText('1');
 await page.locator('#pin-4').click();await expect(page.locator('#next')).toBeVisible();
 await page.reload();await expect(page.locator('#amount')).toHaveText('4');await page.locator('#next').click();
 await expect(page.locator('#number')).toHaveText('Груз 02');await page.locator('#pin-5').click();await page.getByRole('button',{name:'Гиря 2, в наборе'}).click();
 await page.locator('#pin-4').click();await expect(page.locator('#amount')).toHaveText('13');
 await page.locator('#pin-1').click();await expect(page.locator('#amount')).toHaveText('7');
 await page.getByRole('button',{name:'Гиря 5, в наборе'}).click();await page.locator('#pin-1').click();
 await expect(page.locator('#amount')).toHaveText('10');
 await page.getByRole('button',{name:'Гиря 2, в наборе'}).click();await page.locator('#pin-5').click();
 await expect(page.locator('#amount')).toHaveText('15');await expect(page.locator('#next')).toBeVisible();expect(failures).toEqual([]);
});
test('disconnected HTTP origin supports reload and play',async({page})=>{
 const upstream='http://127.0.0.1:4173';
 const server=createServer(async(req,res)=>{try{
  const r=await fetch(new URL(req.url||'/',upstream));const headers=Object.fromEntries(r.headers);delete headers['content-encoding'];delete headers['content-length'];
  res.writeHead(r.status,headers);res.end(Buffer.from(await r.arrayBuffer()));
 }catch{res.writeHead(502);res.end();}});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const addr=server.address();if(!addr||typeof addr==='string')throw Error('Missing HTTP origin');
 const local='http://127.0.0.1:'+addr.port+route;
 try{
  await page.goto(local);await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:18000});
  await page.locator('#pin-4').click();
  await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});
  await expect(fetch(local)).rejects.toThrow();await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#next')).toBeVisible();await page.locator('#next').click();await expect(page.locator('#number')).toHaveText('Груз 02');
 }finally{if(server.listening){server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}}
});
test('controls and numbers remain visible at narrow and landscape sizes',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height] of [[320,568],[844,390]]){
  await page.setViewportSize({width,height});await page.goto(route);
  for(const selector of ['#pin-1','#pin-6','.mass']){
   const button=page.locator(selector).first();await expect(button).toBeInViewport();
   const box=await button.boundingBox();expect(box?.height).toBeGreaterThanOrEqual(43.5);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
});
