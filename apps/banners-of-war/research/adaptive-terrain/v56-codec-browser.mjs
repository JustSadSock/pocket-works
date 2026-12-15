// Run in real Chromium/WebKit; require decoded alpha equality with PNG.
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=resolve('.'),fixture=resolve(process.argv[2]);
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/'){res.setHeader('content-type','text/html');res.end('<canvas></canvas>');return}
  const folder=path.startsWith('/fixture/')?fixture:root;
  const file=resolve(folder,path.startsWith('/fixture/')?'.'+path.slice(8):'.'+path);
  if(!file.startsWith(folder+sep))throw Error('outside root');
  res.setHeader('content-type',({'.mjs':'text/javascript','.webp':'image/webp','.png':'image/png'})[extname(file)]||'application/octet-stream');
  res.end(await readFile(file));
 }catch{res.statusCode=404;res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const meta={};for(const ext of ['png','webp']){
  const file='rgba.'+ext,b=await readFile(resolve(fixture,file));
  meta[ext]={file,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};
 }
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const b=await engine.launch({headless:true});try{
   const page=await b.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/');
   const result=await page.evaluate(async meta=>{
    const {makeLayerLoader}=await import('/apps/banners-of-war/research/adaptive-terrain/layered-terrain-v52.mjs');
    const load=makeLayerLoader(location.origin+'/fixture/');
    const tile={w:256,h:256,level:2};const c=document.querySelector('canvas');c.width=c.height=520;
    const ctx=c.getContext('2d',{willReadFrequently:true});const arrays=[];
    for(const ext of ['png','webp']){
     const bundle=await load(tile,{ground:meta[ext],foliage:null,buildings:null},{},new AbortController().signal);
     ctx.clearRect(0,0,520,520);ctx.drawImage(bundle.ground,0,0);arrays.push(ctx.getImageData(0,0,520,520).data);bundle.ground.close();
    }
    let changed=0,max=0,alpha=0;for(let i=0;i<arrays[0].length;i++){const d=Math.abs(arrays[0][i]-arrays[1][i]);if(d){changed++;max=Math.max(max,d);if(i%4===3)alpha++}}
    return {changed,max,alpha,pixels:520*520};
   },meta);console.log('V56 '+name+' '+JSON.stringify(result));assert.equal(result.changed,0);
  }finally{await b.close()}
 }
}finally{await new Promise(r=>server.close(r))}
