// Use the actual existing native GLB adapter, no renderer or exporter changes.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {glb,inspectGLB} from '../glb.mjs';
import {png} from '../material-study.mjs';
import {maps,MATERIALS} from './material-maps.mjs';
const out=process.argv[2];mkdirSync(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const kinds=Object.keys(MATERIALS),detailMaps=Object.fromEntries(kinds.map(k=>[k,maps(k)]));
function panel(kind,index){
 const p={name:kind,component:'material-coupon',binding:0,color:[1,1,1],material:{kind,roughness:MATERIALS[kind].rough,metallic:MATERIALS[kind].metal},positions:[],normals:[],texcoords:[],joints:[],weights:[],indices:[]};
 const n=32;
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/n,x=(u-.5)*.66,y=(v-.5)*.88,z=.10*Math.cos(Math.PI*(u-.5))+.025*Math.cos(2*Math.PI*v),dx=-.10*Math.PI*Math.sin(Math.PI*(u-.5))/.66,dy=-.05*Math.PI*Math.sin(2*Math.PI*v)/.88,l=Math.hypot(dx,dy,1);
  p.positions.push(x+(index-2)*.83,y,z);p.normals.push(-dx/l,-dy/l,1/l);p.texcoords.push(u,1-v);p.joints.push(0,0,0,0);p.weights.push(1,0,0,0);
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){let a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;p.indices.push(a,b,d,a,d,c)}
 return p;
}
const m={spec:{version:1,recipe:'material-coupons-research',family:'humanoid',style:'historical-miniature',actions:['idle'],budget:{maxBytes:16000000},provenance:[{author:'Pocket Works',license:'original',origin:'procedural material study; not a character'}]},joints:[{id:0,name:'coupon-root',local:[0,0,0],position:[0,0,0],parent:-1,role:'pelvis',axis:[0,1,0],limitDegrees:90}],parts:kinds.map(panel),contacts:[],sockets:[],components:[{name:'material coupons',root:0}],approval:'research-only'};
const bin=glb(m,{detailMaps}),repeat=glb(m,{detailMaps});assert(bin.equals(repeat));
const doc=inspectGLB(bin),start=28+bin.readUInt32LE(12),receipt=[];
assert.equal(doc.materials.length,5);assert.equal(doc.textures.length,15);assert.equal(doc.images.length,15);assert.equal(doc.extras.uvAudit.generated,0);
for(const [i,kind] of kinds.entries()){
 const p=doc.meshes[0].primitives[i],mat=doc.materials[p.material],pb=mat.pbrMetallicRoughness;
 assert.equal(mat.name,kind);assert.equal(pb.metallicFactor,1);assert.equal(pb.roughnessFactor,1);assert(p.attributes.TEXCOORD_0!==undefined);assert.equal(p.attributes.COLOR_0,undefined);
 const refs={color:pb.baseColorTexture.index,roughness:pb.metallicRoughnessTexture.index,normal:mat.normalTexture.index},mapsReceipt={};
 for(const [channel,index] of Object.entries(refs)){
  const map=detailMaps[kind],image=doc.images[doc.textures[index].source],view=doc.bufferViews[image.bufferView],b=bin.subarray(start+(view.byteOffset??0),start+(view.byteOffset??0)+view.byteLength),expected=png(map.size,map.size,map[channel]);assert(b.equals(expected));assert.equal(image.mimeType,'image/png');writeFileSync(join(out,kind+'-'+channel+'.png'),b);mapsReceipt[channel]={sha256:sha(b),size:map.size};
 }
 const orm=detailMaps[kind].roughness,rough=[];for(let k=0;k<orm.length;k+=4){assert.equal(orm[k+2],MATERIALS[kind].metal*255);rough.push(orm[k+1]/255)}receipt.push({kind,maps:mapsReceipt,roughnessMin:Math.min(...rough),roughnessMax:Math.max(...rough),roughnessMean:rough.reduce((a,b)=>a+b,0)/rough.length,metallic:MATERIALS[kind].metal});
}
writeFileSync(join(out,'materials.glb'),bin);writeFileSync(join(out,'material-receipt.json'),JSON.stringify({sha256:sha(bin),bytes:bin.length,triangles:m.parts.reduce((n,p)=>n+p.indices.length/3,0),repeatIdentical:true,materials:receipt,uv:doc.extras.uvAudit,scope:'actual native GLB map bytes; no character or profile admission'},null,2));
