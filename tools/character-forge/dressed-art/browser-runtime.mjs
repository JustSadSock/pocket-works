// Independent actual GLB playback with unchanged Three skinning probe algorithm.
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import validator from 'gltf-validator';
const out=resolve(process.argv[2]),root=resolve('node_modules/three'),samples=JSON.parse(readFileSync(join(out,'runtime-samples.json')));
const validation=await validator.validateBytes(new Uint8Array(readFileSync(join(out,'character.glb'))),{maxIssues:100});
writeFileSync(join(out,'khronos.json'),JSON.stringify(validation.issues,null,2));
if(validation.issues.numErrors)throw Error('Khronos validator rejected binary');
const html=`<!doctype html><style>body{margin:0;background:#dad5cb}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))*1000;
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
 if(joints2.length){g.setAttribute('skinIndex2',new T.Uint16BufferAttribute(joints2,4));g.setAttribute('skinWeight2',new T.Float32BufferAttribute(weights2,4));(()=>{throw Error('Unexpected extra influences')})()}
 const mesh=new T.SkinnedMesh(g,mat);mesh.matrixAutoUpdate=false;mesh.matrix.copy(m.matrixWorld);mesh.bind(m.skeleton,m.bindMatrix);mesh.frustumCulled=false;
 const scene=new T.Scene();scene.add(mesh);const camera=new T.Camera(),target=new T.WebGLRenderTarget(n,1,{type:T.FloatType,format:T.RGBAFormat,depthBuffer:false,stencilBuffer:false}),data=new Float32Array(n*4);
 try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,n,1,data);let max=0;for(let i=0;i<n;i++){if(Math.abs(data[i*4+3]-1)>1e-5)throw Error('Missing actual GPU sample '+i);max=Math.max(max,dist(Array.from(data.slice(i*4,i*4+3)),points[i].position))}return max}
 finally{renderer.setRenderTarget(null);target.dispose();g.dispose();mat.dispose()}
}

window.run=async function(samples){
 const buf=await(await fetch('/character.glb')).arrayBuffer(),dv=new DataView(buf),len=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len)));
 const g=await new GLTFLoader().parseAsync(buf,''),byName=new Map();g.scene.traverse(m=>{if(!m.isMesh)return;const a=g.parser.associations.get(m),p=doc.meshes[a?.meshes]?.primitives[a?.primitives??0],name=p?.extras?.part??m.userData.part;if(!name||byName.has(name)||!m.isSkinnedMesh)throw Error('Invalid primitive identity');if(p?.attributes?.JOINTS_1!==undefined)throw Error('This scoped control needs <=4 influences');byName.set(name,m)});
 const expected=doc.meshes.reduce((n,m)=>n+m.primitives.length,0);if(byName.size!==expected)throw Error('Missing primitive');
 const mixer=new T.AnimationMixer(g.scene),rows=[],cycles=[];
 function update(){g.scene.updateMatrixWorld(true);for(const m of byName.values())m.skeleton.update()}
 function compare(r,gpu){let cpuMax=0,gpuMax=0,count=0,gpuCount=0;if(r.parts.length!==byName.size)throw Error('Missing reference primitive');
 for(const p of r.parts){const m=byName.get(p.name);if(!m||m.geometry.attributes.position.count!==p.count||p.positions.length!==p.count*3)throw Error('Reference identity mismatch '+p.name);const v=new T.Vector3(),points=[];
 for(let i=0;i<p.count;i++){const q=m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).toArray(),target=p.positions.slice(i*3,i*3+3);if(!q.every(Number.isFinite))throw Error('Nonfinite');cpuMax=Math.max(cpuMax,dist(q,target));count++}
 if(gpu){for(let k=0;k<p.gpuIds.length;k++){const i=p.gpuIds[k],rest=m.geometry.attributes.position;v.fromBufferAttribute(rest,i);if(dist(v.toArray(),p.rest.slice(k*3,k*3+3))>.01)throw Error('Rest mismatch');points.push({index:i,position:p.positions.slice(i*3,i*3+3)})}gpuMax=Math.max(gpuMax,gpuProbe(m,points));gpuCount+=points.length}
 }return {cpuMax,gpuMax,count,gpuCount}}
 function setPose(action,phase){const clip=g.animations.find(x=>x.name===action);if(!clip)throw Error('Missing clip');mixer.stopAllAction();mixer.clipAction(clip).reset().setLoop(T.LoopOnce,1).play().clampWhenFinished=true;mixer.setTime(clip.duration*phase);update()}
 for(const r of samples.rows){setPose(r.action,r.phase);rows.push({action:r.action,phase:r.phase,...compare(r,[0,.125,.375,.875,1].includes(r.phase))})}
 for(const name of ['idle','walk']){const r=samples.rows.find(r=>r.action===name&&r.phase===.375),clip=g.animations.find(x=>x.name===name);mixer.stopAllAction();mixer.clipAction(clip).reset().setLoop(T.LoopRepeat,Infinity).play();mixer.setTime(0);for(let i=0;i<3;i++){mixer.update(clip.duration*(i===0?.375:1));update();cycles.push({action:name,cycle:i,...compare(r,false)})}}
 const reference=JSON.parse(JSON.stringify(samples.rows[0]));setPose(reference.action,reference.phase);reference.parts[0].positions[0]+=.01;const wrong=compare(reference,false).cpuMax;let missing=false;try{compare({...reference,parts:reference.parts.slice(1)},false)}catch(e){missing=true}
 const scene=new T.Scene();scene.background=new T.Color(0xe2ddd0);scene.add(g.scene);scene.add(new T.HemisphereLight(0xfff5e8,0x7b858c,2));const light=new T.DirectionalLight(0xfff1dc,3);light.position.set(3,5,4);scene.add(light);setPose('idle',0);const box=new T.Box3().setFromObject(g.scene),ctr=box.getCenter(new T.Vector3()),height=box.getSize(new T.Vector3()).y,camera=new T.PerspectiveCamera(35,1,.01,100);camera.position.copy(ctr).add(new T.Vector3(height*.7,height*.1,height*1.9));camera.lookAt(ctr);renderer.render(scene,camera);
 return {rows,cycles,negativeControls:{wrongReferenceMm:wrong,missingPrimitiveRejected:missing},gate:rows.length===18&&cycles.length===6&&wrong>9&&missing&&[...rows,...cycles].every(x=>x.count>0&&x.cpuMax<=.5&&x.gpuMax<=.5)&&rows.some(x=>x.gpuCount>0),scope:'all-vertex CPU, stratified actual GPU, clip-local cycles only, no crossfade or accumulated game root motion'}
};</script>`;
const server=createServer((req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.setHeader('Content-Type','text/html');return res.end(html)}if(p==='/character.glb'){res.setHeader('Content-Type','model/gltf-binary');return res.end(readFileSync(join(out,'character.glb')))}const f=resolve(root,p.slice('/three/'.length));if(!p.startsWith('/three/')||!f.startsWith(root+'/'))throw Error('path');res.setHeader('Content-Type','text/javascript');res.end(readFileSync(f))}catch(e){res.statusCode=404;res.end(String(e))}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const result={};try{for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){const browser=await engine.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{const page=await browser.newPage({viewport:{width:640,height:640}});await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>typeof window.run==='function');result[name]={version:browser.version(),...await page.evaluate(s=>window.run(s),samples)};await page.screenshot({path:join(out,name+'-actual.png')})}catch(e){result[name]={gate:false,error:String(e)}}finally{await browser.close()}}}finally{server.close();writeFileSync(join(out,'browser-runtime.json'),JSON.stringify(result,null,2))}
if(Object.values(result).some(x=>!x.gate))throw Error('Independent browser runtime gate rejected');
