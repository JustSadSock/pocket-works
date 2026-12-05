// Real isolated HTTP fixture: actual WebAudio sources and output, not a mock renderer.
import {createServer} from 'node:http';import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright'),[root,out]=process.argv.slice(2),ledger=JSON.parse(await fs.readFile(path.join(root,'archive-sha256.json'),'utf8'));
for(const [n,h] of Object.entries(ledger))assert.equal(createHash('sha256').update(await fs.readFile(path.join(root,n))).digest('hex'),h);
const requests=[],server=createServer(async(req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(!Object.hasOwn(ledger,n)){res.writeHead(404).end();return}requests.push(n);res.setHeader('Content-Type',n.endsWith('.js')?'text/javascript':n.endsWith('.wav')?'audio/wav':'text/html');res.end(await fs.readFile(path.join(root,n)));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{
  const Native=AudioContext,connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
  const probe=window.probe={starts:[],stops:[],contexts:[],live:new Set(),peakLive:0,taps:[],energy(){let s=0;for(const a of this.taps){const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);for(const v of x)s+=v*v/x.length;}return s}};
  window.AudioContext=class extends Native{constructor(...a){super(...a);probe.contexts.push(this)}};
  AudioNode.prototype.connect=function(d,...args){const v=connect.call(this,d,...args);if(d===this.context.destination){const a=this.context.createAnalyser();a.fftSize=1024;connect.call(this,a);probe.taps.push(a);}return v};
  AudioBufferSourceNode.prototype.start=function(...args){const v=start.apply(this,args);probe.starts.push({duration:this.buffer.duration,at:this.context.currentTime});probe.live.add(this);probe.peakLive=Math.max(probe.peakLive,probe.live.size);this.addEventListener('ended',()=>probe.live.delete(this),{once:true});return v};
  AudioBufferSourceNode.prototype.stop=function(...args){const v=stop.apply(this,args);probe.stops.push(this.context.currentTime);return v};
 });
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.click('#start');await page.waitForFunction(()=>document.querySelector('#status').textContent!=='Enable audio to begin.',null,{timeout:10000});assert.equal(await page.locator('#status').textContent(),'Ready');console.log('UI audio ready',requests);
 const sequential=[];
 for(const k of ['select','confirm','denied','drawer']){
  const before=await page.evaluate(()=>probe.starts.length);await page.click('[data-event='+k+']');
  await page.waitForFunction(n=>probe.starts.length>n,before);await page.waitForFunction(()=>probe.energy()>0);
  sequential.push(await page.evaluate(k=>({event:k,energy:probe.energy(),source:probe.starts.at(-1),action:document.querySelector('#action').textContent}),k));
  await page.waitForFunction(()=>probe.live.size===0);
 }
 assert.equal(sequential[0].action,'Regiment selected.');assert.equal(sequential[1].action,'Order 1 committed.');assert.equal(sequential[3].action,'Order details opened.');
 await page.check('#control');const beforeControl=await page.evaluate(()=>probe.starts.length);await page.click('[data-event=drawer]');await page.waitForFunction(n=>probe.starts.length>n,beforeControl);const control=await page.evaluate(()=>({duration:probe.starts.at(-1).duration,css:document.querySelector('#drawer').style.transitionDuration,action:document.querySelector('#action').textContent}));
 assert(Math.abs(control.duration-.475)<.001);assert.equal(control.css,'475ms');assert.equal(control.action,'Order details closed.');await page.waitForFunction(()=>probe.live.size===0);
 await page.uncheck('#control');const before=await page.evaluate(()=>probe.starts.length);await page.evaluate(()=>{for(let i=0;i<24;i++)document.querySelector('[data-event=confirm]').click()});
 await page.waitForFunction(n=>probe.starts.length>n,before);await page.waitForFunction(()=>probe.live.size===0);const rapid=await page.evaluate(n=>({starts:probe.starts.length-n,peakLive:probe.peakLive,live:probe.live.size,status:document.querySelector('#status').textContent}),before);assert(rapid.starts>=1&&rapid.starts<=4&&rapid.peakLive<=4);
 await page.check('#mute');const mutedBefore=await page.evaluate(()=>probe.starts.length);await page.click('[data-event=select]');await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>probe.starts.length),mutedBefore);
 await page.uncheck('#mute');await page.locator('#volume').fill('0');await page.waitForTimeout(200);const quietBefore=await page.evaluate(()=>probe.starts.length);await page.click('[data-event=denied]');await page.waitForFunction(n=>probe.starts.length>n,quietBefore);await page.waitForTimeout(60);const energy=await page.evaluate(()=>probe.energy());assert(energy<1e-10);assert.equal(errors.length,0);
 assert.equal(new Set(requests.filter(n=>n.endsWith('.wav'))).size,8);
 await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,'workshop.png')});await fs.writeFile(path.join(out,'browser-report.json'),JSON.stringify({sequential,control,rapid,muted:true,zeroVolumeEnergy:energy,requests,errors,scope:'Actual isolated Chromium WebAudio output; not physical-device or artistic acceptance.'},null,2)+'\n');
}catch(e){console.error('UI qualification failure',String(e),requests);throw e;}finally{await browser?.close();await new Promise(r=>server.close(r));}
