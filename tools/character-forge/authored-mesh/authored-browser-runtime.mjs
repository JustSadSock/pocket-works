// Actual imported GLB; compare stable primitive/vertex identities and read GPU
// skinning output from the standard Three.js skinning shader into a float FBO.
import {chromium,webkit} from 'playwright';import {createServer} from 'node:http';import {readFileSync,writeFileSync} from 'node:fs';import {resolve,join} from 'node:path';
import {eightWeightControlGLB,controlDisplacement,controlExpectedMm} from '../eight-weight-control.mjs';
const out=resolve(process.env.CHARACTER_EVIDENCE),root=resolve('node_modules/three'),samples=JSON.parse(readFileSync(join(out,'runtime-samples.json')));
const html=`<!doctype html><style>body{margin:0;background:#dad5cb}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {installEightInfluenceSkin,patchEightInfluenceMaterial} from '/eight-weight-browser.mjs';
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))*1000;
async function load(url){
 const buf=await (await fetch(url)).arrayBuffer(),dv=new DataView(buf),len=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),base=28+len;
 const raw=(id,i)=>{const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],n=({VEC3:3,VEC4:4,SCALAR:1})[a.type],size=a.componentType===5123?2:4,off=base+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??n*size);return Array.from({length:n},(_,k)=>a.componentType===5123?dv.getUint16(off+2*k,true):dv.getFloat32(off+4*k,true))};
 const g=await new GLTFLoader().parseAsync(buf,''),byIndex=new Map();g.scene.traverse(m=>{if(!m.isSkinnedMesh)return;const a=g.parser.associations.get(m),id=a?.primitives??doc.meshes[0].primitives.findIndex(p=>p.extras.part===m.userData.part);if(id<0||byIndex.has(id))throw Error('Ambiguous imported primitive '+id);byIndex.set(id,m)});
 if(byIndex.size!==doc.meshes[0].primitives.length)throw Error('Missing primitive association');
 return {g,doc,raw,byIndex,mixer:new T.AnimationMixer(g.scene)};
}
function setPose(c,action,phase){const clip=c.g.animations.find(x=>x.name===action);if(!clip)throw Error('Missing clip '+action);c.mixer.stopAllAction();const a=c.mixer.clipAction(clip);a.reset().setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();c.mixer.setTime(clip.duration*phase);c.g.scene.updateMatrixWorld(true);for(const m of c.byIndex.values())m.skeleton.update()}
function rawPoint(c,index,i){const m=c.byIndex.get(index),p=c.doc.meshes[0].primitives[index].attributes,v=new T.Vector3(...c.raw(p.POSITION,i)).applyMatrix4(m.bindMatrix),sum=new T.Vector3(),mat=new T.Matrix4();let n=0;
 for(const suffix of ['0','1']){const j=p['JOINTS_'+suffix],w=p['WEIGHTS_'+suffix];if(j===undefined||w===undefined)continue;const js=c.raw(j,i),ws=c.raw(w,i);for(let k=0;k<4;k++)if(ws[k]>0){n++;mat.multiplyMatrices(m.skeleton.bones[js[k]].matrixWorld,m.skeleton.boneInverses[js[k]]);sum.addScaledVector(v.clone().applyMatrix4(mat),ws[k])}}
 return {position:sum.applyMatrix4(m.bindMatrixInverse).applyMatrix4(m.matrixWorld).toArray(),influences:n};
}
function cpu(m,i){return m.getVertexPosition(i,new T.Vector3()).applyMatrix4(m.matrixWorld).toArray()}
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,640);document.body.appendChild(renderer.domElement);
renderer.setClearColor(0,0);
function gpuProbe(m,points){
 if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('GPU float readback unsupported');
 const n=points.length,g=new T.BufferGeometry(),pos=[],joints=[],weights=[],joints2=[],weights2=[],clip=[];
 for(let k=0;k<n;k++)for(const [dx,dy] of [[-.42,-.42],[.42,-.42],[0,.42]]){
  const i=points[k].index,p=m.geometry.attributes.position,j=m.geometry.attributes.skinIndex,w=m.geometry.attributes.skinWeight;
  const j2=m.geometry.attributes.skinIndex2,w2=m.geometry.attributes.skinWeight2;if(j2){joints2.push(j2.getX(i),j2.getY(i),j2.getZ(i),j2.getW(i));weights2.push(w2.getX(i),w2.getY(i),w2.getZ(i),w2.getW(i));}
  pos.push(p.getX(i),p.getY(i),p.getZ(i));joints.push(j.getX(i),j.getY(i),j.getZ(i),j.getW(i));weights.push(w.getX(i),w.getY(i),w.getZ(i),w.getW(i));clip.push((k+.5+dx)*2/n-1,dy*2);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));g.setAttribute('probeClip',new T.Float32BufferAttribute(clip,2));
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,depthTest:false,depthWrite:false,toneMapped:false});mat.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 probeClip; varying vec3 measured;\\n'+s.vertexShader.replace('#include <project_vertex>','measured = (modelMatrix * vec4(transformed, 1.0)).xyz; gl_Position = vec4(probeClip, 0.0, 1.0);');
  s.fragmentShader='varying vec3 measured;\\n'+s.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor = vec4(measured, 1.0);');
 };
 if(joints2.length){g.setAttribute('skinIndex2',new T.Uint16BufferAttribute(joints2,4));g.setAttribute('skinWeight2',new T.Float32BufferAttribute(weights2,4));patchEightInfluenceMaterial(T,mat)}
 const mesh=new T.SkinnedMesh(g,mat);mesh.matrixAutoUpdate=false;mesh.matrix.copy(m.matrixWorld);mesh.bind(m.skeleton,m.bindMatrix);mesh.frustumCulled=false;
 const scene=new T.Scene();scene.add(mesh);const camera=new T.Camera(),target=new T.WebGLRenderTarget(n,1,{type:T.FloatType,format:T.RGBAFormat,depthBuffer:false,stencilBuffer:false}),data=new Float32Array(n*4);
 try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,n,1,data);let max=0;for(let i=0;i<n;i++){if(Math.abs(data[i*4+3]-1)>1e-5)throw Error('Missing actual GPU sample '+i);max=Math.max(max,dist(Array.from(data.slice(i*4,i*4+3)),points[i].position))}return max}
 finally{renderer.setRenderTarget(null);target.dispose();g.dispose();mat.dispose()}
}
async function fiveInfluenceControl(){
 const url=${JSON.stringify('data:model/gltf-binary;base64,'+eightWeightControlGLB().toString('base64'))}, displacement=${controlDisplacement}, expectedMm=${controlExpectedMm};
 const stock=await load(url),patched=await load(url),m=patched.byIndex.get(0),e=stock.byIndex.get(0),attrs=patched.doc.meshes[0].primitives[0].attributes,count=m.geometry.attributes.position.count;
 const collect=id=>Array.from({length:count},(_,i)=>patched.raw(id,i)).flat();
 installEightInfluenceSkin(T,m,{joints0:collect(attrs.JOINTS_0),joints1:collect(attrs.JOINTS_1),weights0:collect(attrs.WEIGHTS_0),weights1:collect(attrs.WEIGHTS_1)});
 for(const [c,mesh] of [[stock,e],[patched,m]]){mesh.skeleton.bones[4].position.x+=displacement;c.g.scene.updateMatrixWorld(true);mesh.skeleton.update()}
 let stockMinMm=Infinity,patchedMaxMm=0,rawMaxMm=0;const points=[];
 for(let i=0;i<count;i++){
  const rest=patched.raw(attrs.POSITION,i),position=[rest[0]+expectedMm/1000,rest[1],rest[2]],raw=rawPoint(patched,0,i);
  if(raw.influences!==5)throw Error('Control must contain exactly five positive weights');
  stockMinMm=Math.min(stockMinMm,dist(cpu(e,i),position));patchedMaxMm=Math.max(patchedMaxMm,dist(cpu(m,i),position));rawMaxMm=Math.max(rawMaxMm,dist(raw.position,position));points.push({index:i,position});
 }
 const gpuMaxMm=gpuProbe(m,points),stockGpuMaxMm=gpuProbe(e,points);
 const gate=count===3&&stockMinMm>=expectedMm-.5&&stockGpuMaxMm>=expectedMm-.5&&patchedMaxMm<=.5&&rawMaxMm<=.5&&gpuMaxMm<=.5;
 return {gate,count,positiveInfluences:5,expectedMm,stockMinMm,stockGpuMaxMm,patchedMaxMm,rawMaxMm,gpuMaxMm};
}
async function loadFinal(){
 const buf=await (await fetch('/rigid-surface-study.glb')).arrayBuffer(),dv=new DataView(buf),len=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),base=28+len;
 const raw=(id,i)=>{const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],n=({VEC3:3,VEC4:4,SCALAR:1})[a.type],size=a.componentType===5123?2:4,off=base+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??n*size);return Array.from({length:n},(_,k)=>a.componentType===5123?dv.getUint16(off+2*k,true):dv.getFloat32(off+4*k,true))};
 const g=await new GLTFLoader().parseAsync(buf,''),byName=new Map();
 g.scene.traverse(m=>{if(!m.isMesh)return;const assoc=g.parser.associations.get(m),prim=doc.meshes[assoc?.meshes]?.primitives[assoc?.primitives??0],name=prim?.extras?.part??m.userData.part;if(!name||byName.has(name))throw Error('Ambiguous final imported primitive '+name);byName.set(name,{m,prim:prim??doc.meshes.flatMap(x=>x.primitives).find(x=>x.extras?.part===name)})});
 if(byName.size!==doc.meshes.reduce((n,m)=>n+m.primitives.length,0))throw Error('Missing final primitive');
 for(const {m,prim} of byName.values())if(m.isSkinnedMesh){const a=prim.attributes,count=m.geometry.attributes.position.count,collect=id=>Array.from({length:count},(_,i)=>raw(id,i)).flat();if(a.JOINTS_1===undefined)throw Error('Lost eight influence data');installEightInfluenceSkin(T,m,{joints0:collect(a.JOINTS_0),weights0:collect(a.WEIGHTS_0),joints1:collect(a.JOINTS_1),weights1:collect(a.WEIGHTS_1)})}
 return {g,byName,mixer:new T.AnimationMixer(g.scene),raw}
}
window.run=async(samples)=>{
 const independentControl=await fiveInfluenceControl(),c=await loadFinal(),rows=[];
 function update(){c.g.scene.updateMatrixWorld(true);for(const {m} of c.byName.values())if(m.isSkinnedMesh)m.skeleton.update()}
 function compare(r,gpu=false){
  let rigidMax=0,skinMax=0,gpuMax=0,rigidCount=0,skinCount=0,gpuCount=0;
  for(const p of r.parts){const e=c.byName.get(p.name);if(!e||e.m.geometry.attributes.position.count!==p.count||Boolean(e.m.isSkinnedMesh)===p.rigid)throw Error('Final primitive identity '+p.name);const {m,prim}=e;
   for(const x of p.points){if(dist(c.raw(prim.attributes.POSITION,x.index),x.rest)>.01)throw Error('Rest vertex mismatch '+p.name);const z=m.getVertexPosition(x.index,new T.Vector3()).applyMatrix4(m.matrixWorld).toArray(),err=dist(z,x.position);if(p.rigid){rigidMax=Math.max(rigidMax,err);rigidCount++}else{skinMax=Math.max(skinMax,err);skinCount++}}
   if(gpu&&!p.rigid){gpuMax=Math.max(gpuMax,gpuProbe(m,p.points));gpuCount+=p.points.length}
  }
  return {rigidMax,skinMax,gpuMax,rigidCount,skinCount,gpuCount}
 }
 for(const r of samples.rows){const clip=c.g.animations.find(x=>x.name===r.action);if(!clip)throw Error('Missing clip');c.mixer.stopAllAction();const a=c.mixer.clipAction(clip);a.reset().setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();c.mixer.setTime(clip.duration*r.phase);update();rows.push({action:r.action,phase:r.phase,...compare(r,['walk','artisan-walk-contact-ik-v2'].includes(r.action)&&[0,.26,38/48].includes(r.phase))})}
 const cycles=[];
 for(const name of ['walk','artisan-walk-contact-ik-v2']){
  const clip=c.g.animations.find(x=>x.name===name),sample=samples.rows.find(x=>x.action===name&&x.phase===.26);if(!clip||!sample)throw Error('Missing loop control '+name);c.mixer.stopAllAction();const a=c.mixer.clipAction(clip);a.reset().setLoop(T.LoopRepeat,Infinity).play();c.mixer.setTime(0);
  for(let i=0;i<3;i++){c.mixer.update(clip.duration*(i===0?.26:1));update();cycles.push({clip:name,cycle:i,...compare(sample,false)})}
 }
 const scene=new T.Scene();scene.background=new T.Color(0xddd7ca);scene.add(c.g.scene);scene.add(new T.HemisphereLight(0xfff2de,0x79838c,2));const light=new T.DirectionalLight(0xfff0db,3);light.position.set(3,5,4);scene.add(light);const box=new T.Box3().setFromObject(c.g.scene),ctr=box.getCenter(new T.Vector3()),h=box.getSize(new T.Vector3()).y,camera=new T.PerspectiveCamera(35,1,.01,100);camera.position.copy(ctr).add(new T.Vector3(h*.7,h*.2,h*1.9));camera.lookAt(ctr);renderer.render(scene,camera);
 return {threeRevision:T.REVISION,rows,cycles,independentControl,gate:independentControl.gate&&rows.length===samples.rows.length&&[...rows,...cycles].every(x=>x.rigidCount>0&&x.skinCount>0&&x.rigidMax<=.5&&x.skinMax<=.5&&x.gpuMax<=.5)&&rows.some(x=>x.gpuCount>0),scope:'final actual GLB stable vertex identities, independent binary reference, rigid world positions/orientation/shape and adapted CPU/GPU skin, off-key samples, stop/reset Idle-Walk switches, three clip-local loop cycles; no blended transition or accumulated game motion claim'}
};
</script>`;
const server=createServer((req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.setHeader('Content-Type','text/html');return res.end(html)}if(p==='/eight-weight-browser.mjs'){res.setHeader('Content-Type','text/javascript');return res.end(readFileSync(new URL('../eight-weight-browser.mjs',import.meta.url)))}if(['/rigid-surface-study.glb'].includes(p)){res.setHeader('Content-Type','model/gltf-binary');return res.end(readFileSync(join(out,p.slice(1))))}const f=resolve(root,p.slice('/three/'.length));if(!p.startsWith('/three/')||!f.startsWith(root+'/'))throw Error('path');res.setHeader('Content-Type','text/javascript');res.end(readFileSync(f))}catch(e){res.statusCode=404;res.end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const result={};try{for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){const b=await engine.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{const p=await b.newPage({viewport:{width:640,height:640}});await p.goto('http://127.0.0.1:'+server.address().port);await p.waitForFunction(()=>typeof window.run==='function');result[name]={version:b.version(),...await p.evaluate(s=>window.run(s),samples)};await p.screenshot({path:join(out,'p10-authored-gpu-'+name+'.png')});}catch(e){result[name]={gate:false,error:String(e)}}finally{await b.close()}}}finally{server.close();writeFileSync(join(out,'p10-authored-browser.json'),JSON.stringify(result,null,2))}
if(Object.values(result).some(x=>!x.gate))throw Error('Final rigid node browser playback rejected; evidence retained');
