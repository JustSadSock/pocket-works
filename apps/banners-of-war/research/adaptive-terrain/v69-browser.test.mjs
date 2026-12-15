import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium,webkit} from 'playwright';
const fixture=JSON.parse(await readFile(new URL('./v69-fixtures.json',import.meta.url)));
const files=new Map(await Promise.all(['v69-micro.mjs','v69-worker.mjs'].map(async f=>['/'+f,await readFile(new URL(f,import.meta.url))])));
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<html></html>')}else if(files.has(req.url)){res.setHeader('content-type','text/javascript');res.end(files.get(req.url))}else{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await type.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
   const result=await page.evaluate(async({scene,cases})=>{
    const w=new Worker('/v69-worker.mjs',{type:'module'});let id=0;
    const job=(type,options={},transfer=[])=>new Promise((resolve,reject)=>{const n=++id;w.onmessage=e=>{if(e.data.id===n)resolve(e.data)};w.onerror=e=>reject(Error(e.message));w.postMessage({id:n,type,revision:'a',...options},transfer)});
    const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),v=>v.toString(16).padStart(2,'0')).join('');
    try{
     if(!(await job('init',{scene})).ok)throw Error('init failed');const rows=[];
     for(const c of cases){
      const p=await job('plan',{grid:c.grid});if(!p.ok)throw Error(p.error);
      const cmdHash=await sha(new TextEncoder().encode(JSON.stringify(p.commands)));
      if(cmdHash!==c.commandSHA)throw Error('command mismatch '+c.name);
      const [l,t,r,b]=c.grid.roi,n=(r-l)*(b-t),rgb=Uint8Array.from({length:n*3},(_,i)=>(i*13+71)%256),shadow=Uint8Array.from({length:n*4},(_,i)=>(i*7+19)%256);
      const out=await job('render',{grid:c.grid,rgb,shadow},[rgb.buffer,shadow.buffer]);
      if(c.shapes){if(out.ok||!out.error.includes('Unqualified primitive'))throw Error('unsupported shape accepted');rows.push({name:c.name,shapes:c.shapes,planMs:p.planMs});continue}
      if(!out.ok||await sha(out.result.rgb)!==c.syntheticRGBSHA)throw Error('RGB mismatch '+c.name);
      rows.push({name:c.name,commands:out.result.commands,pixels:n,ms:out.ms,planMs:out.planMs});
     }
     const stale=await job('plan',{revision:'old',grid:cases[0].grid});await job('reset');const reset=await job('plan',{grid:cases[0].grid});
     return {rows,staleRejected:!stale.ok,resetRejected:!reset.ok};
    }finally{w.terminate()}
   },fixture);
   assert(result.staleRejected&&result.resetRejected);console.log('V69 '+name+' '+JSON.stringify(result));
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
