import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('.');
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');if(url.pathname==='/v53-test'){res.setHeader('content-type','text/html');res.end('<canvas></canvas>');return}
  const f=resolve(root,'.'+decodeURIComponent(url.pathname));if(!f.startsWith(root+sep))throw Error('outside root');
  res.setHeader('content-type',({'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png'})[extname(f)]||'application/octet-stream');res.end(await readFile(f));
 }catch{res.statusCode=404;res.end('not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await type.launch({headless:true});
  try{
   const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1});await page.goto('http://127.0.0.1:'+server.address().port+'/v53-test');
   const result=await page.evaluate(async()=>{
    const root='/apps/banners-of-war/',r=root+'research/adaptive-terrain/';
    const {LayeredTerrain,makeLayerLoader}=await import(r+'layered-terrain-v52.mjs');
    const {decodeAuthoredAlder}=await import(root+'battlefield-authored-alder.mjs');
    const {rasterAuthoredFoliage}=await import(root+'battlefield-authored-foliage.mjs');
    const {createPainter}=await import(root+'astra/paint.js');
    const assets=root+'assets/alder-object-registry-v1/',read=async p=>(await fetch(p)).json(),m=await read(assets+'manifest.json'),rows=(await Promise.all(m.files.map(f=>read(assets+f)))).flat(),registry=await decodeAuthoredAlder(m,rows,crypto.subtle);
    const canvas=document.querySelector('canvas');canvas.width=512;canvas.height=512;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const map=new Map(),records={},makeCanvas=()=>{let c=document.createElement('canvas');c.width=c.height=520;return c};
    async function store(id,plane,c){
     const blob=await new Promise(r=>c.toBlob(r,'image/png')),raw=await blob.arrayBuffer();
     const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('');
     const file=id.replaceAll('/','-')+'-'+plane+'.png';map.set(file,blob);
     return {file,bytes:raw.byteLength,sha256}
    }
    // Real V49 authored foliage. Ground is deliberately a controlled opaque
    // test surface: the V16 Python assets are qualified separately offline.
    let alpha=null;
    for(const [level,i,j] of [[4,7,2],[8,15,5],[16,30,11]]){
     const id=[level,i,j].join('/'),span=512/level,x=i*span,y=j*span,g=4/level;
     const ground=makeCanvas(),gc=ground.getContext('2d');gc.fillStyle='#b0a47f';gc.fillRect(0,0,520,520);
     const f=makeCanvas(),fc=f.getContext('2d'),v=rasterAuthoredFoliage(registry,{x:x-g,y:y-g,w:span+2*g,h:span+2*g,scale:level});
     fc.putImageData(new ImageData(new Uint8ClampedArray(v.data),520,520),0,0);
     if(level===16)alpha=v.data;
     records[id]={ground:await store(id,'ground',ground),foliage:await store(id,'foliage',f),buildings:null};
    }
    const load=makeLayerLoader(location.origin+'/v53-pack/',{fetcher:async url=>{const b=map.get(url.pathname.split('/').at(-1));return b?new Response(b):new Response(null,{status:404})}});
    const terrain=new LayeredTerrain({load,budget:24*1048576});
    terrain.setPack({revision:'v53-authored-fixture',width:1200,height:900,core:512,gutter:4,tiles:records});
    const rect={sx:960,sy:352,ex:992,ey:384};
    ctx.setTransform(16,0,0,16,-960*16,-352*16);
    let seen=new Set();for(let n=0;n<100;n++){
     terrain.update(rect,16);const s=terrain.status();for(const v of terrain.snapshot())if(v.entry)seen.add(v.entry.tile.level);
     if(s.ready===s.total&&s.total===1)break;await new Promise(r=>setTimeout(r,30))
    }
    if(terrain.status().ready!==1)throw Error('16x never ready '+JSON.stringify(terrain.status()));
    let clear=null,opaque=null;
    for(let y=12;y<500;y++)for(let x=12;x<500;x++){
     if(clear&&opaque)break;
     const a=alpha[((y+4)*520+x+4)*4+3];if(a!==0&&a!==255)continue;
     let good=true;for(let dy=-6;dy<=6&&good;dy++)for(let dx=-6;dx<=6;dx++)if(alpha[((y+4+dy)*520+x+4+dx)*4+3]!==a){good=false;break}
     if(good){if(a===0&&!clear)clear=[x,y];if(a===255&&!opaque)opaque=[x,y]}
    }
    if(!clear||!opaque)throw Error('No clear/opaque test positions');
    const pos=[clear,opaque],actors=pos.map((_,id)=>({id,side:id,type:'militia'})),data=new Uint16Array(10);
    for(let i=0;i<2;i++){data[i*5]=Math.round((960+pos[i][0]/16)*20);data[i*5+1]=Math.round((352+pos[i][1]/16)*20)}
    const trace={actors,data,hz:10,start:0,shots:[]},paint=createPainter();
    let count=0;const draw=(withActors)=>{ctx.clearRect(960,352,32,32);terrain.draw(ctx,{rect,density:16,actors:g=>{if(withActors)count=paint(g,trace,0,rect)}});return ctx.getImageData(0,0,512,512).data};
    const before=draw(false),after=draw(true);
    const region=(p)=>{let changed=0;for(let y=p[1]-2;y<=p[1]+2;y++)for(let x=p[0]-2;x<=p[0]+2;x++){const i=(y*512+x)*4;if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2])changed++}return changed};
    const initial={clear:region(clear),opaque:region(opaque),actors:count};if(initial.clear===0||initial.opaque!==0||count!==2)throw Error('Astra composition '+JSON.stringify(initial));
    // Repeat after real stock sprite requests have had time to decode.
    await new Promise(r=>setTimeout(r,300));const base2=draw(false),actual2=draw(true);
    let hidden=0;for(let y=opaque[1]-2;y<=opaque[1]+2;y++)for(let x=opaque[0]-2;x<=opaque[0]+2;x++){const i=(y*512+x)*4;if(base2[i]!==actual2[i]||base2[i+1]!==actual2[i+1]||base2[i+2]!==actual2[i+2])hidden++}
    if(hidden)throw Error('Opaque crown leaked sprite');
    const status=terrain.status();terrain.reset();if(terrain.bytes!==0)throw Error('Cache leak');
    return {initial,hidden,levels:[...seen],status};
   });
   console.log('V53 '+name+' '+JSON.stringify(result));
   assert.equal(result.initial.actors,2);assert.equal(result.hidden,0);
  }finally{await browser.close()}
 }
}finally{await new Promise(r=>server.close(r))}
