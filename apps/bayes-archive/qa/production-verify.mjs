import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {join} from 'node:path';
const origin='https://pocket-works.illya07kov.workers.dev',path='/apps/bayes-archive/',slug='bayes-archive',version='1.0.0',root=new URL('../',import.meta.url),out=process.env.PW_QA_OUTPUT_DIR||'/tmp/dovod-production';
await mkdir(out,{recursive:true});
const get=async p=>{const r=await fetch(origin+p,{redirect:'follow',cache:'no-store',headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,p);assert.equal(new URL(r.url).origin,origin);return r.text()};
async function verify(){
 assert.match(await get(path),/ДОВОД/);
 const cfg=JSON.parse(await get(path+'app.config.json'));assert.equal(cfg.slug,slug);assert.equal(cfg.version,version);
 const release=JSON.parse(await get(path+'release.json'));assert.equal(release.slug,slug);assert.equal(release.version,version);
 const reg=JSON.parse(await get('/apps.json'));assert.equal((Array.isArray(reg)?reg:reg.apps).find(x=>x.slug===slug)?.version,version);
 for(const file of ['app.js','model.mjs','styles.css','sw.js','manifest.webmanifest','icons/icon.svg']){
 let [local,live]=await Promise.all([readFile(new URL(file,root),'utf8'),get(path+file)]);
 const banner='/* pocket-works-release:'+slug+'@'+version+':'+file+' */\n';
 if(live.startsWith(banner))live=live.slice(banner.length).replaceAll('?pw_release='+version,'');
 if(file==='manifest.webmanifest')assert.deepEqual(JSON.parse(live),JSON.parse(local));else assert.equal(live,local,file);
 console.log('HTTP 200 source verified',file);
 }
 return {url:origin+path,version,registry:true,release:release.fingerprint};
}
let proof,err;for(let i=0;i<12;i++){try{proof=await verify();break}catch(e){err=e;console.log('Production attempt',i+1,e.message);if(i<11)await new Promise(r=>setTimeout(r,15000))}}if(!proof)throw err;
const journeys=[];
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){const browser=await type.launch();try{const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));assert.equal((await page.goto(origin+path)).status(),200);await page.locator('#seal').waitFor();await page.locator('#probability').focus();await page.keyboard.press('End');assert.equal(await page.locator('#percent').innerText(),'100%');for(let i=0;i<3;i++)await page.locator('#seal').click();assert.match(await page.locator('#truth').innerText(),/Ответ: месторождение/);assert.equal(await page.locator('.comparison-bars').count(),3);await page.screenshot({path:join(out,name+'-production.png'),fullPage:true});await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});if(name==='chromium'){await context.setOffline(true);await page.reload();await page.locator('#truth').waitFor();await page.locator('#next').click();assert.equal(await page.locator('.ticket:not(.pending)').count(),1);await context.setOffline(false)}assert.deepEqual(errors,[]);journeys.push(name);await context.close()}finally{await browser.close()}}
await writeFile(join(out,'production-proof.json'),JSON.stringify({...proof,journeys,mergedCommit:'dfec0c58d3903c43f86d6f1a311f35f07d115db7'},null,2));console.log('PRODUCTION VERIFIED',JSON.stringify({...proof,journeys}));
