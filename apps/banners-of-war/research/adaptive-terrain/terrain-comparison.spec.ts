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
for(const mode of ['original','low','high'])test('V20 matched generated battle · '+mode,async({page},info)=>{
 test.setTimeout(230000);const errors:string[]=[],rows:any[]=[];page.on('pageerror',e=>errors.push(e.message));
 const receipt:any={mode,browser:info.project.name,rows,errors};
 const persist=async()=>{await writeFile(info.outputPath('matched-terrain.json'),JSON.stringify(receipt,null,2))};
 try{
 await page.goto(root+'?terrainLOD='+mode);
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
 rows.push({phase:'playback',summary:summarize(playback),raw:playback,pilot:await status(page)});await persist();
 await page.screenshot({path:info.outputPath('playback.png')});
 await activate(page,'#skip');await expect(page.locator('#round')).toContainText('2');expect(errors).toEqual([]);
 }finally{await persist();console.log('TERRAIN_MATCHED '+JSON.stringify({mode,browser:info.project.name,fixture:receipt.fixture?.seed,rows:rows.map(x=>({phase:x.phase,...x.summary})),errors}))}
});
