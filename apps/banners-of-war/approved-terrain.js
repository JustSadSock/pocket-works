const registry={"alder-season-15":{"seed":"alder-season-15","kind":"valley","width":1200,"height":900,"sha256":"dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b","images":[{"view":"overview","file":"alder-balanced-overview.webp","box":[0,0,1200,900],"fade":0,"pixels":[1200,900],"sha256":"8d5f065634cfec005308597232131928d8f5750ddb808a467d704085dedd337e","bytes":214364},{"view":"village","file":"alder-balanced-village.webp","box":[34,250,490,440],"fade":1,"pixels":[1102,990],"sha256":"4f7da066d1a2027e78513fb96dcb9421da06c65cc18f507578ac86d17e518129","bytes":214010},{"view":"ford","file":"alder-balanced-ford.webp","box":[505,184,172,78],"fade":1,"pixels":[1376,624],"sha256":"be86d15fe3ba7506386539db57a9c86a08b0ac14880b56af005a9656278ee06c","bytes":206964},{"view":"waterline","file":"alder-balanced-waterline.webp","box":[578,312,95,74],"fade":1,"pixels":[950,740],"sha256":"e921d743b70455701580924347074201e21ef1388a3cf1a02ad9cd632c642d71","bytes":146274}]}};
const keys=['channel','height','moisture','canopy','road','roadMask','settlements','fields','ford','river','phase','cell','rows','cols'];
export async function terrainSignature(terrain,subtle=globalThis.crypto?.subtle){
 if(!subtle)return null;
 // Match to one millionth of a world unit, above native libm rounding
 // differences between the asset generator, Chromium and WebKit.
 const bytes=new TextEncoder().encode(JSON.stringify(keys.map(key=>terrain[key]),(_,value)=>typeof value==='number'?Math.round(value*1e6)/1e6:value));
 return Array.from(new Uint8Array(await subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
}
export function selectsApprovedTerrain(state,width,height,mode){
 const alder=registry[state?.seed];
 return !!alder&&state.terrain.approvedAlder===1&&state.terrain.kind===alder.kind&&
  !state.terrain.lab&&!state.terrain.historical&&state.terrain.hasRiver!==false&&
  width===alder.width&&height===alder.height&&mode!=='height'&&mode!=='pass';
}
const intersects=([x,y,w,h],{sx,sy,ex,ey})=>sx<x+w&&ex>x&&sy<y+h&&ey>y;
export function createApprovedTerrain(wake){
 const validation=new WeakMap(),loaded=new Map();
 function load(asset){
  if(loaded.has(asset.file))return loaded.get(asset.file);
  const slot={pixel:null};loaded.set(asset.file,slot);
  const image=new Image();
  image.onload=()=>{
   if(!asset.fade){slot.pixel=image;wake();return;}
   const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;
   const g=c.getContext('2d');g.drawImage(image,0,0);
   // Feather only the outside of the matching world patch; no visible crop edges.
   g.globalCompositeOperation='destination-in';
   const feather=(x,y,l,d)=>{
    const p=g.createLinearGradient(x,y,x+l,y+d);
    p.addColorStop(0,'#0000');p.addColorStop(.04,'#000');
    p.addColorStop(.96,'#000');p.addColorStop(1,'#0000');
    g.fillStyle=p;g.fillRect(0,0,c.width,c.height);
   };
   feather(0,0,c.width,0);feather(0,0,0,c.height);slot.pixel=c;wake();
  };
  image.onerror=()=>{slot.error=true;wake();};
  image.src=new URL('./assets/alder-procedural/'+asset.file,import.meta.url);
  return slot;
 }
 return function render(ctx,state,{width,height,mode,scale,clip,afterRaster=null,raster=null}){
  if(!selectsApprovedTerrain(state,width,height,mode))return null;
  const alder=registry[state.seed];
  const t=state.terrain;
  let status=validation.get(t);
  if(!status){
   status={same:false};validation.set(t,status);
   terrainSignature(t).then(value=>{status.same=value===alder.sha256;wake();}).catch(()=>{status.same=false;});
  }
  if(!status.same)return null;
  const base=load(alder.images[0]).pixel;
  if(!base)return null;
  const {sx,sy,ex,ey}=clip;
  const rx=base.naturalWidth/width,ry=base.naturalHeight/height;
  const dense=[],patches=[];let settled=true;
  if(scale>=1.25)for(const a of alder.images.slice(1)){
   if(!intersects(a.box,clip))continue;
   const slot=load(a),p=slot.pixel;
   if(p){patches.push([p,a.box]);dense.push(a.view);}
   else if(!slot.error)settled=false;
  }
  const paint=g=>{
   g.drawImage(base,sx*rx,sy*ry,(ex-sx)*rx,(ey-sy)*ry,sx,sy,ex-sx,ey-sy);
   for(const [p,box] of patches)g.drawImage(p,...box);
   const detail=afterRaster?afterRaster(g):null;
   return settled&&(!afterRaster||!!detail&&!detail.fading);
  };
  if(raster)raster(base,paint);else paint(ctx);
  // Gameplay objectives are still positioned by the native world, not baked.
  ctx.save();ctx.font='italic 12px Georgia';
  for(const q of state.objective?.zones||[]){
   ctx.setLineDash([9/scale,7/scale]);ctx.strokeStyle='#e6d29c';ctx.lineWidth=1.8/scale;ctx.beginPath();
   ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle='#4b4933';ctx.fillText(q.name,q.x-q.r*.55,q.y-q.r+15);
  }
  ctx.font='italic 12px Georgia';ctx.fillStyle='#4b4933';ctx.fillText('Брод',632,224);ctx.restore();
  return ['alder-balanced-v1',state.seed,...dense].join(' ');
 };
}
