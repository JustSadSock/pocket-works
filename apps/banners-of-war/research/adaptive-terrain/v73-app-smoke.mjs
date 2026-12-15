import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {ALDER_SIGNATURE} from './v54-battle-pilot.mjs';
const root=resolve('.'),prefix='/apps/banners-of-war/assets/alder-layered-v1/';
const expected=JSON.parse(await readFile(resolve(root,'.'+prefix+'manifest.json'),'utf8'));assert.equal(Object.keys(expected.tiles).length,20);
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),path=url.pathname;
  if(path==='/fixture'){res.setHeader('content-type','text/html');res.end('<html></html>');return}
  const f=resolve(root,'.'+decodeURIComponent(path));if(!f.startsWith(root+sep))throw Error('outside root');
  res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.css':'text/css'})[extname(f)]||'application/octet-stream');res.end(await readFile(f));
 }catch{res.statusCode=404;res.end('not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{
 for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await type.launch({headless:true});
  try{
   const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1,serviceWorkers:'block'});
   const errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400||r.url().includes('alder-layered')||r.url().includes('alder-balanced'))network.push([r.status(),r.url()])});await page.goto(origin+'/fixture');
   await page.goto(origin+'/apps/banners-of-war/index.html?terrainDynamic=1&terrainLOD=original',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#map-preset')?.options.length>1,{},{timeout:20000});
   await page.evaluate(()=>{document.querySelector('#select-alder').click();const campaign=document.querySelector('#campaign');if(campaign.checked)campaign.click()});
   await page.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:15000});
   const baseStarted=Date.now();await page.evaluate(()=>document.querySelector('#start').click());
   await page.waitForFunction(()=>{const c=document.querySelector('#map'),s=JSON.parse(c.dataset.layeredTerrain||'{}');return !document.querySelector('#battle').hidden&&s.state==='ready'&&s.active===true&&s.baseReady===20&&s.generated===0&&Number(c.dataset.astraActors)>0},{},{timeout:30000});
   const actorsBefore=await page.locator('#map').evaluate(c=>Number(c.dataset.astraActors));const baseMs=Date.now()-baseStarted;
   const started=Date.now();
   // Zoom using the actual UI camera handler, before the coarse map finishes.
   await page.evaluate(()=>{const c=document.querySelector('#map'),r=c.getBoundingClientRect();c.dispatchEvent(new WheelEvent('wheel',{clientX:r.left+r.width*.5,clientY:r.top+r.height*.5,deltaY:-6500,bubbles:true,cancelable:true}));});
   try{await page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#map').dataset.layeredTerrain||'{}');return s.active===true&&s.level>=64&&s.total>0&&s.ready===s.total&&s.generated>0&&s.runtime?.completed>0},{},{timeout:90000})}catch(e){
    const diagnostic=await page.locator('#map').evaluate(c=>({layer:JSON.parse(c.dataset.layeredTerrain||'{}'),camera:c.paintedCamera,actors:c.dataset.astraActors}));console.log('V73 APP DIAGNOSTIC '+name+' '+JSON.stringify({diagnostic,errors,network:network.slice(-20)}));throw e
   }
   const status=await page.locator('#map').evaluate(c=>({layer:JSON.parse(c.dataset.layeredTerrain),actors:Number(c.dataset.astraActors||0),approved:c.dataset.approvedTerrain,camera:c.paintedCamera}));
   assert(status.layer.covered===status.layer.total&&status.layer.ready===status.layer.total);assert(status.approved?.includes('alder'));assert.equal(status.layer.revision,expected.revision);assert.equal(status.layer.runtime.errors,0);assert(status.layer.peakAccounted<=96*1048576);
   const exactMs=Date.now()-started;
   await page.evaluate(()=>{const el=document.querySelector('#layer');el.value='height';el.dispatchEvent(new Event('change'))});
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#map').dataset.layeredTerrain||'{}').active===false);
   const diagnostic=await page.locator('#map').evaluate(c=>JSON.parse(c.dataset.layeredTerrain));assert.equal(diagnostic.bytes,0);
   assert.deepEqual(errors,[]);console.log('V72 APP '+name+' '+JSON.stringify({actorsBefore,baseMs,exactMs,status,diagnostic,errors}));
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
