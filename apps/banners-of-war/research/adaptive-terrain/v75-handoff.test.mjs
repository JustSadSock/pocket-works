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
   const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,serviceWorkers:'block'});
   await page.addInitScript(()=>{const send=Worker.prototype.postMessage;Worker.prototype.postMessage=function(packet,...rest){if(packet?.physicalSnapshot){const s=packet.physicalSnapshot;globalThis.__physicalReceipt={schema:s.schema,source:s.source,model:s.model,counts:s.counts,objects:s.objects.length,tree:s.objects.find(o=>o.kind==='tree'),house:s.objects.find(o=>o.kind==='house')};}return send.call(this,packet,...rest)}});
   const errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400||r.url().includes('alder-layered')||r.url().includes('alder-balanced'))network.push([r.status(),r.url()])});await page.goto(origin+'/fixture');
   await page.goto(origin+'/apps/banners-of-war/index.html?terrainDynamic=1&terrainPhysical=1&terrainLOD=original',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#map-preset')?.options.length>1,{},{timeout:20000});
   await page.evaluate(()=>{document.querySelector('#select-alder').click();const campaign=document.querySelector('#campaign');if(campaign.checked)campaign.click()});
   await page.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:15000});
   const baseStarted=Date.now();await page.evaluate(()=>document.querySelector('#start').click());
   await page.waitForFunction(()=>{const c=document.querySelector('#map'),s=JSON.parse(c.dataset.layeredTerrain||'{}');return !document.querySelector('#battle').hidden&&s.state==='ready'&&s.active===true&&s.baseReady===20&&s.generated===0&&Number(c.dataset.astraActors)>0},{},{timeout:30000});
   const actorsBefore=await page.locator('#map').evaluate(c=>Number(c.dataset.astraActors));const baseMs=Date.now()-baseStarted;
   // Start the real Astra simulation via the deployment and confirm controls.
   await page.evaluate(()=>{document.querySelector('#confirm').click();document.querySelector('#confirm').click();document.querySelector('#confirm').click()});
   try{await page.waitForFunction(()=>{const p=document.querySelector('#pause');return !p.disabled&&p.hasAttribute('data-playing')&&Number(document.querySelector('#scrub').max)>0},{},{timeout:90000})}catch(e){console.log('V74 playback diagnostic '+name+' '+await page.locator('body').innerText());throw e}
   const physical=await page.evaluate(()=>globalThis.__physicalReceipt);assert.equal(physical?.schema,2);assert.equal(physical.model,'alder-trunk-wall-v1');assert.equal(physical.counts.houses,14);assert(physical.counts.trees>5200);assert.equal(physical.tree.shape,'circle');assert.equal(physical.house.shape,'rect');
   const resultPromise=page.evaluate(async()=>{
    const c=document.querySelector('#map'),scrub=document.querySelector('#scrub'),pause=document.querySelector('#pause'),start=performance.now(),initial=Number(scrub.value);
    const intervals=[],draws=[],zooms=new Set(),levels=new Set();let last=0,serial=-1,lastDraw=0,coverageLost=0,frames=0,actorsFrames=0,playingFrames=0,peak=0,maxGenerated=0,maxReady=0,maxActors=0,errors=0;
    await new Promise(resolve=>{function sample(now){if(last)intervals.push(now-last);last=now;frames++;
      const s=JSON.parse(c.dataset.layeredTerrain||'{}'),cam=c.paintedCamera,actors=Number(c.dataset.astraActors||0);
      if(cam&&cam.serial!==serial){if(lastDraw)draws.push(now-lastDraw);lastDraw=now;serial=cam.serial;zooms.add(Math.round(cam.k*100)/100);if(!s.active||s.covered!==s.total)coverageLost++;if(actors>0)actorsFrames++;if(pause.hasAttribute('data-playing'))playingFrames++}
      levels.add(s.level);peak=Math.max(peak,s.accounted||0);maxGenerated=Math.max(maxGenerated,s.generated||0);maxReady=Math.max(maxReady,s.ready||0);maxActors=Math.max(maxActors,actors);errors=Math.max(errors,s.runtime?.errors||0,s.errors||0);
      if(now-start>=10000)resolve();else requestAnimationFrame(sample);
    }requestAnimationFrame(sample)});
    const stats=a=>{a.sort((x,y)=>x-y);return {count:a.length,p95:a[Math.floor((a.length-1)*.95)]??0,max:a.at(-1)??0,over50:a.filter(v=>v>50).length}};
    return {initial,final:Number(scrub.value),frames,actorsFrames,playingFrames,coverageLost,peak,maxGenerated,maxReady,maxActors,errors,levels:[...levels],zooms:[...zooms],raf:stats(intervals),draw:stats(draws)};
   });
   await page.evaluate(()=>{document.querySelector('#speed').value='1';document.querySelector('#speed').dispatchEvent(new Event('change'));document.querySelector('#focus').click()});
   await page.waitForTimeout(600);
   const box=await page.locator('#map').boundingBox(),cx=box.x+box.width*.5,cy=box.y+box.height*.5;
   await page.mouse.move(cx,cy);await page.mouse.wheel(0,-1050);
   await page.waitForTimeout(1600);
   await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+140,cy+60,{steps:12});await page.mouse.up();
   await page.waitForTimeout(2000);
   await page.mouse.move(cx,cy);await page.mouse.wheel(0,350);
   await page.waitForTimeout(1500);
   await page.evaluate(()=>document.querySelector('#focus').click());
   const motion=await resultPromise;
   assert(motion.final>motion.initial,'playback did not advance');assert(motion.playingFrames>0&&motion.actorsFrames>0,'no actual animated actor frames');assert(motion.maxGenerated>0,'no dynamic tiles');assert(motion.zooms.length>=2,'camera did not move');assert.equal(motion.coverageLost,0);assert.equal(motion.errors,0);assert(motion.peak<=96*1048576);
   const status=await page.locator('#map').evaluate(c=>({layer:JSON.parse(c.dataset.layeredTerrain),actors:Number(c.dataset.astraActors||0),approved:c.dataset.approvedTerrain,camera:c.paintedCamera}));
   const exactMs=0;
   await page.evaluate(()=>{const el=document.querySelector('#layer');el.value='height';el.dispatchEvent(new Event('change'))});
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#map').dataset.layeredTerrain||'{}').active===false);
   const diagnostic=await page.locator('#map').evaluate(c=>JSON.parse(c.dataset.layeredTerrain));assert.equal(diagnostic.bytes,0);
   assert.deepEqual(errors,[]);console.log('V75 HANDOFF '+name+' '+JSON.stringify({physical,actorsBefore,baseMs,motion,status,diagnostic,errors}));
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
