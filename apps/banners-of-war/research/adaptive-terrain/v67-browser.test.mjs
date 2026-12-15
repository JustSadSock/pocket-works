import {chromium,webkit} from 'playwright';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {prepareGeometry} from './v67-geometry.mjs';
const fixture=resolve(process.argv[2]),scene=JSON.parse(await readFile(resolve(fixture,'scene.json'))),cases=JSON.parse(await readFile(resolve(fixture,'grids.json')));
const references=new Map(await Promise.all(cases.map(async c=>[c.name,await readFile(resolve(fixture,c.name+'.bin'))])));
const geometry=prepareGeometry(scene);
function compare(result,reference){
 const n=result.width*result.height,fields=Object.entries(result.fields);assert.equal(fields.length,6);assert.equal(reference.length,n*fields.length*8);
 let max=0;for(const [j,[name,a]] of fields.entries()){assert.equal(a.length,n);for(let i=0;i<n;i++){const v=reference.readDoubleLE((j*n+i)*8),delta=Math.abs(a[i]-v);assert(Number.isFinite(delta)&&delta<=1e-9,name+': '+delta);max=Math.max(max,delta);}}
 return {max,values:n*fields.length};
}
for(const c of cases){const start=performance.now(),r=geometry.render(c.grid);console.log('V67 node '+c.name+' '+JSON.stringify({...compare(r,references.get(c.name)),ms:performance.now()-start}));}
assert.throws(()=>geometry.render({...cases[0].grid,roi:[0,0,3000,3000]}));assert.throws(()=>prepareGeometry({...scene,road:[]}));
const files=new Map(await Promise.all(['v67-geometry.mjs','v67-worker.mjs'].map(async f=>['/'+f,await readFile(new URL(f,import.meta.url))])));
for(const [name,b] of references)files.set('/'+name+'.bin',b);
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<html></html>')}else if(files.has(req.url)){res.setHeader('content-type',req.url.endsWith('.mjs')?'text/javascript':'application/octet-stream');res.end(files.get(req.url))}else{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await type.launch({headless:true});
  try{const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
   const result=await page.evaluate(async({scene,cases})=>{
    const worker=new Worker('/v67-worker.mjs',{type:'module'});let id=0,revision='fixture-1',running=true,frames=0,prev=0,intervals=[];
    function job(type,options={}){return new Promise((resolve,reject)=>{const n=++id;worker.onmessage=e=>{if(e.data.id===n)resolve(e.data)};worker.onerror=e=>reject(Error(e.message));worker.postMessage({id:n,type,revision,...options})})}
    function frame(t){if(prev)intervals.push(t-prev);prev=t;frames++;if(running)requestAnimationFrame(frame)}
    requestAnimationFrame(frame);
    try{
     const init=await job('init',{scene});if(!init.ok)throw Error(init.error);
     const rows=[];
     for(const c of cases){
      const r=await job('render',{grid:c.grid});if(!r.ok)throw Error(r.error);
      const reference=new Float64Array(await (await fetch('/'+c.name+'.bin')).arrayBuffer());
      const fields=Object.entries(r.result.fields),n=r.result.width*r.result.height;
      if(reference.length!==n*6||fields.length!==6)throw Error('shape mismatch');
      let max=0;
      for(let j=0;j<fields.length;j++){const [name,a]=fields[j];if(a.length!==n)throw Error('field shape');for(let i=0;i<n;i++){const d=Math.abs(a[i]-reference[j*n+i]);if(!Number.isFinite(d)||d>1e-9)throw Error(name+': '+d);max=Math.max(max,d)}}
      rows.push({name:c.name,ms:r.ms,max,values:n*6});
     }
     const stale=await job('render',{revision:'stale',grid:cases[0].grid});await job('reset');const reset=await job('render',{grid:cases[0].grid});
     return {rows,staleRejected:!stale.ok,resetRejected:!reset.ok,frames,maxFrameMs:Math.max(0,...intervals)};
    }finally{running=false;worker.terminate()}
   },{scene,cases});
   assert(result.staleRejected&&result.resetRejected);assert(result.frames>0);console.log('V67 '+name+' '+JSON.stringify(result));
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
