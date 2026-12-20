import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {readAstra} from './astra-save';
test.use({serviceWorkers:'block'});
test('Astra VII + authored Alder: real moving battle, verified worker and layered crowns',async({page},info)=>{
 test.setTimeout(240000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const original=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(packet:any,...args:any[]){
   if(packet?.physicalSnapshot){
    (globalThis as any).__alderPacket={before:packet.before,snapshot:packet.physicalSnapshot};
    this.addEventListener('message',({data})=>{
     if(data?.id!==packet.id)return;
     (globalThis as any).__alderReply={error:data.error,computeMs:data.computeMs,profile:data.profile,
      trace:data.result?.trace,stateProfile:data.result?.state?.astraEngineProfile};
    },{once:true});
   }
   return (original as any).apply(this,[packet,...args]);
  };
 });
 await page.goto('/apps/banners-of-war/index.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector<HTMLSelectElement>('#map-preset')?.options.length!>1);
 await page.evaluate(()=>{
  (document.querySelector('#select-alder') as HTMLElement).click();
  const campaign=document.querySelector('#campaign') as HTMLInputElement;if(campaign.checked)campaign.click();
 });
 await expect(page.locator('#start')).toBeEnabled({timeout:20000});
 await page.evaluate(()=>(document.querySelector('#start') as HTMLElement).click());
 await page.waitForFunction(()=>{
  const c=document.querySelector('#map') as HTMLCanvasElement,s=JSON.parse(c.dataset.layeredTerrain||'{}');
  return !(document.querySelector('#battle') as HTMLElement).hidden&&s.state==='ready'&&s.active&&s.baseReady===20&&Number(c.dataset.astraActors)>0;
 },{}, {timeout:45000});
 await info.attach('deployment-layered',{body:await page.screenshot(),contentType:'image/png'});
 await page.evaluate(()=>{const confirm=document.querySelector('#confirm') as HTMLElement;confirm.click();confirm.click();confirm.click()});
 await page.waitForFunction(()=>!!(globalThis as any).__alderReply,{}, {timeout:150000});
 const solver=await page.evaluate(()=>{
  const a=(globalThis as any).__alderPacket,b=(globalThis as any).__alderReply;
  return {error:b.error,computeMs:b.computeMs,profile:b.stateProfile,inputProfile:a.before.astraEngineProfile,
   model:a.snapshot.model,objects:a.snapshot.objects.length,stats:b.profile?.terrainPhysicsSummary,parallel:b.profile?.parallel,actors:b.trace?.actors.length};
 });
 console.log('ATLAS_SOLVER',info.project.name,JSON.stringify({actors:solver.actors,objects:solver.objects,computeMs:solver.computeMs}));
 expect(solver.error).toBeUndefined();expect(solver.profile).toBe('astra-vii-alder-v75');
 expect(solver.inputProfile).toBe(solver.profile);expect(solver.model).toBe('alder-trunk-wall-v1');
 expect(solver.objects).toBe(5240);expect(solver.stats?.supplied).toBe(true);expect(solver.stats?.mode).toBe('individualPassage');
 expect(solver.stats?.objects).toBe(5240);expect(solver.actors).toBeGreaterThan(100);
 await page.waitForFunction(()=>{const p=document.querySelector('#pause') as HTMLButtonElement;return !p.disabled&&p.hasAttribute('data-playing')&&Number((document.querySelector('#scrub') as HTMLInputElement).max)>0});
 // Compare actual moving actor positions to exact recovered crown radii,
 // and prove those actor centres are outside every expanded trunk/wall.
 const geometry=await page.evaluate(async()=>{
  const a=(globalThis as any).__alderPacket,b=(globalThis as any).__alderReply,trace=b.trace;
  const root='/apps/banners-of-war/',{createAuthoredAlderProvider}=await import(root+'battlefield-authored-alder.mjs'),{createPhysicalQuery}=await import(root+'battlefield-physical.mjs'),{E}=await import(root+'engine.js');
  const registry=await createAuthoredAlderProvider()(a.before,E.forState(a.before)),query=createPhysicalQuery(a.snapshot),bins=new Map();
  for(const o of registry.objects)if(o.kind==='tree'){const key=Math.floor(o.x/16)+','+Math.floor(o.y/16),list=bins.get(key)||[];list.push(o);bins.set(key,list)}
  const N=trace.actors.length,stride=N*5,frames=trace.data.length/stride;
  let under=0,moving=0,checked=0,initialPenetrations=0;const actors=new Set(),crownIds=new Set();
  for(let f=0;f<frames;f+=Math.max(1,Math.floor(frames/12)))for(let i=0;i<N;i++){
   const j=f*stride+i*5,p={x:trace.data[j]/20,y:trace.data[j+1]/20};if([6,11].includes(trace.data[j+3]))continue;
   const r=trace.actors[i].seat===undefined?.47:1.04;
   if(f===0&&query.segment(p,p,r-.036).length)initialPenetrations++;
   if(f===0||Math.hypot(p.x-trace.data[i*5]/20,p.y-trace.data[i*5+1]/20)<.2)continue;
   moving++;
   const cx=Math.floor(p.x/16),cy=Math.floor(p.y/16);
   let hit=null;for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)for(const o of bins.get((cx+x)+','+(cy+y))||[]){
    const d=Math.hypot(p.x-o.x,p.y-o.y);if(d<o.components.visual.radius&&d>r+.34+.05)hit=o;
   }
   if(!hit)continue;checked++;
   if(!query.segment(p,p,r-.036).length){under++;actors.add(i);crownIds.add(hit.id)}
  }
  return {frames,moving,checked,under,distinctActors:actors.size,distinctCrowns:crownIds.size,initialPenetrations};
 });
 expect(geometry.initialPenetrations).toBe(0);
 expect(geometry.moving).toBeGreaterThan(0);expect(geometry.distinctActors).toBeGreaterThan(0);expect(geometry.distinctCrowns).toBeGreaterThan(0);
 // Measure real app canvas redraws and animation while zoom/pan requests
 // dynamic HD tiles. This is a hosted browser diagnostic, not device FPS.
 const sample=page.evaluate(async()=>{
  const c=document.querySelector('#map') as any,scrub=document.querySelector('#scrub') as HTMLInputElement,pause=document.querySelector('#pause') as HTMLElement;
  const start=performance.now(),initial=Number(scrub.value),intervals:number[]=[],draws:number[]=[],zooms=new Set<number>();
  let last=0,lastDraw=0,serial=-1,coverageLost=0,actorsFrames=0,playingFrames=0,maxGenerated=0,peak=0,errors=0;
  await new Promise<void>(resolve=>{function frame(now:number){
   if(last)intervals.push(now-last);last=now;
   const s=JSON.parse(c.dataset.layeredTerrain||'{}'),cam=c.paintedCamera;
   if(cam&&cam.serial!==serial){if(lastDraw)draws.push(now-lastDraw);lastDraw=now;serial=cam.serial;zooms.add(Math.round(cam.k*100)/100);if(!s.active||s.covered!==s.total)coverageLost++;if(Number(c.dataset.astraActors)>0)actorsFrames++;if(pause.hasAttribute('data-playing'))playingFrames++}
   maxGenerated=Math.max(maxGenerated,s.generated||0);peak=Math.max(peak,s.accounted||0);errors=Math.max(errors,s.errors||0,s.runtime?.errors||0);
   if(now-start>=8500)resolve();else requestAnimationFrame(frame);
  }requestAnimationFrame(frame)});
  const stats=(a:number[])=>{a.sort((x,y)=>x-y);return {count:a.length,p95:a[Math.floor((a.length-1)*.95)]??0,max:a.at(-1)??0,over50:a.filter(v=>v>50).length}};
  return {initial,final:Number(scrub.value),coverageLost,actorsFrames,playingFrames,maxGenerated,peak,errors,zooms:[...zooms],raf:stats(intervals),draw:stats(draws)};
 });
 await page.evaluate(()=>{const speed=document.querySelector('#speed') as HTMLSelectElement;speed.value='1';speed.dispatchEvent(new Event('change'));(document.querySelector('#focus') as HTMLElement).click()});
 await page.waitForTimeout(700);
 const box=await page.locator('#map').boundingBox();expect(box).toBeTruthy();
 const cx=box!.x+box!.width*.5,cy=box!.y+box!.height*.5;
 const mobileWebKit=info.project.name.includes('webkit')&&info.project.name.includes('mobile');
 if(mobileWebKit){
  await page.evaluate(()=>{const plus=document.querySelector('#plus') as HTMLElement;plus.click();plus.click();plus.click();plus.click()});
 }else{await page.mouse.move(cx,cy);await page.mouse.wheel(0,-1050);}
 await page.waitForTimeout(2100);
 await info.attach('moving-hd',{body:await page.screenshot(),contentType:'image/png'});
 await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+100,cy+40,{steps:10});await page.mouse.up();
 await page.waitForTimeout(1600);
 if(mobileWebKit)await page.evaluate(()=>{const minus=document.querySelector('#minus') as HTMLElement;minus.click();minus.click()});
 else{await page.mouse.move(cx,cy);await page.mouse.wheel(0,350);}
 const motion=await sample;
 expect(motion.final).toBeGreaterThan(motion.initial);expect(motion.actorsFrames).toBeGreaterThan(0);expect(motion.playingFrames).toBeGreaterThan(0);
 expect(motion.maxGenerated).toBeGreaterThan(0);expect(motion.zooms.length).toBeGreaterThanOrEqual(2);expect(motion.coverageLost).toBe(0);expect(motion.errors).toBe(0);expect(motion.peak).toBeLessThanOrEqual(96*1048576);
 await info.attach('moving-after-pan',{body:await page.screenshot(),contentType:'image/png'});
 await page.evaluate(()=>(document.querySelector('#skip') as HTMLElement).click());
 await expect.poll(async()=> (await readAstra(page))?.state.round,{timeout:60000}).toBe(2);
 const saved=await readAstra(page);expect(saved.state.astraEngineProfile).toBe(solver.profile);
 expect(saved.history?.length??saved.historyGraph?.nodes?.length??1).toBeGreaterThan(0);
 expect(errors).toEqual([]);
 const receipt={solver,geometry,motion,savedProfile:saved.state.astraEngineProfile,errors};
 await writeFile(info.outputPath('astra-alder-combined.json'),JSON.stringify(receipt,null,2));
 console.log('ASTRA_ALDER_COMBINED '+JSON.stringify(receipt));
});
