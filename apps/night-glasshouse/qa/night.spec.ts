import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';

test('plan, apply, recover, finish and replay a full shift',async({page},info)=>{
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('/apps/night-glasshouse/'))errors.push(String(r.status())+' '+r.url())});
 await page.goto('/apps/night-glasshouse/');
 const press=async(sel:string)=>{
  if(info.project.name.includes('mobile'))await page.locator(sel).tap();
  else await page.locator(sel).click();
 };
 await expect(page.locator('#hour')).toHaveText('22:00');
 await expect(page.locator('#coal')).toHaveText('13');
 await expect(page.locator('#advance')).toBeInViewport();
 await page.screenshot({path:info.outputPath('initial.png'),animations:'disabled'});
 await press('#valve-both');
 await expect(page.locator('#valve-both')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#projection')).toContainText('19° / 23°');
 await page.screenshot({path:info.outputPath('projection.png'),animations:'disabled'});
 await press('#advance');
 await expect(page.locator('#hour')).toHaveText('23:00');
 await expect(page.locator('#coal')).toHaveText('10');
 await expect(page.locator('#temp-west')).toHaveText('19°');
 await page.screenshot({path:info.outputPath('settled.png'),animations:'disabled'});
 await press('#open-menu');
 await expect(page.locator('#menu')).toBeVisible();
 await press('#close-menu');
 await expect(page.locator('#menu')).not.toBeVisible();
 await expect(page.locator('#hour')).toHaveText('23:00');
 await page.reload();
 await expect(page.locator('#hour')).toHaveText('23:00');
 await expect(page.locator('#coal')).toHaveText('10');
 for(const next of ['rest','vent','both','west','east','vent','both']){
  await press('#valve-'+next);await press('#advance');
 }
 await expect(page.locator('#result')).toBeVisible();
 await expect(page.locator('#hour')).toHaveText('06:00');
 await expect(page.locator('#result-copy')).toContainText('очков');
 await page.screenshot({path:info.outputPath('completed.png'),animations:'disabled'});
 await press('#replay');
 await expect(page.locator('#hour')).toHaveText('22:00');
 expect(errors).toEqual([]);
});

test('reloads with its HTTP origin actually disconnected',async({page},info)=>{
 const upstream='http://127.0.0.1:4173';
 const server=createServer(async(req,res)=>{
  try{
   const r=await fetch(new URL(req.url||'/',upstream));
   const headers=Object.fromEntries(r.headers);delete headers['content-encoding'];delete headers['content-length'];delete headers['connection'];
   res.writeHead(r.status,headers);res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(502);res.end()}
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const addr=server.address();if(!addr||typeof addr==='string')throw new Error('No local test port');
 const local='http://127.0.0.1:'+addr.port;
 const closeOrigin=async()=>{await new Promise<void>((resolve,reject)=>{server.close(e=>e?reject(e):resolve());server.closeAllConnections()})};
 try{
  await page.goto(local+'/apps/night-glasshouse/');
  const press=async()=>info.project.name.includes('mobile')?page.locator('#advance').tap():page.locator('#advance').click();
  await press();
  await expect(page.locator('#hour')).toHaveText('23:00');
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:12000});
  await closeOrigin();
  await expect(fetch(local+'/apps/night-glasshouse/')).rejects.toThrow();
  await page.reload();
  await expect(page.locator('#hour')).toHaveText('23:00');
  await press();
  await expect(page.locator('#hour')).toHaveText('00:00');
 }finally{if(server.listening)await closeOrigin()}
});

test('fits small phone and landscape without blocking valve inputs',async({page},info)=>{
 for(const [width,height] of [[320,568],[844,390]]){
  await page.setViewportSize({width,height});
  await page.goto('/apps/night-glasshouse/');
  await expect(page.locator('#advance')).toBeInViewport();
  await expect(page.locator('#valve-vent')).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  const bounds=await page.locator('#valve-vent').boundingBox();
  expect(bounds?.height).toBeGreaterThanOrEqual(44);expect(bounds?.width).toBeGreaterThanOrEqual(44);
  await page.screenshot({path:info.outputPath(width+'x'+height+'.png'),animations:'disabled'});
 }
});
