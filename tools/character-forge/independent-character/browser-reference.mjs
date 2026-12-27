// Actual accepted source GLB with stock Three.js, compared to Blender source positions.
import {readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium,webkit} from 'playwright';
import validator from 'gltf-validator';
const root=resolve(process.argv[2]),rows=[],validation={};
for(const clip of ['idle','walk']){
 const data=await readFile(resolve(root,clip+'-admitted.glb'));
 const report=await validator.validateBytes(new Uint8Array(data),{uri:clip+'.glb',maxIssues:200});
 validation[clip]=report.issues; 
}
await writeFile(resolve(root,'khronos-validator.json'),JSON.stringify(validation,null,2));
if(Object.values(validation).some(x=>x.numErrors>0))throw Error('Khronos validator errors, no playback claim');
const html=`<!DOCTYPE html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/deps/three/build/three.module.js"}}</script><script type="module">
import * as T from 'three';import {GLTFLoader} from '/deps/three/examples/jsm/loaders/GLTFLoader.js';import {installEightInfluenceSkin} from '/eight-weight-browser.mjs';
window.run=async function(clip){
 const ref=await(await fetch('/data/'+clip+'-points.json')).json();
 const buf=await(await fetch('/data/'+clip+'-admitted.glb')).arrayBuffer(),dv=new DataView(buf),len=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),base=28+len;
 const g=await new GLTFLoader().parseAsync(buf,'');
 const raw=(id)=>{const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],width=4,size=({5121:1,5123:2,5126:4})[a.componentType];if(!size||a.type!=='VEC4'||a.sparse)throw Error('Unsupported raw skin accessor');const out=[];for(let i=0;i<a.count;i++)for(let k=0;k<width;k++){const o=base+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??width*size)+k*size;let x=a.componentType===5121?dv.getUint8(o):a.componentType===5123?dv.getUint16(o,true):dv.getFloat32(o,true);if(a.normalized)x/=a.componentType===5121?255:65535;out.push(x)}return out};
 if(g.animations.length!==1)throw Error('Ambiguous source clip');
 const mixer=new T.AnimationMixer(g.scene),a=mixer.clipAction(g.animations[0]);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();
 const meshes=[];g.scene.traverse(o=>{if(o.isMesh)meshes.push(o)});
 if(!meshes.some(o=>o.isSkinnedMesh))throw Error('No skinned mesh');
 const receipt=await(await fetch('/data/'+clip+'-receipt.json')).json();
 if(receipt.maxInfluences>8)throw Error('More than eight influences outside verified adapter');
 let patched=0;for(const o of meshes){if(!o.isSkinnedMesh)continue;const assoc=g.parser.associations.get(o);if(!Number.isInteger(assoc?.meshes)||!Number.isInteger(assoc?.primitives))throw Error('Missing stable mesh/primitive association');const p=doc.meshes[assoc.meshes].primitives[assoc.primitives].attributes;if(p.JOINTS_1!==undefined){installEightInfluenceSkin(T,o,{joints0:raw(p.JOINTS_0),joints1:raw(p.JOINTS_1),weights0:raw(p.WEIGHTS_0),weights1:raw(p.WEIGHTS_1)});patched++}}if(receipt.maxInfluences>4&&!patched)throw Error('Missing eight-weight adaptation');
 const pts=[],out=[],v=new T.Vector3();
 function nearest(p,q){let max=0;for(let i=0;i<p.length;i+=3){let best=Infinity;for(let j=0;j<q.length;j+=3){let d=(p[i]-q[j])**2+(p[i+1]-q[j+1])**2+(p[i+2]-q[j+2])**2;if(d<best)best=d}max=Math.max(max,Math.sqrt(best))}return max}
 for(const s of ref){a.reset().play();mixer.setTime(g.animations[0].duration*s.phase);g.scene.updateMatrixWorld(true);for(const o of meshes)if(o.isSkinnedMesh)o.skeleton.update();let p=[],triangles=0;
 for(const o of meshes){const geom=o.geometry;triangles+=(geom.index?geom.index.count:geom.attributes.position.count)/3;for(let i=0;i<geom.attributes.position.count;i++){o.getVertexPosition(i,v);o.localToWorld(v);p.push(v.x,-v.z,v.y)}}
 if(!p.every(Number.isFinite))throw Error('Nonfinite playback');out.push({phase:s.phase,sourceTriangles:s.triangles,browserTriangles:triangles,forward:nearest(s.points,p),reverse:nearest(p,s.points)});
 }
 return {clip,patchedEightInfluenceMeshes:patched,rows:out,duration:g.animations[0].duration,scope:'CPU evaluated world point sets; no GPU parity, contact or full skin identity claim'}
};window.ready=true;</script>`;
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');if(u.pathname==='/'){res.setHeader('Content-Type','text/html');res.end(html);return}
 let path;if(u.pathname==='/eight-weight-browser.mjs'){res.setHeader('Content-Type','text/javascript');res.end(await readFile(resolve('tools/character-forge/eight-weight-browser.mjs')));return}if(u.pathname.startsWith('/deps/three/'))path=resolve('node_modules/three',u.pathname.slice('/deps/three/'.length));else if(u.pathname.startsWith('/data/'))path=resolve(root,u.pathname.slice(6));else{res.writeHead(404).end();return}
 if(!path.startsWith(root+'/')&&!path.startsWith(resolve('node_modules/three')+'/'))throw Error('Bad path');
 res.setHeader('Content-Type',extname(path)==='.js'?'text/javascript':extname(path)==='.json'?'application/json':'application/octet-stream');res.end(await readFile(path))
 }catch(e){res.writeHead(404).end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){const browser=await engine.launch({headless:true});try{const page=await browser.newPage();await page.goto(url);await page.waitForFunction(()=>window.ready===true);for(const clip of ['idle','walk'])rows.push({engine:name,...await page.evaluate(c=>window.run(c),clip)})}finally{await browser.close()}}}
finally{server.close();await writeFile(resolve(root,'browser-fidelity.json'),JSON.stringify({rows,scope:'CPU reference only, no GPU or production qualification'},null,2))}
if(rows.length!==4||rows.some(x=>x.rows.some(r=>r.sourceTriangles!==r.browserTriangles||Math.max(r.forward,r.reverse)>.0005)))throw Error('Independent reference fidelity failed');
