import * as T from './three.js'
import {PI,V,rng} from './materials.js'
import {height} from './terrain.js'

// A child's picture and nine folded boats echo the postcard and the manifest.
// The line attaches to the woodpile, outside the path and above the stock.
const tau=2*PI
const ink=0x34332e,straw=0xbd9a67,clay=0x9d5035,bottle=0x4d8078
const {sin,cos}=Math
function paper(low){
 const c=document.createElement('canvas'),w=low?256:512
 c.width=w*2;c.height=w
 const ctx=c.getContext('2d'),r=rng(260)
 ctx.scale(w/512,w/512)
 ctx.fillStyle='#e4d6b9';ctx.fillRect(0,0,1024,512)
 // Woven borders and small diamonds in faded madder and coal.
 for(const t of [0,1]){
  ctx.save()
  if(t){ctx.translate(0,512);ctx.scale(1,-1)}
  for(const [y,h,col] of [[3,5,'#892e22'],[12,2,'#542e24'],[17,7,'#a14a35'],[73,3,'#542e24'],[82,3,'#962a20']]){
   ctx.fillStyle=col;ctx.fillRect(0,y,512,h)
  }
  for(let i=0;i<8;i++){
   ctx.save();ctx.translate(i*64+32,48);ctx.rotate(PI/4)
   for(const [s,col] of [[28,'#9b342b'],[21,'#e4d6b9'],[14,'#443732'],[7,'#9d3525']]){
    ctx.fillStyle=col;ctx.fillRect(-s/2,-s/2,s,s)
   }
   ctx.restore()
  }
  ctx.restore()
 }
 for(let j=0;j<512;j+=4){
  ctx.fillStyle='rgba(45,28,17,.085)';ctx.fillRect(0,j,512,1);ctx.fillRect(j,0,1,512)
 }
 // Draw in local paper coordinates.
 ctx.save();ctx.translate(512,0)
 ctx.fillStyle='#ede2b9';ctx.fillRect(0,0,512,512)
 for(let u=21;u<512;u+=26){
  ctx.fillStyle='rgba(68,126,130,.21)';ctx.fillRect(u,0,1,512);ctx.fillRect(0,u,512,1)
 }
 function crayon(col,n,points){
  ctx.strokeStyle=col;ctx.lineCap='round';ctx.lineJoin='round'
  for(let i=0;i<7;i++){
   ctx.lineWidth=n*(.19+r()*.54);ctx.globalAlpha=.39;ctx.beginPath()
   for(let j=0;j<points.length;j+=2)ctx.lineTo(points[j]+(r()-.5)*n,points[j+1]+(r()-.5)*n)
   ctx.stroke()
  }
  ctx.globalAlpha=1
 }
 for(let i=0;i<7;i++)crayon('#40738f',8,[21,352+i*22,181,344+i*22,275,365+i*22,471,340+i*22])
 for(const [x,y] of [[95,310],[394,290],[439,317]]){
  crayon('#674734',10,[x,y,x+1,y-152])
  for(let j=0;j<6;j++)crayon('#516735',12,[x-18-j*4,y-125+j*21,x,y-168+j*21,x+15+j*4,y-121+j*21])
 }
 crayon('#455c33',12,[38,308,131,320,302,300,477,321])
 crayon('#68432c',13,[163,304,160,164,331,175,336,309,166,311])
 crayon('#af4027',19,[139,174,244,59,357,182,142,179])
 crayon('#ab4426',10,[273,304,273,232,307,233,310,304])
 ctx.fillStyle='#201e1b';ctx.fillRect(191,214,49,63)
 crayon('#302824',5,[191,215,240,215,240,278,191,278,193,214])
 crayon('#a75035',11,[249,396,306,438,382,429,410,388,256,395])
 crayon('#564a36',8,[334,399,330,327,389,383,334,384])
 for(let i=0;i<16;i++){
  const a=tau*i/16
  crayon('#dfa436',9,[84+cos(a)*19,79+sin(a)*19,84+cos(a)*51,79+sin(a)*51])
 }
 ctx.restore()
 for(let i=0;i<16500;i++){
  ctx.fillStyle=r()<.5?'rgba(62,45,21,.12)':'rgba(248,238,210,.22)'
  ctx.fillRect(r()*1024,r()*512,1+r()*2,1+r()*2)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

// Pins follow the sagged line. Dynamic vertices are shared by the sun and
// colour passes. The lower hem lags behind the gust passing through the trees.
function canvasLine(k,low,map,a,b,sag,pieces){
 const n=low?10:18,m=low?8:12,span=a.distanceTo(b),dx=(b.x-a.x)/span,dz=(b.z-a.z)/span
 function point(t){
  const q=a.clone().lerp(b,t);q.y-=4*sag*t*(1-t)
  return q
 }
 for(let j=0;j<24;j++)k.rod(point(j/24),point((j+1)/24),.006,'plain',0xb69e72,.006,5)
 const geo=new T.BufferGeometry(),idx=[],uv=[],nodes=[],colors=[]
 for(const [t,w,h,picture,tint] of pieces){
  const base=nodes.length,color=new T.Color(tint)
  const half=w/(2*span)
  for(const side of [-1,1]){
   const p=point(t+side*half*.89)
   k.box(p.x,p.y+.008,p.z,.031,.099,.029,'wood',0xe7c28b,0,.05,.16*side)
   k.box(p.x,p.y+.01,p.z,.033,.011,.033,'plain',0x7f705d)
  }
  for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
   const u=j/n,v=i/m,at=point(t+(u*2-1)*half)
   const fold=sin(23*u+t*7)+.45*sin(33*u+t*3)
   nodes.push({at,h:h*v,u,v,picture,fold})
   uv.push((picture?.5:0)+.003+(picture?1-u:u)*.494,.994-v*.988)
   const s=(1-.092*fold)*(picture?1:.94)
   colors.push(s*color.r,s*color.g,s*color.b)
   if(i<m&&j<n){
    const q=base+i*(n+1)+j
    idx.push(q,q+n+1,q+1,q+1,q+n+1,q+n+2)
   }
  }
 }
 const pos=new T.BufferAttribute(new Float32Array(nodes.length*3),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx)
 const cloth=new T.Mesh(geo,new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.93,vertexColors:true}))
 cloth.receiveShadow=true;cloth.castShadow=!low;k.root.add(cloth)
 const bulb={value:0}
 cloth.material.onBeforeCompile=shader=>{
  shader.uniforms.paperLight=bulb
  shader.fragmentShader='uniform float paperLight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   vec2 lampPos=(vMapUv-vec2(.7109,.5193))*vec2(47.,18.);
   float edge=max(abs(lampPos.x),abs(lampPos.y));
   float glow=1.-smoothstep(.78,1.07,edge);
   glow+=.38*exp(-.41*dot(lampPos,lampPos));
   totalEmissiveRadiance+=vec3(2.3,1.02,.14)*glow*paperLight;
  `)
 }
 function animate(time,rain){
  for(let i=0;i<nodes.length;i++){
   const {at,h,u,v,picture,fold}=nodes[i]
   const wave=.33*at.x+.195*at.z-time*1.58+v*.95
   const wind=sin(wave)+.43*sin(wave*.53+at.y*.25)
   const swing=(.195+.173*rain)*(.18+wind)
   const bend=swing+.046*sin(14*u+wave*2.13+v*2)
   const off=h*sin(bend)+fold*(picture?.008:.024)*(.47+v*.64)
   const drag=(.54-swing)*v*v*.034*sin(wave*2.8+u*7)
   pos.setXYZ(i,at.x-dz*off+dx*drag,at.y-h*cos(bend)-.021*(1-v)*sin(u*PI),at.z+dx*off+dz*drag)
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
 }
 animate(0,0)
 geo.computeBoundingSphere();geo.boundingSphere.radius+=.62
 function tick(time,p,rain,s){
  const d=(a.x-p.x)**2+(a.z-p.z)**2
  cloth.visible=d<(low?24:46)**2
  if(cloth.visible){
   bulb.value=s?.power?1+.045*cos(time*5):0
   animate(time,rain||0)
  }
  return cloth.visible
 }
 return {point,tick}
}

// One dynamic mesh for nine folded hulls, keels, cotton threads and knots.
function boats(k,low,line){
 const parts=[],colors=[]
 function face(a,b,c,col,factor=1){
  const tint=new T.Color(col).multiplyScalar(factor)
  for(const p of [a,b,c]){
   parts.push(p)
   colors.push(tint.r,tint.g,tint.b)
  }
 }
 const anchors=[.053,.13,.205,.284,.684,.756,.82,.889,.96]
 const heights=[.284,.55,.368,.716,.396,.694,.222,.545,.337]
 const fleet=anchors.map((t,i)=>{
  const at=line.point(t),start=parts.length
  const col=[0xebe1c8,0xbd5b42,0xf4e9d3,0x879fa5,0xc76549,0xecdbab,0xe1ceb1,0xa2aca6,0xe9ddcb][i]
  const bow=[.53,.081,0],stern=[-.53,.081,0],top=[0,.352,0]
  for(const s of [-1,1]){
   const rim=[0,.027,.197*s],keel=[0,-.203,.062*s],l=[-.295,-.164,.073*s],r=[.295,-.164,.073*s]
   face(bow,r,rim,col,1);face(rim,r,keel,col,.94)
   face(stern,rim,l,col,.76);face(l,rim,keel,col,.83)
   face([-.335,-.079,0],top,[0,-.021,s*.116],col,.92)
   face([.335,-.079,0],[0,-.021,s*.116],top,col,1.14)
   face(l,r,[0,-.22,0],col,.51)
  }
  const size=.192+.03*sin(1.2*i),length=heights[i]
  const bottom=length/size
  for(const s of [-1,1]){
   const l=[-.013,bottom,.007*s],r=[.013,bottom,-.007*s]
   face(l,r,[.011,.33,0],0xb8a37c);face(l,[.011,.33,0],[-.011,.33,0],0xb8a37c)
  }
  k.rod(at.clone().add(V(-.018,0,0)),at.clone().add(V(.018,0,0)),.014,'plain',straw,.014,6)
  return {at,start,end:parts.length,size,length}
 })
 const pos=new T.BufferAttribute(new Float32Array(parts.length*3),3).setUsage(T.DynamicDrawUsage)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88}))
 mesh.castShadow=!low;mesh.receiveShadow=true;k.root.add(mesh)
 function animate(time,rain){
  for(let i=0;i<fleet.length;i++){
   const {at,start,end,size,length}=fleet[i]
   const phase=.33*at.x+.195*at.z-time*1.58+length*.91
   const gust=sin(phase)+.43*sin(phase*.53+at.y*.25)
   const swing=(.13+.14*rain)*(gust+.27)+.071*sin(time*3.7+i)
   const tilt=.13*sin(i+time*2.4)
   const turn=.52*sin(time*1.18+i*4)+.42*cos(i*1.7+time*.43)
   const ca=cos(swing),sa=sin(swing),ct=cos(turn),st=sin(turn)
   const cl=cos(tilt),sl=sin(tilt)
   for(let j=start;j<end;j++){
    const [u,v,w]=parts[j],x=(u*ct+w*st)*size,y=v*size-length,z=(w*ct-u*st)*size
    pos.setXYZ(j,at.x+x*cl-y*sl,at.y+(x*sl+y*cl)*ca-z*sa,at.z+(x*sl+y*cl)*sa+z*ca)
   }
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
 }
 animate(0,0);geo.computeBoundingSphere();geo.boundingSphere.radius+=.82
 return (time,p,rain,s)=>{
  mesh.visible=line.tick(time,p,rain,s)
  if(mesh.visible)animate(time,rain||0)
 }
}
function cord(k,low){
 const map=paper(low)
 function pin(x,z,h){
  const y=height(x,z)
  k.rod(V(x,y-.07,z),V(x,y+h,z),.038,'iron',0x595b57)
  return V(x,y+h-.046,z)
 }
 const pump=canvasLine(k,low,map,pin(-21.16,-45.71,2.16),pin(-21.13,-37.68,2.16),.161,[
  [.39,.77,.87,false,0xadd5d0],[.57,1.05,1.12,false,0xe5e8de],[.69,.47,.69,false,0xbeb896]
 ])
 function peg(x){
  const top=pin(x,11.275,2.47),tip=V(x,top.y,10.943)
  k.rod(top,tip,.024,'brass',ink,.021,7)
  k.rod(V(x,top.y-.242,top.z),V(x,top.y,10.977),.015,'brass',ink,.015,6)
  return tip
 }
 const home=canvasLine(k,low,map,peg(7.244),peg(10.137),.102,[[.487,.632,.61,true,0xfffdf5]])
 const flutter=boats(k,low,home)
 return (time,p,rain,s)=>{flutter(time,p,rain,s);pump.tick(time,p,rain,s)}
}

// Small still lifes use the worktop datum and leave the pickup areas clear.
// Everything rigid goes into existing material batches, including the handles.
function work(k,low,tables){
 const r=rng(4326)
 const rod=(a,b,r,col,rt=r,n=10)=>k.rod(a,b,r,'plain',col,rt,n)
 const up=(x,y,z,h,rad,col,rt=rad,n=12)=>rod(V(x,y,z),V(x,y+h,z),rad,col,rt,n)
 const mug=(x,y,z,color,hand)=>{
  up(x,y,z,.099,.052,color,.061,16)
  up(x,y+.098,z,.008,.065,ink,.065,16)
  up(x,y+.106,z,.001,.054,0x302118,.054,16)
  up(x,y+.014,z,.004,.054,0x47717f,.055,16)
  const loop=i=>V(x+hand*(.055+.041*sin(i*PI/7)),y+.055+.037*cos(i*PI/7),z)
  for(let i=0;i<7;i++)rod(loop(i),loop(i+1),.006,color,.006,6)
 }
 const jar=(x,y,z,h,color)=>{
  up(x,y,z,h*.78,.078,color,.081)
  up(x,y+.78*h,z,.105*h,.081,color,.059)
  up(x,y+.885*h,z,.06*h,.059,0x848e70)
  up(x,y+.945*h,z,.055*h,.067,0x997242)
  up(x,y+.27*h,z,.33*h,.083,0xd6bb89)
 }
 const cap=(x,y,z,c)=>{
  up(x,y,z,.021,.021,c,.044,9)
  up(x,y+.021,z,.031,.044,c,.052,9)
  up(x,y+.052,z,.022,.052,c,.042,9)
  up(x,y+.074,z,.012,.042,c,.023,9)
  if(!low)rod(V(x,y+.082,z),V(x+.014,y+.11,z),.003,ink,.002,4)
 }
 const crate=(x,y,z,side)=>{
  k.box(x,y+.015,z,.49,.03,.344,'wood',straw)
  for(const sign of [-1,1]){
   for(const edge of [-1,1]){
    k.box(x+.218*sign,y+.093,z+.148*edge,.041,.18,.041,'wood',0xaa8456)
   }
   for(let j=0;j<2;j++){
    k.box(x,y+.052+j*.077,z+.17*sign,.494,.064,.015,'wood',j?0xdac495:0xba996c)
    k.box(x+.24*sign,y+.052+j*.077,z,.016,.064,.354,'wood',j?0xd6b884:0xb79768)
   }
  }
  if(side){
   k.box(x,y+.073,z,.414,.097,.292,'plain',0x66371f)
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    cap(x+i*.121+r()*.026-.013,y+.101+r()*.036,z+j*.087,[0xb7441d,0x9b9b37,0x922d1d,0xc47216][Math.floor(r()*4)])
   }
   cap(x-.16,y+.17,z+.021,0xb54920);cap(x-.044,y+.181,z-.016,0xba7928)
  }
 }
 const home=tables[0].y
 // Watercolours and two mugs beside the axe.
 mug(8.168,home,8.938,0xece2c4,1)
 mug(8.506,home,8.97,0x8c3931,-1)
 k.box(8.318,home+.007,8.575,.48,.011,.319,'plain',0x754f37,.076)
 k.box(8.318,home+.016,8.575,.462,.011,.308,'plain',0xe3d3aa,.076)
 k.box(8.318,home+.022,8.575,.012,.002,.311,'plain',0x9d8a71,.076)
 for(let j=0;j<5;j++){
  const h=home+.024
  const a=V(8.142,h,8.537+j*.018),b=V(8.26,h,8.527+j*.018)
  rod(a,b,.003,0x60818a,.002,4)
 }
 rod(V(8.178,home+.027,8.583),V(8.23,home+.027,8.577),.008,0xae462a,.003,4)
 // Outline of the dark window in the open exercise book.
 const h=home+.024
 const crayon=(x,z,w,d,t,c)=>k.box(x,h+(c===0xbc8151?0:.002),z,w,.002,d,'plain',c,t)
 crayon(8.427,8.596,.09,.057,.093,0xbc8151)
 crayon(8.408,8.609,.019,.022,.078,0x2e3434)
 crayon(8.442,8.585,.021,.03,.078,0xdcbd86)
 for(const sign of [-1,1])crayon(8.432+.026*sign,8.64-.002*sign,.075,.01,.073+.63*sign,0xa53e28)
 crayon(8.431,8.537,.152,.005,-.067,0x6b7939)
 crayon(8.419,8.507,.132,.007,.033,0x5982af)
 const paints=[0xb75239,0xe2b146,0x396d60,0x567ba1,0x61433a]
 k.box(7.728,home+.013,8.429,.25,.025,.069,'plain',0xcfbe9a,.024)
 for(let j=0;j<5;j++){
  const x=7.636+j*.046
  up(x,home+.025,8.429,.004,.019,paints[j])
 }
 for(let i=0;i<(low?3:6);i++){
  const tip=V(8.519+(r()-.5)*.144,home+.184+r()*.164,8.966+(r()-.5)*.18)
  const root=V(8.505,home+.091,8.971)
  const end=tip.clone().lerp(root,-.13)
  rod(root,tip,.005,paints[i%5],.007,6)
  rod(tip,end,.007,straw,.002,6)
 }
 // Garden harvest. Labels catch the sidelight, pick-ups remain separate.
 const garden=tables[2].y
 crate(12.136,garden,40.707,true)
 cap(12.46,garden,40.491,0xc67224)
 cap(12.378,garden,40.412,0xab4031)
 jar(13.149,garden,40.941,.232,0x813620)
 jar(13.058,garden,40.79,.173,0x5b6b39)
 jar(13.209,garden,40.652,.29,0x8c421d)
 const mill=tables[1].y
 // The radio repair in progress. Solder coil, needles, an unfinished spool.
 const wire=(x,y,z,amount)=>{
  up(x,y,z,.013,.092,ink)
  up(x,y+.013,z,amount,.061,0xc67a42)
  for(let i=0;i<6;i++)up(x,y+.012+amount*i/6,z,.007,.064,0xa7592e)
  up(x,y+.013+amount,z,.013,.092,ink)
  up(x,y+.026+amount,z,.002,.025,0x191812)
 }
 wire(-10.132,mill,16.597,.108)
 wire(-10.327,mill,16.48,.09)
 const coil=t=>V(-10.15+.186*cos(t),mill+.007,16.19+.116*sin(t))
 for(let i=0;i<19;i++)rod(coil(i*.32),coil((i+1)*.32),.006,0x252523,.006,5)
 rod(coil(6),V(-9.809,mill+.012,16.488),.006,0x252523,.006,5)
 rod(V(-10.1,mill+.032,16.1),V(-10.077,mill+.006,16.3),.006,0xae4228,.006,5)
 const shed=tables[5].y
 crate(-11.741,shed,93.646,false)
 for(let i=0;i<3;i++)wire(-11.895+i*.147,shed+.027,93.654,.102+i*.017)
 mug(-10.455,shed,93.886,0xabb9af,1)
 const well=tables[4].y
 jar(-15.056,well,-40.036,.216,0x773a35)
 jar(-14.909,well,-39.904,.252,0x683221)
 mug(-13.965,well,-40.223,0xe5ddbc,-1)
 const pine=tables[3].y
 crate(11.979,pine,-43.072,true)
 mug(10.875,pine,-43.185,0xb04934,-1)
}

// Field flowers, curved ray florets, bent seed heads and serrated leaves.
// Static triangles share one two-sided draw per material and one shadow draw.
function flowers(k,low){
 const r=rng(2295),v=[],rgb=[],flex=[]
 let base=0
 function tri(a,b,c,col,shade=1){
  const color=new T.Color(col).multiplyScalar(shade)
  for(const p of [a,b,c]){
   v.push(p.x,p.y,p.z)
   flex.push(Math.max(0,p.y-base)**2)
   rgb.push(color.r,color.g,color.b)
  }
 }
 function bloom(x,z,y,h,azimuth,rad,col,tilt){
  base=y
  const foot=V(x,y,z),elbow=V(x-.052*cos(azimuth),y+h*.84,z-.052*sin(azimuth))
  const face=V(cos(azimuth)*cos(tilt),sin(tilt),sin(azimuth)*cos(tilt))
  const side=V(-sin(azimuth),0,cos(azimuth))
  const vertical=side.clone().cross(face)
  const leaf=0x738439,head=elbow.clone().addScaledVector(face,rad*.61)
  head.y=y+h
  function cylinder(a,b,ra,rb,color,n){
   const axis=b.clone().sub(a).normalize()
   const tangent=side.clone().cross(axis).normalize()
   function rim(i,p,size){
    const angle=tau*i/n
    return p.clone().addScaledVector(side,size*cos(angle)).addScaledVector(tangent,size*sin(angle))
   }
   for(let j=0;j<n;j++){
    const p=rim(j,a,ra),q=rim(j+1,a,ra),u=rim(j,b,rb),v=rim(j+1,b,rb)
    tri(p,q,u,color);tri(q,u,v,color)
    tri(u,b,v,color,.92)
   }
  }
  cylinder(foot,elbow,rad*.072,rad*.05,0x667537,5)
  cylinder(elbow,head,rad*.05,rad*.068,leaf,5)
  const count=rad>.08?7:3
  for(let j=0;j<count;j++){
   const a=j*2.4+x,u=cos(a),w=sin(a),l=(.86+r()*.86)*rad
   const stem=foot.clone().lerp(elbow,.19+.67*j/count)
   const edge=(t,p,bend)=>V(stem.x+l*(t*u-w*p),stem.y+l*bend,stem.z+l*(t*w+u*p))
   const origin=edge(.32,0,.31),ridge=edge(.87,0,.384),end=edge(1.63,0,-.16)
   const tone=.65+.27*r()
   for(const s of [-1,1]){
    const back=edge(.68,s*.392,.205),tip=edge(1.02,s*.24,.13)
    tri(stem,origin,edge(.305,.057*s,.29),leaf)
    tri(origin,back,ridge,leaf,tone)
    tri(ridge,back,tip,leaf,tone*.91)
    tri(ridge,tip,end,leaf,tone*.75)
   }
  }
  const off=(a,t,p,z)=>head.clone()
   .addScaledVector(side,rad*(cos(a)*t-sin(a)*p))
   .addScaledVector(vertical,rad*(sin(a)*t+cos(a)*p))
   .addScaledVector(face,rad*z)
  const rays=rad>.08?(low?14:23):8
  for(let i=0;i<rays;i++){
   const a=tau*(i+r()*.27)/rays,l=.732+.346*r(),bend=.57*r()-.315,w=rad>.08?.115+r()*.046:.257
   const start=off(a,.288,0,0),ridge=off(a,.643,0,.068)
   const end=off(a,l,.042,bend),s=.74+.37*r()
   end.y-=rad*(.053+.134*r())
   for(const sign of [-1,1]){
    const tip=off(a,.671,w*sign,-.026)
    tri(start,tip,ridge,col,s*.73)
    tri(ridge,tip,end,col,s)
   }
  }
  const seed=rad>.08?0x4d2a16:0xc38420
  cylinder(head.clone().addScaledVector(face,-rad*.165),head,rad*.312,rad*.493,0x627939,rad>.08?14:6)
  cylinder(head,head.clone().addScaledVector(face,.101*rad),rad*.453,rad*.378,seed,rad>.08?14:6)
  if(!low&&rad>.08)for(let j=0;j<44;j++){
   const a=j*2.4,d=.364*Math.sqrt(j/44)
   tri(off(a,d-.039,0,.104),off(a,d+.04,-.039,.104),off(a,d+.014,.036,.147),j>34?0xb07428:0x251910)
  }
 }
 for(const [x,z,h,orient] of [
  [10.05,38.081,1.47,2.49],[10.583,38.08,1.68,2.95],[11.024,38.032,1.25,2.91],
  [14.385,40.47,1.514,-2.82],[14.436,41.42,1.74,-2.56],[14.374,41.91,1.24,2.71],
  [13.053,35.941,1.36,1.74],[13.827,35.829,1.75,2.09],
  [-19.073,-40.708,1.38,-.21],[-19.064,-41.421,1.614,-.71],
  [9.652,7.418,1.09,2.92],[10.897,-44.042,.914,1.88]
 ])bloom(x,z,height(x,z)+.268,h,orient,.153+r()*.057,0xf2aa16,r()*.55-.215)
 for(const [x,z] of [[9.65,7.46],[13.74,42.18],[13.21,42.26],[10.91,-44.09],[11.72,-44.05],[-12.33,15.92],[-19.06,-40.87],[13.62,35.94],[14.39,41.14],[10.32,38.04]]){
  for(let j=0;j<(low?4:9);j++){
   const a=tau*r(),cx=x+.18*cos(a),cz=z+.18*sin(a)
   bloom(cx,cz,height(x,z)+.261,.257+r()*.443,a,.031+r()*.029,j%3?0xc83621:0xf8e8c7,.25+r())
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals()
 geo.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 const wind={value:new T.Vector2()}
 const sway=shader=>{
  shader.uniforms.gardenWind=wind
  shader.vertexShader='attribute float flex; uniform vec2 gardenWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float phase=dot(position.xz,vec2(.33,.195))-gardenWind.x*1.58;
    float wiggle=sin(phase)+.43*sin(phase*.53+position.y*.25);
    transformed+=vec3(.84,-.074,.53)*wiggle*(.034+.039*gardenWind.y)*flex;
  `)
 }
 mesh.material.onBeforeCompile=sway
 if(!low){
  mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  mesh.customDepthMaterial.onBeforeCompile=sway
 }
 mesh.castShadow=!low;mesh.receiveShadow=true;k.root.add(mesh)
 return (time,rain)=>wind.value.set(time,rain||0)
}
function dress(k,low,tables){
 work(k,low,tables)
 return flowers(k,low)
}

export function yardDetail(k,low,tables){
 const sway=dress(k,low,tables),line=cord(k,low)
 return (time,p,rain,s)=>{sway(time,rain);line(time,p,rain,s)}
}
