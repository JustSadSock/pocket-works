import {test,expect,type Page} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {openSetupOptions,choosePrepOption,startPreparedBattle} from '../../qa/open-setup-options';
import {setAtlasDisclosure} from '../../qa/atlas-position';
const root='/apps/banners-of-war/',slot='pocket-works:banners-of-war:battle:1';
const status=(page:Page)=>page.locator('#map').evaluate(m=>JSON.parse((m as HTMLElement).dataset.terrainPilot||'null'));
async function activate(page:Page,selector:string){const e=page.locator(selector);if(await page.evaluate(()=>navigator.maxTouchPoints>0))await e.tap();else await e.click()}
async function settle(page:Page,mode:string){
 if(mode==='original'){await expect.poll(()=>status(page)).toBeNull();return}
 await expect.poll(async()=>{const s=await status(page);return s?.source==='native'&&!s.error&&s?.preparation?.requested>0&&s.preparation.ready===s.preparation.requested},{timeout:35000}).toBe(true);
}
async function capture(page:Page,action:()=>Promise<void>,duration=90){
 // Keep actual RAF intervals, painted serial changes and CPU phase measures
 // separately. RAF callbacks alone do not certify presented GPU frames.
 await page.evaluate(n=>{
  const w=window as any,m=document.querySelector<HTMLCanvasElement>('#map')!;
  const result:any={raf:[],paintSerial:[],measure:[],sizes:[],start:performance.now(),done:false};
  w.__terrainComparison=result;
  const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.name.startsWith('banners:'))result.measure.push({name:e.name,duration:e.duration,startTime:e.startTime})});
  observer.observe({entryTypes:['measure']});
  let last:number|null=null;const tick=(t:number)=>{
   const camera=(m as any).paintedCamera;
   if(last!==null){result.raf.push(t-last);result.paintSerial.push(camera?.serial??null);result.sizes.push([m.width,m.height])}
   last=t;
   if(result.raf.length<n)requestAnimationFrame(tick);else{result.end=performance.now();result.endCamera=camera;result.endCamera={k:camera?.k,o:camera?.o,serial:camera?.serial};result.done=true;observer.disconnect()}
  };requestAnimationFrame(tick);
 },duration);
 await action();
 await page.waitForFunction(()=> (window as any).__terrainComparison?.done,{},{timeout:60000});
 return page.evaluate(()=> (window as any).__terrainComparison);
}
function summarize(data:any){
 const mean=(a:number[])=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
 const p95=(a:number[])=>a.length?a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1]:null;
 const m=mean(data.raf);
 return {rafMeanMs:m,rafP95Ms:p95(data.raf),rafMaxMs:Math.max(...data.raf),rafHz:m?1000/m:null,
 paintedSerialChanges:data.paintSerial.slice(1).filter((x:number,i:number)=>x!==data.paintSerial[i]).length,
 canvasStart:data.sizes[0],canvasEnd:data.sizes.at(-1),
 cpu:Object.fromEntries([...new Set<string>(data.measure.map((m:any)=>m.name))].map(name=>{const v=data.measure.filter((x:any)=>x.name===name).map((x:any)=>x.duration);return [name,{count:v.length,mean:mean(v),p95:p95(v)}]}))};
}
// Performance sampling must not compete with automated video/trace capture. Screenshots and raw receipts remain.
test.use({trace:'off',video:'off'});
for(const mode of ['original','low','high','high-viewport','high-device'])test('V20 matched generated battle · '+mode,async({page},info)=>{
 test.setTimeout(230000);const errors:string[]=[],rows:any[]=[];page.on('pageerror',e=>errors.push(e.message));
 const receipt:any={mode,browser:info.project.name,rows,errors};
 const persist=async()=>{await writeFile(info.outputPath('matched-terrain.json'),JSON.stringify(receipt,null,2))};
 try{
 await page.goto(root+'?terrainLOD='+(mode==='high-viewport'?'high&terrainViewport=1':mode==='high-device'?'high&terrainDeviceBlit=1':mode));
 await openSetupOptions(page,'map');await choosePrepOption(page,'front','field');await choosePrepOption(page,'landscape','dry-plain');await openSetupOptions(page,'map');
 await page.locator('#seed').fill('atlas1-92ye9ygzfed2s');await startPreparedBattle(page);
 await expect(page.locator('#phase')).toContainText('Развёртывание');
 const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),slot);
 expect(saved.state.seed).toBe('atlas1-92ye9ygzfed2s');
 receipt.fixture={seed:saved.state.seed,units:saved.state.units.map((u:any)=>({id:u.id,type:u.type,n:u.n,x:u.x,y:u.y,side:u.side})),bounds:saved.state.bounds,terrainKind:saved.state.terrain.kind};
 await setAtlasDisclosure(page,'tools');await activate(page,'#focus');await setAtlasDisclosure(page,'tools',false);
 await settle(page,mode);
 receipt.focus=await status(page);await page.screenshot({path:info.outputPath('focus.png')});await persist();
 // Match the native pan in CSS pixels; use real browser pointer input. On the
 // mobile-sized WebKit host this is a mouse drag, not a physical touch trace.
 const pt=await page.locator('#map').evaluate((el:any)=>{const r=el.getBoundingClientRect(),a=el.paintedCamera.area;for(const xf of [.45,.55,.35,.65])for(const yf of [.45,.55,.35,.65]){const x=r.left+a.x+a.w*xf,y=r.top+a.y+a.h*yf;if(document.elementFromPoint(x,y)===el)return {x,y}}throw Error('no unoccluded camera input')});
 const before=await page.locator('#map').evaluate((el:any)=>el.paintedCamera.o);
 const pan=await capture(page,async()=>{
  await page.mouse.move(pt.x,pt.y);await page.mouse.down();
  try{for(let i=1;i<=36;i++){await page.mouse.move(pt.x+Math.sin(i*Math.PI/18)*100,pt.y+Math.sin(i*Math.PI/36)*40);await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>r())))}}finally{await page.mouse.up()}
 },100);
 const moved=pan.paintSerial.filter((x:number,i:number)=>i>0&&x!==pan.paintSerial[i-1]).length;
 expect(moved).toBeGreaterThan(5);
 rows.push({phase:'pan',summary:summarize(pan),raw:pan});await persist();
 // Recenter using the identical UI action and wait for the selected working
 // set so the playback comparison is not a cold-versus-warm comparison.
 await setAtlasDisclosure(page,'tools');await activate(page,'#focus');await setAtlasDisclosure(page,'tools',false);await settle(page,mode);
 await activate(page,'#confirm');await expect(page.locator('#phase')).toContainText('Планирование');
 await activate(page,'#confirm');await activate(page,'#confirm');await expect(page.locator('#playback')).toBeVisible({timeout:60000});
 const playback=await capture(page,async()=>{},90);
 const viewport=await page.locator('#map').evaluate(m=>JSON.parse((m as HTMLElement).dataset.terrainViewport||'null'));
 rows.push({phase:'playback',summary:summarize(playback),raw:playback,pilot:await status(page),viewport});await persist();
 if(mode==='high-device'){expect((await status(page))?.deviceFrames).toBeGreaterThan(0)}
 if(mode==='high-viewport'){expect(viewport?.hits).toBeGreaterThan(0);expect(viewport.bytes).toBeLessThanOrEqual(8*1048576)}
 await page.screenshot({path:info.outputPath('playback.png')});
 await activate(page,'#skip');await expect(page.locator('#round')).toContainText('2');expect(errors).toEqual([]);
 }finally{await persist();console.log('TERRAIN_MATCHED '+JSON.stringify({mode,browser:info.project.name,fixture:receipt.fixture?.seed,rows:rows.map(x=>({phase:x.phase,...x.summary,viewport:x.viewport})),errors}))}
});

test('V21 viewport raster parity on actual Canvas',async({page},info)=>{
 await page.goto(root);
 const result=await page.evaluate(async()=>{
  const {TerrainViewport}=await import('/apps/banners-of-war/research/adaptive-terrain/terrain-viewport.mjs');
  const canvas=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const base=canvas(96,64),g=base.getContext('2d')!;const gradient=g.createLinearGradient(0,0,96,64);gradient.addColorStop(0,'#52653b');gradient.addColorStop(1,'#d1bf8b');g.fillStyle=gradient;g.fillRect(0,0,96,64);
  g.fillStyle='#294842';for(let i=0;i<12;i++)g.fillRect(i*7,10+i,3,20);
  const detail=canvas(128,128),d=detail.getContext('2d')!;d.fillStyle='#88966a';d.fillRect(0,0,128,128);d.strokeStyle='#a99e6d';for(let i=0;i<128;i+=9){d.beginPath();d.moveTo(i,0);d.lineTo(0,i);d.stroke()}
  const results:any[]=[];
  for(const matrix of [[2,0,0,2,7,9],[2.35,0,0,2.35,-12.7,8.2],[0,1.85,-1.85,0,136.3,2.6]]){
   const A=canvas(220,160),B=canvas(220,160),a=A.getContext('2d')!,b=B.getContext('2d')!,V=new TerrainViewport();
   const paint=(x:CanvasRenderingContext2D)=>{x.drawImage(base,0,0);x.save();x.beginPath();x.rect(16,16,32,32);x.clip();x.drawImage(detail,16,16,32,32);x.restore();return true};
   const prep=(x:CanvasRenderingContext2D)=>{x.setTransform(1,0,0,1,0,0);x.fillStyle='#8d9872';x.fillRect(0,0,220,160);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='medium';x.setTransform(...matrix as [number,number,number,number,number,number])};
   prep(a);paint(a);const x=a.getImageData(0,0,220,160).data;
   for(let i=0;i<3;i++){prep(b);V.draw(b,{width:220,height:160,base,key:[1]},paint)}
   const y=b.getImageData(0,0,220,160).data;let max=0,sum=0,changed=0;for(let i=0;i<x.length;i++){const delta=Math.abs(x[i]-y[i]);max=Math.max(max,delta);sum+=delta;if(delta)changed++}
   results.push({matrix,channels:x.length,max,mae:sum/x.length,changed,hits:V.status.hits});V.dispose();
  }return results;
 });
 await writeFile(info.outputPath('viewport-parity.json'),JSON.stringify(result,null,2));
 console.log('TERRAIN_VIEWPORT_PARITY '+JSON.stringify(result));
 for(const r of result){expect(r.hits).toBe(1);expect(r.mae).toBeLessThanOrEqual(.05);expect(r.max).toBeLessThanOrEqual(3)}
});

test('V23 device-coordinate tile blits preserve gutters and transition pixels',async({page},info)=>{
 await page.goto(root);
 const result=await page.evaluate(async()=>{
  const {AdaptiveTiles,tilesFor}=await import('/apps/banners-of-war/research/adaptive-terrain/adaptive-tiles.mjs');
  const {checkDeviceBlit}=await import('/apps/banners-of-war/research/adaptive-terrain/device-blit.test.mjs');
  const width=160,height=128,full={sx:0,sy:0,ex:width,ey:height},rect={sx:0,sy:0,ex:120,ey:100};
  const bank:any[]=[];
  for(const l of [2,4,8])for(const t of tilesFor(full,width,height,l)){
   const c=document.createElement('canvas');c.width=t.w*l+8;c.height=t.h*l+8;const g=c.getContext('2d')!,data=g.createImageData(c.width,c.height);
   for(let y=0,i=0;y<c.height;y++)for(let x=0;x<c.width;x++,i+=4){
    const wx=t.x+(x-3.5)/l,wy=t.y+(y-3.5)/l;
    data.data[i]=Math.round(118+36*Math.sin(wx*.19+wy*.05));data.data[i+1]=Math.round(140+28*Math.cos(wy*.17-wx*.07));data.data[i+2]=Math.round(76+22*Math.sin(wx*.34)*Math.cos(wy*.13));data.data[i+3]=255;
   }
   g.putImageData(data,0,0);bank.push({t,bitmap:await createImageBitmap(c)});
  }
  const rows:any[]=[];
  for(const phase of ['resident','parent-fade','downsample'])for(const matrix of [[3,0,0,3,5,7],[3.47,0,0,3.47,-11.23,8.91],[1.83,0,0,2.14,2.5,-3.5],[0,2.5,-2.5,0,270.2,3.8]]){
   const make=(device:boolean)=>{
    const a=new AdaptiveTiles({deviceBlit:device,budget:48*1048576,limit:8});a.state={};a.width=width;a.height=height;a.level=8;
    for(const {t,bitmap} of bank){if(phase==='resident'&&t.level!==8||phase==='parent-fade'&&t.level===8&&(t.i+t.j)%2===1)continue;
     const proxy=bitmap;const bytes=bitmap.width*bitmap.height*4;a.cache.items.set(t.id,{tile:t,bitmap:proxy,bytes,now:phase==='parent-fade'&&t.level===8?940:0});a.cache.bytes+=bytes;
    }return a;
   };
   const frame=(a:any)=>{const c=document.createElement('canvas');c.width=480;c.height=360;const g=c.getContext('2d')!;g.fillStyle='#8d9872';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='medium';g.setTransform(...matrix as [number,number,number,number,number,number]);const receipt=a.draw(g,rect,phase==='downsample'?3:8,1000);return {pixels:g.getImageData(0,0,c.width,c.height).data,receipt}};
   const A=make(false),B=make(true),a=frame(A),b=frame(B);let max=0,sum=0,changed=0;
   for(let i=0;i<a.pixels.length;i++){const delta=Math.abs(a.pixels[i]-b.pixels[i]);max=Math.max(max,delta);sum+=delta;if(delta)changed++}
   rows.push({phase,matrix,channels:a.pixels.length,max,mae:sum/a.pixels.length,changed,deviceFrames:B.metrics.deviceFrames??0,receiptMatch:JSON.stringify(a.receipt)===JSON.stringify(b.receipt)});
  }
  for(const {bitmap} of bank)bitmap.close();return {logic:checkDeviceBlit(),rows};
 });
 await writeFile(info.outputPath('device-blit-parity.json'),JSON.stringify(result,null,2));console.log('TERRAIN_DEVICE_PARITY '+JSON.stringify(result));
 for(const r of result.rows){expect(r.receiptMatch).toBe(true);expect(r.deviceFrames).toBe(r.matrix[1]===0?1:0);expect(r.mae).toBeLessThanOrEqual(.05);expect(r.max).toBeLessThanOrEqual(3)}
});


 // V25: real approved Alder art, not the generated dry-plain fixture.
for(const mode of ['original','medium','high','medium-viewport','medium-downshift'])test('V25 exact approved Alder battle · '+mode,async({page},info)=>{
 test.setTimeout(240000);
 const errors:string[]=[],workers:string[]=[],rows:any[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('worker',w=>workers.push(w.url()));
 const receipt:any={mode,browser:info.project.name,rows,errors,workers};
 const persist=async()=>{await writeFile(info.outputPath('alder-v25.json'),JSON.stringify(receipt,null,2))};
 const map=page.locator('#map');
 const approved=async()=>{await expect(map).toHaveAttribute('data-approved-terrain',/^alder-balanced-v1 alder-season-15/,{timeout:35000})};
 const camera=()=>map.evaluate((el:any)=>{const c=el.paintedCamera;return {k:c.k,serial:c.serial,o:c.o,area:c.area}});
 const ready=async()=>{
  await approved();
  if(mode==='original'){await expect.poll(()=>status(page)).toBeNull();return}
  await expect.poll(async()=>{const s=await status(page);return s?.source==='approved'&&!s.error&&s.bytes>0&&s.preparation?.requested>0&&s.preparation.covered/s.preparation.requested>=.9&&s.authored?.requested>0&&s.authored.resident/s.authored.requested>=.9},{timeout:45000}).toBe(true);
  const s=await status(page);expect(s.bytes).toBeLessThanOrEqual((mode.startsWith('medium')?32:48)*1048576);
 };
 const record=async(phase:string,raw?:any)=>{rows.push({phase,camera:await camera(),pilot:await status(page),viewport:await map.evaluate(m=>JSON.parse((m as HTMLElement).dataset.terrainViewport||'null')),approved:await map.getAttribute('data-approved-terrain'),...(raw?{summary:summarize(raw),raw}:{})});await persist()};
 const point=()=>map.evaluate((el:any)=>{const r=el.getBoundingClientRect(),a=el.paintedCamera.area;for(const xf of [.45,.55,.35,.65])for(const yf of [.45,.55,.35,.65]){const x=r.left+a.x+a.w*xf,y=r.top+a.y+a.h*yf;if(document.elementFromPoint(x,y)===el)return {x,y}}throw Error('no unoccluded camera input')});
 const focus=async()=>{await setAtlasDisclosure(page,'tools');await activate(page,'#focus');await setAtlasDisclosure(page,'tools',false)};
 try{
  await page.goto(root+'?terrainLOD='+(mode==='medium-viewport'?'medium&terrainViewport=1':mode==='medium-downshift'?'medium&terrainOpaqueDownshift=1':mode));
  await openSetupOptions(page,'map');await activate(page,'#select-alder');
  await expect(page.locator('#seed')).toHaveValue('alder-season-15');
  await expect(page.locator('#front')).toHaveValue('field');
  await startPreparedBattle(page);await expect(page.locator('#phase')).toContainText('Развёртывание');
  const initialSave=await page.evaluate(k=>localStorage.getItem(k),slot);
  const s=JSON.parse(initialSave!).state;
  expect(s.seed).toBe('alder-season-15');expect(s.terrain.approvedAlder).toBe(1);
  receipt.fixture={seed:s.seed,bounds:s.bounds,units:s.units.map((u:any)=>({id:u.id,type:u.type,n:u.n,x:u.x,y:u.y,side:u.side}))};
  await approved();await record('overview');await page.screenshot({path:info.outputPath('alder-overview.png')});
  await focus();await ready();await record('focus');await page.screenshot({path:info.outputPath('alder-focus.png')});
  const pt=await point();
  const pan=await capture(page,async()=>{
   await page.mouse.move(pt.x,pt.y);await page.mouse.down();
   try{for(let i=1;i<=36;i++){await page.mouse.move(pt.x+Math.sin(i*Math.PI/18)*100,pt.y+Math.sin(i*Math.PI/36)*40);await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>r())))}}finally{await page.mouse.up()}
  },100);
  expect(summarize(pan).paintedSerialChanges).toBeGreaterThan(5);await record('pan',pan);await ready();await record('pan-settled');
  await setAtlasDisclosure(page,'tools');
  const before=await camera();
  const zoom=await capture(page,async()=>{
   for(let i=0;i<3;i++){await activate(page,'#minus');await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>r())))}
  },90);
  expect((await camera()).k).toBeLessThan(before.k);await record('zoom-out',zoom);
  await setAtlasDisclosure(page,'tools',false);
  await focus();await ready();await record('refocus');await page.screenshot({path:info.outputPath('alder-refocus.png')});
  expect(await page.evaluate(k=>localStorage.getItem(k),slot)).toBe(initialSave);
  if(mode!=='original')expect(workers.some(w=>w.includes('/approved-tile-worker.mjs'))).toBe(true);
  await activate(page,'#confirm');await expect(page.locator('#phase')).toContainText('Планирование');
  await activate(page,'#confirm');await activate(page,'#confirm');await expect(page.locator('#playback')).toBeVisible({timeout:60000});
  await record('playback',await capture(page,async()=>{},90));
  if(mode==='medium-viewport'){const v=rows.at(-1).viewport;expect(v?.hits).toBeGreaterThan(0);expect(v.bytes).toBeLessThanOrEqual(8*1048576);}await page.screenshot({path:info.outputPath('alder-playback.png')});
  await activate(page,'#skip');await expect(page.locator('#round')).toContainText('2');
  expect(errors).toEqual([]);await record('round-2');
 }finally{
  await persist();console.log('ALDER_V25 '+JSON.stringify({mode,browser:info.project.name,fixture:receipt.fixture?.seed,workers,errors,rows:rows.map(x=>({phase:x.phase,summary:x.summary,pilot:x.pilot,viewport:x.viewport,approved:x.approved}))}));
 }
});


test('V27 only bypasses redundant zoom-out blending for sufficiently dense resident approved cores',async({page},info)=>{
 await page.goto(root);
 const rows=await page.evaluate(async()=>{
  const {AdaptiveTiles,tilesFor}=await import('/apps/banners-of-war/research/adaptive-terrain/adaptive-tiles.mjs');
  const rect={sx:0,sy:0,ex:128,ey:128};
  const tiles=[...tilesFor(rect,128,128,4),...tilesFor(rect,128,128,8)];
  const bitmap=(t:any)=>{const c=document.createElement('canvas');c.width=t.w*t.level+8;c.height=t.h*t.level+8;const g=c.getContext('2d')!;g.fillStyle=t.level===4?'#6b8653':'#708957';g.fillRect(0,0,c.width,c.height);return c};
  const run=(opt:boolean,approved:boolean,resident:boolean,fresh:boolean,density:number)=>{
   const a=new AdaptiveTiles({opaqueDownshift:opt,budget:32*1048576,limit:8});
   a.state={};a.width=128;a.height=128;a.level=8;a.available=approved?new Set(tiles.map((t:any)=>t.id)):null;
   for(const t of tiles){if(t.level===4&&!resident)continue;const c=bitmap(t);const bytes=c.width*c.height*4;a.cache.items.set(t.id,{tile:t,bitmap:c,bytes,now:t.level===4&&fresh?950:0});a.cache.bytes+=bytes}
   const c=document.createElement('canvas');c.width=384;c.height=384;const g=c.getContext('2d')!;g.scale(3,3);g.fillStyle='#8d9872';g.fillRect(0,0,128,128);
   a.draw(g,rect,density,1000);const count=a.metrics.opaqueDownshifts??0;
   a.draw(g,rect,density,1200);return {count,pixel:Array.from(g.getImageData(192,192,1,1).data)};
  };
  return [{case:'resident approved',old:run(false,true,true,false,3),next:run(true,true,true,false,3)},
   {case:'missing target',next:run(true,true,false,false,3)},
   {case:'fresh target',next:run(true,true,true,true,3)},
   {case:'native',next:run(true,false,true,false,3)},
   {case:'no downshift',next:run(true,true,true,false,5)}];
 });
 await writeFile(info.outputPath('v27-downshift.json'),JSON.stringify(rows,null,2));
 console.log('ALDER_V27_POLICY '+JSON.stringify(rows));
 expect(rows[0].old?.count).toBe(0);expect(rows[0].next.count).toBeGreaterThan(0);
 expect(rows[0].next.pixel).toEqual(rows[0].old?.pixel);
 for(const row of rows.slice(1))expect(row.next.count,row.case).toBe(0);
});
