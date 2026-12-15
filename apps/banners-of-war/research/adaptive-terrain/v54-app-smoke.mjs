import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {ALDER_SIGNATURE} from './v54-battle-pilot.mjs';
const root=resolve('.'),prefix='/apps/banners-of-war/assets/alder-layered-v1/';
let files=new Map();
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),path=url.pathname;
  if(path==='/fixture'){res.setHeader('content-type','text/html');res.end('<html></html>');return}
  if(path.startsWith(prefix)){let v=files.get(path.slice(prefix.length));if(!v)throw Error('not found');res.setHeader('content-type',path.endsWith('.json')?'application/json':'image/png');res.end(v);return}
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
   const encoded=await page.evaluate(()=>{
    const rows=[];for(let j=0;j<4;j++)for(let i=0;i<5;i++){
     const c=document.createElement('canvas');c.width=Math.min(256,1200-i*256)*2+8;c.height=Math.min(256,900-j*256)*2+8;
     const g=c.getContext('2d');g.fillStyle='#a59e70';g.fillRect(0,0,c.width,c.height);
     rows.push({id:'2/'+i+'/'+j,raw:c.toDataURL('image/png').split(',')[1]});
    }return rows;
   });
   const tiles={};files=new Map();
   for(const {id,raw} of encoded){const b=Buffer.from(raw,'base64'),file=id.replaceAll('/','-')+'-ground.png';files.set(file,b);tiles[id]={ground:{file,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')},foliage:null,buildings:null}}
   files.set('manifest.json',Buffer.from(JSON.stringify({revision:'v54-controlled-app-fixture',seed:'alder-season-15',signature:ALDER_SIGNATURE,width:1200,height:900,core:512,gutter:4,tiles})));
   await page.goto(origin+'/apps/banners-of-war/index.html?terrainLayers=1&terrainLOD=original',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#map-preset')?.options.length>1,{},{timeout:20000});
   await page.evaluate(()=>{document.querySelector('#select-alder').click();const campaign=document.querySelector('#campaign');if(campaign.checked)campaign.click()});
   await page.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:15000});
   await page.evaluate(()=>document.querySelector('#start').click());
   try{await page.waitForFunction(()=>{const c=document.querySelector('#map');return !document.querySelector('#battle').hidden&&JSON.parse(c.dataset.layeredTerrain||'{}').active===true},{},{timeout:20000})}catch(e){
    const diagnostic=await page.evaluate(()=>{const c=document.querySelector('#map');return {dataset:{...c.dataset},hidden:document.querySelector('#battle').hidden,seed:document.querySelector('#seed').value,front:document.querySelector('#front').value,landscape:document.querySelector('#landscape').value,layer:document.querySelector('#layer').value,validation:document.querySelector('#army-validation').textContent,canvas:[c.width,c.height],camera:c.paintedCamera,body:document.body.innerText.slice(0,1200)}});
    console.log('V54 DIAGNOSTIC '+name+' '+JSON.stringify({diagnostic,errors,network:network.slice(-50)}));throw e
   }
   const status=await page.locator('#map').evaluate(c=>({layer:JSON.parse(c.dataset.layeredTerrain),actors:Number(c.dataset.astraActors||0),approved:c.dataset.approvedTerrain}));
   assert(status.layer.covered===status.layer.total&&status.layer.total>0);assert(status.actors>0);assert(status.approved?.includes('alder'));
   await page.evaluate(()=>{const el=document.querySelector('#layer');el.value='height';el.dispatchEvent(new Event('change'))});
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#map').dataset.layeredTerrain||'{}').active===false);
   const diagnostic=await page.locator('#map').evaluate(c=>JSON.parse(c.dataset.layeredTerrain));assert.equal(diagnostic.bytes,0);
   assert.deepEqual(errors,[]);console.log('V54 APP '+name+' '+JSON.stringify({status,diagnostic,errors}));
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
