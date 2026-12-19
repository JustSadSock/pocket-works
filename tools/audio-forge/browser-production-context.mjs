// Research capture of actual Web Audio runtime output, not an offline master replay.
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const [prior,recovery,out]=process.argv.slice(2);
const sha=b=>createHash('sha256').update(b).digest('hex');
const cabinet='perceptual/production/cabinet-normal/master.wav',rain='soundscape/originals/rain-at-the-gate-loop.wav';
const ledger=JSON.parse(await readFile(path.join(prior,'archive-sha256.json'),'utf8'));
const sounds={'cabinet.wav':await readFile(path.join(prior,cabinet)),'rain.wav':await readFile(path.join(recovery,rain))};
assert.equal(sha(sounds['cabinet.wav']),ledger[cabinet]);
assert.equal(sha(sounds['rain.wav']),'e081d22b28b7b757cbbab98098231ab8192030cc9c408efe094fd8401b88c8fb');
const modules=new Set(['virtual-audio.js','spatial-audio.js','continuous-audio.js','sound-family.js','score-director.js','music-ducking.js']);
const processor="class Capture extends AudioWorkletProcessor { process(inputs,outputs){const a=inputs[0],b=outputs[0];for(let i=0;i<b.length;i++){if(a[i])b[i].set(a[i]);else b[i].fill(0)} if(b.length===2)this.port.postMessage({at:currentFrame,l:b[0].slice(),r:b[1].slice()});return true}} registerProcessor('capture',Capture);";
const server=createServer(async(req,res)=>{try{
 const n=new URL(req.url,'http://localhost').pathname.slice(1);
 if(!n){res.setHeader('Content-Type','text/html');return res.end('<button id="start">Start capture</button>')}
 if(n==='capture.js'){res.setHeader('Content-Type','text/javascript');return res.end(processor)}
 if(modules.has(n)){res.setHeader('Content-Type','text/javascript');return res.end(await readFile(path.join('shared/capabilities',n)))}
 if(Object.hasOwn(sounds,n)){res.setHeader('Content-Type','audio/wav');return res.end(sounds[n])}
 res.writeHead(404).end();
}catch(e){res.writeHead(500).end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
const started=performance.now();
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(()=>{
  document.querySelector('#start').onclick=async()=>{
   let c,scene,rec,emitter;
   try{
    const {createBudgetedAudioScene}=await import('/virtual-audio.js'),{spatialProfile}=await import('/spatial-audio.js');
    const {createDynamicEmitter}=await import('/continuous-audio.js');
    const sr=48000,wait=ms=>new Promise(r=>setTimeout(r,ms)),check=(v,msg)=>{if(!v)throw Error(msg)};
    c=new AudioContext({sampleRate:sr});await c.resume();check(c.state==='running'&&c.sampleRate===sr,'Audio clock');
    await c.audioWorklet.addModule('/capture.js');
    rec=new AudioWorkletNode(c,'capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
    rec.connect(c.destination);
    let blocks=[];
    rec.port.onmessage=e=>blocks.push(e.data);
    const rain=await c.decodeAudioData(await(await fetch('/rain.wav')).arrayBuffer());
    const families={cabinet:{variants:['/cabinet.wav'],pitchCents:0,gainSpread:0}};
    const cases=[['near-full',2,true,true],['far-full',12,true,true],['near-effect',2,false,true],['far-effect',12,false,true],['ambience',2,true,false],['near-repeat',2,true,true]];
    const results=[];
    for(const [name,distance,ambience,event] of cases){
     blocks=[];
     scene=createBudgetedAudioScene({context:c,destination:rec,budget:{total:3,events:1,music:0},families,random:()=>.5,volume:.7});
     check(await scene.events.preload('cabinet'),'Event preload');
     const listener={x:0,y:0},spatial={source:{x:distance*.8,y:distance*.6},listener,referenceDistance:3,maxDistance:40,zone:'interior',occlusion:.12};
     const phaseSeconds=1.25;
     const start=c.currentTime;
     if(ambience){emitter=createDynamicEmitter({context:c,destination:scene.mixer.bus('world'),buffer:rain,volume:.45,spatial:{source:{x:3,y:-2},listener,referenceDistance:5,maxDistance:40,zone:'interior'}});check(await emitter.start({offsetSeconds:phaseSeconds,fadeInSeconds:.025}),'Ambience start');}
     const started=c.currentTime,target=started+.5;
     while(c.currentTime<target)await wait(4);
     let receipt;
     if(event)check(await scene.events.play('cabinet',{gain:.4,priority:4,spatial,onStart:r=>receipt=r})&&receipt,'Runtime event start');
     const anchor=receipt?.time??c.currentTime,first=Math.round((anchor-.2)*sr),length=Math.round(1.5*sr);
     const deadline=performance.now()+5000;
     while(!blocks.length||blocks.at(-1).at+blocks.at(-1).l.length<first+length){
      if(performance.now()>deadline)throw Error('Capture underrun '+name);await wait(30);
     }
     const pcm=new Int16Array(length*2);let copied=0,peak=0,energy=0;
     const windows=[];
     for(const block of blocks){
      const from=Math.max(first,block.at),to=Math.min(first+length,block.at+block.l.length);
      for(let f=from;f<to;f++){
       const j=f-first,k=f-block.at;
       for(const [ch,x] of [block.l[k],block.r[k]].entries()){
        check(Number.isFinite(x)&&Math.abs(x)<1,'Invalid capture PCM');
        pcm[2*j+ch]=Math.round(x*32767);peak=Math.max(peak,Math.abs(x));energy+=x*x;
       }
       copied++;
      }
     }
     check(copied===length&&peak>0,'Incomplete or silent capture '+name+' '+copied);
     for(let i=0;i<length;i+=2400){
      let e=0,n=0;for(let j=i*2;j<Math.min(pcm.length,(i+2400)*2);j++){e+=(pcm[j]/32767)**2;n++}
      windows.push({relativeSeconds:i/sr-.2,rms:Math.sqrt(e/n)});
     }
     const bytes=new Uint8Array(pcm.buffer),chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
     results.push({name,ambience,event,spatial,phaseSeconds,emitterStartClockBefore:start,emitterStartClockAfter:started,targetEventClock:target,eventTimingErrorMs:(anchor-target)*1000,profile:spatialProfile(spatial),receipt,firstFrame:first,frames:length,peak,rms:Math.sqrt(energy/(length*2)),windows,stats:scene.stats,base64:btoa(chunks.join(''))});
     emitter?.destroy();emitter=null;scene.destroy();scene=null;await wait(100);
    }
    rec.disconnect();await c.close();window.result={sampleRate:sr,cases:results};
   }catch(e){emitter?.destroy();scene?.destroy();rec?.disconnect();if(c&&c.state!=='closed')await c.close();window.result={error:String(e),stack:e.stack}}
  };
 });
 await page.click('#start');await page.waitForFunction(()=>window.result,{},{timeout:60000});
 const result=await page.evaluate(()=>window.result);
 if(result.error||errors.length)throw Error(JSON.stringify({result,errors}));
 await mkdir(out,{recursive:true});
 const sr=result.sampleRate,files={};
 for(const c of result.cases){
  const raw=Buffer.from(c.base64,'base64');delete c.base64;
  assert.equal(raw.length,c.frames*4);
  const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(raw.length+36,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(sr,24);h.writeUInt32LE(sr*4,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(raw.length,40);
  const b=Buffer.concat([h,raw]);await writeFile(path.join(out,c.name+'.wav'),b);files[c.name]=sha(b);
 }
 const near=result.cases.find(c=>c.name==='near-effect'),far=result.cases.find(c=>c.name==='far-effect');
 assert(near.rms>far.rms&&near.profile.gain>far.profile.gain);
 for(const [name,b] of Object.entries(sounds))await writeFile(path.join(out,name),b);
 await copyFile(path.join(prior,'perceptual/manifest.json'),path.join(out,'cabinet-manifest.json'));
 await copyFile(path.join(recovery,'soundscape/manifest.json'),path.join(out,'rain-manifest.json'));
 const repeat=result.cases.find(c=>c.name==='near-repeat'),first=result.cases.find(c=>c.name==='near-full');
 const report={...result,nearRepeatRmsRatio:repeat.rms/first.rms,nearRepeatWindowDifferences:first.windows.map((w,i)=>({relativeSeconds:w.relativeSeconds,rmsDifference:repeat.windows[i].rms-w.rms})),files,sourceHashes:Object.fromEntries(Object.entries(sounds).map(([k,b])=>[k,sha(b)])),
   gain:{master:.7,ambience:.45,event:.4},nearFarEffectRmsRatio:near.rms/far.rms,wallMs:performance.now()-started,nodeMaxRssKiB:process.resourceUsage().maxRSS,
   scope:'Actual Chromium AudioWorklet capture after existing scene mixer and compressor; six separately scheduled runs, fixed atmosphere source offset and audio-clock target, timing error reported rather than assuming sample-aligned starts. Timing and nonlinear compression prevent exact subtraction. Relative RMS is not a human audibility verdict. No game integration.'};
 await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
 await copyFile('tools/audio-forge/browser-production-context.mjs',path.join(out,'browser-production-context.mjs'));
}finally{await browser?.close();await new Promise(r=>server.close(r))}
