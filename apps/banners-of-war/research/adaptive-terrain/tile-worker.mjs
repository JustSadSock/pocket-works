import {E} from "../../engine.js";
import {paintAtlasLandscape} from "../../landscape-atlas-painter.js";
import {paintAtlasLandscape as candidatePaint} from "./painter-candidate.mjs";
import {paintAtlasLandscape as grainPaint} from "./painter-grain.mjs";
import {GUTTER} from "./adaptive-tiles.mjs";
import {tilePaintWindow} from "./paint-window.mjs";
let state,F;
self.onmessage=({data:m})=>{
 try{
  if(m.type==="init"){
   if(typeof OffscreenCanvas!=="function")throw Error("OffscreenCanvas unavailable: retain baseline");
   state=m.state;F=E.forState(state);self.postMessage({type:"ready"});return;
  }
  if(m.type!=="tile"||!state)throw Error("invalid job");
  const t=m.tile,l=t.level,start=performance.now();
  const halo=(m.variant==="tight"||m.variant==="hybrid"||m.variant==="atlas"?0:12)+GUTTER/l;
  const {box,pixelWindow,w,h,sx,sy,left,top,right,bottom,cw,ch}=tilePaintWindow(t,F.W,F.H,halo,GUTTER);
  const painter=["grain-land","grain","grain-ground"].includes(m.variant)?grainPaint:["tight","hybrid","atlas","surface"].includes(m.variant)?candidatePaint:paintAtlasLandscape;
  const c=painter(state,{grainMode:["grain","grain-ground"].includes(m.variant)?"grain":"land",includeObjects:m.variant!=="grain-ground",micro:["hybrid","atlas","surface"].includes(m.variant),atlas:m.variant==="atlas",surface:m.variant==="surface",width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box,ratio:l,pixelWindow:["grain","grain-ground"].includes(m.variant)?pixelWindow:null,createCanvas:()=>new OffscreenCanvas(1,1)});
  if(c.width!==cw||c.height!==ch)throw Error("Unexpected painter dimensions");
  const out=new OffscreenCanvas(w+2*GUTTER,h+2*GUTTER),g=out.getContext("2d");
  g.drawImage(c,sx-left,sy-top,w+left+right,h+top+bottom,GUTTER-left,GUTTER-top,w+left+right,h+top+bottom);
  if(left<GUTTER)g.drawImage(out,GUTTER-left,GUTTER-top,1,h+top+bottom,0,GUTTER-top,GUTTER-left,h+top+bottom);
  if(right<GUTTER)g.drawImage(out,GUTTER+w+right-1,GUTTER-top,1,h+top+bottom,GUTTER+w+right,GUTTER-top,GUTTER-right,h+top+bottom);
  if(top<GUTTER)g.drawImage(out,0,GUTTER-top,out.width,1,0,0,out.width,GUTTER-top);
  if(bottom<GUTTER)g.drawImage(out,0,GUTTER+h+bottom-1,out.width,1,0,GUTTER+h+bottom,out.width,GUTTER-bottom);
  c.width=c.height=1;
  const bitmap=out.transferToImageBitmap();self.postMessage({type:"tile",id:t.id,bitmap,ms:performance.now()-start},[bitmap]);out.width=out.height=1;
 }catch(e){self.postMessage({type:"error",message:String(e)})}
};
