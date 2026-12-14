import {E} from "../../engine.js";
import {applyApprovedAlder} from "../../approved-alder.js";
import {prepareFreshTerrain} from "../../fresh-terrain.js";
import {boardCheck,mapPresets} from "../../map-library.js";
import {drawBridge} from "../../bridge-art.js";
import {paintAtlasLandscape} from "../../landscape-atlas-painter.js";
import {drawNativeTerrainOverlays} from "./native-overlays.mjs";
const assert=(v,msg)=>{if(!v)throw Error(msg)};
function make(key){
 const p=mapPresets.find(p=>p.key===key),F=E.forMap(1200,900);
 assert(p,"Missing preset "+key);
 const s=F.create(p.seed,["sword"],["sword"],"adaptive",p.kind);
 if(!applyApprovedAlder(s,{campaign:false}))prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);
 assert(boardCheck(F,s.terrain).valid,"Invalid native geography "+key);
 return {s,F};
}
export function verifyCrossings(){
 const alder=make("alder");assert(alder.s.terrain.approvedAlder===1&&!alder.s.terrain.roadCrossing,"Approved ford changed");
 const maps=[];
 for(const key of ["river","marsh"]){
  const {s,F}=make(key),b=s.terrain.roadCrossing;assert(b?.kind==="bridge","Bridge missing "+key);
  const q=F.sample(s.terrain,b.x,b.y);assert(!q.water&&q.move===1.08&&q.road,"Deck physics mismatch "+key);
  for(let dy=-b.lateral+.01;dy<b.lateral;dy+=.4)assert(Math.abs(F.riverX(s.terrain,b.y+dy)-b.x)+11<=b.half-.25,"Wet span outside deck "+key);
  maps.push({key,seed:s.seed,crossing:b,center:q});
 }
 return maps;
}
export async function verifyBridgePixels(){
 const maps=verifyCrossings(),{s,F}=make("river"),b=s.terrain.roadCrossing;
 const box=[Math.floor(b.x)-27,b.y-14,54,27],clip={sx:box[0],sy:box[1],ex:box[0]+box[2],ey:box[1]+box[3]},scale=16;
 const canvas=()=>{const c=document.createElement("canvas");c.width=864;c.height=432;return c};
 const ref=canvas(),g=ref.getContext("2d",{willReadFrequently:true}),out=canvas(),ctx=out.getContext("2d",{alpha:false,willReadFrequently:true});
 const transform=c=>c.setTransform(scale,0,0,scale,-box[0]*scale,-box[1]*scale);
 transform(g);drawBridge(g,b,scale,clip);const reference=g.getImageData(0,0,864,432).data;
 let opaque=0;for(let i=3;i<reference.length;i+=4)opaque+=+(reference[i]===255);
 assert(opaque>10000,"Empty vector bridge");
 const rows=[];
 for(const lod of [1,2,4,8,16,32]){
  const bg=paintAtlasLandscape(s,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box,ratio:lod});
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(bg,0,0,out.width,out.height);transform(ctx);
  drawNativeTerrainOverlays(ctx,s,scale,clip,F.riverX);
  const data=ctx.getImageData(0,0,out.width,out.height).data;let maxDelta=0,channels=0;
  for(let i=0;i<data.length;i+=4)if(reference[i+3]===255)for(let j=0;j<3;j++){const d=Math.abs(data[i+j]-reference[i+j]);maxDelta=Math.max(maxDelta,d);channels+=+(d>0)}
  // Other native props (crofts) should never cover the deck. Small premultiply
  // rounding differences in a browser are allowed; no gameplay geometry change.
  assert(maxDelta<=2,"Native deck occluded or changed at "+lod+"x: "+maxDelta);
  rows.push({lod,opaquePixels:opaque,differingChannels:channels,maxDelta});
  bg.width=bg.height=1;
  await new Promise(requestAnimationFrame);
 }
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,ref.width,ref.height);drawBridge(g,b,scale,{sx:0,sy:0,ex:1,ey:1});assert(!g.getImageData(0,0,ref.width,ref.height).data.some(Boolean),"Bridge culling failed");
 return {maps,rows,culled:true,canvas:out};
}
