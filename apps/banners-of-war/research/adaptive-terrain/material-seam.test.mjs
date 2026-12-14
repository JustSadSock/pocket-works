// Repro of the native material-stage experiment. No browser/vector rasterization.
import {E} from "../../engine.js";
import {ALDER_SEED,applyApprovedAlder} from "../../approved-alder.js";
import {paintAtlasLandscape} from "../../landscape-atlas-painter.js";
function fakeCanvas(){
 const noop=()=>{},gradient={addColorStop:noop};
 const g={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),putImageData:p=>c.image=p,createRadialGradient:()=>gradient};
 for(const n of "setTransform resetTransform beginPath moveTo lineTo quadraticCurveTo stroke fill save restore translate rotate fillRect ellipse closePath clip".split(" "))g[n]=noop;
 const c={width:0,height:0,getContext:()=>g};return c;
}
const F=E.forMap(1200,900),maps=[["alder",ALDER_SEED,"valley"],["meadow","atlas1-ajw485jrx","dry-plain"],["marsh","atlas1-marsh-2","marsh"]];
const rows=[];
for(const [label,seed,kind] of maps){
 const state=F.create(seed,["sword"],["sword"],"adaptive",kind);
 if(label==="alder")applyApprovedAlder(state,{campaign:false});
 const paint=(box,ratio)=>{let start=performance.now();let c=paintAtlasLandscape(state,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box,ratio,createCanvas:fakeCanvas});return {c,ms:performance.now()-start}};
 for(const ratio of [2,8,16]){
  const span=512/ratio,x=label==="alder"?512:384,y=192,halo=12+4/ratio;
  const left=paint([x-halo,y-halo,span+2*halo,span+2*halo],ratio),right=paint([x+span-halo,y-halo,span+2*halo,span+2*halo],ratio),both=paint([x-halo,y-halo,2*span+2*halo,span+2*halo],ratio);
  const dx=Math.round(halo*ratio),w=512;let mismatch=0,max=0;
  for(let j=0;j<w;j++)for(let i=0;i<2*w;i++){
   const tile=i<w?left.c:right.c,ix=i%w,off=((j+dx)*tile.width+ix+dx)*4,refOff=((j+dx)*both.c.width+i+dx)*4;
   for(let z=0;z<3;z++){const d=Math.abs(tile.image.data[off+z]-both.c.image.data[refOff+z]);mismatch+=+(d>0);max=Math.max(max,d)}
  }
  rows.push({map:label,ratio,leftMs:left.ms,rightMs:right.ms,fullMs:both.ms,comparedRGB:512*1024*3,differingRGB:mismatch,maxChannelDelta:max,workPixels:left.c.width*left.c.height});
  if(mismatch)throw Error("material seam "+label+" "+ratio+": "+mismatch);
 }
}
console.log(JSON.stringify({scope:"material ImageData only; no vector art / compositor / fresh crofts",rows},null,2));
