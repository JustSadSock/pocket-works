import {chromium,webkit} from '@playwright/test';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const names=['atlas-resident-math.mjs','atlas-projected-tiles.mjs','atlas-projected-hierarchy.mjs','atlas-projected-streaming-surface.mjs','atlas-projected-streaming-smoke.mjs'];
const sources=names.map(n=>[n,readFileSync(new URL(n,import.meta.url),'utf8')]);
const engine=process.env.GENESIS_ENGINE||'chromium',software=process.env.GENESIS_SWIFTSHADER==='1';
assert.ok(['chromium','webkit'].includes(engine));assert.ok(!software||engine==='chromium');
const args=engine==='chromium'?['--no-sandbox',...(software?['--disable-gpu-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]:[];
const browser=await ({chromium,webkit})[engine].launch({headless:process.env.GENESIS_HEADFUL!=='1',args,...(process.env.GENESIS_CHROMIUM_EXECUTABLE&&engine==='chromium'?{executablePath:process.env.GENESIS_CHROMIUM_EXECUTABLE}:{})});
const dir=join(process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration','projected-streaming');mkdirSync(dir,{recursive:true});
try{
 const page=await browser.newPage();await page.setContent('<canvas id="test"></canvas>');
 const result=await page.evaluate(async sources=>{const urls={};try{for(const [name,source] of sources){let s=source;for(const [key,url] of Object.entries(urls))s=s.replaceAll("'./"+key+"'",JSON.stringify(url));urls[name]=URL.createObjectURL(new Blob([s],{type:'text/javascript'}));}const mod=await import(urls['atlas-projected-streaming-smoke.mjs']);return {ok:true,value:await mod.smokeProjectedStreaming(document.querySelector('#test'))};}catch(e){return {ok:false,error:String(e.stack||e)}}finally{for(const url of Object.values(urls))URL.revokeObjectURL(url)}},sources);
 writeFileSync(join(dir,`${engine}-${software?'swiftshader':'default'}-smoke.json`),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));assert.ok(result.ok,result.error);
}finally{await browser.close();}
