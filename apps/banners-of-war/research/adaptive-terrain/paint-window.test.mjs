import {tilePaintWindow} from "./paint-window.mjs";
import {E} from "../../engine.js";
import {applyApprovedAlder} from "../../approved-alder.js";
import {prepareFreshTerrain} from "../../fresh-terrain.js";
import {boardCheck,mapPresets} from "../../map-library.js";
import {alderForestCrowns} from "../../landscape-forest.js";
import {paintAtlasLandscape} from "./painter-grain.mjs";
export function checkWindows(){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 for(const width of [1000,1200,1400])for(const l of [2,4,8,16,32])for(const halo of [4/l,12+4/l]){
  const span=512/l;
  for(let y=0;y<900;y+=span)for(let x=0;x<width;x+=span){
   const w=Math.min(span,width-x),h=Math.min(span,900-y),o=tilePaintWindow({x,y,w,h,level:l},width,900,halo);
   const [px,py,pw,ph]=o.pixelWindow;
   ok(px>=0&&py>=0&&pw>=1&&ph>=1&&px+pw<=o.cw&&py+ph<=o.ch,"window bounds");
   ok(px===o.sx-o.left&&py===o.sy-o.top&&pw===o.w+o.left+o.right&&ph===o.h+o.top+o.bottom,"crop identity");
   ok(o.left>=0&&o.right>=0&&o.top>=0&&o.bottom>=0&&Math.max(o.left,o.right,o.top,o.bottom)<=4,"gutter");
  }
 }
 return n;
}
// Run in a real browser with OffscreenCanvas. Also supports capture factory for
// CPU ImageData/command tests. Compare precisely the retained window.
export function checkNativePaintWindow({createCanvas=()=>new OffscreenCanvas(1,1),read=(c,x,y,w,h)=>c.getContext("2d").getImageData(x,y,w,h).data,compareCommands=null}={}){
 const rows=[],F=E.forMap(1200,900);
 for(const [key,l,zone] of [["river",32,"bridge"],["forest",16,"trees"],["meadow",8,"crop"],["marsh",32,"bank"],["gate",16,"edge"],["alder",8,"edge"]]){
  const p=mapPresets.find(p=>p.key===key),s=F.create(p.seed,["sword"],["sword"],"adaptive",p.kind);if(!applyApprovedAlder(s,{campaign:false}))prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);
  const t=s.terrain,span=512/l,plot=t.crofts?.plots?.[0],b=t.roadCrossing,trees=zone==="trees"?alderForestCrowns(s,{sample:F.sample,riverX:F.riverX,W:F.W,H:F.H}):null,tree=trees?.[Math.floor(trees.length/2)];
  const wx=zone==="edge"?1199:zone==="crop"?plot.x:zone==="trees"?tree?.[0]??600:zone==="bank"?b.x+11:b.x,wy=zone==="edge"?899:zone==="crop"?plot.y:zone==="trees"?tree?.[1]??450:zone==="bank"?b.y+18:b.y;
  const x=Math.floor(wx/span)*span,y=Math.floor(wy/span)*span,w=Math.min(span,F.W-x),h=Math.min(span,F.H-y),o=tilePaintWindow({x,y,w,h,level:l},F.W,F.H,12+4/l),[px,py,pw,ph]=o.pixelWindow;
  const opts={width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box:o.box,ratio:l,grainMode:"grain",createCanvas};
  let now=performance.now(),a=paintAtlasLandscape(s,opts),oldMs=performance.now()-now;now=performance.now();let c=paintAtlasLandscape(s,{...opts,pixelWindow:o.pixelWindow}),newMs=performance.now()-now;
  const A=read(a,px,py,pw,ph),B=read(c,px,py,pw,ph);if(A.length!==B.length||A.some((v,i)=>v!==B[i]))throw Error("Window mismatch "+key);
  if(compareCommands&&!compareCommands(a,c))throw Error("Vector commands changed "+key);
  rows.push({key,l,zone,channels:A.length,oldMs,newMs,oldPixels:o.cw*o.ch,newPixels:pw*ph});
 }
 return rows;
}
