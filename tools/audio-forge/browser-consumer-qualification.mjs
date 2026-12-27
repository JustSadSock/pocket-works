// Exercise the actual unchanged consumer HTML in an isolated HTTP folder.
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,copyFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const [input,out]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex');
const root=await mkdtemp(path.join(tmpdir(),'sound-forge-consumer-'));
const started=performance.now(),report=JSON.parse(await readFile(path.join(input,'report.json'),'utf8'));
const modules=['virtual-audio.js','spatial-audio.js','continuous-audio.js','sound-family.js','score-director.js','music-ducking.js'];
const files=['consumer-example.html',...modules,'cabinet.wav','rain.wav'];
for(const n of files){
 const from=n.endsWith('.wav')?path.join(input,n):n.endsWith('.html')?path.join('tools/audio-forge',n):path.join('shared/capabilities',n);
 const b=await readFile(from);if(n.endsWith('.wav'))assert.equal(sha(b),report.sourceHashes[n]);await writeFile(path.join(root,n),b);
}
assert.equal(report.sourceHashes['rain.wav'],'e081d22b28b7b757cbbab98098231ab8192030cc9c408efe094fd8401b88c8fb');
const requests=[];
const server=createServer(async(req,res)=>{try{
 const n=new URL(req.url,'http://localhost').pathname.slice(1)||'consumer-example.html';
 if(!files.includes(n)){res.writeHead(404).end();return;}
 requests.push(n);res.setHeader('Content-Type',n.endsWith('.wav')?'audio/wav':n.endsWith('.html')?'text/html':'text/javascript');
 res.end(await readFile(path.join(root,n)));
}catch(e){res.writeHead(500).end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 // Observe actual Web Audio graph, without replacing any runtime functions or
 // playing a separate fixture. Analyser taps only the nodes wired to destination.
 await page.addInitScript(()=>{
  const contexts=[],starts=[],stops=[],taps=[],connections=[];
  const Native=window.AudioContext,connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
  window.AudioContext=class extends Native{constructor(...args){super(...args);contexts.push(this);}};
  AudioNode.prototype.connect=function(dest,...args){
   const result=connect.call(this,dest,...args);
   if(dest===this.context.destination&&!connections.includes(this)){
    connections.push(this);const a=this.context.createAnalyser();a.fftSize=2048;connect.call(this,a);taps.push(a);
   }
   return result;
  };
  AudioBufferSourceNode.prototype.start=function(...args){const result=start.apply(this,args);starts.push({node:this,loop:this.loop,duration:this.buffer?.duration,at:this.context.currentTime});return result};
  AudioBufferSourceNode.prototype.stop=function(...args){const result=stop.apply(this,args);stops.push(this);return result};
  window.probe={contexts,starts,stops,taps,energy(){let sum=0;for(const a of taps){const x=new Float32Array(a.fftSize);a.getFloatTimeDomainData(x);for(const v of x)sum+=v*v/x.length;}return sum;}};
 });
 await page.goto('http://127.0.0.1:'+server.address().port+'/consumer-example.html');
 await page.click('#start');await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Rain playing'));
 await page.waitForFunction(()=>window.probe.energy()>0&&window.probe.starts.some(x=>x.loop));
 const ambience=await page.evaluate(()=>({energy:probe.energy(),starts:probe.starts.map(({node,...s})=>s),state:probe.contexts[0].state}));
 await page.click('#event');await page.waitForFunction(()=>document.querySelector('#status').textContent==='Cabinet event scheduled.');
 await page.waitForFunction(()=>probe.starts.some(x=>!x.loop)&&probe.energy()>0);
 const event=await page.evaluate(()=>({energy:probe.energy(),starts:probe.starts.map(({node,...s})=>s)}));
 await page.click('#stop');await page.waitForFunction(()=>document.querySelector('#status').textContent==='Stopped.');
 const stopped=await page.evaluate(()=>({state:probe.contexts[0].state,loopStopped:probe.starts.filter(x=>x.loop).every(x=>probe.stops.includes(x.node)),buttons:{start:!document.querySelector('#start').disabled,event:document.querySelector('#event').disabled,stop:document.querySelector('#stop').disabled}}));
 assert.equal(stopped.state,'closed');assert(stopped.loopStopped);assert(Object.values(stopped.buttons).every(Boolean));assert.equal(errors.length,0);assert(requests.includes('cabinet.wav')&&requests.includes('rain.wav'));
 await mkdir(out,{recursive:true});for(const n of files)await copyFile(path.join(root,n),path.join(out,n));
 for(const n of ['cabinet-manifest.json','rain-manifest.json'])await copyFile(path.join(input,n),path.join(out,n));
 await writeFile(path.join(out,'report.json'),JSON.stringify({sourceHashes:report.sourceHashes,requests,ambience,event,stopped,errors,wallMs:performance.now()-started,scope:'Actual unchanged consumer HTML, isolated HTTP folder, Chromium. Destination analyser and native source start/stop observations; not a subjective audibility or game/device qualification.'},null,2)+'\n');
}finally{await browser?.close();await new Promise(r=>server.close(r));await rm(root,{recursive:true,force:true});}
