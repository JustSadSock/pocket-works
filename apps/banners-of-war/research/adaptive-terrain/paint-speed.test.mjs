import {E} from "../../engine.js";
import {applyApprovedAlder} from "../../approved-alder.js";
import {prepareFreshTerrain} from "../../fresh-terrain.js";
import {boardCheck,mapPresets} from "../../map-library.js";
import {heightSampler} from "./paint-height.mjs";
import {paintAtlasLandscape} from "./painter-grain.mjs";
// Exact ImageData + recorded vector commands; not browser pixels or FPS.
function canvas(){let c={width:1,height:1,pixels:null,ops:[]};const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:d=>c.pixels=d.data,createRadialGradient:(...a)=>{c.ops.push(["gradient",...a]);return {addColorStop:(...a)=>c.ops.push(["stop",...a])}}},{get:(t,k)=>t[k]??((...a)=>c.ops.push([k,...a])),set:(t,k,v)=>{c.ops.push(["set",k,typeof v==="object"?"object":v]);t[k]=v;return true}});c.getContext=()=>ctx;return c}
export function checkPaintSpeed(){
 const rows=[];let heightChecks=0,channels=0;const F=E.forMap(1200,900);
 for(const p of mapPresets){const s=F.create(p.seed,["sword"],["sword"],"adaptive",p.kind);if(!applyApprovedAlder(s,{campaign:false}))prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);
  const h=heightSampler(s.terrain,F.H,F.sample,F.riverX);
  for(let i=0;i<500;i++){const x=(i*71.234)%1200,y=(i*43.567)%900;if(!Object.is(F.sample(s.terrain,x,y).h,h(x,y)))throw Error("height "+p.key);heightChecks++}
  const plot=s.terrain.crofts?.plots?.[0],b=s.terrain.roadCrossing,x=plot?.x??b?.x??F.W/2,y=plot?.y??b?.y??F.H/2;
  const box=[Math.max(0,Math.min(F.W-16,Math.floor(x)-8)),Math.max(0,Math.min(F.H-8,Math.floor(y)-4)),16,8];
  for(const ratio of [8,16,32]){const o={width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box,ratio,grainMode:"grain",createCanvas:canvas};
   let t=performance.now(),a=paintAtlasLandscape(s,{...o,reference:true}),oldMs=performance.now()-t;t=performance.now();const b=paintAtlasLandscape(s,o),newMs=performance.now()-t;
   if(a.pixels.length!==b.pixels.length||a.pixels.some((v,i)=>v!==b.pixels[i])||JSON.stringify(a.ops)!==JSON.stringify(b.ops))throw Error("pixel or vector mismatch "+p.key+" "+ratio);
   channels+=a.pixels.length;rows.push({map:p.key,ratio,plot:!!plot,oldMs,newMs,channels:a.pixels.length,vectorCommands:a.ops.length});
  }
 }
 return {heightChecks,channels,rows,oldMs:rows.reduce((s,x)=>s+x.oldMs,0),newMs:rows.reduce((s,x)=>s+x.newMs,0)}
}
console.log(JSON.stringify(checkPaintSpeed(),null,2));
