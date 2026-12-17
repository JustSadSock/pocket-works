import {test,expect} from '@playwright/test';
import {openSetupOptions,choosePrepOption,startPreparedBattle} from './open-setup-options';
import {readAstra} from './astra-save';
async function checkTexture(page:import('@playwright/test').Page){
 const flat=await page.locator('#map').evaluate((canvas:HTMLCanvasElement)=>{
  const {width:w,height:h}=canvas,data=canvas.getContext('2d')!.getImageData(0,0,w,h).data;
  let count=0;
  for(let y=Math.floor(h*.25);y<h*.75-32;y+=32)for(let x=Math.floor(w*.25);x<w*.75-32;x+=32){
   const colors=new Set<number>();
   for(let j=0;j<32;j+=3)for(let i=0;i<32;i+=3){
    const k=((y+j)*w+x+i)*4;colors.add((data[k]<<16)|(data[k+1]<<8)|data[k+2]);
   }
   if(colors.size===1)count++;
  }
  return count;
 });
 expect(flat,'solid 32px blocks inside the battlefield').toBe(0);
}
test('Unified atlas: full field, coherent zoom and physical round',async({page},info)=>{
 test.setTimeout(210000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  localStorage.setItem('pocket-works:banners-of-war:terrain-quality:1','standard');
  const send=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(m:any,...args:any[]){
   if(m?.prepareField)(window as any).__preparedWorker=this;
   if(m?.before?.astraEngineProfile)this.addEventListener('message',({data})=>{
    (window as any).__atlasReply={same:this===(window as any).__preparedWorker,reused:data.profile?.reusedTerrain,ms:data.computeMs,profile:data.profile?.terrainPhysicsSummary,parallel:data.profile?.parallel,error:data.error};
   },{once:true});
   return (send as any).apply(this,[m,...args]);
  };
 });
 await page.goto('/apps/banners-of-war/');
 await page.locator('#home-v6-native').getByRole('button',{name:'Настройки',exact:true}).click();
 const select=page.locator('#terrain-quality-choice');
 await expect(select).toHaveValue('auto');
 expect(await select.locator('option').allTextContents()).toEqual(['Авто','Низкая','Средняя','Высокая','Ультра','Максимальная']);
 await select.selectOption('high');await page.locator('#close').click();
 await openSetupOptions(page,'map');await choosePrepOption(page,'map-preset','forest');await startPreparedBattle(page);
 await expect(page.locator('#atlas-preflight')).toBeHidden({timeout:25000});
 const prep=await page.locator('#map').evaluate(el=>JSON.parse((el as HTMLElement).dataset.preparation||'{}'));
 console.log('PREFLIGHT',info.project.name,JSON.stringify(prep));
 expect(prep.reason).toBe('ready');expect(prep.base).toBe(20);expect(prep.detail).toBeGreaterThan(0);
 const map=page.locator('#map'),status=()=>map.evaluate(c=>JSON.parse((c as HTMLElement).dataset.layeredTerrain||'{}'));
 await expect.poll(async()=>{const s=await status();return s.active&&s.baseTotal>0&&s.baseReady===s.baseTotal},{timeout:45000}).toBe(true);
 expect((await readAstra(page)).state.astraEngineProfile).toBe('astra-vii-atlas-v1');
 await info.attach('full',{body:await page.screenshot(),contentType:'image/png'});
 const zoom=await page.evaluate(async()=>{
  const start=performance.now(),canvas=document.getElementById('map')!;
  for(let i=0;i<9;i++)document.getElementById('plus')!.click();
  let first:{ready:number,total:number,level:number,ms:number}|null=null;
  while(performance.now()-start<15000){
   await new Promise(requestAnimationFrame);
   const s=JSON.parse(canvas.dataset.layeredTerrain||'{}');
   if(!(s.level>2))continue;
   first??={ready:s.ready,total:s.total,level:s.level,ms:performance.now()-start};
   if(s.ready===s.total&&s.level===s.displayLevel)return {first,ms:performance.now()-start};
  }
  return {first,ms:null};
 });
 console.log('ZOOM_RECEIPT',info.project.name,JSON.stringify(zoom));
 expect(zoom.first?.total).toBeGreaterThan(0);
 expect(zoom.first?.ready).toBe(zoom.first?.total);
 await expect.poll(async()=>{const s=await status();return s.displayLevel>2&&s.displayLevel===s.level&&s.ready===s.total},{timeout:65000}).toBe(true);
 const detail=await status();console.log('ATLAS DETAIL',JSON.stringify(detail));expect(detail.errors).toBe(0);
 await info.attach('detail',{body:await page.screenshot(),contentType:'image/png'});
 await checkTexture(page);
 await page.evaluate(()=>{for(let i=0;i<3;i++)document.getElementById('confirm')!.click()});
 await expect(page.locator('#skip')).toBeEnabled({timeout:90000});
 const reply=await page.evaluate(()=>(window as any).__atlasReply);
 expect(reply.error).toBeUndefined();expect(reply.profile.mode).toBe('individualPassage');expect(reply.profile.objects).toBeGreaterThan(0);
 await page.locator('#skip').press('Enter');await expect(page.locator('#round')).toContainText('2');
 expect(reply.same).toBe(true);expect(reply.reused).toBe(true);
 await page.evaluate(()=>{(window as any).__atlasReply=null;for(let i=0;i<2;i++)document.getElementById('confirm')!.click()});
 await expect(page.locator('#skip')).toBeEnabled({timeout:90000});
 const second=await page.evaluate(()=>(window as any).__atlasReply);
 expect(second.same).toBe(true);expect(second.reused).toBe(true);expect(second.error).toBeUndefined();
 console.log('TICK_PARALLEL',JSON.stringify(reply.parallel));
 console.log('PREPARED_CONTOURS',reply.profile.preparedContours??0);
 console.log('WARM_ROUNDS',info.project.name,reply.ms,second.ms);
 await page.locator('#skip').press('Enter');await expect(page.locator('#round')).toContainText('3');
 expect(errors).toEqual([]);
});
for(const name of ['history','editor'])test('Field coverage '+name,async({page},info)=>{
 test.setTimeout(90000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/apps/banners-of-war/');
 await page.locator('#home-v6-native').getByRole('button',{name:name==='history'?'Исторические сражения':'Редактор',exact:true}).click();
 if(name==='history'){await page.locator('#chronicle-id').selectOption('agincourt');await page.locator('#chronicle-launch').click()}
 else await page.locator('#lab-launch').click();
 await expect.poll(async()=>page.locator('#map').evaluate(c=>{const s=JSON.parse((c as HTMLElement).dataset.layeredTerrain||'{}');return s.active&&s.covered===s.total&&s.errors===0}),{timeout:60000}).toBe(true);
 expect((await readAstra(page)).state.astraEngineProfile).toBe('astra-vii-atlas-v1');
 await info.attach(name,{body:await page.screenshot(),contentType:'image/png'});await checkTexture(page);expect(errors).toEqual([]);
});

test('Cold serial, cold parallel and persistent terrain have identical pixels',async({page},info)=>{
 test.setTimeout(180000);
 await page.goto('/apps/banners-of-war/');
 const results=await page.evaluate(async()=>{
  const root='/apps/banners-of-war/';
  const {TerrainPipeline}=await import(root+'research/adaptive-terrain/terrain-pipeline.mjs');
  const {createFordAssault}=await import(root+'custom-battle.js');
  const state=createFordAssault(),width=1200,height=900;
  async function measure(workers:number,persist:boolean){
   const p=new TerrainPipeline({quality:'high',workers,persist});
   const start=performance.now();
   try{
    p.sync(state,{width,height,scope:'trial'});
    const c=document.createElement('canvas');c.width=1024;c.height=1024;
    const g=c.getContext('2d',{willReadFrequently:true})!;
    const pass=async(sx:number,sy:number,ex:number,ey:number,level:number)=>{
     const t=performance.now(),cache=p.native;
     cache.update({sx,sy,ex,ey},level);
     while(cache.plan.some((x:any)=>!cache.cache.has(x.id))){
      if(cache.stats.errors||performance.now()-t>38000)throw Error(JSON.stringify(p.status));
      await new Promise(r=>setTimeout(r,10));
     }
     return Math.round(performance.now()-t);
    };
    const base=await pass(0,0,width,height,2);
    const zoom=await pass(512,384,640,480,16);
    const rect={sx:512,sy:384,ex:640,ey:480};
    g.setTransform(8,0,0,8,-512*8,-384*8);
    const frame=p.begin(g,rect,16);p.finish(g,frame,rect);
    const data=g.getImageData(0,0,1024,768).data;
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).join('.');
    const s=p.status;
    const elapsed=Math.round(performance.now()-start);
    if(persist&&!s.runtime.hits){
     const until=performance.now()+6000;
     while((p.status.queuedWrites??0)<32&&performance.now()<until)await new Promise(r=>setTimeout(r,50));
     await new Promise(r=>setTimeout(r,250));
    }
    return {base,zoom,hash,workers,persist,peak:s.peakConcurrent,hits:s.runtime.hits??0,errors:s.errors,bytes:s.peakAccounted,elapsed};
   }finally{p.dispose()}
  }
  const n=Math.min(4,Math.max(2,navigator.hardwareConcurrency-1));
  return {cpu:navigator.hardwareConcurrency,runs:[await measure(1,false),await measure(n,false),await measure(n,true),await measure(n,true)]};
 });
 console.log('PARALLEL_ATLAS',info.project.name,JSON.stringify({...results,runs:results.runs.map(({hash,...r})=>r)}));
 expect(new Set(results.runs.map(r=>r.hash)).size).toBe(1);
 for(const r of results.runs){expect(r.errors).toBe(0);expect(r.bytes).toBeLessThanOrEqual(112*1048576);expect(r.peak).toBe(r.workers)}
 expect(results.runs[3].hits).toBeGreaterThan(0);
});

test('Generated forest survives page reload and a different seed never reuses its pixels',async({page},info)=>{
 test.setTimeout(150000);
 await page.goto('/apps/banners-of-war/');
 const sample=(seed:string,save:boolean)=>page.evaluate(async({seed,save})=>{
  const root='/apps/banners-of-war/';
  const {TerrainPipeline}=await import(root+'research/adaptive-terrain/terrain-pipeline.mjs');
  const {E}=await import(root+'engine.js');
  const {prepareFreshTerrain}=await import(root+'fresh-terrain.js');
  const {boardCheck}=await import(root+'map-library.js');
  const F=E.forMap(1200,900),s=F.create(seed,['sword','knight'],['spear','archer'],'adaptive','forest');
  prepareFreshTerrain(s,F,{landscape:'forest',seed},boardCheck);
  const p=new TerrainPipeline({quality:'high'});
  const c=document.createElement('canvas');c.width=1200;c.height=900;
  const ctx=c.getContext('2d',{willReadFrequently:true})!,start=performance.now();
  try{
   p.sync(s,{width:1200,height:900,scope:'test'});
   const rect={sx:0,sy:0,ex:1200,ey:900};
   p.native.update(rect,2);
   while(p.status.baseReady!==20){
    if(p.status.errors||performance.now()-start>35000)throw Error(JSON.stringify(p.status));
    await new Promise(r=>setTimeout(r,10));
   }
   const ms=Math.round(performance.now()-start);
   const frame=p.begin(ctx,rect,2);p.finish(ctx,frame,rect);
   const data=ctx.getImageData(0,0,1200,900).data;
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).join('.');
   if(save){
    const until=performance.now()+7000;
    while((p.status.queuedWrites??0)<20&&performance.now()<until)await new Promise(r=>setTimeout(r,50));
    await new Promise(r=>setTimeout(r,400));
   }
   return {hash,ms,hits:p.status.runtime.hits??0,errors:p.status.errors,peak:p.status.peakConcurrent};
  }finally{p.dispose()}
 },{seed,save});
 const a=await sample('atlas-procedural-17',true);
 await page.reload();
 const b=await sample('atlas-procedural-17',false);
 const other=await sample('atlas-procedural-18',false);
 console.log('ATLAS_RELOAD',info.project.name,JSON.stringify([a,b,other].map(({hash,...r})=>r)));
 expect(a.errors+b.errors+other.errors).toBe(0);expect(a.hits).toBe(0);expect(b.hits).toBe(20);
 expect(a.hash).toBe(b.hash);expect(other.hits).toBe(0);expect(a.hash).not.toBe(other.hash);
});

test('Field preparation can be skipped with a stalled texture worker',async({page},info)=>{
 test.setTimeout(70000);
 await page.addInitScript(()=>{
  const send=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(m:any,...args:any[]){
   if(m.type==='tile'&&m.layers)return;
   return (send as any).apply(this,[m,...args]);
  };
 });
 await page.goto('/apps/banners-of-war/');
 await openSetupOptions(page,'map');await choosePrepOption(page,'map-preset','forest');await startPreparedBattle(page,{wait:false});
 await expect(page.locator('#atlas-preflight')).toBeVisible();
 await expect(page.locator('#atlas-preflight-count')).toContainText('участков');
 await info.attach('preparing',{body:await page.screenshot(),contentType:'image/png'});
 const deadline=info.project.name==='desktop-chromium';
 if(!deadline)await page.locator('#atlas-preflight-skip').click();
 await expect(page.locator('#atlas-preflight')).toBeHidden({timeout:25000});
 await expect(page.locator('#battle')).toHaveJSProperty('inert',false);
 await expect(page.locator('#confirm')).toBeEnabled();
 const receipt=await page.locator('#map').evaluate(c=>JSON.parse((c as HTMLElement).dataset.preparation!));
 expect(receipt.reason).toBe(deadline?'deadline':'skipped');
 if(deadline)expect(receipt.ms).toBeGreaterThanOrEqual(19900);
 console.log('PREFLIGHT_EXIT',info.project.name,receipt.reason,receipt.ms);
 await checkTexture(page);
});
test('Compare canopy at 16 pixels per metre across sources',async({page},info)=>{
 await page.goto('/apps/banners-of-war/');
 const result=await page.evaluate(async()=>{
  const root='/apps/banners-of-war/',dir=root+'research/adaptive-terrain/';
  const {E}=await import(root+'engine.js');
  const {chronicles,createHistorical}=await import(root+'chronicles.js');
  const {getBattlefieldRegistry}=await import(root+'battlefield-registry.mjs');
  const {prepareFoliage}=await import(dir+'v71-foliage.mjs');
  const {sharedScene}=await import(dir+'v72-source.mjs');
  const {paintAtlasLandscape}=await import(dir+'painter-grain.mjs');
  const {prepareFreshTerrain}=await import(root+'fresh-terrain.js');
  const {boardCheck}=await import(root+'map-library.js');
  const {visual}=await sharedScene(fetch).load();
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=320;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#aaa274';ctx.fillRect(0,0,960,320);
  const sizes:number[]=[];
  function crop(rows:number[][]){
   const sorted=rows.map(r=>r[2]).sort((a,b)=>a-b);
   const median=sorted[Math.floor(sorted.length/2)];
   sizes.push(median*32);
   const [x,y]=rows.find(r=>r[2]===median)!;
   return {x0:Math.floor(x)-10,y0:Math.floor(y)-10,w:320,h:320,ww:20,hh:20,roi:[0,0,320,320]};
  }
  const grid=crop(visual.trees),alder=prepareFoliage(visual.trees).render(grid);
  const plane=document.createElement('canvas');plane.width=plane.height=320;
  plane.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(alder.rgba.buffer),320,320),0,0);
  ctx.drawImage(plane,0,0);
  const f=E.forMap(1200,900),seed='canopy-scale';
  const forest=f.create(seed,['sword','knight'],['spear','archer'],'adaptive','forest');
  prepareFreshTerrain(forest,f,{landscape:'forest',seed},boardCheck);
  const history=chronicles.map((d:any)=>createHistorical(E,d.id,{scale:'historical'}))
   .find((s:any)=>getBattlefieldRegistry(s,E.forState(s)).trees.length>100);
  for(const s of [forest,history]){
   const F=E.forState(s),registry=getBattlefieldRegistry(s,F);
   const {x0,y0}=crop(registry.trees.map((t:any)=>t.paint));
   let upper:HTMLCanvasElement|undefined;
   paintAtlasLandscape(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box:[x0,y0,20,20],ratio:16,
    pixelWindow:[0,0,320,320],grainMode:'grain',split:(c:HTMLCanvasElement)=>upper=c});
   if(!upper)throw Error('Missing canopy');
   ctx.drawImage(upper,320*(sizes.length-1),0);
  }
  const shades=[0,320,640].map(x=>{
   const pixels=ctx.getImageData(x+120,120,80,80).data;
   const colors=new Set<number>();
   for(let i=0;i<pixels.length;i+=4)colors.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
   return colors.size;
  });
  return {sizes,shades,png:canvas.toDataURL()};
 });
 console.log('CROWN_DIAMETERS_PX',result.sizes);
 expect(Math.min(...result.shades)).toBeGreaterThan(150);
 expect(result.sizes.every(x=>x>0&&Number.isFinite(x))).toBeTruthy();
 await info.attach('Alder-generated-history-16px-m',{body:Buffer.from(result.png.split(',')[1],'base64'),contentType:'image/png'});
});
test('Atlas roofs use physical footprints and stay aligned across tile edges',async({page},info)=>{
 await page.goto('/apps/banners-of-war/');
 const result=await page.evaluate(async()=>{
  const root='/apps/banners-of-war/';
  const {E}=await import(root+'engine.js');
  const {getBattlefieldRegistry}=await import(root+'battlefield-registry.mjs');
  const {paintAtlasLandscape}=await import(root+'research/adaptive-terrain/painter-grain.mjs');
  const {prepareFreshTerrain}=await import(root+'fresh-terrain.js');
  const {boardCheck}=await import(root+'map-library.js');
  const {drawAlderRoad}=await import(root+'alder-road.js');
  const F=E.forMap(1200,900),seed='canopy-scale';
  const s=F.create(seed,['sword'],['spear'],'adaptive','forest');
  prepareFreshTerrain(s,F,{landscape:'forest',seed},boardCheck);
  const houses=getBattlefieldRegistry(s,F).houses;
  const sheet=document.createElement('canvas');sheet.width=960;sheet.height=320;
  const ctx=sheet.getContext('2d')!;
  let covered=0;
  for(const [i,house] of houses.entries()){
   const x=Math.floor(house.x)-10,y=Math.floor(house.y)-10;
   let roofs:HTMLCanvasElement|undefined;
   const ground=paintAtlasLandscape(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box:[x,y,20,20],
    ratio:16,pixelWindow:[0,0,320,320],grainMode:'grain',split:(c:HTMLCanvasElement)=>roofs=c});
   if(!roofs)throw Error('No upper plane');
   const upper=roofs.getContext('2d')!;
   if(upper.getImageData((house.x-x)*16,(house.y-y)*16,1,1).data[3]===255)covered++;
   if(i<3){
    const g=ground.getContext('2d')!;
    g.setTransform(16,0,0,16,-x*16,-y*16);drawAlderRoad(g,s,16,F.riverX,true);
    ctx.drawImage(ground,i*320,0);ctx.drawImage(roofs,i*320,0);
   }
   if(i===0){
    let shifted:HTMLCanvasElement|undefined;
    paintAtlasLandscape(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box:[x+5,y,20,20],
     ratio:16,pixelWindow:[0,0,320,320],grainMode:'grain',split:(c:HTMLCanvasElement)=>shifted=c});
    const a=upper.getImageData(128,128,64,64).data;
    const b=shifted!.getContext('2d')!.getImageData(48,128,64,64).data;
    if(!a.every((v,j)=>v===b[j]))throw Error('Roof changes at the tile edge');
   }
  }
  return {covered,count:houses.length,png:sheet.toDataURL()};
 });
 expect(result.count).toBeGreaterThan(0);expect(result.covered).toBe(result.count);
 await info.attach('village',{body:Buffer.from(result.png.split(',')[1],'base64'),contentType:'image/png'});
});
test('Desktop wheel zoom uses the resting pointer as its off-centre anchor',async({page},info)=>{
 test.setTimeout(90000);
 await page.goto('/apps/banners-of-war/');
 const capable=await page.evaluate(()=>navigator.hardwareConcurrency>=8&&navigator.maxTouchPoints===0&&(navigator as any).deviceMemory>=8);
 test.skip(!capable,'Desktop atlas memory profile');
 await page.setViewportSize({width:1280,height:720});
 await page.locator('#home-v6-native').getByRole('button',{name:'Настройки',exact:true}).click();
 await page.locator('#terrain-quality-choice').selectOption('high');
 await page.locator('#close').click();
 await openSetupOptions(page,'map');await choosePrepOption(page,'map-preset','forest');await startPreparedBattle(page);
 await expect(page.locator('#atlas-preflight')).toBeHidden({timeout:25000});
 const map=page.locator('#map');
 const hover=await map.evaluate((el:any)=>{
  const r=el.getBoundingClientRect(),anchor={clientX:r.left+r.width*.27,clientY:r.top+r.height*.39};
  el.dispatchEvent(new PointerEvent('pointermove',{...anchor,pointerType:'mouse',bubbles:true}));
  return anchor;
 });
 await expect.poll(()=>map.evaluate((el:any)=>{
  const s=JSON.parse(el.dataset.layeredTerrain||'{}');
  return s.focusTotal>0&&s.focusReady===s.focusTotal;
 }),{timeout:15000}).toBe(true);
 const frame=await map.evaluate(async(el:any,p)=>{
  const density=el.paintedCamera.k*el.width/el.clientWidth;
  const t=performance.now();
  el.dispatchEvent(new WheelEvent('wheel',{...p,deltaY:-1000*Math.log(16/density),bubbles:true,cancelable:true}));
  do{
   await new Promise(requestAnimationFrame);
   const s=JSON.parse(el.dataset.layeredTerrain);
   if(s.level===16)return {level:s.displayLevel,total:s.total,ready:s.ready,ms:performance.now()-t};
  }while(performance.now()-t<3000);
  return null;
 },hover);
 console.log('ANCHOR_ZOOM',frame);
 expect(frame?.level).toBe(16);expect(frame?.ready).toBe(frame?.total);
 await info.attach('off-centre-16x',{body:await page.screenshot(),contentType:'image/png'});
});
test('Worker navigation reproduces serial Astra frames and saves',async({page})=>{
 test.setTimeout(120000);
 await page.goto('/apps/banners-of-war/');
 const supported=await page.evaluate(()=>navigator.hardwareConcurrency>=8&&navigator.maxTouchPoints<=1&&((navigator as any).deviceMemory??8)>=6&&typeof Worker!=='undefined');
 test.skip(!supported,'Additional route workers require desktop resources');
 const receipt=await page.evaluate(async()=>{
  const root='/apps/banners-of-war/';
  const {E}=await import(root+'engine.js');
  const {ATLAS_PROFILE}=await import(root+'battlefield-physical.mjs');
  const {prepareFreshTerrain}=await import(root+'fresh-terrain.js');
  const {boardCheck}=await import(root+'map-library.js');
  const F=E.forMap(1200,900),seed='astra8-ridge';
  const before=F.create(seed,['sword','knight'],['spear','archer'],'adaptive','ridge');
  prepareFreshTerrain(before,F,{landscape:'ridge',seed},boardCheck);
  before.astra=true;before.astraEngineProfile=ATLAS_PROFILE;
  const make=()=>new Worker(root+'astra/worker.js',{type:'module'});
  const serial=make(),parallel=make();
  const run=(worker:Worker,id:number)=>new Promise<any>((resolve,reject)=>{
   worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
   worker.onerror=e=>reject(Error(e.message));
   worker.postMessage({before,id,observer:true,orders:{}});
  });
  try{
   parallel.postMessage({prepareField:{terrain:before.terrain,bounds:before.bounds,seed,astraEngineProfile:ATLAS_PROFILE}});
   const timings=[];
   for(let i=0;i<2;i++){
    const a=await run(serial,2*i+1),b=await run(parallel,2*i+2);
    const same=(x:Uint16Array,y:Uint16Array)=>x.length===y.length&&x.every((v,j)=>v===y[j]);
    for(const key of ['state','orders','frames','stats'])if(JSON.stringify(a.result[key])!==JSON.stringify(b.result[key]))throw Error('Different '+key);
    const ta=a.result.trace,tb=b.result.trace;
    if(!same(ta.data,tb.data)||!same(ta.horses.data,tb.horses.data))throw Error('Different replay data');
    timings.push({serial:a.computeMs,parallel:b.computeMs,traffic:b.profile.parallel});
   }
   return timings;
  }finally{serial.terminate();parallel.terminate()}
 });
 console.log('TICK_PARITY',JSON.stringify(receipt));
 for(const r of receipt){
  expect(r.traffic?.remote).toBeGreaterThan(0);
  expect(r.traffic?.fallbacks).toBe(0);
 }
});

// Exercise production setup and dispatch. Keep the random draws reproducible
// across commits, or draw fresh fields with ASTRA_FRESH_MAPS=1.
const randomFields=[
 ['forest','06dda4b1e47ddb19bbdedb79ac92'],
 ['plain','0025236455c30ef791d990fa3754'],
 ['ridge','026755d90ea1c8b470c7a2ab5b63'],
 ['valley','016dbd4ad45fb187c50795b4a845'],
 ['marsh','034474405d763122de7c3a1f5b4d'],
 ['dry-plain','04fa96d05a9c52c2e75290277c07'],
 ['dry-ridge','052a9a20c0b81150d474d81abd0b']
];
for(const [kind,draw] of randomFields) test('Random field dispatch and replay '+kind,async({page},info)=>{
 test.setTimeout(150000);
 await page.addInitScript(()=>{
  const audit=(window as any).__fieldAudit={} as any;
  const send=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(m:any,...args:any[]){
   if(m?.prepareField)audit.worker=this;
   if(m?.before?.astraEngineProfile&&!audit.packet){
    audit.packet=structuredClone(m);
    audit.prepared=this===audit.worker;
    this.addEventListener('message',({data})=>{
     if(data.id===m.id)audit.reply=structuredClone(data);
    },{capture:true,once:true});
   }
   return (send as any).apply(this,[m,...args]);
  };
 });
 await page.goto('/apps/banners-of-war/');
 await openSetupOptions(page,'map');
 const seed=await page.evaluate(({draw,fresh})=>{
  const bytes=Uint8Array.from(draw.match(/../g)!,v=>parseInt(v,16));
  const original=crypto.getRandomValues;
  // Limit entropy control to the map draw, including board validation.
  crypto.getRandomValues=function(buf:any){
   original.call(crypto,buf);
   if(buf instanceof Uint8Array&&buf.length===14){
    if(fresh)buf[0]=bytes[0];else buf.set(bytes);
   }
   return buf;
  };
  try{document.getElementById('map-random')!.click()}
  finally{Reflect.deleteProperty(crypto,'getRandomValues')}
  return (document.getElementById('seed') as HTMLInputElement).value;
 },{draw,fresh:process.env.ASTRA_FRESH_MAPS==='1'});
 expect(seed).toMatch(/^atlas1-[a-z2-9]{13}$/);
 await expect(page.locator('#landscape')).toHaveValue(kind);
 await startPreparedBattle(page);
 await expect.poll(()=>page.locator('#map').evaluate(c=>{
  const s=JSON.parse((c as HTMLElement).dataset.layeredTerrain||'{}');
  return s.active&&s.total>0&&s.covered===s.total&&s.errors===0;
 }),{timeout:45000}).toBe(true);
 await checkTexture(page);
 await info.attach('random-'+kind,{body:await page.screenshot(),contentType:'image/png'});
 await page.evaluate(()=>{for(let i=0;i<3;i++)document.getElementById('confirm')!.click()});
 await page.waitForFunction(()=>!!(window as any).__fieldAudit.reply,null,{timeout:90000});
 const report=await page.evaluate(async()=>{
  const {prepared,packet,reply}=(window as any).__fieldAudit;
  if(reply.error)throw Error(reply.error);
  const {before}=packet;
  const root='/apps/banners-of-war/';
  const {getBattlefieldRegistry}=await import(root+'battlefield-registry.mjs');
  const {E}=await import(root+'engine.js');
  const registry=getBattlefieldRegistry(before,E.forState(before));
  const desktop=navigator.hardwareConcurrency>=8&&navigator.maxTouchPoints<=1&&((navigator as any).deviceMemory??8)>=6;
  const serial=new Worker('/apps/banners-of-war/astra/worker.js',{type:'module'});
  try{
   const ref:any=await new Promise((resolve,reject)=>{
    serial.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
    serial.onerror=e=>reject(Error(e.message));
    serial.postMessage(packet);
   });
   const a=reply.result,b=ref.result;
   for(const k of ['state','frames','orders','stats'])if(JSON.stringify(a[k])!==JSON.stringify(b[k]))throw Error('Different '+k);
   const same=(x:Uint16Array,y:Uint16Array)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
   if(!same(a.trace.data,b.trace.data)||!!a.trace.horses!==!!b.trace.horses||
      a.trace.horses&&!same(a.trace.horses.data,b.trace.horses.data))throw Error('Different replay');
   const p=reply.profile,s=p.terrainPhysicsSummary;
   return {desktop,source:registry.source,trees:registry.trees.length,houses:registry.houses.length,
    seed:before.seed,engine:before.astraEngineProfile,external:!!packet.physicalSnapshot,
    prepared,reused:p.reusedTerrain,mode:s.mode,actors:a.trace.actors.length,objects:s.objects,
    hits:s.navHits,pruned:s.prunedVertices??0,parallel:p.parallel,ms:reply.computeMs,coldSerialMs:ref.computeMs};
  }finally{serial.terminate()}
 });
 console.log('RANDOM_FIELD',kind,JSON.stringify(report));
 expect(report).toMatchObject({seed,source:'native-atlas',engine:'astra-vii-atlas-v1',external:false,prepared:true,reused:true,mode:'individualPassage'});
 expect(report.objects).toBe(report.trees+report.houses);
 expect(report.objects).toBeGreaterThan(0);
 if(process.env.ASTRA_FRESH_MAPS!=='1'&&['forest','ridge'].includes(kind)){
  expect(report.pruned).toBeGreaterThan(0);
  if(report.desktop)expect(report.parallel?.remote).toBeGreaterThan(0);
 }
 expect(report.actors).toBeGreaterThan(1000);
 if(report.parallel)expect(report.parallel.fallbacks).toBe(0);
 await page.locator('#skip').press('Enter');
 await expect(page.locator('#round')).toContainText('2');
});
