import {E} from '../../engine.js';
import {TerrainTiles,renderHeight} from './terrain-tiles.js';
import {motionPose} from './motion.js';
import {AlderRelief} from './alder-relief.js';
import {ReliefDetailCache,ReliefTerrainCache,ReliefVegetationCache,bounds as reliefBounds,paintRegion,projectionKey} from './relief-cache.js';
let alderRelief=null,reliefBackground=null,reliefBackgroundKey=null,reliefStaticTrees=0,reliefGeneration=0,reliefReleased=0,reliefTerrain=null,reliefVegetation=null,overscanDetail=null;
const timings=()=>({gpuSubmitMs:0,glCallMs:0,glResizeMs:0,glValidationMs:0,transferMs:0,transfers:0,gpuRedrawn:0,terrainComposeMs:0,terrainBlits:0,terrainBlitSourcePixels:0,terrainBlitDestinationPixels:0,terrainSurfaceCount:0,terrainSurfacePixels:0,terrainSurfaceBytes:0,terrainSurfaceMaxWidth:0,terrainSurfaceMaxHeight:0,vegetationBuildMs:0,vegetationDrawMs:0,vegetationBlits:0,vegetationBlitSourcePixels:0,vegetationBlitDestinationPixels:0,vegetationSurfaceCount:0,vegetationSurfacePixels:0,vegetationSurfaceBytes:0,vegetationSurfaceMaxWidth:0,vegetationSurfaceMaxHeight:0,vegetationVisibleCount:0,vegetationCacheBytes:0,vegetationCacheBuilds:0});
function releaseOverscanDetail(){overscanDetail?.dispose();overscanDetail=null}
export function releaseRelief(){releaseOverscanDetail();reliefTerrain?.dispose();reliefVegetation?.dispose();reliefTerrain=reliefVegetation=null;if(reliefBackground)reliefBackground.width=reliefBackground.height=1;if(alderRelief){alderRelief.dispose();alderRelief=null;reliefReleased++}reliefBackground=null;reliefBackgroundKey=null;reliefStaticTrees=0}
export function reliefResources(){return {created:reliefGeneration,released:reliefReleased,active:!!alderRelief,draws:alderRelief?.drawCount||0,lost:!!alderRelief?.lost,terrainAxes:reliefTerrain?.base.size||0,vegetationAxes:reliefVegetation?.axes.size||0,pendingQueries:alderRelief?.queries?.length||0}}
export function reliefSurfaceBytes(){return {
 terrainBytes:reliefTerrain?.bytes()||0,
 vegetationBytes:reliefVegetation?.bytes()||0,
 miniatureBytes:(atlas?.bytes||0)+cacheBytes+scaledBytes+worldRowBytes
}}
export function loseReliefForReview(){const ext=alderRelief?.gl.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true}
let cv,g;const zoomRecovery=typeof location==='undefined'?null:new URLSearchParams(location.search).get('zoomRecovery');const S=Math.sin(Math.PI/3),T=Math.cos(Math.PI/3),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},hash=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
let moving=false,motionKind='none',lastCam=null,policy='auto',costs={direct:0,batch:0},trials={direct:0,batch:0},drawSerial=0,terrainKey=null,zoomLevel=null,zoomUntil=0;let atlas,style='A',textures={},treeAsset={},terrainTiles=null,scene,frame=0,cam,ground,playing=false,batch=true,stats={},last=0,w,h,d,cache=new Map(),cacheBytes=0;
const cap=24*1024*1024,scaledCap=24*1024*1024;let scaledCache=new Map(),scaledBytes=0,scaleHits=0,scaleMisses=0,scaleMs=0;
let cadence=new Map(),previousDraw=null,compositionLayer=null,worldRows=new Map(),worldRowBytes=0;
let motionDiagnostic={enabled:false,skipVegetation:false,skipMiniatures:false};
export function setMotionDiagnosticForReview(value={}){
 if(!value||typeof value!=='object'||typeof value.enabled!=='boolean'||typeof value.skipVegetation!=='boolean'||typeof value.skipMiniatures!=='boolean')throw Error('Invalid motion diagnostic layer mask');
 motionDiagnostic={enabled:value.enabled,skipVegetation:value.skipVegetation,skipMiniatures:value.skipMiniatures};
}
function resize(){g.setTransform(d,0,0,d,0,0)}
const image=url=>new Promise((ok,no)=>{let i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('Missing '+url));i.src=url});
async function setStyle(){playing=false;let t=performance.now(),meta=await fetch('/art-evidence/mixed-atlas.json').then(r=>{if(!r.ok)throw Error('Missing baked atlas');return r.json()});let pages=await Promise.all(Object.keys(meta.pages).map(i=>image('/art-evidence/page-'+i+'.png')));atlas={pages,meta,loadMs:performance.now()-t,bytes:pages.reduce((n,p)=>n+p.width*p.height*4,0)};
 for(let kind of ['grass','sparse','road','stone']){let im=await image('/art-evidence/'+kind+'.png'),c=document.createElement('canvas');textures[kind]=[];for(let n of [2,4,8,16,32,64,128,256,512]){c.width=c.height=n;let ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,n,n);textures[kind].push({n,a:ctx.getImageData(0,0,n,n).data})}}
 for(let kind of ['tree1','tree2','tree3','bush']){let im=await image('/art-evidence/'+kind+'.png'),meta=await fetch('/art-evidence/'+kind+'.json').then(r=>r.json());treeAsset[kind]={im,meta}}
 // One pixel-exact copy per sprite; lazy extraction keeps the load path short.
 cache.clear();cacheBytes=0;return {loadMs:atlas.loadMs,bytes:atlas.bytes,tree:!!treeAsset}}
function project(x,y,z=0){let F=scene.F,t=scene.frames[0].terrain,k=cam.k,alt=renderHeight(F,t,x,y);if(cam.axis==='wide')return{x:w/2+(x-cam.u)*k,y:h/2+(y-cam.v)*k};if(cam.axis==='tall')return{x:w/2+(-y-cam.u)*k,y:h/2+(x-cam.v)*k};return {x:w/2+(-y-cam.u)*k,y:h/2+(x*S-(alt+z)*T-cam.v)*k}}
function snapPoint(x,y){let F=scene.F,t=scene.frames[0].terrain,k=cam.k,z=renderHeight(F,t,x,y);return {x:Math.round(-y*k)+Math.round(w/2-cam.u*k),y:Math.round((x*S-z*T)*k)+Math.round(h/2-cam.v*k)}}
const requestedStyle=typeof location==='undefined'?null:new URLSearchParams(location.search).get('diorama');
const diorama=['A','B'].includes(requestedStyle)?requestedStyle:'control';
function initTerrain(s){releaseRelief();terrainTiles?.dispose();terrainTiles=new TerrainTiles(scene.F,s.terrain,textures,treeAsset,s.presentationComposition==='authored-surface'?'authored-surface':s.presentationComposition==='command-hud'?'control':s.presentationComposition==='living-tactical-atlas'?'living-tactical-atlas':s.presentationComposition==='ashford-atlas'?'ashford-atlas':s.custom&&diorama==='control'&&new URLSearchParams(location.search).get('fieldArt')!=='before'?(new URLSearchParams(location.search).get('fieldArt')==='study'?'field-study':['crafted-battlefield','ashford-atlas'].includes(new URLSearchParams(location.search).get('fieldArt'))?'crafted-battlefield':'field-composition'):diorama)}
async function prepareTerrain(pad=0){resize();let start=performance.now(),coarse={...cam,k:cam.k/2};let first=await terrainTiles.warm(coarse,w,h,d,0),current=await terrainTiles.warm(cam,w,h,d,pad);return {wallMs:performance.now()-start,first,current}}
function isRelief(s){return ['alder-relief','alder-relief-reference'].includes(s.presentationSurface)&&s.terrain.geography==='alder-reach-v1'}
function improvedRelief(s){return s.presentationSurface==='alder-relief'&&isRelief(s)}
function canopyWidth(kind,scale,improved){return improved&&kind!=='bush'?1.22+.16*Math.min(1,scale):1}
function ensureRelief(s){
 const reference=!improvedRelief(s);if(alderRelief&&alderRelief.reference!==reference)releaseRelief();
 if(!alderRelief){alderRelief=new AlderRelief(scene.F,s.terrain,textures,(x,y)=>terrainTiles.roadDist(x,y),reference,()=>globalThis.__bowIntegratedPreview?.reliefLost?.());reliefGeneration++}
 if(!reliefTerrain)reliefTerrain=new ReliefTerrainCache(alderRelief,scene.F);
 if(!reliefVegetation)reliefVegetation=new ReliefVegetationCache(scene.F,s.terrain,terrainTiles,treeAsset,renderHeight,canopyWidth,reference)
}
function reliefGround(s,staticDetail=null){
 ensureRelief(s);const direct=s.presentationPipeline==='direct',metrics=timings();let detailReady=true,reused=false,quality='native-density';
 if(direct){
  if(reliefTerrain){reliefTerrain.cancelDetail();reliefTerrain.pending=false}
  // Instrumented original pipeline: exact old transfer and background path.
  let t=performance.now(),changed=alderRelief.draw(cam,w,h,d,'direct-viewport');metrics.glCallMs=performance.now()-t;metrics.gpuSubmitMs=alderRelief.frameMs;metrics.glResizeMs=alderRelief.resizeMs||0;metrics.glValidationMs=alderRelief.validationMs||0;metrics.gpuRedrawn=Number(changed);
  const key=projectionKey(cam,w,h,d);reused=!changed&&reliefBackgroundKey===key;
  if(!reused){
   if(!reliefBackground)reliefBackground=document.createElement('canvas');const W=Math.max(1,Math.round(w*d)),H=Math.max(1,Math.round(h*d));if(reliefBackground.width!==W||reliefBackground.height!==H){reliefBackground.width=W;reliefBackground.height=H}
   const ctx=reliefBackground.getContext('2d',{alpha:false});ctx.setTransform(d,0,0,d,0,0);t=performance.now();ctx.drawImage(alderRelief.canvas,0,0,w,h);metrics.transferMs=performance.now()-t;metrics.transfers=1;reliefStaticTrees=0;
   if(cam.k<1.1){t=performance.now();const list=[];for(const o of terrainTiles.vegetation(cam,w,h,improvedRelief(s))){const p=project(o.x,o.y),k=cam.k*o.scale,asset=treeAsset[o.kind];if(!asset)continue;const span=asset.meta.height*k;if(p.x<-span||p.x>w+span||p.y<-span||p.y>h+span)continue;list.push({p,k,kind:o.kind,width:canopyWidth(o.kind,o.scale,improvedRelief(s))})}list.sort((a,b)=>a.p.y-b.p.y);metrics.vegetationBuildMs=performance.now()-t;t=performance.now();for(const item of list)tree(item,ctx);metrics.vegetationDrawMs=performance.now()-t;metrics.vegetationBlits=list.length;reliefStaticTrees=list.length}
   reliefBackgroundKey=key
  }
  t=performance.now();g.drawImage(reliefBackground,0,0,w,h);metrics.terrainComposeMs=performance.now()-t;
 }else{
  if(staticDetail){
   const t=performance.now();
   g.fillStyle='#2c322d';g.fillRect(0,0,w,h);
   paintRegion(g,staticDetail,reliefBounds(cam,w,h),cam.k,motionDiagnostic.enabled?metrics:null,'terrain',d);
   metrics.terrainComposeMs=performance.now()-t;
   metrics.cacheBytes=reliefTerrain.bytes();metrics.detailDensity=staticDetail.ppm;
  }else{
   const r=reliefTerrain.draw(g,cam,w,h,d,performance.now(),motionDiagnostic.enabled);
   Object.assign(metrics,r);detailReady=r.detailReady;reused=r.reused;quality=r.quality;
  }
  reliefStaticTrees=cam.k<1.1?reliefVegetation.drawStrategic(g,cam,w,h,d,detailReady,metrics,motionDiagnostic,!!staticDetail):0;
 }
 return {...metrics,level:cam.k*d,hits:1,miss:0,coarse:0,fallback:0,uncovered:0,pending:detailReady?0:1,backend:direct?'relief-direct':'relief-cache',mesh:alderRelief.mesh,prepareMs:alderRelief.preparationMs,gpuTimer:alderRelief.gpuReceipt(),reused,detailReady,quality,staticTrees:reliefStaticTrees,resources:reliefResources()}
}
function landscape(s,options={}){let ground=isRelief(s)?reliefGround(s,options.staticDetail):terrainTiles.draw(g,cam,w,h,d,performance.now()<zoomUntil?zoomLevel:null),trees=[];let t=performance.now();g.fillStyle='#30342142';g.beginPath();
 if(cam.k>=(terrainTiles.style==='living-tactical-atlas'?2.4:terrainTiles.style==='ashford-atlas'?.72:1.1)){
  if(isRelief(s)&&ground.backend==='relief-cache')trees=reliefVegetation.visible(cam,w,h);
  else for(let o of terrainTiles.vegetation(cam,w,h,improvedRelief(s))){let p=project(o.x,o.y),k=cam.k*o.scale,asset=treeAsset[o.kind];if(!asset)continue;let m=asset.meta,span=m.height*k;if(p.x<-span||p.x>w+span||p.y<-span||p.y>h+span)continue;trees.push({p,k,kind:o.kind,width:canopyWidth(o.kind,o.scale,improvedRelief(s))})}
  if(isRelief(s))ground.vegetationBuildMs+=performance.now()-t;t=performance.now();
  for(const o of trees){const {p,k,kind}=o,span=treeAsset[kind].meta.height*k,radius=Math.max(1,span*.29),sx=diorama==='B'?span*.43:span*.32,sy=diorama==='B'?span*.19:span*.13;g.moveTo(p.x+sx+radius,p.y+sy);g.ellipse(p.x+sx,p.y+sy,radius*(diorama==='B'?1.16:1),radius*.38,.35,0,7)}
 }
 g.fill();if(isRelief(s))ground.vegetationDrawMs+=performance.now()-t;
 return {trees,ground,buildings:['crafted-battlefield','ashford-atlas','living-tactical-atlas'].includes(terrainTiles.style)?craftedHamlet(s):terrainTiles.style==='field-composition'?hamletProps(s):[]}}
// Original authored geometric miniatures (no external assets). Two tiny roofs
// within existing physical settlement circles; not new obstacles, no town generation.
function hamletProps(s){let F=scene.F,items=[];for(let v of s.terrain.settlements||[]){for(let [dx,dy] of [[-8,-5],[8,5],[-5,8],[5,-8]]){let x=v.x+dx,y=v.y+dy,q=F.sample(s.terrain,x,y);if(!q.village||q.water||terrainTiles.roadDist(x,y)<5||q.wood)continue;let p=project(x,y);if(p.x<-30||p.x>w+30||p.y<-30||p.y>h+30)continue;items.push({x,y,p});if(items.filter(b=>Math.hypot(b.x-v.x,b.y-v.y)<v.r).length>=2)break}}return items}
// Two historically modest timber-and-earth dwellings/service barns per
// existing settlement at most. Footprint must fit the actual village and
// avoid water, woodland and the real road. No collision or path changes.
function craftedHamlet(s){
 const F=scene.F,items=[],road=s.terrain.road||[];
 for(const v of s.terrain.settlements||[]){
  let near=0;for(let i=1;i<road.length;i++)if(F.dist(v,road[i])<F.dist(v,road[near]))near=i;
  const a=road[Math.max(0,near-1)],b=road[Math.min(road.length-1,near+1)],angle=a&&b?Math.atan2(b.y-a.y,b.x-a.x):0,co=Math.cos(angle),si=Math.sin(angle);let count=0;
  for(const [u,z] of [[0,8.8],[0,-8.8],[-3,9],[3,-9],[0,10],[0,-10]]){
   const x=v.x+u*co-z*si,y=v.y+u*si+z*co,L=count===0?4.0:3.3,B=count===0?2.35:2.7;
   const fits=[[-L-.4,-B-.35],[-L-.4,B+.35],[L+.4,-B-.35],[L+.4,B+.35],[0,0]].every(([dx,dy])=>{let px=x+dx*co-dy*si,py=y+dx*si+dy*co,q=F.sample(s.terrain,px,py);return q.village&&!q.water&&!q.wood&&terrainTiles.roadDist(px,py)>4.8});
   if(!fits||items.some(o=>F.dist(o,{x,y})<8))continue;
   const p=project(x,y);if(p.x<-40||p.x>w+40||p.y<-40||p.y>h+40)continue;
   items.push({x,y,p,crafted:true,angle,L,B,barn:count===1});if(++count===2)break;
  }
 }return items;
}
function craftedHouse(b,ctx){
 const {x,y,L,B,angle,barn}=b,c=Math.cos(angle),s=Math.sin(angle),wall=barn?2.1:2.6,peak=barn?4.2:4.6;
 const P=([dx,dy,z])=>project(x+dx*c-dy*s,y+dx*s+dy*c,z);
 function poly(points,col){ctx.fillStyle=col;ctx.beginPath();points.forEach((q,i)=>{let p=P(q);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.closePath();ctx.fill()}
 poly([[-L,-B,0],[L+2,-B,0],[L+2,B+1.5,0],[-L,B+1.5,0]],'#3034213d');
 const faces=[
  {p:[[-L,-B,0],[L,-B,0],[L,-B,wall],[-L,-B,wall]],c:'#b1a17d',dy:-B,dx:0},
  {p:[[-L,B,0],[L,B,0],[L,B,wall],[-L,B,wall]],c:'#97825e',dy:B,dx:0},
  {p:[[-L,-B,0],[-L,B,0],[-L,B,wall],[-L,0,peak],[-L,-B,wall]],c:'#8c795d',dy:0,dx:-L},
  {p:[[L,-B,0],[L,B,0],[L,B,wall],[L,0,peak],[L,-B,wall]],c:'#b5a37b',dy:0,dx:L}
 ].sort((a,b)=>P([a.dx,a.dy,0]).y-P([b.dx,b.dy,0]).y);
 for(const f of faces){poly(f.p,f.c);if(cam.k>=2&&f.dx===0){
  for(let dx of [-L+.3,0,L-.3])poly([[dx-.09,f.dy,0],[dx+.09,f.dy,0],[dx+.09,f.dy,wall],[dx-.09,f.dy,wall]],'#574a36');
  poly([[-.58,f.dy,0],[.58,f.dy,0],[.58,f.dy,1.55],[-.58,f.dy,1.55]],'#514536');
 }}
 poly([[-L-.38,-B-.35,wall],[L+.38,-B-.35,wall],[L+.38,0,peak],[-L-.38,0,peak]],barn?'#756c4b':'#8e7250');
 poly([[-L-.38,0,peak],[L+.38,0,peak],[L+.38,B+.35,wall],[-L-.38,B+.35,wall]],barn?'#a19767':'#b69a68');
 if(cam.k>=2){let p=P([-L-.38,0,peak]),q=P([L+.38,0,peak]);ctx.strokeStyle='#d4b987';ctx.lineWidth=Math.max(.5,cam.k*.09);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke()}
}
function house(b,ctx=g){if(b.crafted){craftedHouse(b,ctx);return}let {x,y}=b,poly=(points,color)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([dx,dy,z],i)=>{let p=project(x+dx,y+dy,z);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.closePath();ctx.fill()};
 poly([[-4,-3,0],[7,-3,0],[7,6,0],[-4,6,0]],'#30342138');
 poly([[-4,-2.5,0],[4,-2.5,0],[4,-2.5,2.5],[-4,-2.5,2.5]],'#a08c67');
 poly([[4,-2.5,0],[4,2.5,0],[4,2.5,2.5],[4,-2.5,2.5]],'#766b51');
 poly([[-4.5,-3,2.4],[4.5,-3,2.4],[4.5,0,4.3],[-4.5,0,4.3]],'#73543f');
 poly([[-4.5,0,4.3],[4.5,0,4.3],[4.5,3,2.4],[-4.5,3,2.4]],'#ac8960');
}
function tree(t,ctx=g){let {p,k,kind,width=1}=t,{im,meta}=treeAsset[kind],s=k/meta.ppm;ctx.drawImage(im,p.x-meta.anchor[0]*s*width,p.y-meta.anchor[1]*s,im.width*s*width,im.height*s)}
// Contact uses the exact engine sector pair intersection, then a ray to the enemy sector rectangle.
function contactMap(s,F){let m=new Map(),us=s.units.filter(u=>F.alive(u)&&u.contact>0);for(let a of us){let aa=F.bodies(a),reach=F.spec(a).reach||0;for(let b of us){if(a.side===b.side||F.dist(a,b)>Math.max(F.dims(a).w,F.dims(b).w)+Math.max(F.dims(a).d,F.dims(b).d)+reach+8)continue;let bb=F.bodies(b),h=F.sectorContact(a,b,reach,aa,bb);if(!h)continue;for(let [i,j,width] of h.parts){let key=a.id+':'+i,list=m.get(key)||[];list.push({enemy:bb[j],width,depth:h.depth});m.set(key,list)}}}return m}
function nearestTo(p,b){let c=Math.cos(b.a),s=Math.sin(b.a),dx=p.x-b.x,dy=p.y-b.y,f=dx*c+dy*s,l=-dx*s+dy*c,F=clamp(f,-b.geometry.d/2,b.geometry.d/2),L=clamp(l,-b.geometry.w/2,b.geometry.w/2);return {x:b.x+F*c-L*s,y:b.y+F*s+L*c}}
function engagement(p,b,list,reach){let best=null;for(let h of list||[]){let v=nearestTo(p,h.enemy),dx=v.x-p.x,dy=v.y-p.y,d=Math.hypot(dx,dy),front=dx*Math.cos(b.a)+dy*Math.sin(b.a);if(front<-.2||d>reach+.2)continue;if(!best||d<best.d)best={d,angle:d<.001?b.a:Math.atan2(dy,dx),width:h.width}}return best}
function heading(a){return ((Math.round(a/(Math.PI/4))%8)+8)%8}
function pose(u,q,row,rows,s,seed,contact){let kind=u.type==='guard'?'knight':u.type,extended=!!atlas.meta.entries[kind+':0:0:41'];return motionPose(u,q,row,rows,s,seed,contact,extended)}
// Use exact source cropping once per atlas entry, rather than resampling the entire atlas for each soldier.
function blit(ctx,o,x=0,y=0){let e=o.e||atlas.meta.entries[o.key],s=o.scale,r=e.rect;if(!e.sprite){let c=document.createElement('canvas');c.width=r[2];c.height=r[3];c.getContext('2d').drawImage(atlas.pages[e.page],...r,0,0,r[2],r[3]);e.sprite=c}ctx.drawImage(e.sprite,o.x-x-e.anchor[0]*s,o.y-y-e.anchor[1]*s,r[2]*s,r[3]*s)}
function blitAtlas(ctx,o){let e=o.e||atlas.meta.entries[o.key],s=o.scale,r=e.rect;ctx.drawImage(atlas.pages[e.page],r[0],r[1],r[2],r[3],o.x-e.anchor[0]*s,o.y-e.anchor[1]*s,r[2]*s,r[3]*s)}
// Same atlas pixels, same projection and painter order. Bake the exact screen-size
// sample once for each sprite, DPR and scale, then issue an unscaled Canvas blit.
// Like C&M's baked material field, move repeated sampling out of composition.
function blitScaled(ctx,o){
 let e=o.e||atlas.meta.entries[o.key],s=o.scale,r=e.rect,f=s*d;
 let key=o.key+'|'+f+'|'+d,item=scaledCache.get(key);
 if(!item){
  let start=performance.now(),left=Math.floor(-e.anchor[0]*f)-1,top=Math.floor(-e.anchor[1]*f)-1,right=Math.ceil((r[2]-e.anchor[0])*f)+1,bottom=Math.ceil((r[3]-e.anchor[1])*f)+1,W=right-left,H=bottom-top;
  if(W*H*4>scaledCap/8){blit(ctx,o);return}
  let canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;let g2=canvas.getContext('2d');g2.imageSmoothingEnabled=ctx.imageSmoothingEnabled;g2.imageSmoothingQuality=ctx.imageSmoothingQuality;
  g2.drawImage(e.sprite||atlas.pages[e.page],e.sprite?0:r[0],e.sprite?0:r[1],r[2],r[3],-e.anchor[0]*f-left,-e.anchor[1]*f-top,r[2]*f,r[3]*f);
  item={canvas,left,top,bytes:W*H*4};while(scaledBytes+item.bytes>scaledCap&&scaledCache.size){let k=scaledCache.keys().next().value;scaledBytes-=scaledCache.get(k).bytes;scaledCache.delete(k)}
  scaledCache.set(key,item);scaledBytes+=item.bytes;scaleMisses++;scaleMs+=performance.now()-start;
 }else{scaledCache.delete(key);scaledCache.set(key,item);scaleHits++}
 // Device-aligned integer origin: no additional fractional filtering.
 ctx.drawImage(item.canvas,o.x+item.left/d,o.y+item.top/d,item.canvas.width/d,item.canvas.height/d);
}
// World-relative row stamps reuse only contiguous painter-order runs.
// A fine anchor key (1/64 m) permits translations without changing physics.
// Each source warrior is drawn at its original world offset; only the cached
// image is resampled as one group. Strict pixel-diff gate compares to direct.
function worldRow(row,k){
 if(k>2.5||row.length<3)return false;
 let ref=Math.pow(2,Math.ceil(Math.log2(Math.max(.25,k*d)))),a=row[0],rel=row.map(o=>({o,u:o.u-a.u,v:o.v-a.v})),key=ref+'|'+rel.map(p=>p.o.key+','+Math.round(p.u*64)+','+Math.round(p.v*64)).join(';'),item=worldRows.get(key);
 if(!item){if(stats.missMs>=2.5)return false;let start=performance.now(),left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(let {o,u,v} of rel){let e=o.e,s=ref/e.ppm;left=Math.min(left,u*ref-e.anchor[0]*s);top=Math.min(top,v*ref-e.anchor[1]*s);right=Math.max(right,u*ref+(e.rect[2]-e.anchor[0])*s);bottom=Math.max(bottom,v*ref+(e.rect[3]-e.anchor[1])*s)}
 left=Math.floor(left)-1;top=Math.floor(top)-1;right=Math.ceil(right)+1;bottom=Math.ceil(bottom)+1;let W=right-left,H=bottom-top,bytes=W*H*4;if(bytes>128*1024||W<1||H<1)return false;
 let c=document.createElement('canvas');c.width=W;c.height=H;let ctx=c.getContext('2d');ctx.imageSmoothingEnabled=g.imageSmoothingEnabled;ctx.imageSmoothingQuality=g.imageSmoothingQuality;
 for(let {o,u,v} of rel)blit(ctx,{...o,x:u*ref-left,y:v*ref-top,scale:ref/o.e.ppm});
 item={c,left,top,W,H,bytes};while(worldRowBytes+bytes>12*1024*1024&&worldRows.size){let k=worldRows.keys().next().value;worldRowBytes-=worldRows.get(k).bytes;worldRows.delete(k)}
 worldRows.set(key,item);worldRowBytes+=bytes;stats.misses++;stats.prepBlits+=row.length;stats.missMs+=performance.now()-start;
 }else{worldRows.delete(key);worldRows.set(key,item);stats.hits++}
 let s=k/ref;g.drawImage(item.c,a.x+item.left*s,a.y+item.top*s,item.W*s,item.H*s);stats.drawCalls++;return true
}
function extent(o){let e=atlas.meta.entries[o.key],s=o.scale;return {l:o.x-e.anchor[0]*s,t:o.y-e.anchor[1]*s,r:o.x+(e.rect[2]-e.anchor[0])*s,b:o.y+(e.rect[3]-e.anchor[1])*s}}
function cacheRow(row){let boxes=row.map(extent),minX=Math.floor(Math.min(...boxes.map(o=>o.l))),minY=Math.floor(Math.min(...boxes.map(o=>o.t))),maxX=Math.ceil(Math.max(...boxes.map(o=>o.r))),maxY=Math.ceil(Math.max(...boxes.map(o=>o.b))),W=maxX-minX,H=maxY-minY;if(W<1||H<1||W*H*4*d*d>cap/3)return false;
 let key=d+'|'+W+'|'+H+'|'+row.map(o=>[o.key,o.x-minX,o.y-minY,o.scale].join(',')).join(';'),item=cache.get(key);
 if(item){cache.delete(key);cache.set(key,item);stats.hits++}
 else{if(moving&&stats.missMs>=(motionKind==='zoom'?2.5:1.5)){stats.bypass=(stats.bypass||0)+1;return false}let t=performance.now();stats.misses++;let c=document.createElement('canvas');c.width=Math.round(W*d);c.height=Math.round(H*d);let ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.imageSmoothingEnabled=g.imageSmoothingEnabled;ctx.imageSmoothingQuality=g.imageSmoothingQuality;for(let o of row)blit(ctx,o,minX,minY);item={c,bytes:c.width*c.height*4};while(cacheBytes+item.bytes>cap&&cache.size){let id=cache.keys().next().value;cacheBytes-=cache.get(id).bytes;cache.delete(id);stats.evictions++}cache.set(key,item);cacheBytes+=item.bytes;stats.prepBlits+=row.length;stats.missMs+=performance.now()-t}
 g.drawImage(item.c,minX,minY,W,H);stats.drawCalls++;return true}
const geometryCache=new Map();let geometryBytes=0;
function geometry(s,F){let cacheable=Object.isFrozen(s);let prior=cacheable?geometryCache.get(s):null;if(prior){geometryCache.delete(s);geometryCache.set(s,prior);return {...prior,cached:true,geometryMs:0,contactMs:0}}
 let start=performance.now(),contacts=contactMap(s,F),contactMs=performance.now()-start,result={regiments:[],contactSectors:contacts.size};
 for(let u of s.units){if(!F.alive(u)||u.pendingArrival)continue;let dim=F.dims(u),pad=Math.max(dim.w,dim.d),reg={id:u.id,side:u.side,a:u.a,cohesion:u.cohesion,rout:u.rout,contact:u.contact,kind:u.type==='guard'?'knight':u.type,x:u.x,y:u.y,h:renderHeight(F,s.terrain,u.x,u.y),pad,groups:[],dim};result.regiments.push(reg);let kind=u.type==='guard'?'knight':u.type;if(!['spear','sword','archer','knight','lightHorse'].includes(kind))throw Error('Unsupported visual troop '+u.type);let reach=F.spec(u).reach||0;
 let bodies=F.bodies(u),sectors=F.sectors(u),ns=bodies.map(b=>Math.floor(b.n)),remaining=Math.max(0,Math.round(u.n)-ns.reduce((a,b)=>a+b,0)),rank=bodies.map((b,i)=>({i,f:b.n-ns[i]})).sort((a,b)=>b.f-a.f||a.i-b.i);for(let r=0;r<remaining&&r<rank.length;r++)ns[rank[r].i]++;
 for(let [j,b] of bodies.entries()){let q=sectors[j],n=ns[j],cols=Math.max(1,Math.min(n,Math.round(b.geometry.cols))),rows=Math.ceil(n/cols),ca=Math.cos(b.a),sa=Math.sin(b.a),loose=clamp((100-q.cohesion)/100,0,1),gap=b.geometry.gap||1.5,step=1,dir=heading(b.a);let group={n,rows:[]};reg.groups.push(group);let list=contacts.get(u.id+':'+j),frontRows=Math.ceil(rows*.26),backRows=Math.ceil(rows*.5);
 for(let row=0;row<rows;row+=step){let rowList=[],rowData={points:rowList,group:u.id+':'+j+':'+row,eligible:loose<.25&&!(q.contact>0&&row<frontRows)};group.rows.push(rowData);for(let col=0;col<cols;col+=step){let i=row*cols+col;if(i>=n)continue;let seed=u.id*931+j*143+i,dx=b.geometry.d/2-(row+.5)*b.geometry.d/rows,dy=(col+.5-cols/2)*b.geometry.w/cols;dx=clamp(dx+(hash(seed,5)-.5)*gap*loose*1.15,-b.geometry.d/2,b.geometry.d/2);dy=clamp(dy+(hash(seed,7)-.5)*gap*loose*1.35,-b.geometry.w/2,b.geometry.w/2);let point={x:b.x+dx*ca-dy*sa,y:b.y+dx*sa+dy*ca},local=row<frontRows&&list?engagement(point,b,list,reach):null;let f=pose(u,q,row,rows,s,seed,local);
 if(improvedRelief(s)&&kind==='spear'&&!u.rout&&row===0&&Math.abs(u.v||0)<.18&&['brace','hold'].includes(u.order?.kind))f=21;
 let dir2=local?heading(b.a+clamp(Math.atan2(Math.sin(local.angle-b.a),Math.cos(local.angle-b.a)),-Math.PI/4,Math.PI/4)):dir,baseKey=[kind,u.side,dir2,f].join(':'),variantKey=baseKey+':v',rear=row===Math.floor((rows-1)/step)*step&&j===Math.floor(bodies.length/2),role=improvedRelief(s)?(rear&&!u.rout&&!local&&Math.abs(u.v||0)<.18?
  (col===Math.floor((cols-1)/2)?'banner':cols>1&&col===Math.floor((cols-1)/2)+1?'officer':null):null):diorama==='control'?(rear&&col===0?'banner':rear&&col===step?'officer':null):(rear&&Math.abs(u.v||0)<.18&&!u.rout&&!local?(col===Math.floor((cols-1)/2)?'banner':cols>1&&col===Math.floor((cols-1)/2)+1?'officer':null):null),roleKey=[kind,u.side,dir2,1,role].join(':'),key=role&&atlas.meta.entries[roleKey]?roleKey:(row>=backRows&&atlas.meta.entries[variantKey]?variantKey:baseKey);let e=atlas.meta.entries[key],alt=renderHeight(F,s.terrain,point.x,point.y);
 rowList.push({u:-point.y,v:point.x*S-alt*T,worldX:point.x,worldY:point.y,e,key,role:role&&key===roleKey?role:null,contact:!!local,mismatch:!!local&&local.d>e.weaponForwardMetres+.2,flag:j===0&&row===0&&col===0})}
 }

 }}

 result.contactMs=contactMs;result.geometryMs=performance.now()-start-contactMs;result.cached=false;
 if(cacheable){geometryCache.set(s,result);while(geometryCache.size>26)geometryCache.delete(geometryCache.keys().next().value)}return result}

function drawContactDust(regiments,s,k){
 g.fillStyle='#b49c7140';g.beginPath();
 for(const reg of regiments){
  if(!reg.contact||reg.rout)continue;
  for(const group of reg.groups){
   const front=group.rows[0]?.points.filter(p=>p.contact);
   if(!front?.length)continue;
   const a=front[0],b=front.at(-1),x=(a.worldX+b.worldX)/2,y=(a.worldY+b.worldY)/2;
   const terrain=scene.F.sample(s.terrain,x,y);
   if(terrain.water||terrain.marsh||terrain.wet>.62)continue;
   const p=project(x,y),width=clamp(Math.hypot(a.worldX-b.worldX,a.worldY-b.worldY)*.30,.65,3.6)*k;
   if(p.x<-width||p.x>w+width||p.y<-width||p.y>h+width)continue;
   const drift=.8+.2*Math.sin(s.time*2.4+reg.id);
   g.moveTo(p.x+width*drift,p.y);g.ellipse(p.x,p.y,width*drift,k*.36,0,0,Math.PI*2)
  }
 }
 g.fill()
}

function render(s,mode='direct',environmentOnly=false,options={}){
 let start=performance.now();scaleHits=scaleMisses=scaleMs=0;resize();
 const k=cam.k,F=scene.F,groundStart=performance.now(),staticViewport=options.staticViewport;
 let land;
 if(staticViewport){
  const {canvas,sourceX,sourceY,landscape}=staticViewport;
  g.drawImage(canvas,sourceX,sourceY,w,h,0,0,w,h);
  land=landscape;
 }else land=landscape(s,options);
 const groundMs=performance.now()-groundStart;
 stats={groundMs,terrain:land.ground,fieldStyle:isRelief(s)?s.presentationSurface:terrainTiles.style,environment:{trees:land.trees.length+(land.ground.staticTrees||0),staticTrees:land.ground.staticTrees||0,buildings:land.buildings.length},sprites:0,represented:0,visible:0,drawCalls:0,hits:0,misses:0,prepBlits:0,atlasBytes:atlas.bytes,missMs:0,evictions:0,localContacts:0,contactSectors:0,proxy:0,byType:{},reachMismatch:0,atlasLoadMs:atlas.loadMs};
 let items=[],flags=[],profileStart=performance.now(),geo=environmentOnly?{regiments:[],contactSectors:0}:geometry(s,F),originX=Math.round(w/2-cam.u*k),originY=Math.round(h/2-cam.v*k),size=Math.max(4,k*6);
 if(s.presentationTerrainKey)stats.regiments=geo.regiments.map(r=>({id:r.id,side:r.side,kind:r.kind,represented:r.groups.reduce((n,g)=>n+g.rows.reduce((m,row)=>m+row.points.length,0),0)}));stats.contactSectors=geo.contactSectors;stats.contactMs=geo.contactMs||0;stats.geometryMs=geo.geometryMs||0;stats.geometryCached=!!geo.cached;
 const bandPass=isRelief(s)&&land.ground.backend==='relief-cache'&&!land.ground.detailReady&&k>=1.1&&k<3.2;
 if(!bandPass)for(const t of land.trees)items.push({y:t.p.y,tree:t});for(let b of land.buildings)items.push({y:b.p.y,building:b});
 for(let reg of geo.regiments){let center=project(reg.x,reg.y),px=center.x,py=center.y,pad=reg.pad*k+50;if(px<-pad||px>w+pad||py<-pad||py>h+pad)continue;stats.visible++;stats.byType[reg.kind]=(stats.byType[reg.kind]||0)+1;
 for(let group of reg.groups){stats.represented+=group.n;for(let row of group.rows){for(let pt of row.points){let U=cam.axis==='wide'?pt.worldX:pt.u,V=cam.axis==='wide'?pt.worldY:cam.axis==='tall'?pt.worldX:pt.v,x=Math.round(U*k)+originX,y=Math.round(V*k)+originY;if(x<-size||x>w+size||y<-size||y>h+size)continue;
 if(improvedRelief(s)&&k>=8){x=U*k+w/2-cam.u*k;y=V*k+h/2-cam.v*k}
 let o={x,y,u:U,v:V,scale:k/pt.e.ppm,key:pt.key,e:pt.e};items.push({y,o,group:row.group,eligible:k<12&&row.eligible});
 if(cam.mode==='A'&&pt.flag)flags.push({p:{x:px,y:py},side:reg.side,k,reg});stats.sprites++;if(pt.role)stats[pt.role]=(stats[pt.role]||0)+1;if(pt.contact){stats.localContacts++;if(pt.mismatch)stats.reachMismatch++}
 }}}
 }
 if(improvedRelief(s)&&k>=5)drawContactDust(geo.regiments,s,k);
 if(bandPass){const batch=reliefVegetation.batchTrees(land.trees,items,cam,w,h,land.ground);for(const t of batch.dynamic)items.push({y:t.p.y,tree:t});items.push(...batch.bands);stats.environment.cachedBands=batch.bands.length;stats.environment.dynamicTrees=batch.dynamic.length}else{stats.environment.dynamicTrees=land.trees.length}
 if(motionDiagnostic.enabled){
  const sprites=items.filter(item=>item.o);
  stats.miniatureCount=sprites.length;
  stats.miniatureSourcePixels=sprites.reduce((n,item)=>n+item.o.e.rect[2]*item.o.e.rect[3],0);
  stats.miniatureDestinationPixels=sprites.reduce((n,item)=>n+item.o.e.rect[2]*item.o.scale*item.o.e.rect[3]*item.o.scale*d*d,0);
  stats.miniatureSurfaceCount=atlas.pages.length+cache.size+scaledCache.size+worldRows.size;
  stats.miniatureSurfaceBytes=atlas.bytes+cacheBytes+scaledBytes+worldRowBytes;
  stats.miniatureSurfaceMaxWidth=Math.max(0,...atlas.pages.map(page=>page.width));
  stats.miniatureSurfaceMaxHeight=Math.max(0,...atlas.pages.map(page=>page.height));
 }
 stats.positionMs=performance.now()-profileStart-stats.geometryMs-stats.contactMs;
 // Strategic unit mass is a translucent outline of the actual formation, never a replacement for individual sprites.
 if(cam.mode==='A'){for(let f of flags){let r=f.reg,a=r.a,ca=Math.cos(a),sa=Math.sin(a),pts=[[-r.dim.d/2,-r.dim.w/2],[r.dim.d/2,-r.dim.w/2],[r.dim.d/2,r.dim.w/2],[-r.dim.d/2,r.dim.w/2]].map(([x,y])=>project(r.x+x*ca-y*sa,r.y+x*sa+y*ca));g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle=r.side?'#8d3c2d30':'#254f7730';g.fill();g.strokeStyle=r.side?'#8d3c2d70':'#254f7770';g.lineWidth=.7;g.stroke()}}
 if(k>=8||isRelief(s)&&k>=2.4||terrainTiles.style==='crafted-battlefield'&&k>=4){g.fillStyle=terrainTiles.style==='crafted-battlefield'?'#292c2038':'#292c202f';g.beginPath();for(let it of items)if(it.o){let p=it.o;if(improvedRelief(s)){const dx=cam.axis==='wide'?k*.58:k*.24,dy=cam.axis==='wide'?-k*.24:k*.50;g.moveTo(p.x+dx+k*.43,p.y+dy);g.ellipse(p.x+dx,p.y+dy,k*.43,k*.16,cam.axis==='wide'?-.38:1.05,0,Math.PI*2)}else{g.moveTo(p.x+k*.50,p.y+k*.17);g.ellipse(p.x+k*.24,p.y+k*.17,k*.30,k*.105,.25,0,Math.PI*2)}}g.fill()}let sortStart=performance.now();items.sort((a,b)=>a.y-b.y||(bandPass?Number(!!b.tree)-Number(!!a.tree):0));stats.sortMs=performance.now()-sortStart;let composeStart=performance.now(),target=g;if(mode==='layer'){let W=Math.round(w*d),H=Math.round(h*d);if(!compositionLayer||compositionLayer.width!==W||compositionLayer.height!==H){compositionLayer=document.createElement('canvas');compositionLayer.width=W;compositionLayer.height=H}target=compositionLayer.getContext('2d',{willReadFrequently:true});target.setTransform(d,0,0,d,0,0);target.clearRect(0,0,w,h);target.imageSmoothingEnabled=g.imageSmoothingEnabled;target.imageSmoothingQuality=g.imageSmoothingQuality}for(let i=0;i<items.length;){let it=items[i];if(it.treeBand){let started=performance.now();paintRegion(target,it.treeBand,reliefBounds(cam,w,h),k);land.ground.vegetationDrawMs+=performance.now()-started;land.ground.vegetationBlits++;i++;continue}if(it.tree){let started=performance.now();tree(it.tree,target);if(isRelief(s)){land.ground.vegetationDrawMs+=performance.now()-started;land.ground.vegetationBlits++}i++;continue}if(it.building){house(it.building,target);i++;continue}
 if(it.o&&motionDiagnostic.skipMiniatures){stats.miniaturesSkipped=(stats.miniaturesSkipped||0)+1;i++;continue}
 let end=i+1;if((mode==='batch'||mode==='world-row')&&it.eligible)while(end<items.length&&items[end].eligible&&items[end].group===it.group)end++;if(end===i+1){if(mode==='atlas')blitAtlas(target,it.o);else if(mode==='scaled')blitScaled(target,it.o);else blit(target,it.o);stats.drawCalls++;i++;continue}let run=items.slice(i,end).map(x=>x.o);if(!(mode==='world-row'?worldRow(run,k):cacheRow(run)))for(let o of run){blit(g,o);stats.drawCalls++}i=end}if(mode==='layer'){g.drawImage(compositionLayer,0,0,w,h);stats.drawCalls++}
 for(let f of flags){let {p,k,reg}=f,ht=Math.max(8,k*1.8),wd=Math.max(6,k*.85);g.strokeStyle='#57432e';g.lineWidth=Math.max(.7,k*.075);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x,p.y-ht);g.stroke();g.fillStyle=f.side?'#97432e':'#315776';g.beginPath();g.moveTo(p.x,p.y-ht);g.lineTo(p.x+wd,p.y-ht+ht*.12);g.lineTo(p.x+wd*.88,p.y-ht*.48);g.lineTo(p.x,p.y-ht*.58);g.fill();g.strokeStyle='#dec89a';g.lineWidth=Math.max(.6,k*.04);g.beginPath();g.moveTo(p.x+wd*.13,p.y-ht*.94);g.lineTo(p.x+wd*.77,p.y-ht*.85);g.stroke();
 if(reg){let a=reg.a,half=reg.dim.w/2,front=reg.dim.d/2,ca=Math.cos(a),sa=Math.sin(a),a0=project(reg.x+front*ca-half*sa,reg.y+front*sa+half*ca),a1=project(reg.x+front*ca+half*sa,reg.y+front*sa-half*ca),mid=project(reg.x+front*ca,reg.y+front*sa),end=project(reg.x+(front+Math.max(9,8/k))*ca,reg.y+(front+Math.max(9,8/k))*sa);g.strokeStyle=reg.side?'#8d3c2d':'#254f77';g.lineWidth=reg.rout?1:2;g.setLineDash(reg.rout||reg.cohesion<55?[3,3]:[]);g.beginPath();g.moveTo(a0.x,a0.y);g.lineTo(a1.x,a1.y);g.stroke();g.setLineDash([]);g.beginPath();g.moveTo(mid.x,mid.y);g.lineTo(end.x,end.y);g.stroke();let ang=Math.atan2(end.y-mid.y,end.x-mid.x);g.beginPath();g.moveTo(end.x,end.y);g.lineTo(end.x-4*Math.cos(ang-.55),end.y-4*Math.sin(ang-.55));g.moveTo(end.x,end.y);g.lineTo(end.x-4*Math.cos(ang+.55),end.y-4*Math.sin(ang+.55));g.stroke();g.fillStyle='#f0e6ce';g.font='bold 9px system-ui';g.textAlign='center';g.fillText({spear:'I',sword:'II',archer:'⌒',knight:'◆',lightHorse:'◇'}[reg.kind],p.x,p.y+10)}
 }
 stats.composeMs=performance.now()-composeStart;
 if(motionDiagnostic.enabled){
  stats.miniatureDrawImageCalls=stats.drawCalls;
  stats.vegetationDrawImageCalls=land.ground.vegetationBlits||0;
  stats.terrainDrawImageCalls=land.ground.terrainBlits||0;
  stats.drawImageCalls=stats.miniatureDrawImageCalls+stats.vegetationDrawImageCalls+stats.terrainDrawImageCalls;
 }
 stats={...stats,drawMs:performance.now()-start,cacheBytes,camera:{...cam},time:s.time,mode,motion:motionKind,scaleHits,scaleMisses,scaleMs,scaledBytes,worldRowBytes};return stats}

export async function initArt(canvas){cv=canvas;g=canvas.getContext('2d',{alpha:false});await setStyle();return {canvas:atlas.pages[0]}}
export function setArtPolicy(p){if(!['auto','direct','batch','scaled','layer','world-row','atlas'].includes(p))throw Error('Unknown renderer policy');policy=p;previousDraw=null;costs={direct:0,batch:0};trials={direct:0,batch:0}}
function getScene(s,layout,C){
 w=layout.w;h=layout.h;d=layout.d;cam={...C};let F=E.forState(s),key=s.seed+'|'+F.W+'|'+F.H+'|'+s.terrain.kind+'|'+(s.presentationTerrainKey||'')+'|'+(s.presentationComposition||'');
 if(!scene||terrainKey!==key){terrainKey=key;scene={F,frames:[s]};geometryCache.clear();cadence.clear();previousDraw=null;scaledCache.clear();scaledBytes=0;worldRows.clear();worldRowBytes=0;initTerrain(s);lastCam=null;zoomLevel=null;zoomUntil=0;cache.clear();cacheBytes=0}
 else scene.frames[0]=s;
}
export async function warmBackdrop(s,layout,C){getScene(s,layout,C);let active=await terrainTiles.ensureBackdrop(cam.axis||'tactical');// Avoid competing with active camera preparation; other projections prepare on demand.
 if(diorama==='control')for(let axis of ['wide','tall','tactical'])if(axis!==(cam.axis||'tactical'))void terrainTiles.ensureBackdrop(axis).catch(()=>{});return {ms:active.ms,bytes:active.bytes}}
export async function warmArt(s,layout,C){getScene(s,layout,C);let t=performance.now();let coarse=await terrainTiles.warm({...cam,k:cam.k/2},w,h,d),detail=await terrainTiles.warm(cam,w,h,d);return {wallMs:performance.now()-t,coarse,detail}}
export function paintArt(s,layout,C,compositor=null){
 getScene(s,layout,C);if(!isRelief(s)&&alderRelief)releaseRelief();if(isRelief(s)&&s.presentationPipeline!=='direct')reliefBackgroundKey=null;let before=lastCam;motionKind=before&&Math.abs(before.k-cam.k)>1e-7?'zoom':before&&(before.x!==cam.x||before.y!==cam.y)?'pan':'none';moving=motionKind!=='none';
 if(motionKind==='zoom'&&!isRelief(s)){terrainTiles.motionUntil=performance.now()+180;if(performance.now()>=zoomUntil)zoomLevel=terrainTiles.visible(before,w,h,d)[0]?.l;zoomUntil=performance.now()+180}
 lastCam={...cam};let now=performance.now(),bucket=motionKind+'|'+d+'|'+Math.round(Math.log2(Math.max(.1,cam.k))*2);
 // RAF-to-RAF time includes deferred Canvas raster and compositing, unlike JS submit time.
 // Ignore paused/idle frames and scene changes; learn only from adjacent active draws.
 if(previousDraw&&previousDraw.bucket===bucket){let ms=now-previousDraw.at;if(ms>=4&&ms<120){let samples=cadence.get(bucket)||{},p=samples[previousDraw.mode]||{ms:0,n:0};p.ms=p.n?p.ms*.84+ms*.16:ms;p.n++;samples[previousDraw.mode]=p;cadence.set(bucket,samples)}}
 let choices=motionKind==='zoom'&&zoomRecovery==='atlas'?['atlas']:motionKind==='zoom'?['direct']:['direct','batch'],learned=cadence.get(bucket)||{},mode=policy;
 if(policy==='auto'){
  let unknown=choices.find(m=>(learned[m]?.n||0)<3);
  mode=unknown||choices.reduce((best,m)=>learned[m].ms<learned[best].ms?m:best,choices[0]);
  if(!unknown&&drawSerial%180===37){let contender=choices.filter(m=>m!==mode&&learned[m].ms<=learned[mode].ms*1.12)[0];if(contender)mode=contender}
 }
 if(improvedRelief(s)&&cam.k>=8)mode='atlas';
 let r=null,compositorSample=null,canPrepareOverscan=false;
 if(compositor?.enabled){
  const supported=isRelief(s)&&s.presentationPipeline!=='direct'&&cam.axis==='wide'&&cam.k<1.1&&Math.abs(d-1)<1e-7;
  if(!supported){
   releaseOverscanDetail();
   compositor.failure??='unsupported strategic compositor conditions (requires Alder Relief, wide projection, fixed strategic zoom and DPR 1)';
   compositor.ready=false;compositor.canvas.width=compositor.canvas.height=1;
  }else{
   const signature=[terrainKey,cam.axis,cam.k,w,h,d].join('|');
   if(compositor.signature!==signature){
    releaseOverscanDetail();
    Object.assign(compositor,{signature,ready:false,failure:null,staticLand:null,staticBuilds:0,staticBuildAttempts:0,viewportBlits:0,staticBuildMs:0,baseCamera:null,lastBuild:null,preparedDetail:null,painterOrderVerified:false});
    compositor.canvas.width=compositor.canvas.height=1;
   }
   const ox=compositor.overscanX??60,oy=compositor.overscanY??30,layer=compositor.canvas;
   if(compositor.baseCamera&&!compositor.failure){
    const dx=-(cam.u-compositor.baseCamera.u)*cam.k,dy=-(cam.v-compositor.baseCamera.v)*cam.k;
    if(Math.abs(dx)>ox-2||Math.abs(dy)>oy-2){
     releaseOverscanDetail();
     compositor.failure='Pan exceeded the prepared static-layer overscan';compositor.ready=false;layer.width=layer.height=1;
    }else{
     if(!compositor.ready&&overscanDetail?.detail){
      const base={g,w,h,d,cam},extW=w+2*ox,extH=h+2*oy;
      compositor.staticBuildAttempts=(compositor.staticBuildAttempts||0)+1;
      layer.width=overscanDetail.detail.canvas.width;layer.height=overscanDetail.detail.canvas.height;
      try{
       g=layer.getContext('2d',{alpha:false});w=extW;h=extH;cam=compositor.baseCamera;
       const staticStats=render(s,'direct',true,{staticDetail:overscanDetail.detail});
       compositor.staticBuildMs=(compositor.staticBuildMs||0)+(staticStats.drawMs||0);
       const orderSafe=staticStats.environment?.trees>0&&staticStats.environment?.buildings===0&&staticStats.environment?.dynamicTrees===0&&staticStats.visible===0&&staticStats.represented===0&&!(staticStats.regiments||[]).length;
       const ready=staticStats.terrain?.backend==='relief-cache'&&staticStats.terrain?.detailReady===true&&staticStats.terrain?.uncovered===0&&staticStats.terrain?.miss===0&&orderSafe;
       compositor.lastBuild={ready,detailReady:staticStats.terrain?.detailReady,uncovered:staticStats.terrain?.uncovered,miss:staticStats.terrain?.miss,orderSafe,trees:staticStats.environment?.trees,buildings:staticStats.environment?.buildings,dynamicTrees:staticStats.environment?.dynamicTrees,visible:staticStats.visible,represented:staticStats.represented};
       if(ready){
        const step=overscanDetail.step;
        compositor.preparedDetail={width:step.detailWidth,height:step.detailHeight,dpr:step.detailDpr,strips:step.detailStripCount,steps:step.serial};
        compositor.staticLand={trees:[],buildings:[],ground:staticStats.terrain};
        compositor.ready=true;compositor.staticBuilds++;compositor.painterOrderVerified=true;
       }else compositor.failure='Static compositor layer failed admission';
      }catch(error){compositor.failure=String(error)}
      finally{
       g=base.g;w=base.w;h=base.h;d=base.d;cam=base.cam;
       releaseOverscanDetail();
       if(!compositor.ready)layer.width=layer.height=1;
      }
     }
     if(compositor.ready){
      // The prepared image is centered on the anchor camera. Pan changes
      // which pixels are copied, while the current camera still draws units.
      const sourceX=ox-dx,sourceY=oy-dy;
      r=render(s,mode,false,{staticViewport:{canvas:layer,sourceX,sourceY,landscape:compositor.staticLand}});
      compositor.viewportBlits++;
      compositorSample={enabled:true,ready:true,staticBuilds:compositor.staticBuilds,staticBuildAttempts:compositor.staticBuildAttempts,staticCanvasBytes:layer.width*layer.height*4,staticWidth:layer.width,staticHeight:layer.height,overscanX:ox,overscanY:oy,viewportBlits:compositor.viewportBlits,source:{x:sourceX,y:sourceY,width:w,height:h},staticSurfaceAttached:layer.isConnected,baseCamera:compositor.baseCamera,currentCamera:{...cam},terrainDraws:alderRelief.drawCount,preparedDetail:compositor.preparedDetail,staticBuildMs:compositor.staticBuildMs||0,painterOrder:'terrain and strategic vegetation blit before the unchanged dynamic regiment painter',painterOrderVerified:!!compositor.painterOrderVerified,fullViewport:true,zoomSeparation:false};
     }
    }
   }
   canPrepareOverscan=!compositor.baseCamera&&!compositor.failure;
  }
 }
 if(!r)r=render(s,mode);
 if(canPrepareOverscan&&r.terrain.detailReady){
  // Freeze the anchor after the normal viewport reaches native detail.
  // The overscan job shares the GL renderer, while its request and readback
  // state live independently of the viewport cache and its world base.
  compositor.baseCamera={...cam};
  overscanDetail=new ReliefDetailCache(alderRelief);
  overscanDetail.requestDetail(compositor.baseCamera,w+2*(compositor.overscanX??60),h+2*(compositor.overscanY??30),d,performance.now());
 }
 let cost=Math.max(0,r.drawMs-r.groundMs);costs[mode]=trials[mode]?costs[mode]*.85+cost*.15:cost;trials[mode]=(trials[mode]||0)+1;
 previousDraw={at:now,bucket,mode};
 const fallbackSample=compositor?.enabled?{enabled:true,ready:false,staticBuilds:compositor.staticBuilds||0,staticBuildAttempts:compositor.staticBuildAttempts||0,staticCanvasBytes:compositor.canvas.width*compositor.canvas.height*4,overscanX:compositor.overscanX,overscanY:compositor.overscanY,viewportBlits:compositor.viewportBlits||0,failure:compositor.failure||null,lastBuild:compositor.lastBuild||null,preparation:overscanDetail?.step??null,painterOrderVerified:!!compositor.painterOrderVerified,fullViewport:true,zoomSeparation:false}:null;
 return {...r,policy,costs:{...costs},trials:{...trials},cadence:JSON.parse(JSON.stringify(learned)),terrainLevel:r.terrain.level,zoomHold:performance.now()<zoomUntil,...(compositor?{compositor:compositorSample||fallbackSample}:{})}
}

export function advanceReliefDetail(now){
 if(reliefTerrain?.pending)return reliefTerrain.advanceDetail(now);
 return overscanDetail?.advanceDetail(now)??false
}
export function reliefDetailStep(){return reliefTerrain?.step??null}
export function pendingArt(){return (terrainTiles?.queue.size||0)+(performance.now()<zoomUntil?1:0)}

// Synchronous diagnostic only, never selected by game renderer. Restore all settings.
export function profileArtSurface(){
 if(!terrainTiles)throw Error('No prepared terrain');
 const t=terrainTiles,F=scene.F,points=Array.from({length:12000},(_,i)=>({x:(i*97.13)%F.W,y:(i*57.37)%F.H})),old=t.style,rows=[];
 function timed(label,fn){let start=performance.now(),sum=0;for(let p of points)sum+=fn(p);rows.push({label,ms:performance.now()-start,samples:points.length,checksum:sum})}
 try{
 for(let pass=0;pass<3;pass++)for(let [name,style,warp,material] of (pass%2?[['B','B',false,false],['noMaterial','B',false,true],['noWarp','B',true,false],['control','control',false,false]]:[['control','control',false,false],['noWarp','B',true,false],['noMaterial','B',false,true],['B','B',false,false]])){
 t.style=style;t.profileSkipWarp=warp;t.profileSkipMaterial=material;
 timed('pixel-'+name+'-'+pass,p=>t.pixel(p.x,p.y,2,'wide')[0]);
 }
 timed('water',p=>Number(t.water(p.x,p.y,F.sample(t.t,p.x,p.y)).water));
 timed('texture',p=>t.tex('grass',p.x,p.y,2)[0]);
 let props=t.props;try{for(let style of ['control','B','B','control']){t.style=style;t.props=new Map();let start=performance.now(),n=t.vegetation(cam,w,h).length,cold=performance.now()-start;start=performance.now();t.vegetation(cam,w,h);rows.push({label:'vegetation-'+style,coldMs:cold,warmMs:performance.now()-start,count:n})}}finally{t.props=props}
 }finally{t.style=old;t.profileSkipWarp=false;t.profileSkipMaterial=false}
 return rows
}
