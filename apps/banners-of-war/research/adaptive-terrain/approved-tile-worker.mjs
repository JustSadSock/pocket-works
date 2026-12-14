// Research only: loads pre-baked approved artwork, never substitutes a new painter.
import {selectsApprovedTerrain,terrainSignature} from "../../approved-terrain.js";
import {TILE,GUTTER} from "./adaptive-tiles.mjs";
const SHA="dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b";
let manifest,base;
export function validateManifest(m){
 if(m?.version!==1||m.seed!=="alder-season-15"||m.signature!==SHA||m.width!==1200||m.height!==900||m.core!==TILE||m.gutter!==GUTTER||m.codec!=="webp"||!m.tiles||typeof m.tiles!=="object")throw Error("Incompatible approved-art manifest");
 for(const [key,t] of Object.entries(m.tiles)){
  const [k,i,j]=key.split("/").map(Number),span=TILE/k;
  if(![2,4,8,16,32].includes(k)||!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0||key!==k+"/"+i+"/"+j||t.file!==k+"-"+i+"-"+j+".webp"||t.x!==i*span||t.y!==j*span||t.x>=1200||t.y>=900||t.w!==Math.min(span,1200-t.x)||t.h!==Math.min(span,900-t.y)||!Number.isInteger(t.bytes)||t.bytes<=0||!/^[a-f0-9]{64}$/.test(t.sha256))throw Error("Invalid tile: "+key);
 }
 return m;
}
async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("")}
self.onmessage=async({data:m})=>{
 try{
  if(m.type==="init"){
   const s=m.state;if(!selectsApprovedTerrain(s,s.bounds?.width??1400,s.bounds?.height??900,"normal")||await terrainSignature(s.terrain)!==SHA)throw Error("Approved terrain signature mismatch");
   base=new URL(m.manifestUrl);if(base.origin!==self.location.origin)throw Error("Cross-origin manifest not permitted");
   const res=await fetch(base);if(!res.ok)throw Error("Manifest "+res.status);manifest=validateManifest(await res.json());
   self.postMessage({type:"ready",available:Object.keys(manifest.tiles)});return;
  }
  if(m.type!=="tile"||!manifest)throw Error("Invalid tile job");
  const start=performance.now(),t=m.tile,a=manifest.tiles[t.id];if(!a||a.x!==t.x||a.y!==t.y||a.w!==t.w||a.h!==t.h)throw Error("Tile not in manifest");
  const res=await fetch(new URL(a.file,base));if(!res.ok)throw Error("Tile "+res.status);const bytes=await res.arrayBuffer();
  if(bytes.byteLength!==a.bytes||await digest(bytes)!==a.sha256)throw Error("Tile digest mismatch");
  const bitmap=await createImageBitmap(new Blob([bytes],{type:"image/webp"}));if(bitmap.width!==Math.round(t.w*t.level)+2*GUTTER||bitmap.height!==Math.round(t.h*t.level)+2*GUTTER){bitmap.close();throw Error("Tile dimensions mismatch")}
  self.postMessage({type:"tile",id:t.id,bitmap,ms:performance.now()-start},[bitmap]);
 }catch(e){self.postMessage(m.type==="tile"&&manifest?{type:"tile-error",id:m.tile?.id,message:String(e)}:{type:"error",message:String(e)})}
};
