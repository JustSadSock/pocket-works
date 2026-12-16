import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {decodeAuthoredAlder} from './battlefield-authored-alder.mjs';
import {rasterAuthoredCrowns} from './battlefield-authored-crown-mask.mjs';
import {maskCoverage,renderMaskTile} from './battlefield-authored-mask-tiles.mjs';
const root=new URL('./assets/alder-object-registry-v1/',import.meta.url),read=async u=>JSON.parse(await readFile(u,'utf8'));
const m=await read(new URL('manifest.json',root)),rows=(await Promise.all(m.files.map(f=>read(new URL(f,root))))).flat(),r=await decodeAuthoredAlder(m,rows,webcrypto.subtle);
let cases=0,pixels=0,changed=0,max=0;
for(const [x,y,w,h] of [[960,320,128,128],[192,256,128,128],[512,128,128,128],[0,0,128,128],[1088,832,112,68]])for(const level of [1,2,4,8,16]){
 const ref=rasterAuthoredCrowns(r,{x,y,w,h,scale:level}),out=new Uint8Array(ref.data.length);
 for(const t of maskCoverage(r,{sx:x,sy:y,ex:x+w,ey:y+h},level)){
  const a=renderMaskTile(r,t);
  if(a.data)for(let j=0;j<a.height;j++)out.set(a.data.subarray(j*a.width,(j+1)*a.width),((a.y-y)*level+j)*ref.width+(a.x-x)*level);
 }
 let d=0,peak=0;for(let i=0;i<out.length;i++){const a=Math.abs(out[i]-ref.data[i]);if(a)d++;peak=Math.max(peak,a)}
 cases++;pixels+=out.length;changed+=d;max=Math.max(max,peak);console.log('V48_SEAM '+JSON.stringify({x,y,w,h,level,pixels:out.length,changed:d,max:peak}));
}
console.log('V48_TILES '+JSON.stringify({cases,pixels,changed,max}));assert.equal(changed,0);
