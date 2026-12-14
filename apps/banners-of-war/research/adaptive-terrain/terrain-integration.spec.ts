import {test,expect,type Page} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {openSetupOptions,choosePrepOption,startPreparedBattle} from '../../qa/open-setup-options';
import {openAtlasAction,setAtlasDisclosure} from '../../qa/atlas-position';
const root='/apps/banners-of-war/',slot='pocket-works:banners-of-war:battle:1';
const status=(page:Page)=>page.locator('#map').evaluate(m=>JSON.parse((m as HTMLElement).dataset.terrainPilot||'null'));
const save=(page:Page)=>page.evaluate(k=>localStorage.getItem(k),slot);
async function activate(page:Page,selector:string){const e=page.locator(selector);if(await page.evaluate(()=>navigator.maxTouchPoints>0))await e.tap();else await e.click()}
async function menu(page:Page,inBattle=false){
 if(inBattle){await openAtlasAction(page,'menu');await activate(page,'#menu')}
 else await page.locator('#home-v6-native').getByRole('button',{name:'Настройки',exact:true}).click();
 await expect(page.locator('#terrain-quality-choice')).toBeVisible();
}
test('V13 exact retained native raster and real vector canvas',async({page},info)=>{
 test.setTimeout(240000);await page.goto(root+'research/adaptive-terrain/paint-window-regression.html');
 await expect(page.locator('body')).toHaveAttribute('data-result',/pass|fail/,{timeout:220000});
 const result=await page.locator('#result').innerText();await writeFile(info.outputPath('paint-window.txt'),result);
 expect(await page.locator('body').getAttribute('data-result'),result).toBe('pass');
 const rows=JSON.parse(result);expect(rows.native).toHaveLength(6);expect(rows.geometry).toBe(104010);
});
test('V18 native generated battle: quality, preparation, camera and round',async({page},info)=>{
 test.setTimeout(240000);const errors:string[]=[],workers:string[]=[],rows:any[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('worker',w=>workers.push(w.url()));
 const record=async(label:string)=>{
  const data=await page.evaluate(()=>{const m=document.querySelector<HTMLCanvasElement>('#map')!,cam=(m as any).paintedCamera;return {pilot:JSON.parse(m.dataset.terrainPilot||'null'),cam:cam?{k:cam.k,serial:cam.serial,portrait:cam.portrait}:null,canvas:[m.width,m.height],render:performance.getEntriesByName('banners:render').map(x=>x.duration),geo:performance.getEntriesByName('banners:geography').map(x=>x.duration)}});
  rows.push({label,...data});await writeFile(info.outputPath('native-terrain.json'),JSON.stringify({rows,workers,errors},null,2));return data;
 };
 await page.goto(root);await menu(page);await expect(page.locator('#terrain-quality-choice')).toHaveValue('original');
 await page.locator('#terrain-quality-choice').selectOption('high');await expect(page.locator('#terrain-quality-readout')).toContainText('48 МиБ');await page.screenshot({path:info.outputPath('settings.png')});await activate(page,'#close');
 await page.reload();await menu(page);await expect(page.locator('#terrain-quality-choice')).toHaveValue('high');await activate(page,'#close');
 await openSetupOptions(page,'map');await choosePrepOption(page,'front','field');await choosePrepOption(page,'landscape','dry-plain');await openSetupOptions(page,'map');
 // Previously accepted seeded random map, not an injected state or altered rules.
 await page.locator('#seed').fill('atlas1-92ye9ygzfed2s');
 await startPreparedBattle(page);await expect(page.locator('#phase')).toContainText('Развёртывание');
 await expect.poll(async()=>{const s=await status(page);return s?.source==='native'&&s?.preparation?.firstTerrainDrawMs!==null},{timeout:25000}).toBe(true);
 const first=await record('entry');expect(first.pilot.error).toBeNull();expect(first.pilot.preparation.firstTerrainDrawMs).toBeLessThanOrEqual(20000);
 const originalSave=await save(page);expect(JSON.parse(originalSave!).state.seed).toBe('atlas1-92ye9ygzfed2s');
 await setAtlasDisclosure(page,'tools');await activate(page,'#focus');await setAtlasDisclosure(page,'tools',false);
 await expect.poll(async()=>{const s=await status(page);return s?.preparation?.firstHDRequestMs??null},{timeout:20000}).not.toBeNull();
 await expect.poll(async()=>{const s=await status(page);return s?.bytes??0},{timeout:30000}).toBeGreaterThan(0);
 const hd=await record('focus');expect(hd.pilot.error).toBeNull();expect(hd.pilot.bytes).toBeLessThanOrEqual(48*1048576);await page.screenshot({path:info.outputPath('focus-high.png')});
 // Measure rather than mask a slow HD completion. All timestamps and resident
 // counts are kept in the receipt, including a missed HD target.
 await menu(page,true);await page.locator('#terrain-quality-choice').selectOption('low');await expect(page.locator('#terrain-quality-readout')).toContainText('16 МиБ');await activate(page,'#close');
 await expect.poll(async()=>{const s=await status(page);return s?.profile},{timeout:10000}).toBe('low');
 const low=await record('low');expect(low.pilot.bytes).toBeLessThanOrEqual(16*1048576);expect(await save(page)).toBe(originalSave);
 await menu(page,true);await page.locator('#terrain-quality-choice').selectOption('original');await activate(page,'#close');
 await expect.poll(()=>status(page)).toBeNull();expect(await save(page)).toBe(originalSave);
 await menu(page,true);await page.locator('#terrain-quality-choice').selectOption('high');await expect(page.locator('#terrain-quality-readout')).toContainText('48 МиБ');await activate(page,'#close');
 await expect.poll(async()=>(await status(page))?.source).toBe('native');
 await activate(page,'#confirm');await expect(page.locator('#phase')).toContainText('Планирование');
 await activate(page,'#confirm');await activate(page,'#confirm');await expect(page.locator('#playback')).toBeVisible({timeout:60000});
 const frames=await page.evaluate(()=>new Promise<number[]>(resolve=>{const v:number[]=[];let last:number|null=null;function tick(t:number){if(last!==null)v.push(t-last);last=t;if(v.length===90)resolve(v);else requestAnimationFrame(tick)}requestAnimationFrame(tick)}));
 rows.push({label:'playback-raf',frames});await record('playback');await page.screenshot({path:info.outputPath('playback.png')});
 await activate(page,'#skip');await expect(page.locator('#round')).toContainText('2');expect(workers.some(w=>w.includes('/tile-worker.mjs'))).toBe(true);
 expect(errors).toEqual([]);await record('finished');
});
