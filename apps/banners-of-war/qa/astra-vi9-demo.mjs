// Native game recording on this isolated demonstration branch only.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve,join } from 'node:path';
import assert from 'node:assert/strict';
const out=resolve(process.argv[2]),seed=Number(process.argv[3]),name=seed===0?'rout':'rotation';
mkdirSync(out,{recursive:true});
const server=spawn('python3',['-m','http.server','8120','--bind','127.0.0.1'],{cwd:process.cwd(),stdio:'ignore'});
let browser,context,page;
try{
 const url='http://127.0.0.1:8120/apps/banners-of-war/';
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({args:['--no-sandbox']});
 context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block',recordVideo:{dir:out,size:{width:1280,height:720}}});
 page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.demoResult=null;
  const original=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(packet,...rest){
   if(packet?.before?.astra)this.addEventListener('message',({data})=>{
    if(data?.result?.trace)window.demoResult={profile:data.profile,stats:data.result.stats,actors:data.result.trace.actors.length,time:data.result.state.time};
   },{once:true});
   return original.call(this,packet,...rest);
  };
 });
 await page.goto(url);
 await page.evaluate(async name=>{
  const {fixture}=await import('./astra/scenarios.mjs');
  const p=fixture(name==='rout'?'rout':'swords',0);
  if(name==='rotation'){
   const {E}=await import('./engine.js'),{muster,checkpoint}=await import('./astra/state.js');
   const {createPhysiology,savePhysiology}=await import('./astra/physiology.js');
   delete p.before.terrain.crofts;
   for(const u of p.before.units){
    Object.assign(u,{form:'block',cols:11,x:500+(u.side?8:-8),y:450,a:u.side?Math.PI:0,fatigue:15,morale:100,cohesion:100});
    p.orders[u.id]={kind:'attack',target:u.side?0:100,path:[]};
   }
   const b=muster(p.before,E.forState(p.before));b.physiology=createPhysiology(b);
   for(const g of b.groups){
    const front=Math.max(...b.forward.subarray(g.start,g.end));
    let sum=0;for(let i=g.start;i<g.end;i++){b.physiology.fatigue[i]=b.forward[i]>=front-.1?38:4;sum+=b.physiology.fatigue[i]}
    g.u.fatigue=sum/(g.end-g.start);
   }
   p.before.astra=checkpoint(b,87123,[]);p.before.astra.physiologyV1=savePhysiology(b);
  }
  localStorage.setItem('pocket-works:banners-of-war:battle:1:astra',JSON.stringify({state:p.before,orders:p.orders,observer:false,format:5,phase:'plan',paletteAlt:false,historyGraph:{active:[],records:[],branches:[]}}));
 },name);
 await page.reload();
 await page.locator('#home-v6-native [data-page="Продолжить"]').click();
 await page.waitForFunction(()=>document.querySelector('#phase')?.textContent==='Планирование');
 await page.waitForFunction(()=>document.querySelector('#map')?.paintedCamera?.k>0);
 await page.evaluate(name=>{
  const map=document.querySelector('#map'),{o,k:base,area}=map.paintedCamera,rect=map.getBoundingClientRect();
  const x=name==='rout'?490:500,y=450,k=name==='rout'?19:30;
  const target={x:area.x+area.w*.5,y:area.y+area.h*.5};
  const ratio=k/base,anchor=(p,t)=>(ratio*p-t)/(ratio-1);
  map.dispatchEvent(new WheelEvent('wheel',{clientX:rect.left+anchor(o.x+x*base,target.x),clientY:rect.top+anchor(o.y+y*base,target.y),deltaY:-1000*Math.log(ratio),cancelable:true}));
  document.querySelector('#speed').value='1';
 },name);
 await page.waitForTimeout(350);
 await page.evaluate(()=>{document.querySelector('#confirm').click();document.querySelector('#confirm').click()});
 await page.waitForFunction(()=>document.querySelector('#phase').textContent==='Исполнение',null,{timeout:120000});
 await page.waitForFunction(()=>window.demoResult?.profile?.rotation?.reserve===true,null,{timeout:10000});
 const telemetry=await page.evaluate(()=>window.demoResult);
 assert.ok(telemetry?.profile?.rotation?.reserve,'VI9 worker not active');
 assert.ok(telemetry.profile.human?.defensive,'VI3 human factor not active');
 if(name==='rotation')assert.ok(telemetry.profile.rotation.completed>0,'No actual rotation in recording');
 else assert.ok(telemetry.profile.human.starts>0,'No panic in recording');
 writeFileSync(join(out,name+'-telemetry.json'),JSON.stringify({name,telemetry},null,2));
 await page.waitForTimeout(10000);
 await page.screenshot({path:join(out,name+'-contact.png')});
 await page.waitForTimeout(19000);
 const scrub=await page.locator('#scrub').inputValue();
 assert.ok(Number(scrub)>0,'Playback did not advance');
 assert.deepEqual(errors,[]);
 const video=page.video();
 await context.close();context=null;
 await video.saveAs(join(out,name+'-astra-vi9.webm'));
 console.log(JSON.stringify({name,actors:telemetry.actors,scrub,rotation:telemetry.profile.rotation,human:telemetry.profile.human}));
}finally{
 if(context)await context.close().catch(()=>{});
 if(browser)await browser.close();
 server.kill();
}
