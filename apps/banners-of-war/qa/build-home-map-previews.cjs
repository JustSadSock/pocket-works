// Render menu-only WebPs from the approved tiles and deterministic native presets.
// Serve the repo root, then run: node apps/banners-of-war/qa/build-home-map-previews.cjs <server URL>
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
const root=path.resolve(__dirname,'../../..');
const baseURL=process.argv[2]||'http://127.0.0.1:8174';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
const page=await browser.newPage();
await page.goto(new URL('/apps/banners-of-war/manifest.webmanifest',baseURL).href);
let meta=[];
for (const key of ['alder','marsh','meadow','gate','forest','river']) {
 const result=await page.evaluate(async(key)=>{
 const home='/apps/banners-of-war/';
 const [M,{E},{prepareFreshTerrain},paint,{drawBridge},{drawCroftHouses},{drawAlderRoad}]=await Promise.all(['map-library.js','engine.js','fresh-terrain.js','research/adaptive-terrain/painter-grain.mjs','bridge-art.js','croft-paint.js','alder-road.js'].map(p=>import(home+p)));
 const p=M.mapPresets.find(p=>p.key===key),W=1200,H=900,k=2;let c,bridges=0;
 if(key==='alder'){
  const base=home+'assets/alder-adaptive-v1/', manifest=await (await fetch(base+'manifest.json')).json();
  const level=2, tiles=Object.entries(manifest.tiles).filter(([id])=>id.startsWith('2/')).map(([,v])=>v);
  if(tiles.reduce((s,t)=>s+t.w*t.h,0)!==W*H||manifest.seed!==p.seed)throw Error('Incomplete approved Alder tile set');
  c=document.createElement('canvas');c.width=W*k;c.height=H*k;
  const g=c.getContext('2d');
  await Promise.all(tiles.map(async t=>{
   const blob=await (await fetch(base+t.file)).blob(),b=await createImageBitmap(blob);
   const w=t.w*level,h=t.h*level,gutter=manifest.gutter;
   if(b.width!==w+gutter*2||b.height!==h+gutter*2)throw Error('Invalid Alder tile');
   g.drawImage(b,gutter,gutter,w,h,t.x*k,t.y*k,t.w*k,t.h*k);b.close();
  }));
 }else{
  const F=E.forMap(W,H),s=F.create(p.seed,['sword'],['sword'],'adaptive',p.kind);
  prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},M.boardCheck);
  if(s.seed!==p.seed||s.terrain.kind!==p.kind)throw Error('Preset mismatch '+key);
  c=paint.paintAtlasLandscape(s,{width:W,height:H,sample:F.sample,riverX:F.riverX,ratio:k,grainMode:'grain'});
  const g=c.getContext('2d'),clip={sx:0,sy:0,ex:W,ey:H};
  g.setTransform(k,0,0,k,0,0);
  drawAlderRoad(g,s,k,F.riverX);drawBridge(g,s.terrain.roadCrossing,k,clip);drawCroftHouses(g,s.terrain.crofts,k,clip);
  g.resetTransform();bridges=+(s.terrain.roadCrossing?.kind==='bridge');
 }
 const data=c.toDataURL('image/webp',.82);
 if(!data.startsWith('data:image/webp;'))throw Error('WebP required');
 const g=c.getContext('2d'),sample=g.getImageData(0,0,c.width,c.height).data;
 for(let i=3;i<sample.length;i+=4)if(sample[i]!==255)throw Error('Unpainted pixels '+key);
 return {data:data.split(',')[1],key,seed:p.seed,dimensions:[c.width,c.height],bridges};
 },key);
 const {data,...entry}=result;
 const b=Buffer.from(data,'base64');
 fs.writeFileSync(path.join(root,'apps/banners-of-war/assets/home-v6',key+'.webp'),b);
 meta.push({...entry,bytes:b.length});
}
console.log(JSON.stringify(meta,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
