import {E} from "../../engine.js";
import {paintAtlasLandscape} from "../../landscape-atlas-painter.js";
import {paintAtlasLandscape as candidatePaint} from "./painter-candidate.mjs";
import {paintAtlasLandscape as grainPaint} from "./painter-grain.mjs";
import {GUTTER} from "./adaptive-tiles.mjs";
import {tilePaintWindow} from "./paint-window.mjs";
import {sceneKey,readTile,saveTile} from './tile-store.mjs';
let state,F,namespace;
self.onmessage=async({data:m})=>{
 if(m.type==='cache'){
  // Copies are owned by this worker. Cache writes never hold up a render.
  const pixels=value=>{
   if(!value||value instanceof ImageData)return value;
   const c=new OffscreenCanvas(value.width,value.height),g=c.getContext('2d');
   g.drawImage(value,0,0);value.close();
   const data=g.getImageData(0,0,c.width,c.height);c.width=c.height=1;return data;
  };
  try{await saveTile(m.key,{bitmap:pixels(m.ground),foliage:pixels(m.foliage)})}catch{}
  return;
 }
 try{
  if(m.type==="init"){
   if(typeof OffscreenCanvas!=="function")throw Error("OffscreenCanvas unavailable: retain baseline");
   state=m.state;namespace=m.persist?sceneKey(['native-alder-v2',state]):null;F=E.forState(state);self.postMessage({type:"ready"});return;
  }
  if(m.type!=="tile"||!state)throw Error("invalid job");
  const t=m.tile,l=t.level,start=performance.now();
  const halo=(m.layers?0:m.variant==="tight"||m.variant==="hybrid"||m.variant==="atlas"?0:12)+GUTTER/l;
  const {box,pixelWindow,w,h,sx,sy,left,top,right,bottom,cw,ch}=tilePaintWindow(t,F.W,F.H,halo,GUTTER);
  const prefix=m.layers&&namespace?await namespace:null,key=prefix&&prefix+t.id;
  if(key){
   const hit=await readTile(key);
   const valid=p=>p instanceof ImageData&&p.width===w+2*GUTTER&&p.height===h+2*GUTTER;
   if(valid(hit?.bitmap)&&(!hit.foliage||valid(hit.foliage))){
    const {bitmap,foliage}=hit;
    self.postMessage({type:'tile',id:t.id,pixels:true,hit:true,bitmap,foliage},foliage?[bitmap.data.buffer,foliage.data.buffer]:[bitmap.data.buffer]);return;
   }
  }
  const painter=["grain-land","grain"].includes(m.variant)?grainPaint:["tight","hybrid","atlas","surface"].includes(m.variant)?candidatePaint:paintAtlasLandscape;
  let upper;const c=painter(state,{split:m.layers?canvas=>upper=canvas:null,editorMasks:!!state.terrain.lab,grainMode:m.variant==="grain"?"grain":"land",micro:["hybrid","atlas","surface"].includes(m.variant),atlas:m.variant==="atlas",surface:m.variant==="surface",width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box,ratio:l,pixelWindow:m.variant==="grain"?pixelWindow:null,createCanvas:()=>new OffscreenCanvas(1,1)});
  if(c.width!==cw||c.height!==ch)throw Error("Unexpected painter dimensions");
  function crop(c){
  const out=new OffscreenCanvas(w+2*GUTTER,h+2*GUTTER),g=out.getContext("2d");
  g.drawImage(c,sx-left,sy-top,w+left+right,h+top+bottom,GUTTER-left,GUTTER-top,w+left+right,h+top+bottom);
  if(left<GUTTER)g.drawImage(out,GUTTER-left,GUTTER-top,1,h+top+bottom,0,GUTTER-top,GUTTER-left,h+top+bottom);
  if(right<GUTTER)g.drawImage(out,GUTTER+w+right-1,GUTTER-top,1,h+top+bottom,GUTTER+w+right,GUTTER-top,GUTTER-right,h+top+bottom);
  if(top<GUTTER)g.drawImage(out,0,GUTTER-top,out.width,1,0,0,out.width,GUTTER-top);
  if(bottom<GUTTER)g.drawImage(out,0,GUTTER+h+bottom-1,out.width,1,0,GUTTER+h+bottom,out.width,GUTTER-bottom);
  if(m.pixels){
   const pixels=g.getImageData(0,0,out.width,out.height);
   c.width=c.height=out.width=out.height=1;
   return pixels;
  }
  c.width=c.height=1;
  const bitmap=out.transferToImageBitmap();out.width=out.height=1;return bitmap;
  }
  const bitmap=crop(c),foliage=upper?crop(upper):null;
  if(m.pixels){
   const transfer=[bitmap.data.buffer];if(foliage)transfer.push(foliage.data.buffer);
   self.postMessage({type:'tile',id:t.id,key,pixels:true,bitmap,foliage},transfer);return;
  }
  self.postMessage({type:"tile",id:t.id,key,bitmap,foliage,ms:performance.now()-start},foliage?[bitmap,foliage]:[bitmap]);
 }catch(e){self.postMessage({type:"error",message:String(e)})}
};
