import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {chromium,webkit} from 'playwright';
import {prepareGround} from './v70-ground.mjs';
const fixture=JSON.parse(gunzipSync(Buffer.from((await readFile(new URL('./v70-authored-fixture.txt',import.meta.url),'utf8')).trim(),'base64')));
const {scene,objects,cases}=fixture,ground=prepareGround(scene,objects),sha=a=>createHash('sha256').update(a).digest('hex');
for(const c of cases){const start=performance.now(),r=ground.render(c.grid);assert.equal(sha(r.rgb),c.sha256,c.name);console.log('V70 node '+c.name+' '+JSON.stringify({pixels:r.width*r.height,ms:performance.now()-start,metrics:r.metrics}));}
const names=['v67-geometry.mjs','v68-material.mjs','v70-shapes.mjs','v70-shadow.mjs','v70-micro.mjs','v70-ground.mjs','v70-worker.mjs'];
const files=new Map(await Promise.all(names.map(async n=>['/'+n,await readFile(new URL(n,import.meta.url))])));
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<html><canvas></canvas></html>')}else if(files.has(req.url)){res.setHeader('content-type','text/javascript');res.end(files.get(req.url))}else{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await type.launch({headless:true});try{const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
 const r=await page.evaluate(async({scene,objects,cases})=>{
  const w=new Worker('/v70-worker.mjs',{type:'module'});let id=0,frames=0,last=0,intervals=[],running=true;
  function job(type,options={}){return new Promise((resolve,reject)=>{const n=++id;w.onmessage=e=>{if(e.data.id===n)resolve(e.data)};w.onerror=e=>reject(Error(e.message));w.postMessage({id:n,type,revision:'alder-v16',...options})})}
  function frame(t){if(last)intervals.push(t-last);last=t;frames++;if(running)requestAnimationFrame(frame)}requestAnimationFrame(frame);
  try{const init=await job('init',{scene,objects});if(!init.ok)throw Error(init.error);const rows=[];
   for(const c of cases){const r=await job('render',{grid:c.grid});if(!r.ok)throw Error(r.error);const h=await crypto.subtle.digest('SHA-256',r.result.rgb);const hash=Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==c.sha256)throw Error('V16 pixel mismatch '+c.name+' '+hash);rows.push({name:c.name,ms:r.ms,pixels:r.result.width*r.result.height,metrics:r.result.metrics})}
   const stale=await job('render',{revision:'old',grid:cases[0].grid});const invalid=await job('render',{grid:{...cases[0].grid,roi:[-1,0,10,10]}});await job('reset');const reset=await job('render',{grid:cases[0].grid});return {rows,staleRejected:!stale.ok,resetRejected:!reset.ok,invalidRejected:!invalid.ok,frames,maxFrameMs:Math.max(0,...intervals)};
  }finally{running=false;w.terminate()}
 },fixture);
 assert(r.staleRejected&&r.resetRejected&&r.invalidRejected&&r.frames>0);console.log('V70 '+name+' '+JSON.stringify(r));
 }finally{await browser.close()}
}}finally{await new Promise(r=>server.close(r))}
