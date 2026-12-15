import {chromium,webkit} from 'playwright';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {noiseBatch} from './v66-noise.mjs';
const fixtures=JSON.parse(await readFile(new URL('./v66-fixtures.json',import.meta.url)));
let values=0;
for(const c of fixtures){const r=noiseBatch(c.request);for(const f of r.fields){assert.equal(createHash('sha256').update(Buffer.from(f.values.buffer)).digest('hex'),c.expected[f.name]);values+=f.values.length}}
assert.throws(()=>noiseBatch({...fixtures[0].request,fields:Array(33).fill(fixtures[0].request.fields[0])}));
console.log('V66 node exact float64 values',values);
const files=new Map(await Promise.all(['v66-noise.mjs','v66-worker.mjs'].map(async f=>['/'+f,await readFile(new URL(f,import.meta.url))])));
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<html></html>')}else if(files.has(req.url)){res.setHeader('content-type','text/javascript');res.end(files.get(req.url))}else{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await type.launch({headless:true});
  try{const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
  const r=await page.evaluate(async fixtures=>{
   const w=new Worker('/v66-worker.mjs',{type:'module'});let id=0,rafCount=0,running=true,prev=0,intervals=[];
   const frame=t=>{if(prev)intervals.push(t-prev);prev=t;rafCount++;if(running)requestAnimationFrame(frame)};requestAnimationFrame(frame);
   function job(request){return new Promise((resolve,reject)=>{const n=++id;w.onmessage=e=>{if(e.data.id===n)resolve(e.data)};w.onerror=e=>reject(Error(e.message));w.postMessage({id:n,request})})}
   const rows=[];
   try{for(const c of fixtures){const t=performance.now(),r=await job(c.request),elapsed=performance.now()-t;if(!r.ok)throw Error(r.error);
    const hashes={};for(const f of r.result.fields){const h=await crypto.subtle.digest('SHA-256',f.values.buffer);hashes[f.name]=Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('')}
    rows.push({name:c.name,ms:r.ms,elapsed,hashes,values:r.result.width*r.result.height*r.result.fields.length})}
    const invalid=await job({...fixtures[0].request,fields:[]});return {rows,invalid:!invalid.ok,rafCount,maxFrameMs:Math.max(0,...intervals)}
   }finally{running=false;w.terminate()}
  },fixtures);
  for(let i=0;i<fixtures.length;i++)assert.deepEqual(r.rows[i].hashes,fixtures[i].expected);
  assert(r.invalid);assert(r.rafCount>0);console.log('V66 '+name+' '+JSON.stringify({rows:r.rows.map(({hashes,...row})=>row),rafCount:r.rafCount,maxFrameMs:r.maxFrameMs,exactFields:24}));
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
