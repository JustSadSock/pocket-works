import {Engine,Scene,Vector3,Color3,Color4,FreeCamera,Camera,Mesh,MeshBuilder,VertexData,Material,StandardMaterial,DynamicTexture,DirectionalLight,HemisphericLight,ShadowGenerator,Matrix,Quaternion,Axis} from '@babylonjs/core';
import {E} from '../../engine.js';
import {renderHeight} from '../battlefield-identity/terrain-tiles.js';
const $=s=>document.querySelector(s),canvas=$('#canvas'),params=new URLSearchParams(location.search);
if(params.get('evidence')==='1')document.body.classList.add('evidence');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function hash(x,y){let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
function noise(x,y,s){let a=x/s,b=y/s,i=Math.floor(a),j=Math.floor(b),u=smooth(0,1,a-i),v=smooth(0,1,b-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)}
const rgb=s=>Color3.FromHexString(s);
let engine,world,camera,active='preferred',sprites=[],receipt=null,source,base,F,t,meta,shadow,ground,counts={},environment={trees:0,roadSegments:0,waterSegments:0,grass:0},views={},buildMs=0,draws=[];
function mat(name,color,rough=true){let m=new StandardMaterial(name,world);m.diffuseColor=rgb(color);m.specularColor=rough?Color3.Black():new Color3(.22,.25,.25);m.backFaceCulling=false;return m}
function mesh(name,positions,indices,colors=null,material=null,physicalNormals=null){let m=new Mesh(name,world),v=new VertexData(),normals=physicalNormals||[];if(!physicalNormals)VertexData.ComputeNormals(positions,indices,normals,{useRightHandedSystem:true});v.positions=positions;v.indices=indices;v.normals=normals;if(colors)v.colors=colors;v.applyToMesh(m);m.material=material;m.receiveShadows=true;return m}
const H=(x,y)=>renderHeight(F,t,x,y);
function roadDist(x,y){let d=Infinity;for(let i=1;i<t.road.length;i++){let a=t.road[i-1],b=t.road[i],dx=b.x-a.x,dy=b.y-a.y,f=clamp(((x-a.x)*dx+(y-a.y)*dy)/Math.max(.01,dx*dx+dy*dy),0,1);d=Math.min(d,Math.hypot(x-a.x-dx*f,y-a.y-dy*f))}return d}
function makeGround(){
 const step=4,nx=Math.ceil(F.W/step),ny=Math.ceil(F.H/step),pos=[],ind=[],col=[],normals=[];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){let x=Math.min(F.W,i*step),y=Math.min(F.H,j*step),q=F.sample(t,x,y),h=H(x,y);pos.push(x,h,y);let dx=(H(x+2,y)-H(x-2,y))/4,dy=(H(x,y+2)-H(x,y-2))/4,n=Math.hypot(dx,dy,1);normals.push(-dx/n,1/n,-dy/n);
  let can=smooth(.4,.85,q.canopy||0),wet=smooth(.22,.76,q.wet||0),dry=1-wet,field=t.fields?.some(f=>Math.abs(x-f.x)<f.w/2&&Math.abs(y-f.y)<f.h/2)&&!q.wood,road=roadDist(x,y),bank=Math.abs(x-F.riverX(t,y))-11,ford=!q.water&&bank<0;
  let c=rgb('#b1a979');c=Color3.Lerp(c,rgb('#7e9360'),wet*.68);c=Color3.Lerp(c,rgb('#596845'),can*.76);if(field)c=Color3.Lerp(c,rgb('#b69a5e'),.8);if(bank<9&&bank>=0)c=Color3.Lerp(c,rgb('#776a4b'),(1-smooth(0,9,bank))*.56);if(ford)c=rgb('#93866a');if(q.water)c=rgb('#655b46');if(road<3.7&&!q.water)c=Color3.Lerp(c,rgb('#c6ae80'),1-smooth(1.4,3.7,road));const broad=(noise(x,y,41)-.5)*.10;col.push(clamp(c.r+broad,0,1),clamp(c.g+broad,0,1),clamp(c.b+broad,0,1),1);
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;ind.push(a,b,c,b,d,c)}
 let m=mat('earth','#ffffff');ground=mesh('authoritative-heightfield',pos,ind,col,m,normals);ground.useVertexColors=true;ground.hasVertexAlpha=false;
 // Side skirt is a presentation-only diorama edge, outside physical surface.
 const sides=[],idx=[],colors=[];for(const [a,b] of [[[0,0],[F.W,0]],[[F.W,0],[F.W,F.H]],[[F.W,F.H],[0,F.H]],[[0,F.H],[0,0]]]){let n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);for(let i=0;i<n;i++){let p=i/n,q=(i+1)/n,x=mix(a[0],b[0],p),y=mix(a[1],b[1],p),xx=mix(a[0],b[0],q),yy=mix(a[1],b[1],q),o=sides.length/3;sides.push(x,H(x,y),y,xx,H(xx,yy),yy,xx,-12,yy,x,-12,y);idx.push(o,o+1,o+2,o,o+2,o+3);for(let k=0;k<4;k++)colors.push(.28,.25,.18,1)}}
 mesh('cut earth sides',sides,idx,colors,mat('cut earth','#ffffff'));
}
function ribbons(){
 let p=[],i=[];const add=(a,b,c,d)=>{let o=p.length/3;p.push(...a,...b,...c,...d);i.push(o,o+1,o+2,o,o+2,o+3)};
 // Water lies inside actual channel; skip every physical ford interval.
 for(let y=0;y<F.H;y+=2){let yy=Math.min(y+2,F.H),mid=(y+yy)/2,x=F.riverX(t,mid);if(!F.sample(t,x,mid).water)continue;
  let a=F.riverX(t,y),b=F.riverX(t,yy),z=H(a,y)+.32,zz=H(b,yy)+.32;add([a-10.95,z,y],[b-10.95,zz,yy],[b+10.95,zz,yy],[a+10.95,z,y]);environment.waterSegments++}
 const water=mat('river','#587b7a',false);water.alpha=.91;water.emissiveColor=rgb('#142e30');mesh('actual channel water',p,i,null,water);
 p=[];i=[];for(let j=1;j<t.road.length;j++){let a=t.road[j-1],b=t.road[j],dx=b.x-a.x,dy=b.y-a.y,n=Math.ceil(Math.hypot(dx,dy)/2),len=Math.hypot(dx,dy);if(len>40||!len)continue;let px=-dy/len*2.2,py=dx/len*2.2;
  for(let k=0;k<n;k++){let f=k/n,g=(k+1)/n,x=mix(a.x,b.x,f),y=mix(a.y,b.y,f),xx=mix(a.x,b.x,g),yy=mix(a.y,b.y,g);let corners=[[x+px,y+py],[xx+px,yy+py],[xx-px,yy-py],[x-px,y-py]];if(corners.some(([x,y])=>F.sample(t,x,y).water))continue;add(...corners.map(([x,y])=>[x,H(x,y)+.055,y]));environment.roadSegments++}}
 mesh('existing road ribbon',p,i,null,mat('compacted road','#b9a17a'));
}
function instances(m,transforms){let a=new Float32Array(transforms.length*16);for(let j=0;j<transforms.length;j++)transforms[j].copyToArray(a,j*16);m.thinInstanceSetBuffer('matrix',a,16,true);m.isVisible=transforms.length>0;return m}
function M(x,y,z,sx,sy,sz,a=0){return Matrix.Compose(new Vector3(sx,sy,sz),Quaternion.RotationAxis(Axis.Y,a),new Vector3(x,y,z))}
function vegetation(){
 const trunks=[],crowns=[[],[],[]],grasses=[],stones=[];
 for(let ix=0;ix<F.W/9;ix++)for(let iy=0;iy<F.H/9;iy++){let x=ix*9+1+hash(ix,iy)*7,y=iy*9+1+hash(iy+521,ix)*7;if(x>F.W||y>F.H)continue;let q=F.sample(t,x,y),g=noise(x,y,55),v=hash(ix+17,iy+41);if(q.wood&&!q.water&&!q.road&&!q.village&&roadDist(x,y)>4.5&&v<.25+.67*smooth(.28,.75,g)){let h=6+4.4*hash(ix+17,iy),r=2.0+1.3*hash(ix,iy+17),z=H(x,y),angle=v*6.28;trunks.push(M(x,z+h*.26,y,.30,h*.52,.30,angle));let kind=Math.floor(hash(ix+9,iy+7)*3);for(let k=0;k<3;k++){let a=angle+k*2.4,dx=Math.cos(a)*r*.43,dy=Math.sin(a)*r*.43;crowns[(kind+(k===2?1:0))%3].push(M(x+dx,z+h*(.66+k*.10),y+dy,r*(1-k*.12),h*.28,r*(.86+k*.05),a))}environment.trees++;
 }else if(!q.water&&!q.road&&!q.village&&!q.wood&&v<.22&&roadDist(x,y)>4.5){let h=.26+hash(ix,iy+7)*.34;grasses.push(M(x,H(x,y)+h*.45,y,.20,h,.20,v*6.28));environment.grass++}}
 let trunk=MeshBuilder.CreateCylinder('trunks',{height:1,diameterTop:.65,diameterBottom:1,tessellation:6},world);trunk.material=mat('bark','#665039');instances(trunk,trunks);shadow.addShadowCaster(trunk);
 for(let i=0;i<3;i++){let crown=MeshBuilder.CreateIcoSphere('canopy '+i,{radius:1,subdivisions:1,flat:true},world);crown.material=mat('foliage '+i,['#526d43','#69824b','#829356'][i]);instances(crown,crowns[i]);shadow.addShadowCaster(crown);crown.receiveShadows=true}
 const tuft=MeshBuilder.CreateCylinder('small grass clumps',{height:1,diameterBottom:1,diameterTop:0,tessellation:5},world);tuft.material=mat('grass','#78894e');instances(tuft,grasses);
 const local=[],gravel=[],fordX=F.riverX(t,t.ford),focus=receipt.units.filter(u=>u.side===0||u.contact>0);
 for(let ix=0;ix<F.W/2.8;ix++)for(let iy=0;iy<F.H/2.8;iy++){let x=ix*2.8+hash(ix+3,iy)*2.4,y=iy*2.8+hash(iy+19,ix)*2.4;if(x>F.W||y>F.H)continue;
  if(Math.hypot(x-fordX,y-t.ford)>110&&!focus.some(u=>Math.hypot(x-u.x,y-u.y)<85))continue;let q=F.sample(t,x,y),r=roadDist(x,y),v=hash(ix+81,iy+9),band=noise(x,y,13),bank=Math.abs(x-F.riverX(t,y))-11;
  if(q.water||q.road||q.wood||q.village||r<3.8)continue;
  if(v<.12+.44*smooth(.28,.72,band)&&bank>1){let h=.18+.28*hash(iy,ix+7),a=v*6.28;local.push(M(x,H(x,y)+.015,y,.65+h,h/.32,.65+h,a))}
  else if(v>.89&&bank<12&&Math.abs(y-t.ford)<58){let h=.09+.11*hash(ix,iy+15);gravel.push(M(x,H(x,y)+h*.32,y,h*1.5,h,h,v*6.28))}
 }
 const blade=mesh('three-dimensional grass blades',[-.12,0,0,.12,0,0,-.05,.32,.09,0,0,-.1,0,0,.12,.09,.24,.04,-.07,0,-.07,.08,0,.08,-.14,.21,-.06],[0,1,2,3,4,5,6,7,8],null,mat('local meadow','#818d4f'));instances(blade,local);
 let pebble=MeshBuilder.CreateIcoSphere('bank gravel',{radius:1,subdivisions:1,flat:true},world);pebble.material=mat('gravel','#92836b');instances(pebble,gravel);environment.grass+=local.length;environment.gravel=gravel.length;

}
async function loadArmy(){
 const assetRoot='/art-evidence/';meta=await fetch(assetRoot+'mixed-atlas.json').then(r=>{if(!r.ok)throw Error('Missing authorized original atlas');return r.json()});const pages=new Map(),materials=new Map();
 async function page(id){if(!pages.has(id))pages.set(id,new Promise((ok,no)=>{let im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(Error('Missing atlas page '+id));im.src=assetRoot+'page-'+id+'.png'}));return pages.get(id)}
 async function imageMat(key){if(materials.has(key))return materials.get(key);let e=meta.entries[key];if(!e)throw Error('Missing original troop asset '+key);let [x,y,w,h]=e.rect,im=await page(e.page),tx=new DynamicTexture('atlas '+key,{width:w,height:h},world,false);tx.getContext().drawImage(im,x,y,w,h,0,0,w,h);tx.hasAlpha=true;tx.update();let m=mat('troop '+key,'#ffffff');m.diffuseTexture=tx;m.useAlphaFromDiffuseTexture=true;m.transparencyMode=Material.MATERIAL_ALPHATEST;m.alphaCutOff=.35;m.emissiveTexture=tx;m.emissiveColor=Color3.White();m.diffuseColor=Color3.Black();m.disableLighting=true;materials.set(key,{m,e,w:w/e.ppm,h:h/e.ppm,anchor:e.anchor.map(v=>v/e.ppm)});return materials.get(key)}
 // The archive contains exact regiment centers, directions, types and counts,
 // not each individual sector pose. Formation ranks are reconstructed from
 // that receipt plus column count from the same round's authoritative start.
 const original=base.units;for(const u of receipt.units){const prev=original.find(v=>v.id===u.id);if(!prev)throw Error('No source regiment '+u.id);let n=Math.round(u.n),cols=Math.max(1,Math.min(n,prev.cols||16)),rows=Math.ceil(n/cols),kind=u.type==='guard'?'knight':u.type;
  if(!n)continue;let reconstructed={...prev,...u,cols},dim=F.dims(reconstructed),ca=Math.cos(u.a),sa=Math.sin(u.a),heading=((Math.round(u.a/(Math.PI/4))%8)+8)%8;counts[u.id]={n,type:u.type,x:u.x,y:u.y,a:u.a,cols,dim,side:u.side};let data=await imageMat([kind,u.side,heading,1].join(':'));
  for(let j=0;j<n;j++){let row=Math.floor(j/cols),col=j%cols,actualCols=Math.min(cols,n-row*cols),dx=(.5-(row+.5)/rows)*dim.d,dy=((col+.5)/actualCols-.5)*dim.w,x=u.x+dx*ca-dy*sa,y=u.y+dx*sa+dy*ca;let figure=MeshBuilder.CreatePlane('regiment '+u.id+' / '+j,{width:data.w,height:data.h},world);figure.material=data.m;figure.billboardMode=Mesh.BILLBOARDMODE_ALL;sprites.push({mesh:figure,x,y,height:H(x,y),data,unit:u.id});}
  // A small true geometric banner is a presentation marker for the actual unit.
  let x=u.x-Math.cos(u.a)*dim.d*.36,y=u.y-Math.sin(u.a)*dim.d*.36,z=H(x,y),pole=MeshBuilder.CreateCylinder('standard pole '+u.id,{height:3.1,diameter:.09,tessellation:6},world);pole.position.set(x,z+1.55,y);pole.material=mat('pole '+u.id,'#594b38');let flag=MeshBuilder.CreatePlane('regiment standard '+u.id,{width:1.55,height:1.05,sideOrientation:Mesh.DOUBLESIDE},world);flag.position.set(x+.78,z+2.55,y);flag.billboardMode=Mesh.BILLBOARDMODE_Y;flag.material=mat('heraldry '+u.id,u.side?'#a14136':'#315d88');
 }
}
function contactShadows(){
 const p=[],i=[];for(const s of sprites){let o=p.length/3,horse=['knight','lightHorse','guard'].includes(counts[s.unit].type),rx=horse?.68:.34,ry=horse?.36:.24;p.push(s.x,H(s.x,s.y)+.035,s.y);for(let k=0;k<8;k++){let a=k*Math.PI/4,x=s.x+Math.cos(a)*rx,y=s.y+Math.sin(a)*ry;p.push(x,H(x,y)+.035,y);i.push(o,o+1+k,o+1+(k+1)%8)}}
 let m=mat('figure contact','#34382a');m.alpha=.26;m.disableLighting=true;const q=mesh('figure ground contact',p,i,null,m);q.receiveShadows=false;
}
function setCamera(name){
 const v=views[name];if(!v)throw Error('Unknown view '+name);active=name;let target=new Vector3(v.x,v.height||0,v.y),offset=v.axis==='wide'?new Vector3(0,900,0):new Vector3(Math.cos(v.angle)*900,Math.sin(v.angle)*900,0);
 camera.upVector=v.axis==='wide'?new Vector3(0,0,-1):Vector3.Up();camera.position=target.add(offset);camera.setTarget(target);camera.mode=Camera.ORTHOGRAPHIC_CAMERA;camera.minZ=.1;camera.maxZ=3500;
 let w=canvas.clientWidth||1440,h=canvas.clientHeight||800,k=v.k;camera.orthoLeft=-w/(2*k);camera.orthoRight=w/(2*k);camera.orthoTop=h/(2*k);camera.orthoBottom=-h/(2*k);camera.getViewMatrix(true);
 let right=camera.getDirection(Axis.X),up=camera.getDirection(Axis.Y);
 for(const s of sprites){const p=new Vector3(s.x,s.height,s.y),d=s.data;s.mesh.position=p.add(right.scale(d.w/2-d.anchor[0])).add(up.scale(d.anchor[1]-d.h/2));}
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===name));draws=[];world.render();
}
function deriveViews(){
 const r=source.evidence.filter(e=>e.label.startsWith('crafted-battlefield'));for(const mode of ['strategic','tactical','close']){const e=r.find(e=>e.label.endsWith('-'+mode)),c=e.camera,cam=e.stats.camera;const w=2*(c.o.x+(cam.u+(c.tactical?F.H:0))*c.k),h=2*(c.o.y+cam.v*c.k);let x=c.tactical?cam.v/Math.sin(Math.PI/3):cam.u,y=c.tactical?-cam.u:cam.v;views[mode]={axis:c.tactical?'tactical':'wide',angle:Math.PI/3,x,y,k:c.k,sourceWidth:w,sourceHeight:h,sourceCamera:c}}
 const fx=F.riverX(t,t.ford),fy=t.ford;views.ford={axis:'tactical',angle:Math.PI/3,x:fx,y:fy,k:5.2,height:H(fx,fy)};
 const own=receipt.units.filter(u=>u.side===0),enemy=receipt.units.filter(u=>u.side===1),closest=own.flatMap(a=>enemy.map(b=>({a,b,d:F.dist(a,b)}))).sort((a,b)=>a.d-b.d)[0];views.preferred={axis:'tactical',angle:Math.PI/4,x:(closest.a.x+closest.b.x+fx)/3,y:(closest.a.y+closest.b.y+fy)/3,k:1.55,height:H(fx,fy)};
}
async function start(){
 const at=performance.now();source=await fetch('./archive/scene.json').then(r=>{if(!r.ok)throw Error('No authenticated source archive (see README)');return r.json()});receipt=source.evidence.find(e=>e.label==='crafted-battlefield-combat-tactical');base=source.rounds.at(-1).before;F=E.forState(base);t=base.terrain;let before=JSON.stringify(t);
 if(receipt.signature!==source.found.signature||receipt.terrainHash!==source.found.terrainHash||receipt.time!==source.found.time)throw Error('Archive receipt mismatch');
 engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true,antialias:true},false);world=new Scene(engine);world.useRightHandedSystem=true;world.clearColor=new Color4(.12,.17,.145,1);world.ambientColor=new Color3(.54,.54,.48);
 camera=new FreeCamera('orthographic review',new Vector3(0,900,0),world);world.activeCamera=camera;
 const hemi=new HemisphericLight('sky fill',new Vector3(.15,1,.25),world);hemi.intensity=.77;hemi.groundColor=rgb('#6f6751');const sun=new DirectionalLight('late morning',new Vector3(.58,-1,-.45),world);sun.position.set(-400,650,650);sun.intensity=1.25;shadow=new ShadowGenerator(2048,sun);shadow.usePercentageCloserFiltering=true;shadow.bias=.001;shadow.normalBias=.05;
 makeGround();ribbons();vegetation();await loadArmy();contactShadows();deriveViews();if(before!==JSON.stringify(t))throw Error('Authoritative terrain mutated');
 if(Object.values(counts).reduce((s,u)=>s+u.n,0)!==sprites.length)throw Error('Representation mismatch');buildMs=performance.now()-at;
 for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setCamera(b.dataset.view);setCamera(params.get('view')||'preferred');engine.runRenderLoop(()=>{const begin=performance.now();world.render();draws.push(performance.now()-begin);if(draws.length>180)draws.shift()});window.addEventListener('resize',()=>{engine.resize();setCamera(active)});
 $('#info').textContent='Round '+receipt.round+' · '+receipt.time+' s · '+sprites.length+' figures · original archived snapshot';
 window.dioramaReceipt=()=>({ready:true,source:{signature:receipt.signature,terrainHash:receipt.terrainHash,time:receipt.time,round:receipt.round,frame:receipt.frame},view:active,camera:views[active],counts:JSON.parse(JSON.stringify(counts)),environment:{...environment},surface:{width:F.W,height:F.H,ford:{x:F.riverX(t,t.ford),y:t.ford,height:H(F.riverX(t,t.ford),t.ford)},min:Math.min(...t.height),max:Math.max(...t.height),terrainUnchanged:before===JSON.stringify(t)},represented:sprites.length,buildMs,draws:[...draws],fps:engine.getFps(),meshes:world.meshes.length,width:engine.getRenderWidth(),height:engine.getRenderHeight(),limitations:'Billboard atlas figures; regiment ranks reconstructed, exact centers/counts/directions from archive; no individual sector pose or motion history'});
}
start().catch(e=>{$('#error').hidden=false;$('#error').textContent=String(e.stack||e);console.error(e)});
