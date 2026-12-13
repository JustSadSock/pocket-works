import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
const route='/apps/isobar-dial/';
test('real rotate, undo, hints, pause, solve and retrieve',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(route);await expect(page.locator('#chapter')).toHaveText('ЛИСТ 01');
 await page.locator('#r0-minus').click();await expect(page.locator('#next')).toBeHidden();
 await page.locator('#undo').click();await page.locator('#hint').click();
 await expect(page.locator('#r0-plus')).toHaveAttribute('data-suggest','');
 await page.locator('#pause').click();await expect(page.getByRole('dialog')).toBeVisible();
 await page.getByRole('button',{name:'Продолжить'}).click();
 await page.locator('#r0-plus').click();await expect(page.locator('#next')).toBeVisible();
 await page.reload();await expect(page.locator('#next')).toBeVisible();
 await page.locator('#next').click();await expect(page.locator('#chapter')).toHaveText('ЛИСТ 02');expect(errors).toEqual([]);
});
test('after disconnecting the actual origin an already saved dial resumes',async({page})=>{
 const server=createServer(async(req,res)=>{try{const r=await fetch(new URL(req.url||'/','http://127.0.0.1:4173'));const h=Object.fromEntries(r.headers);delete h['content-encoding'];delete h['content-length'];res.writeHead(r.status,h);res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(502);res.end();}});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const a=server.address();if(!a||typeof a==='string')throw Error('Missing test origin');const url='http://127.0.0.1:'+a.port+route;
 try{await page.goto(url);await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:18000});await page.locator('#r0-plus').click();await expect(page.locator('#next')).toBeVisible();await new Promise<void>(r=>{server.close(()=>r());server.closeAllConnections();});await expect(fetch(url)).rejects.toThrow();await page.reload({waitUntil:'domcontentloaded'});await page.locator('#next').click();await expect(page.locator('#chapter')).toHaveText('ЛИСТ 02');}
 finally{if(server.listening){server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}}
});
