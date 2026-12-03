import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {withPreview,saved,receipt} from './browser-helpers.mjs';

const out=resolve(process.env.BOW_INTEGRATED_OUTPUT||'quality-artifacts/relief-restoration','chromium-restoration');
const viewport={width:1440,height:900};
const details={engine:'chromium',layout:'desktop',viewport,targetSha:process.env.GITHUB_SHA||null,errors:[],stages:[],samples:[]};
await mkdir(out,{recursive:true});

async function comparePNGs(page,a,b){
 const sources=await Promise.all([a,b].map(async path=>'data:image/png;base64,'+(await readFile(path)).toString('base64')));
 return page.evaluate(async sources=>{
  const images=await Promise.all(sources.map(src=>new Promise((ok,fail)=>{const image=new Image();image.onload=()=>ok(image);image.onerror=fail;image.src=src})));
  const [a,b]=images;if(a.width!==b.width||a.height!==b.height)throw Error('Matched PNG dimensions differ');
  const canvas=document.createElement('canvas');canvas.width=a.width;canvas.height=a.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(a,0,0);const x=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(b,0,0);const y=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let changed=0,sum=0;
  for(let i=0;i<x.length;i+=4){
   const d=Math.max(Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2]));
   if(d>12)changed++;
   sum+=Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]);
  }
  return {width:canvas.width,height:canvas.height,changedFraction:changed/(canvas.width*canvas.height),meanAbsoluteChannelError:sum/(canvas.width*canvas.height*3),threshold:12};
 },sources);
}

try{
 await withPreview(process.env.BOW_ART_OUTPUT,chromium,async({browser,url})=>{
  const context=await browser.newContext({viewport,deviceScaleFactor:1});
  const page=await context.newPage();
  page.on('pageerror',error=>details.errors.push(error.message));
  const tap=async selector=>{
   const element=page.locator(selector);await element.scrollIntoViewIfNeeded();
   assert(await element.isVisible()&&await element.isEnabled(),'Unavailable native control: '+selector);
   await element.click();
  };
  const phase=value=>page.waitForFunction(value=>window.integratedQA?.receipt()?.phase===value,value,{timeout:120000});
  const tick=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  async function settle(backend='relief-cache'){
   await tick();
   await page.waitForFunction(({backend})=>{
    const r=window.integratedQA?.receipt();
    return r?.art&&r.immutable&&r.composition==='command-hud'&&r.stats?.terrain?.uncovered===0&&r.stats?.terrain?.miss===0&&r.stats?.terrain?.detailReady!==false&&r.stats?.fieldStyle==='alder-relief'&&r.stats?.terrain?.backend===backend;
   },{backend},{timeout:90000});
   const r=await receipt(page);assert(r.roundTripMax<.01);return r;
  }
  try{
   await page.goto(url+'?view=candidate&commandStyle=field&interfaceArt=command-hud&battlefield=alder-reach&surface=relief&review=1&compositionReview=1');
   await page.waitForFunction(()=>window.integratedQA?.ready===true);
   await page.locator('#seed').fill('Alder Reach');
   await page.locator('#front').selectOption('field');
   await page.locator('#landscape').selectOption('alder-reach');
   await page.locator('#objective').selectOption('time');
   await page.locator('#duration').selectOption('360');
   await page.locator('#visibility').selectOption('open');
   for(const side of [0,1]){await page.locator('#army-side').selectOption(String(side));await tap('#compact')}
   await page.locator('#army-side').selectOption('0');
   await tap('#start');await phase('deploy');await settle();
   await tap('#confirm');await phase('plan');await tap('#fit');await settle();
   await tap('#integrated-camera');await settle();await tap('#plus');await settle();

   const before=await receipt(page),authority=await page.evaluate(()=>window.integratedQA.compositionFrame()),save=await saved(page);
   const layout=await page.evaluate(()=>{
    const map=document.getElementById('map'),r=map.getBoundingClientRect();
    return {viewport:{width:innerWidth,height:innerHeight},rect:{width:r.width,height:r.height},backing:{width:map.width,height:map.height},deviceDpr:devicePixelRatio,effectiveDpr:map.width/Math.max(1,r.width),userAgent:navigator.userAgent,brands:navigator.userAgentData?.brands||null};
   });
   details.layout=layout;details.cameraBefore=before.camera;
   assert.deepEqual(layout.backing,{width:1440,height:900});assert.equal(layout.deviceDpr,1);assert.equal(layout.effectiveDpr,1);

   await page.evaluate(()=>{
    const trace={active:true,frames:[],samples:[],stages:[],previous:0,previousStage:window.integratedQA.reliefDetailStep()?.serial};
    window.__detailTrace=trace;
    function read(now){
     if(!trace.active)return;
     trace.frames.push(now);
     const stage=window.integratedQA.reliefDetailStep();
     if(stage&&trace.previousStage!==stage.serial){trace.previousStage=stage.serial;trace.stages.push(stage)}
     const sample=window.integratedQA.compositionSample();
     if(sample&&sample.sequence!==trace.previous){trace.previous=sample.sequence;trace.samples.push({at:now,...sample})}
     requestAnimationFrame(read);
    }
    requestAnimationFrame(read);
   });
   const map=page.locator('#map'),box=await map.boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.46;
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+35,y+17);await page.mouse.up();
   const stop=await page.evaluate(()=>performance.now());
   await page.waitForFunction(()=>window.integratedQA.compositionSample()?.quality==='motion-preview');
   const settled=await settle();
   const trace=await page.evaluate(()=>{const t=window.__detailTrace;t.active=false;return t});
   const native=trace.samples.find(sample=>sample.at>=stop&&sample.detailReady&&Math.hypot(sample.camera.o.x-settled.camera.o.x,sample.camera.o.y-settled.camera.o.y)<.01);
   assert(native,'No native-density frame on the restoration timeline');
   const restorationFrames=trace.frames.filter(at=>at>=stop&&at<=native.at);
   const intervals=restorationFrames.slice(1).map((at,i)=>at-restorationFrames[i]);
   const steps=trace.stages,submissions=new Map();
   for(const stage of steps){
    const index=stage.detailStripIndex;
    if(index){
     const record=submissions.get(index)||{};
     Object.assign(record,{
      width:stage.detailStripWidth||record.width,
      rows:stage.detailStripRows||record.rows,
      pixels:stage.detailStripPixels||record.pixels,
      polls:Math.max(record.polls||0,stage.detailFencePolls||0,stage.completedFencePolls||0),
      fenceMs:stage.completedFenceElapsedMs||record.fenceMs||0,
      getBufferSubDataMs:stage.getBufferSubDataMs||record.getBufferSubDataMs||0,
      publishMs:stage.detailPublishMs||record.publishMs||0
     });
     submissions.set(index,record);
    }
    if(stage.completedStripIndex){
     const record=submissions.get(stage.completedStripIndex)||{};
     Object.assign(record,{
      width:stage.completedStripWidth,rows:stage.completedStripRows,pixels:stage.completedStripPixels,
      polls:stage.completedFencePolls,fenceMs:stage.completedFenceElapsedMs,
      getBufferSubDataMs:stage.getBufferSubDataMs,publishMs:stage.detailPublishMs
     });
     submissions.set(stage.completedStripIndex,record);
    }
   }
   const strips=[...submissions.entries()].sort((a,b)=>a[0]-b[0]).map(([index,record])=>({index,...record}));
   const first=steps.find(stage=>stage.detailWidth&&stage.detailHeight);
   const restoreMs=native.at-stop,maxStageMs=Math.max(0,...steps.map(stage=>stage.detailStepMs||0)),maxRafMs=Math.max(0,...intervals);
   details.motionTransition={
    restoreMs,maxStageMs,maxRafMs,stopAt:stop,nativeAt:native.at,steps,strips,intervals,
    totalPolls:strips.reduce((sum,strip)=>sum+(strip.polls||0),0),
    runtimeBudgetPixels:first?.detailBudgetPixels,width:first?.detailWidth,height:first?.detailHeight,dpr:first?.detailDpr,
    workPixels:first?.detailWorkPixels,reusedPixels:first?.detailReusedPixels,regions:first?.detailRegionCount,
    stripCount:first?.detailStripCount,gpuTimerStatus:first?.detailGpuTimerStatus,quality:native.quality
   };
   assert.equal(details.motionTransition.runtimeBudgetPixels,294912);
   assert.equal(details.motionTransition.width,1440);assert.equal(details.motionTransition.height,900);assert.equal(details.motionTransition.dpr,1);
   assert.equal(details.motionTransition.workPixels,55385);assert.equal(details.motionTransition.reusedPixels,1240615);
   assert.equal(details.motionTransition.regions,2);assert.equal(details.motionTransition.stripCount,2);
   assert(restoreMs<=1000,'Native detail restoration exceeded 1000 ms: '+restoreMs);
   assert(maxStageMs<=50,'A preparation stage exceeded 50 ms: '+maxStageMs);
   assert(maxRafMs<=50,'A painted RAF interval exceeded 50 ms: '+maxRafMs);
   assert.equal(native.detailReady,true);assert.equal(native.quality,'native-density');
   assert.deepEqual(await saved(page),save,'Battle save changed during camera restoration');
   assert.deepEqual(await page.evaluate(()=>window.integratedQA.compositionFrame()),authority,'Authoritative frame changed during camera restoration');
   details.cameraAfter=settled.camera;details.cameraDriftPx=Math.hypot(native.camera.o.x-settled.camera.o.x,native.camera.o.y-settled.camera.o.y);
   assert(details.cameraDriftPx<.1);

   const cachePNG=resolve(out,'relief-cache-settled.png'),directPNG=resolve(out,'relief-direct-settled.png');
   await page.screenshot({path:cachePNG});
   await page.evaluate(()=>window.integratedQA.setReliefPipeline('direct'));
   await settle('relief-direct');await page.screenshot({path:directPNG});
   details.pixelParity=await comparePNGs(page,cachePNG,directPNG);
   assert(details.pixelParity.changedFraction<=.05,'Native detail differs from direct renderer: '+details.pixelParity.changedFraction);
   await page.evaluate(()=>window.integratedQA.setReliefPipeline('cache'));
   const restored=await settle('relief-cache');
   assert.deepEqual(restored.camera,settled.camera);
   assert.equal(details.errors.length,0,JSON.stringify(details.errors));
   details.passed=true;
  }finally{await context.close()}
 });
}catch(error){details.failure=error.stack;throw error}
finally{await writeFile(resolve(out,'relief-restoration-receipt.json'),JSON.stringify(details,null,2))}
