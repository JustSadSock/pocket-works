// Existing Three r180 and existing eight-weight adapter. PBR map proof, not a new renderer.
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import validator from 'gltf-validator';
const out=resolve(process.argv[2]),history=process.argv[3]?resolve(process.argv[3]):null,root=resolve('node_modules/three');
const historical=history?JSON.parse(readFileSync(join(history,'archive-receipt.json'))):null;
if(!history){const v=await validator.validateBytes(new Uint8Array(readFileSync(join(out,'materials.glb'))));writeFileSync(join(out,'khronos.json'),JSON.stringify(v,null,2));if(v.issues.numErrors)throw Error('Khronos rejected actual material GLB')}
const html=`<!doctype html><style>body{margin:0}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';import {installEightInfluenceSkin} from '/eight-weight-browser.mjs';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setSize(1280,420);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;document.body.appendChild(renderer.domElement);
const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromScene(new RoomEnvironment()).texture;
function stage(g){const s=new T.Scene();s.background=new T.Color(0xe5e1d9);s.environment=env;s.add(g.scene);s.add(new T.HemisphereLight(0xfff7eb,0x737b8e,1.2));const l=new T.DirectionalLight(0xfff5e6,2.4);l.position.set(-3,5,4);s.add(l);const r=new T.DirectionalLight(0xe6efff,1.1);r.position.set(3,2,-3);s.add(r);return s}
async function load(url){const buf=await (await fetch(url)).arrayBuffer(),dv=new DataView(buf),len=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),base=28+len;
 const raw=id=>{const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],n=({VEC4:4})[a.type],size=a.componentType===5123?2:4;if(n!==4||![5123,5126].includes(a.componentType))throw Error('Unsupported eight-weight raw accessor');return Array.from({length:a.count*n},(_,i)=>{const off=base+(v.byteOffset??0)+(a.byteOffset??0)+Math.floor(i/n)*(v.byteStride??n*size)+i%n*size;return size===2?dv.getUint16(off,true):dv.getFloat32(off,true)})};
 const g=await new GLTFLoader().parseAsync(buf,''),meshes=[];g.scene.traverse(m=>{if(!m.isMesh)return;const a=g.parser.associations.get(m),p=doc.meshes[a?.meshes]?.primitives[a?.primitives??0]??doc.meshes.flatMap(x=>x.primitives).find(p=>p.extras?.part===m.userData.part);if(!p)throw Error('Missing primitive association');if(p.attributes.JOINTS_1!==undefined){if(!m.isSkinnedMesh)throw Error('Missing skin');installEightInfluenceSkin(T,m,{joints0:raw(p.attributes.JOINTS_0),joints1:raw(p.attributes.JOINTS_1),weights0:raw(p.attributes.WEIGHTS_0),weights1:raw(p.attributes.WEIGHTS_1)})}meshes.push(m)});if(meshes.length!==doc.meshes.reduce((n,m)=>n+m.primitives.length,0))throw Error('Missing mesh primitive');return {g,meshes,doc}}
function capture(){const c=document.createElement('canvas');c.width=renderer.domElement.width;c.height=renderer.domElement.height;const x=c.getContext('2d');x.drawImage(renderer.domElement,0,0);return x.getImageData(0,0,c.width,c.height).data}
window.materialProof=async()=>{const {g,meshes,doc}=await load('/materials.glb'),scene=stage(g),camera=new T.OrthographicCamera(-2.2,2.2,.722,-.722,.01,100);camera.position.set(0,0,6);camera.lookAt(0,0,0);renderer.render(scene,camera);
 const original=capture(),originalImage=renderer.domElement.toDataURL('image/png'),rows=[],names=['wool','linen','leather','metal','skin'];
 for(const [i,name] of names.entries()){
  const m=meshes.find(x=>x.material.name===name);if(!m)throw Error('Missing material '+name);const mat=m.material;
  const textures=[mat.map,mat.roughnessMap,mat.metalnessMap,mat.normalMap];if(textures.some(x=>!x||x.image.width!==256||x.image.height!==256)||mat.map.colorSpace!==T.SRGBColorSpace||textures.slice(1).some(x=>x.colorSpace!==T.NoColorSpace)||mat.roughness!==1||mat.metalness!==1||!m.geometry.attributes.uv)throw Error('PBR texture or UV mismatch '+name);
  const changes={};for(const [label,fields] of [['baseColor',['map']],['roughMetal',['roughnessMap','metalnessMap']],['normal',['normalMap']]]){
   const saved=fields.map(f=>mat[f]);for(const f of fields)mat[f]=null;mat.needsUpdate=true;renderer.render(scene,camera);const pixels=capture();let changed=0;const center=Math.round(((i-2)*.83+2.2)/4.4*1280);
   for(let y=70;y<350;y++)for(let x=center-75;x<center+75;x++){let k=4*(y*1280+x);if(Math.abs(pixels[k]-original[k])+Math.abs(pixels[k+1]-original[k+1])+Math.abs(pixels[k+2]-original[k+2])>2)changed++}
   fields.forEach((f,i)=>mat[f]=saved[i]);mat.needsUpdate=true;renderer.render(scene,camera);changes[label]=changed;
  }
  rows.push({name,uvCount:m.geometry.attributes.uv.count,mapSize:textures[0].image.width,colorSpace:mat.map.colorSpace,roughnessSpace:mat.roughnessMap.colorSpace,normalSpace:mat.normalMap.colorSpace,roughness:mat.roughness,metalness:mat.metalness,normalScale:mat.normalScale.toArray(),changedPixels:changes,gate:Object.values(changes).every(n=>n>10)});
 }
 return {rows,gate:rows.length===5&&rows.every(r=>r.gate),image:originalImage};
};
window.historyProof=async(row)=>{const {g,meshes}=await load('/history/'+encodeURIComponent(row.file)),scene=stage(g);const clip=g.animations.find(x=>x.name===row.idle);if(!clip)throw Error('Missing historical idle');const mixer=new T.AnimationMixer(g.scene);mixer.clipAction(clip).reset().play();mixer.setTime(0);g.scene.updateMatrixWorld(true);for(const m of meshes)if(m.isSkinnedMesh)m.skeleton.update();renderer.setSize(512,512);const cam=new T.OrthographicCamera(-.975,.975,.975,-.975,.01,100),images=[];for(const angle of [0,Math.PI/2,Math.PI,.62]){cam.position.set(Math.sin(angle)*5,.9,Math.cos(angle)*5);cam.lookAt(0,.9,0);renderer.render(scene,cam);images.push(renderer.domElement.toDataURL('image/png'))}return images};
</script>`;
const server=createServer((req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.setHeader('Content-Type','text/html');return res.end(html)}if(p==='/eight-weight-browser.mjs'){res.setHeader('Content-Type','text/javascript');return res.end(readFileSync(new URL('../eight-weight-browser.mjs',import.meta.url)))}if(p==='/materials.glb'&&!history){res.setHeader('Content-Type','model/gltf-binary');return res.end(readFileSync(join(out,'materials.glb')))}if(history&&p.startsWith('/history/')){const file=decodeURIComponent(p.slice(9));if(!historical.some(r=>r.file===file))throw Error('Unknown history file');res.setHeader('Content-Type','model/gltf-binary');return res.end(readFileSync(join(history,'originals',file)))}const f=resolve(root,p.slice('/three/'.length));if(!p.startsWith('/three/')||!f.startsWith(root+'/'))throw Error('path');res.setHeader('Content-Type','text/javascript');res.end(readFileSync(f))}catch(e){res.statusCode=404;res.end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const results={};
try{
 for(const [name,engine] of (history?[['chromium',chromium]]:[['chromium',chromium],['webkit',webkit]])){
  const b=await engine.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{const p=await b.newPage({viewport:{width:1280,height:420}});const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await p.goto('http://127.0.0.1:'+server.address().port);await p.waitForFunction(()=>typeof window.materialProof==='function');
   if(history){const rows=[];for(const row of historical){const imgs=await p.evaluate(r=>window.historyProof(r),row);for(let i=0;i<imgs.length;i++)writeFileSync(join(out,row.file.replace('.glb','')+'-'+i+'.png'),Buffer.from(imgs[i].split(',')[1],'base64'));rows.push(row.name)}results[name]={gate:rows.length===historical.length&&!errors.length,rows,errors,scope:'actual PBR materials, original Idle phase zero, existing eight-weight adapter; visual only'};}
   else{const {image,...receipt}=await p.evaluate(()=>window.materialProof());writeFileSync(join(out,name+'-pbr.png'),Buffer.from(image.split(',')[1],'base64'));results[name]={...receipt,gate:receipt.gate&&!errors.length,errors,version:b.version()}}
  }finally{await b.close()}
 }
}finally{server.close();writeFileSync(join(out,history?'history-pbr-receipt.json':'material-runtime.json'),JSON.stringify(results,null,2))}
if(!Object.values(results).length||Object.values(results).some(x=>!x.gate))throw Error('Runtime visual proof rejected');
