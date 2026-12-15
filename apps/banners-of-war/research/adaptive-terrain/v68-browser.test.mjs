import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {chromium,webkit} from 'playwright';
import {prepareMaterial} from './v68-material.mjs';
const scene=JSON.parse(await readFile(resolve(process.argv[2],'scene.json')));
Object.assign(scene,{seed:2044351509,crofts:[{x:128,y:110,c:1,s:0,l:70,w:38,crop:2,poly:[[93,91],[163,91],[163,129],[93,129]]}]});
const cases=[
 {name:'forest',grid:{x0:96,y0:64,ww:32,hh:32,w:1024,h:1024,roi:[251,251,773,773]}},
 {name:'ford',grid:{x0:124,y0:120,ww:32,hh:32,w:1024,h:1024,roi:[251,251,773,773]}},
 {name:'edge128',grid:{x0:0,y0:0,ww:12,hh:12,w:1536,h:1536,roi:[0,0,517,517]}}
];
const m=prepareMaterial(scene),digest=a=>createHash('sha256').update(a).digest('hex');
const expected=cases.map(c=>{const r=m.render(c.grid);assert.equal(r.rgb.length,r.width*r.height*3);return digest(r.rgb)});
assert.throws(()=>m.render({...cases[0].grid,roi:[0,0,0,0]}));
assert.throws(()=>m.render({...cases[0].grid,roi:[-1,0,10,10]}));
assert.throws(()=>prepareMaterial({...scene,crofts:[{crop:5}]}));
const full={x0:100,y0:100,ww:8,hh:8,w:256,h:256,roi:[0,0,256,256]};
const a=m.render(full),b=m.render({...full,roi:[64,64,192,192]});
for(let j=0;j<128;j++)assert.deepEqual(a.rgb.subarray(((j+64)*256+64)*3,((j+64)*256+192)*3),b.rgb.subarray(j*128*3,(j+1)*128*3));
console.log('V68 PASS exact subwindow and invalid input');
const names=['v67-geometry.mjs','v68-material.mjs','v68-worker.mjs'];
const files=new Map(await Promise.all(names.map(async n=>['/'+n,await readFile(new URL(n,import.meta.url))])));
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<html><canvas></canvas></html>')}else if(files.has(req.url)){res.setHeader('content-type','text/javascript');res.end(files.get(req.url))}else{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await type.launch({headless:true});try{const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
 const r=await page.evaluate(async({scene,cases})=>{
  const w=new Worker('/v68-worker.mjs',{type:'module'});let id=0,frames=0,last=0,intervals=[],running=true;
  function job(type,options={}){return new Promise((resolve,reject)=>{const n=++id;w.onmessage=e=>{if(e.data.id===n)resolve(e.data)};w.onerror=e=>reject(Error(e.message));w.postMessage({id:n,type,revision:'fixture',...options})})}
  function frame(t){if(last)intervals.push(t-last);last=t;frames++;if(running)requestAnimationFrame(frame)}requestAnimationFrame(frame);
  try{const init=await job('init',{scene});if(!init.ok)throw Error(init.error);const rows=[];
   for(const c of cases){const r=await job('render',{grid:c.grid});if(!r.ok)throw Error(r.error);const h=await crypto.subtle.digest('SHA-256',r.result.rgb);rows.push({name:c.name,ms:r.ms,pixels:r.result.width*r.result.height,hash:Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('')})}
   const stale=await job('render',{revision:'old',grid:cases[0].grid});await job('reset');const reset=await job('render',{grid:cases[0].grid});return {rows,staleRejected:!stale.ok,resetRejected:!reset.ok,frames,maxFrameMs:Math.max(0,...intervals)};
  }finally{running=false;w.terminate()}
 },{scene,cases});
 assert.deepEqual(r.rows.map(x=>x.hash),expected);assert(r.staleRejected&&r.resetRejected&&r.frames>0);console.log('V68 '+name+' '+JSON.stringify(r));
 }finally{await browser.close()}
}}finally{await new Promise(r=>server.close(r))}
