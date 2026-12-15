import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium,webkit} from 'playwright';
const names=['adaptive-tiles.mjs','layered-terrain-v52.mjs','v61-plan.mjs','v54-battle-pilot.mjs','v72-source.mjs','v74-presence.mjs','v74-plan.mjs'];
const files=new Map(await Promise.all(names.map(async n=>['/'+n,await readFile(new URL(n,import.meta.url))])));
const server=createServer((req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<html></html>')}else if(files.has(req.url)){res.setHeader('content-type','text/javascript');res.end(files.get(req.url))}else{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){const browser=await type.launch({headless:true});try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
 const result=await page.evaluate(async()=>{
  const {paintLayer}=await import('/v54-battle-pilot.mjs');
  const canvas=()=>{const c=document.createElement('canvas');c.width=612;c.height=540;return c};
  const image=()=>{const c=document.createElement('canvas');c.width=c.height=520;const g=c.getContext('2d'),p=g.createImageData(520,520);for(let i=0;i<p.data.length;i+=4){const j=i/4;p.data[i]=j%251;p.data[i+1]=(j*11)%256;p.data[i+2]=(j*31)%256;p.data[i+3]=(j*13)%256}g.putImageData(p,0,0);return c};
  const a=image(),b=image(),parent={tile:{id:'2/0/0',x:0,y:0,w:256,h:256,level:2},bundle:{ground:a,foliage:a,buildings:a}},child={tile:{id:'16/3/3',x:96,y:96,w:32,h:32,level:16},bundle:{ground:b,foliage:b,buildings:b}};
  const frame=[];for(let j=0;j<8;j++)for(let i=0;i<8;i++)frame.push({core:{x:i*32,y:j*32,w:32,h:32},entry:i===3&&j===3?child:parent});
  let pixels=0,changed=0,max=0;const cases=[];
  for(const transform of [[2.23,0,0,2.23,13.4,-9.7],[0,2.13,-2.13,0,555.3,1.8],[1.6,.43,-.43,1.6,111,23]])for(const plane of ['ground','foliage','buildings']){
   const run=batch=>{const c=canvas(),ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#827963';ctx.fillRect(0,0,c.width,c.height);ctx.setTransform(...transform);let draws=0,orig=ctx.drawImage.bind(ctx);ctx.drawImage=(...args)=>{draws++;return orig(...args)};paintLayer(ctx,frame,plane,{batch});return {data:ctx.getImageData(0,0,c.width,c.height).data,draws}};
   const old=run(false),next=run(true);let diff=0;for(let i=0;i<old.data.length;i+=4){let d=0;for(let j=0;j<4;j++)d=Math.max(d,Math.abs(old.data[i+j]-next.data[i+j]));if(d)diff++;max=Math.max(max,d)}changed+=diff;pixels+=old.data.length/4;cases.push({plane,old:old.draws,next:next.draws,diff});
  }return {pixels,changed,max,cases}
 });console.log('V75 BATCH '+name+' '+JSON.stringify(result));assert.equal(result.changed,0);assert(result.cases.slice(0,6).every(c=>c.old===64&&c.next===2));assert(result.cases.slice(6).every(c=>c.old===c.next));
 }finally{await browser.close()}}}finally{await new Promise(r=>server.close(r))}
