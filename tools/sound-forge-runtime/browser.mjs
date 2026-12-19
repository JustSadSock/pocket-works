import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const root=path.resolve(process.argv[2]),seconds=Number(process.argv[3]??600);
const server=createServer(async(req,res)=>{try{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html',f=path.resolve(root,n);if(!f.startsWith(root+path.sep))throw Error('path');res.setHeader('Content-Type',n.endsWith('.html')?'text/html':n.endsWith('.wav')?'audio/wav':'text/javascript');res.end(await readFile(f))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let b;
try{
 b=await chromium.launch({headless:true});const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));const url='http://127.0.0.1:'+server.address().port+'/?seconds='+seconds;
 await p.goto(url);await p.click('#start');await p.waitForFunction(()=>window.error||(window.result?.closed),null,{timeout:(seconds+90)*1000,polling:250});
 const r=await p.evaluate(()=>({result:window.result,error:window.error}));assert.equal(r.error,null);assert.equal(errors.length,0);assert.ok(r.result.audioSeconds>=seconds);
 await p.reload();await p.click('#start');await p.waitForFunction(()=>window.result||window.error,null,{timeout:10000});assert.equal(await p.evaluate(()=>window.error),null);assert.ok(await p.evaluate(()=>window.result.reloadVerified));
 r.result.reloadVerified=true;r.result.browserVersion=b.version();r.result.engine='chromium';r.result.pageErrors=errors;
 await writeFile(path.join(root,'runtime-'+seconds+'.json'),JSON.stringify(r.result,null,2)+'\n');
 console.log(JSON.stringify({...r.result,starts:undefined,samples:undefined},null,2));
}finally{await b?.close();server.close()}
