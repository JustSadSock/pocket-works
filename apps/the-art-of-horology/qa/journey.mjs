import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium,webkit} from '@playwright/test';
const root=resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const out=process.env.PW_QA_OUTPUT_DIR||resolve(root,'horology-qa');await mkdir(out,{recursive:true});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const web=createServer(async(req,res)=>{
 const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=resolve(root,'.'+raw,raw.endsWith('/')?'index.html':'');
 if(!p.startsWith(root+sep)){res.writeHead(403);res.end();return}
 try{const data=await readFile(p);res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream','cache-control':'no-store'});res.end(data)}
 catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(r=>web.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+web.address().port+'/apps/the-art-of-horology/',reports=[];
try{
 for(const [engine,device,viewport] of [[chromium,'desktop',{width:1366,height:768}],[chromium,'phone',{width:390,height:844}],[webkit,'webkit-phone',{width:390,height:844}],[webkit,'webkit-landscape',{width:844,height:390}]]){
  const browser=await engine.launch({headless:true});try{
   const context=await browser.newContext({viewport,isMobile:device!=='desktop',hasTouch:device!=='desktop'}),page=await context.newPage(),errors=[],failures=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().includes('/apps/the-art-of-horology/'))failures.push(r.url()+':'+r.status())});
   await page.goto(url);await page.locator('#world [data-part="case"]').waitFor();
   const snap=async n=>{await page.screenshot({path:join(out,device+'-'+n+'.png'),fullPage:false})};
   const click=async sel=>page.locator(sel).click();
   const select=async id=>click('#partsList [data-select="'+id+'"]');
   const tool=async name=>click('#tools [data-tool="'+name+'"]');
   const op=async(id,t)=>{await select(id);await tool(t);assert.equal(await page.locator('#notice').getAttribute('class'),'')};
   const checkOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
   await checkOverflow();await snap('01-entry');await click('#caseBtn');await snap('02-open');
   await click('#wind');assert.equal(await page.locator('#runState').textContent(),'СТОП');await click('#unwind');
   await select('third');await tool('lift');assert.match(await page.locator('#notice').textContent(),/Мешает/);
   for(const k of ['screwA','screwB']){await op(k,'screw');await op(k,'lift')}
   await op('bridge','lift');await op('barrel','lift');await op('spring','lift');await op('spring','inspect');assert.match(await page.locator('#detail').textContent(),/94%/);
   await op('spring','replace');await op('spring','place');await op('barrel','place');await op('third','lift');
   for(let i=0;i<3;i++)await tool('clean');
   await snap('03-service');await op('third','place');await op('bridge','place');for(const k of ['screwA','screwB']){await op(k,'place');await op(k,'screw')}
   await click('#wind');for(let i=0;i<8;i++)await click('#wind');assert.equal(await page.locator('#runState').textContent(),'ХОД');
   const angle=await page.locator('[data-spin="escape"]').getAttribute('transform');await page.waitForTimeout(400);assert.notEqual(await page.locator('[data-spin="escape"]').getAttribute('transform'),angle);
   await click('#zoomIn');await click('#zoomIn');await click('#exploded');await page.waitForTimeout(350);await snap('04-exploded');await click('#resetView');await click('#dial');await snap('05-dial');await click('#dial');
   await click('#caseBtn');await click('#deliver');await page.locator('.report').waitFor();assert.match(await page.locator('.report').textContent(),/Работа принята/);await snap('06-result');
   await click('[data-page="collection"]');assert.equal(await page.locator('[data-collection]').count(),1);await click('[data-page="lab"]');await click('[data-desk="build"]');await click('#caseBtn');for(let i=0;i<8;i++)await click('#wind');
   const perf=await page.evaluate(()=>new Promise(resolve=>{const times=[];let last=performance.now();const end=last+1500;function frame(t){times.push(t-last);last=t;if(t<end)requestAnimationFrame(frame);else resolve({frames:times.length,fps:times.length/1.5,p95:times.sort((a,b)=>a-b)[Math.floor(times.length*.95)]})}requestAnimationFrame(frame)}));
   await page.reload();await page.locator('#world [data-part]').first().waitFor();assert.match(await page.locator('#jobtitle').textContent(),/лаборатория/);await click('[data-page="lab"]');await click('[data-desk="return"]');assert.match(await page.locator('#jobtitle').textContent(),/завершена/);await checkOverflow();assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
   reports.push({device,viewport,perf,errors,failures,passed:true});await context.close();
  }finally{await browser.close()}
 }
 await writeFile(join(out,'metrics.json'),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));
}finally{web.close()}
