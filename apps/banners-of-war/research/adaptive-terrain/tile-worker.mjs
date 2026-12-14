import {E} from "../../engine.js";
import {paintAtlasLandscape} from "../../landscape-atlas-painter.js";
import {paintAtlasLandscape as candidatePaint} from "./painter-candidate.mjs";
import {paintAtlasLandscape as grainPaint} from "./painter-grain.mjs";
import {GUTTER} from "./adaptive-tiles.mjs";
let state,F;
self.onmessage=({data:m})=>{
 try{
  if(m.type==="init"){
   if(typeof OffscreenCanvas!=="function")throw Error("OffscreenCanvas unavailable: retain baseline");
   state=m.state;F=E.forState(state);self.postMessage({type:"ready"});return;
  }
  if(m.type!=="tile"||!state)throw Error("invalid job");
  const t=m.tile,l=t.level,start=performance.now();
  const halo=(m.variant==="tight"||m.variant==="hybrid"||m.variant==="atlas"?0:12)+GUTTER/l,x=Math.max(0,t.x-halo),y=Math.max(0,t.y-halo);
  const ex=Math.min(F.W,t.x+t.w+halo),ey=Math.min(F.H,t.y+t.h+halo);
  const painter=["grain-land","grain"].includes(m.variant)?grainPaint:["tight","hybrid","atlas","surface"].includes(m.variant)?candidatePaint:paintAtlasLandscape;
  const c=painter(state,{grainMode:m.variant==="grain"?"grain":"land",micro:["hybrid","atlas","surface"].includes(m.variant),atlas:m.variant==="atlas",surface:m.variant==="surface",width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box:[x,y,ex-x,ey-y],ratio:l,createCanvas:()=>new OffscreenCanvas(1,1)});
  const w=Math.round(t.w*l),h=Math.round(t.h*l),out=new OffscreenCanvas(w+2*GUTTER,h+2*GUTTER),g=out.getContext("2d");
  const sx=Math.round((t.x-x)*l),sy=Math.round((t.y-y)*l);
  const left=Math.min(GUTTER,sx),top=Math.min(GUTTER,sy),right=Math.min(GUTTER,c.width-sx-w),bottom=Math.min(GUTTER,c.height-sy-h);
  g.drawImage(c,sx-left,sy-top,w+left+right,h+top+bottom,GUTTER-left,GUTTER-top,w+left+right,h+top+bottom);
  if(left<GUTTER)g.drawImage(out,GUTTER-left,GUTTER-top,1,h+top+bottom,0,GUTTER-top,GUTTER-left,h+top+bottom);
  if(right<GUTTER)g.drawImage(out,GUTTER+w+right-1,GUTTER-top,1,h+top+bottom,GUTTER+w+right,GUTTER-top,GUTTER-right,h+top+bottom);
  if(top<GUTTER)g.drawImage(out,0,GUTTER-top,out.width,1,0,0,out.width,GUTTER-top);
  if(bottom<GUTTER)g.drawImage(out,0,GUTTER+h+bottom-1,out.width,1,0,GUTTER+h+bottom,out.width,GUTTER-bottom);
  c.width=c.height=1;
  const bitmap=out.transferToImageBitmap();self.postMessage({type:"tile",id:t.id,bitmap,ms:performance.now()-start},[bitmap]);out.width=out.height=1;
 }catch(e){self.postMessage({type:"error",message:String(e)})}
};
