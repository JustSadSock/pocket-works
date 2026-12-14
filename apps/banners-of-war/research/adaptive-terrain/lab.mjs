import {E} from "../../engine.js";
import {ALDER_SEED,applyApprovedAlder} from "../../approved-alder.js";
import {createApprovedTerrain} from "../../approved-terrain.js";
import {paintAtlasLandscape} from "../../landscape-atlas-painter.js";
import {paintAtlasLandscape as grainPaint} from "./painter-grain.mjs";
import {paintAtlasLandscape as candidatePaint} from "./painter-candidate.mjs";
import {prepareFreshTerrain} from "../../fresh-terrain.js";
import {boardCheck,mapPresets} from "../../map-library.js";
import {drawNativeTerrainOverlays} from "./native-overlays.mjs";
import {AdaptiveTiles} from "./adaptive-tiles.mjs";
import {TerrainQuality} from "./terrain-quality.mjs";
const $=id=>document.getElementById(id),canvas=$("surface"),ctx=canvas.getContext("2d",{alpha:false});
const quality=new TerrainQuality();
try{quality.select(localStorage.getItem("banners.research.terrainQuality")??"auto")}catch{}
$("quality").value=quality.mode;
const tile=new AdaptiveTiles({budget:quality.profile.budget,limit:quality.profile.limit}),approved=createApprovedTerrain(()=>{});
function applyQuality(){tile.setQuality(quality.profile)}
const adaptiveMode=m=>["adaptive","tight","hybrid","atlas","surface","grain-land","grain"].includes(m);
function selectVariant(which){if(which==="surface"&&!surfaceBase)surfaceBase=candidatePaint(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,surface:true});if(["grain-land","grain"].includes(which)&&grainKey!==which){if(grainBase)grainBase.width=grainBase.height=1;grainBase=grainPaint(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,grainMode:which==="grain"?"grain":"land"});grainKey=which;}tile.variant=which==="adaptive"?"wide":which;tile.reset(s)}
let s,F,base,surfaceBase,grainBase,grainKey,mode="base",cam={x:600,y:450,k:1},dpr=1,fit=1,report=null,bench=false,drag=null,metrics=null,baseMs=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function make(){
 tile.dispose();const key=$("map").value,preset=mapPresets.find(p=>p.key===key)??{kind:"valley",seed:"research-adaptive-20261214"};
 F=E.forMap(1200,900);s=F.create(preset.seed,["sword"],["sword"],"adaptive",preset.kind);
 if(!applyApprovedAlder(s,{campaign:false}))prepareFreshTerrain(s,F,{landscape:preset.kind,seed:preset.seed},boardCheck);
 const start=performance.now();
 if(base)base.width=base.height=1;if(surfaceBase){surfaceBase.width=surfaceBase.height=1;surfaceBase=null;}if(grainBase){grainBase.width=grainBase.height=1;grainBase=null;grainKey=null;}
 base=paintAtlasLandscape(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX});
 baseMs=performance.now()-start;$("ford").textContent=s.terrain.roadCrossing?.kind==='bridge'?'Мост':'Брод';$("ford").disabled=s.terrain.hasRiver===false;if(adaptiveMode(mode))selectVariant(mode);else tile.reset(s);reset();report=null;$("download").disabled=true;
}
function resize(){
 dpr=Math.min(quality.profile.dpr,devicePixelRatio||1);const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 fit=Math.min(canvas.clientWidth/F.W,canvas.clientHeight/F.H);
}
function reset(){resize();cam={x:F.W/2,y:F.H/2,k:fit}}
function render(now,which=mode){
 resize();const w=canvas.clientWidth,h=canvas.clientHeight,k=cam.k;
 const ox=w/2-cam.x*k,oy=h/2-cam.y*k;
 const rect={sx:clamp(-ox/k,0,F.W),sy:clamp(-oy/k,0,F.H),ex:clamp((w-ox)/k,0,F.W),ey:clamp((h-oy)/k,0,F.H)};
 const t0=performance.now();
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle="#8d9872";ctx.fillRect(0,0,w,h);
 ctx.translate(ox,oy);ctx.scale(k,k);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="medium";
 let a=null,m=null;
 if(rect.ex>rect.sx&&rect.ey>rect.sy){
  if(which==="base")a=approved(ctx,s,{width:F.W,height:F.H,mode:"normal",scale:k,clip:rect});
  if(!a){
   ctx.drawImage(which==="surface"&&surfaceBase?surfaceBase:which===grainKey&&grainBase?grainBase:base,rect.sx,rect.sy,rect.ex-rect.sx,rect.ey-rect.sy,rect.sx,rect.sy,rect.ex-rect.sx,rect.ey-rect.sy);
   if(adaptiveMode(which))m=tile.draw(ctx,rect,k*dpr,now);
   drawNativeTerrainOverlays(ctx,s,k,rect,E.riverX);
  }
 }
 return {submitMs:performance.now()-t0,approved:a,level:m?.level??1,ready:m?.ready??0,total:m?.total??0,bytes:tile.cache.bytes};
}
function show(){
 $("status").textContent=JSON.stringify({seed:s.seed,mode,quality:quality.mode,profile:quality.profile.id,scale:cam.k,dpr,baseBakeMs:baseMs,frame:metrics,workerError:tile.failed??null,worker:tile.metrics,report},null,2);
}
let lastStatus=0,lastFrame=0;
function loop(now){const dt=lastFrame?now-lastFrame:0;lastFrame=now;if(!bench){if(quality.observe(dt,!document.hidden&&adaptiveMode(mode)&&!tile.failed)){applyQuality()}metrics=render(now);if(now-lastStatus>300){show();lastStatus=now}}requestAnimationFrame(loop)}
function zoom(f){cam.k=clamp(cam.k*f,fit*.8,fit*40)}
$("plus").onclick=()=>zoom(1.4);$("minus").onclick=()=>zoom(1/1.4);
$("ford").onclick=()=>{const b=s.terrain.roadCrossing,y=b?.y??s.terrain.ford;cam={x:b?.x??(Number.isFinite(y)&&s.terrain.hasRiver!==false?F.riverX(s.terrain,y):F.W/2),y:Number.isFinite(y)?y:F.H/2,k:Math.min(8,fit*40)}};
$("quality").onchange=()=>{quality.select($("quality").value);try{localStorage.setItem("banners.research.terrainQuality",quality.mode)}catch{}applyQuality()};
$("fit").onclick=reset;$("map").onchange=make;$("mode").onchange=()=>{mode=$("mode").value;if(adaptiveMode(mode))selectVariant(mode);else tile.dispose()};
canvas.addEventListener("wheel",e=>{e.preventDefault();if(!bench)zoom(Math.exp(-e.deltaY*.001))},{passive:false});
canvas.onpointerdown=e=>{if(bench)return;drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y};canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(drag&&!bench){cam.x=clamp(drag.cx-(e.clientX-drag.x)/cam.k,0,F.W);cam.y=clamp(drag.cy-(e.clientY-drag.y)/cam.k,0,F.H)}};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
const stats=a=>{const b=[...a].sort((x,y)=>x-y);return {mean:b.reduce((s,x)=>s+x,0)/b.length,p50:b[Math.floor(b.length*.5)],p95:b[Math.floor(b.length*.95)],p99:b[Math.floor(b.length*.99)],max:b.at(-1)}};
async function pass(which,kind){
 if(adaptiveMode(which))selectVariant(which);else tile.dispose();
 const frames=[],submits=[],coverage=[];let prev=0,peakBytes=0;
 for(let i=0;i<180;i++)await new Promise(resolve=>requestAnimationFrame(now=>{
  const u=i/179,close=Math.min(fit*40,8);
  cam=kind==="zoom"?{x:600,y:450,k:fit*Math.pow(close/fit,Math.sin(Math.PI*u))}:{x:300+600*u,y:450+90*Math.sin(u*6.28),k:close};
  const m=render(now,which);submits.push(m.submitMs);if(prev)frames.push(now-prev);prev=now;
  if(m.total)coverage.push(m.ready/m.total);peakBytes=Math.max(peakBytes,m.bytes);resolve();
 }));
 const f=stats(frames);return {which,kind,fps:1000/f.mean,frameMs:f,submitMs:stats(submits),tileCoverage:coverage.length?stats(coverage):null,peakBitmapBytes:peakBytes,bakeMs:adaptiveMode(which)&&tile.metrics.bakeMs.length?stats(tile.metrics.bakeMs):null,workerError:adaptiveMode(which)?(tile.failed??null):null};
}
$("bench").onclick=async()=>{
 if(bench)return;bench=true;drag=null;const controls=[...document.querySelectorAll("header button,header select")];controls.forEach(x=>x.disabled=true);
 const saved={...cam};try{
  const results=[];
  for(const kind of ["zoom","pan"])for(const which of ["native","adaptive","grain-land","grain"]){$("status").textContent="Benchmark: "+kind+" / "+which;results.push(await pass(which,kind))}
  report={seed:s.seed,quality:quality.mode,profile:quality.profile.id,viewport:[canvas.width,canvas.height],dpr,userAgent:navigator.userAgent,baselineBakeMs:baseMs,scope:"terrain only; cold cache each pass; RAF and CPU submission, not GPU timers",results};
 }catch(e){report={error:String(e)}}finally{
  cam=saved;bench=false;quality.resetSamples();controls.forEach(x=>x.disabled=false);$("download").disabled=!report;if(adaptiveMode(mode))selectVariant(mode);else tile.dispose();show();
 }
};
$("download").onclick=()=>{if(!report)return;const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="terrain-lab.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
make();requestAnimationFrame(loop);
