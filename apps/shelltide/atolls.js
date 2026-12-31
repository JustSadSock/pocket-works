import * as T from './three.js'

const {sin,cos,abs,hypot,min,max,PI}=Math,tau=2*PI
const cream=0xffffe7,brass=0xec9f29,iron=0x184662,red=0xe03b25,blue=0x0659a9
const both=[-1,1],tone=i=>[red,blue][i]||0xe79013
function dice(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}

// A field of broken pottery joined with slip. Bisect the space between each
// pair of slivers so their edges meet; the branches are painted after repair.
function shards(g,rand){
  const sites=[]
  for(let i=0;i<235;i++){
    const a=i*2.39996+rand()*.052,r=Math.sqrt(i+.4)*30+rand()*19
    sites.push([r*sin(a),r*cos(a)])
  }
  g.fillStyle='#ba8859';g.fillRect(-384,-384,768,768)
  for(const [x,y] of sites){
    let cell=[[-76,-76],[76,-76],[76,76],[-76,76]]
    for(const [u,v] of sites){
      const dx=u-x,dy=v-y,h=.5*(dx*dx+dy*dy)
      if(!h||h>9000)continue
      const cut=[]
      let [a,b]=cell.at(-1),d=dx*a+dy*b-h
      for(const [p,q] of cell){
        const k=dx*p+dy*q-h
        if((d<0)!==(k<0))cut.push([a+(p-a)*d/(d-k),b+(q-b)*d/(d-k)])
        if(k<0)cut.push([p,q])
        a=p;b=q;d=k
      }
      cell=cut
    }
    g.beginPath()
    for(const [a,b] of cell)g.lineTo(x+a*.986,y+b*.986)
    g.closePath()
    g.fillStyle=['#ffe9ca','#fff5da','#ffeecd','#fff4e3','#ffeed8'][Math.floor(rand()*5)]
    g.fill()
    g.strokeStyle='#bc865caa';g.lineWidth=1.23;g.stroke()
    g.strokeStyle='#fffdf16b';g.lineWidth=3.8;g.stroke()
    if(rand()<.24){
      const [a,b]=cell[0]
      g.beginPath();g.moveTo(x+a,y+b)
      g.lineTo(x+a*.31,y+b*.46);g.lineTo(x+a*.38,y+b*.26);g.lineTo(x-b*.23,y-a*.17)
      g.strokeStyle='#905c334d';g.lineWidth=.91;g.stroke()
    }
  }
}

// Cobalt washes, salt blooms and worn timber share a single atlas.
let atlas
function underglaze(){
  if(atlas)return atlas
  const canvas=document.createElement('canvas')
  const unit=192,rand=dice(6173)
  canvas.width=canvas.height=unit*6
  const g=canvas.getContext('2d')
  g.lineCap=g.lineJoin='round'
  function line(c,s,...pts){
    g.strokeStyle=c;g.lineWidth=s;g.beginPath()
    for(const p of pts)g.lineTo(...p)
    g.stroke()
  }
  function oval(c,x,y,r,h,a=0){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,r,h,a,0,tau);g.fill()
  }
  function leaf(x,y,a,s,ink){
    g.save();g.translate(x,y);g.rotate(a);g.scale(s,s)
    g.fillStyle=ink
    g.beginPath();g.moveTo(0,0)
    g.bezierCurveTo(10,-14,26,-11,39,-3)
    g.bezierCurveTo(28,-1,17,13,0,0);g.fill()
    line('#b9ecff65',1.5,[3,-.3],[14,-3],[27,-4])
    g.restore()
  }
  function flower(x,y,s,ink){
    g.save();g.translate(x,y);g.scale(s,s)
    for(let k=0;k<6;k++){
      g.rotate(PI/3);leaf(4,0,.138,.82+rand()*.23,ink)
    }
    oval('#fbb853',0,0,8,8);oval('#8f5023',1,-1,4,4)
    g.restore()
  }
  function swatch(id,draw){
    const n=id?unit:4*unit
    g.save();g.translate(id%6*unit+n*.5,Math.floor(id/6)*unit+n*.5)
    g.beginPath();g.rect(-n*.5,-n*.5,n,n);g.clip()
    g.fillStyle='#fffaf4';g.fillRect(-n*.5,-n*.5,n,n)
    draw()
    for(let i=0;i<(id?1030:18300);i++){
      const p=rand()
      g.fillStyle=i%4?'#80501720':'#ffffdd75'
      g.fillRect((rand()-.5)*n,(rand()-.5)*n,.48+1.5*p,.61+p)
    }
    g.restore()
  }
  swatch(0,()=>{
    shards(g,rand)
    for(let j=0;j<5;j++){
      g.save();g.rotate(j*tau/5)
      const ink=j%2?'#124e98d6':'#17357cca'
      g.strokeStyle=ink;g.lineWidth=5.3
      g.beginPath();g.moveTo(122,-292)
      g.bezierCurveTo(24,-352,-51,-297,-116,-290)
      g.bezierCurveTo(-173,-284,-158,-252,-125,-253);g.stroke()
      for(let i=-2;i<=2;i++){
        if(i===0)continue
        const x=i*47,y=-311-10*sin(x*.013)
        leaf(x,y,-2.34,.94,ink)
        leaf(x-6,y+5,2.18,1.11,ink)
        oval(ink,x-22,y+42,3.6,3.2)
      }
      flower(2,-313,1.12,ink)
      flower(-119,-251,.476,ink)
      g.restore()
    }
    const wash=g.createRadialGradient(0,0,239,0,0,379)
    wash.addColorStop(0,'#fff8e100');wash.addColorStop(.72,'#cf8b320d');wash.addColorStop(1,'#ae471755')
    g.fillStyle=wash;g.fillRect(-384,-384,768,768)
  })
  swatch(4,()=>{})
  swatch(5,()=>{
    for(let i=0;i<77;i++){
      const x=rand()*260-160,y=rand()*199-98
      line(i%4?'#61331128':'#ffeecab6',.6+rand()*4,[x,y],[x+21,y+rand()*6],[x+53,y-6],[x+98,y-2])
    }
  })
  swatch(10,()=>{
    for(let k=0;k<6;k++){
      const x=rand()*130-65,y=rand()*140-70
      oval('#90431849',x,y,21,7);oval('#742c1e6a',x+3,y,11,4)
    }
    for(let i=0;i<109;i++){
      const x=rand()*260-192,y=rand()*192-96
      line(i%3?'#60281735':'#fffbdbbd',.47+rand()*1.8,[x,y],[x+42,y-4],[x+78,y+1],[x+133,y+rand()*6-3],[x+192,y+3])
    }
  })
  swatch(11,()=>{
    for(const d of both){
      line('#1c4d8c',7,[-96,d*73],[0,d*69],[96,d*73])
      line('#cf8732',3,[-96,d*58],[96,d*58])
      leaf(d*44,0,d>0?.089:PI+.089,1.2,'#2469a2')
    }
    flower(0,0,1.23,'#193d85')
  })
  swatch(16,()=>{
    for(let j=0;j<6;j++){
      g.rotate(PI/3)
      line('#4ba4c7',6,[0,0],[0,58]);line('#62b8d7',5,[-15,46],[0,29],[15,46])
      oval('#ffffff',0,57,2.3,2.3)
    }
    for(let i=0;i<77;i++){
      const x=rand()*260-140,y=rand()*260-123
      line(i%4?'#499bdb1c':'#ffffffdc',3*rand(),[x,y],[x+39,y-56],[x+49,y-61])
    }
  })
  swatch(17,()=>{
    for(let i=0;i<84;i++)oval(i%5?'#6f351926':'#fcffd2',rand()*192-96,rand()*192-96,2,1.35)
    for(let j=-4;j<5;j++){
      const x=37*sin(j*.83+2.23)+22,y=j*23
      for(const s of both)for(let i=0;i<4;i++){
        oval('#ad682665',x+s*(4+i*1.93),y+i*3-4,1.62,2.24,s*.67)
      }
    }
    for(let j=0;j<17;j++){
      const x=rand()*192-96,y=rand()*192-96
      line('#fff5cb74',1.42,[x,y],[x+9,y+1.7],[x+19,y+.35],[x+32,y+1])
    }
  })
  swatch(31,()=>{
    g.fillStyle='#784028';g.fillRect(-96,-96,192,192)
    for(let j=-1;j<=4;j++){
      for(let i=-1;i<4;i++){
        const x=i*64-96+(j%2)*31,y=j*47-96
        g.fillStyle=['#e6c195','#fce7be','#e3c19c','#fae0b8'][Math.floor(rand()*4)]
        g.fillRect(x+1,y+1,62,46)
        line('#fff1c7',3,[x+2,y+36],[x+2,y+4],[x+53,y+4])
        line('#8656395e',3,[x+60,y+3],[x+60,y+44],[x+7,y+44])
      }
    }
  })
  swatch(32,()=>{
    g.fillStyle='#194367';g.fillRect(-96,-96,192,192)
    oval('#ffdfa8',0,0,83,86)
    oval('#328fb1',0,0,74,75)
    oval('#102d4f',3,7,57,57)
    for(let j=0;j<5;j++){g.rotate(PI*.4);leaf(9,0,-.19,1.323,'#ffefbb')}
    oval('#ffc747',0,0,11,11)
  })
  for(const id of [22,23,24,25,26,27,28,30])swatch(id,()=>{
    const ink='#153f75',gold='#ffcf66',paper='#fff0c8'
    if(id===22||id===23){
      g.fillStyle=id===22?'#da331f':'#0758ba';g.fillRect(-96,-96,192,192)
      g.font='bold 134px Georgia, serif';g.fillStyle=paper;g.textAlign='center'
      g.fillText(id===22?'Л':'Т',0,46)
    }
    if(id===24){
      g.fillStyle=paper;g.fillRect(-96,-96,192,192)
      g.strokeStyle=ink;g.lineWidth=9;g.strokeRect(-83,-77,166,154)
      line(ink,7,[-80,73],[0,-4],[80,73])
      line(ink,9,[-80,-70],[0,18],[80,-70])
      oval('#b92a27',0,11,19,21);flower(0,11,.36,gold)
    }
    if(id===25){
      for(let j=-4;j<=4;j++)line('#7c331b',17,[j*47-57,96],[j*47+57,-96])
    }
    if(id===26||id===27){
      for(const j of both)line(id===26?'#c33325':ink,26,[-59,24+j*38],[0,-25+j*38],[59,24+j*38])
    }
    if(id===28){
      line(ink,13,[0,-63],[0,69]);line(ink,13,[-43,-27],[43,-27])
      line(ink,12,[-69,18],[-48,48],[0,72],[48,48],[69,18])
      for(const j of both)line(ink,9,[45*j,24],[70*j,16],[73*j,46])
      oval(ink,0,-61,22,22);oval(gold,0,-61,10,10)
    }
    if(id===30){
      g.fillStyle='#16795c';g.fillRect(-96,-96,192,192)
      line(paper,21,[-61,2],[-21,47],[61,-48])
    }
  })
  atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
  return atlas
}

// Each island is one indexed mesh, including the coatings, painted fittings
// and shore vegetation. Objects moving independently have their own batches.
const plank=new T.BoxGeometry(),bead=new T.SphereGeometry(1,8,6)
const cabochon=new T.SphereGeometry(1,16,11),cone=new T.CylinderGeometry(.4,1,1,7)
const bar=new T.CylinderGeometry(1,1,1,8),disc=new T.CylinderGeometry(1,1,1,32)
const loop=new T.TorusGeometry(1,.097,6,22),panel=new T.PlaneGeometry()
const shapes={plank,bead,cabochon,cone,bar,disc,loop,panel,chip:new T.IcosahedronGeometry(1,0)}
const star=new T.Shape()
for(let i=0;i<10;i++){
  const a=i*PI/5,r=i%2?.233:.474
  star.lineTo(sin(a)*r,cos(a)*r)
}
shapes.star=new T.ExtrudeGeometry(star,{depth:.115,bevelThickness:.054,bevelSize:.045,bevelSegments:3})
class Kiln {
  constructor(material,seed){
    this.material=material;this.rand=dice(seed+17)
    this.xyz=[];this.uv=[];this.rgb=[];this.index=[]
    this.col=new T.Color();this.mat=new T.Matrix4();this.e=new T.Euler();this.v=new T.Vector3()
  }
  vert(x,y,z,c,s,id,u,v){
    this.xyz.push(x,y,z)
    const col=this.col.set(c)
    this.rgb.push(col.r*s,col.g*s,col.b*s)
    const n=id?.943:3.947
    this.uv.push((id%6+.027+u*n)/6,1-(Math.floor(id/6)+.027+(1-v)*n)/6)
  }
  // Winding along u then v, edge seams share vertices inside each strip.
  surface(cols,rows,id,f){
    const k=this.xyz.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,[x,y,z,c,s=1,a=u,b=v]=f(u,v,i,j)
      this.vert(x,y,z,c,s,id,a,b)
      if(i===cols||j===rows)continue
      const l=k+j*(cols+1)+i
      this.index.push(l,l+1,l+cols+1,l+1,l+cols+2,l+cols+1)
    }
  }
  put(shape,c,x,y,z,w,h=w,d=w,id=4,rx=0,ry=0,rz=0){
    const geo=shapes[shape]||shape
    const {position:p,uv:t}=geo.attributes,k=this.xyz.length/3
    const mat=this.mat.makeRotationFromEuler(this.e.set(rx,ry,rz,'YXZ')).scale(this.v.set(w,h,d)).setPosition(x,y,z)
    for(let i=0;i<p.count;i++){
      const v=this.v.fromBufferAttribute(p,i).applyMatrix4(mat)
      this.vert(v.x,v.y,v.z,c,.964+.073*p.getY(i),id,t.getX(i),t.getY(i))
    }
    if(geo.index)for(let i=0;i<geo.index.count;i++)this.index.push(k+geo.index.getX(i))
    else for(let i=0;i<p.count;i++)this.index.push(k+i)
  }
  line(path,r,c,n=7){
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
    const geo=new T.TubeGeometry(curve,n,r,5,false)
    this.put(geo,c,0,0,0,1)
  }
  make(parent){
    const geo=new T.BufferGeometry()
    geo.setIndex(this.index)
    for(const [key,arr,n] of [['position',this.xyz,3],['color',this.rgb,3],['uv',this.uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,this.material)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
}
function glaze(){
  return new T.MeshPhongMaterial({vertexColors:true,map:underglaze(),shininess:36,specular:0x443b31})
}
const themes=[
  [0xfff6e4,0xab7042,0x366f61,0x779a36,0xeb5e23],
  [0xffdfa1,0xb46743,0x2c664a,0x73ac74,0xffae23],
  [0xf2ce92,0x8d5132,0x346160,0x8d822e,0xdc501c],
  [0xdbf8ff,0x84acc6,0x2c7186,0x63adbc,0xfafcff],
  [0x9fe0ec,0x3d6685,0x317490,0x408f83,0xff749b],
  [0xffefd3,0x987451,0x388164,0x75ac38,0xfcbd3e],
  [0xffd993,0xaa6049,0x773d37,0xb37337,0xd54123],
  [0xfff4c8,0x986038,0x126d5c,0x85a851,0xe85352]
]

// A wave-cut lower terrace swells at the tideline. Its silhouette is free
// below the overhang; only the walkable lip adheres to the simulation.
function outcrop(k,p,theme) {
  const {kind,w,d}=p,[ivory,clay]=theme
  const sand=kind==='sand',ice=kind==='ice',garden=kind==='garden'
  const c=ice?0x8be3ff:sand?0xffdb91:garden?0xe5edb6:ivory
  const stone=ice?0x6fadc8:sand?0xd18f52:garden?0x8c814e:clay
  const n=56,h=p.y+3.46,shift=k.rand()*tau
  const rim=[]
  for(let i=0;i<n;i++){
    const a=tau*i/n
    const power=kind==='ruin'?16:7+min(w,d)*.5
    const f=(abs(sin(a))**power+abs(cos(a))**power)**(-1/power)
    const nx=sin(a)*f,nz=cos(a)*f
    const erode=sin(a*4+shift)*.04+sin(a*13-shift)*.018+k.rand()*.041
    const tilt=sin(a*3+shift)*.072+k.rand()*.134
    rim.push({a,nx,nz,erode,tilt,breaks:k.rand(),tone:.79+k.rand()*.3})
  }
  // A profile in horizontal recess, height, colour and local occlusion.
  const profile=[
    [-.14,-h,0x326075,.51],
    [.18,-h+.46,stone,.64],
    [.36,-h*.68,stone,.86],
    [.21,-h*.41,stone,.72],
    [.153,-.49,stone,.56],
    [.081,-.32,stone,.81],
    [.04,-.257,stone,1.01],
    [0,-.201,stone,.82],
    [-.015,-.093,c,.85],
    [.065,-.022,c,1],
    [.137,0,c,1]
  ]
  k.surface(n,profile.length-1,5,(u,v,i,j)=>{
    const [r,y,color,shade]=profile[j]
    const {nx,nz,erode,tilt,breaks,tone}=rim[i%n]
    const q=r+erode+(j>=6?0:tilt*1.76+breaks*.16*sin(j*5))
    return [nx*(w*.5-q),y-(j>8?0:tilt*(j>5?.47:1.41)),nz*(d*.5-q),color,shade*tone,abs(2*((u*8)%1)-1),v]
  })
  const pattern=ice?16:sand?17:0
  k.surface(n,4,pattern,(u,v,i,j)=>{
    const {nx,nz,erode,a,tone}=rim[i%n],r=.137+erode
    const f=[1,.908,.67,.412,0][j]
    return [nx*(w*.5-r)*f,0,nz*(d*.5-r)*f,c,.868+(tone-.87)*f*.36+.113*v,
      .5+.495*f*sin(a+shift),.5-.495*f*cos(a+shift)]
  })
  for(let i=0;i<n;i+=2){
    const {nx,nz,tilt,breaks,a}=rim[i]
    const rx=nx*(w*.5-.264-tilt),rz=nz*(d*.5-.264-tilt)
    const drop=.32+k.rand()*.49,rxz=.394+breaks*.386
    const color=ice?0xaaf4fd:breaks>.23?stone:0x765d4c
    // The old volcanic shelf shears along vertical planes, not a uniform rim.
    if(nz>.88&&abs(nx)<.927&&h>3.4&&!ice&&!sand)continue
    k.surface(6,4,5,(u,v,l,j)=>{
      const skew=(j===2?.248:0)*sin(a*7),angle=tau*u+a
      const r=[1.16,.951,1,.936,.612][j]*rxz
      return [rx+r*sin(angle)+skew,-h+(h-drop)*v+r*.19*cos(angle),rz+r*cos(angle)-skew,color,
        [.31,.637,.874,.661,.93][j]*(1+.184*cos(angle*3))]
    })
    if(breaks<.236&&h>1.85)for(let l=0;l<4;l++){
      const t=l*1.42,m=.056+k.rand()*.116
      const x=rx+nx*rxz*.858+.131*sin(t),z=rz+nz*rxz*.858+.131*cos(t)
      k.put('cone',0xe6cc9d,x,-h*.52+m*sin(t),z,m,.132,m,4,1.29,a)
    }
  }
  k.horizon=k.index.length
  if(h>3.4&&!ice&&!sand&&kind!=='start'&&kind!=='bounce')arcade(k,p,theme)
  fringe(k,p,theme,rim)
  fixtures(k,p,theme)
}

// Remnants of the former street are visible below the high-tide mark.
// Leave the arch dark and short, with ledges the crabs cannot land on.
function arcade(k,p,theme){
  const {w,d,y}=p,z=d*.5-.029,h=y+2.4
  const n=max(1,Math.floor(w/2.12)),stride=.717*w/n
  for(let i=0;i<n;i++){
    const x=stride*(i-(n-1)*.5),r=min(.596,stride*.342),a=z-.056
    const trim=theme[0],c=theme[1]
    k.put('plank',c,x,-h*.5-.317,a-.23,stride-.004,h,.468,31)
    if(n>3&&i%2===0){
      k.put('plank',iron,x,-1.526,z,r*1.64,1.459,.087)
      k.put('panel',cream,x,-1.52,z+.045,r*1.47,1.323,1,32)
      continue
    }
    k.put('plank',0x253440,x,-1.944,z,r*2,1.191,.087)
    k.put('disc',0x253440,x,-1.352,z,r,.091,r,4,PI*.5)
    const face=i%2?0x194c67:0x8c4428
    for(let j=-3;j<=3;j++){
      const h=1.179+r*.924*cos(j*.38)
      k.put('plank',face,x+r*.255*j,-2.53+h*.5,z+.054,.237*r,h,.026,5)
    }
    for(const s of both)k.put('plank',trim,x+s*r,-1.94,z+.07,.141,1.22,.13,5)
    for(let j=0;j<=10;j++){
      const b=PI*j/10
      k.put('plank',j===5?brass:trim,x+r*cos(b),-1.348+r*sin(b),z+.07,.181,.305*r,.127,5,0,0,b)
    }
    k.put('loop',brass,x+.135,-1.741,z+.098,.085,.086,.227)
    k.put('plank',0x875339,x,-2.569,z+.075,2*r+.442,.12,.213,10)
    if(h>3.55){
      const y=2.61-h
      k.put('plank',theme[2],x,-2.61+y*.5,z,stride-.042,-y,.203,31)
      for(const d of both)k.put('plank',0x674428,x+.537*r*d,-2.788,z+.068,.146,.371,.151,10,0,0,d*.22)
      for(let j=-2;j<=2;j++){
        const u=x+j*.213
        k.put('bar',c,u,-2.351,z+.162,.024,.432,.024)
      }
      k.put('plank',0xcf905e,x,-2.12,z+.162,r*1.914,.037,.064,10)
    }
  }
}
function quay(k,p,theme){
  const {w,d,kind}=p
  const span=kind==='bridge',lift=kind==='lift',ferry=kind==='ferry'
  const n=Math.ceil(d/.517),edge=span?0xd13f2b:lift?iron:0x8a4731
  k.put('plank',0x623223,0,-.184,0,w-.184,.121,d-.072,10)
  const timbers=[0xc58a55,0xe9b97a,0xcd8e57,0xe59e60,0xc07b4b]
  for(let i=0;i<n;i++){
    const z=d*((i+.5)/n-.5),color=timbers[Math.floor(k.rand()*timbers.length)]
    const count=Math.ceil(w/3.65),len=(w-.077)/count,offset=(k.rand()-.5)*len*.64
    for(let j=0;j<count;j++){
      const x=-w*.5+.036+j*len+(j?offset:0)
      const r=len+(j===0?offset:0)-(j===count-1?offset:0)
      k.put('plank',j%2?timbers[(i+j)%5]:color,x+r*.5,-.094,z,r-.039,.165+k.rand()*.018,d/n-.036,10)
      if(j)k.put('bar',iron,x+.095,0,z,.026,.009,.026)
    }
    for(const s of both){
      k.put('bar',iron,s*(w*.5-.338),.001,z,.028,.013,.028)
      if((span||lift||ferry)&&i%3===0)k.put('panel',cream,s*(w*.5-.557),.009,z,.351,d/n-.029,1,11,-PI*.5)
    }
  }
  for(const s of both){
    const x=s*(w*.5-.179)
    k.put('plank',edge,x,-.218,0,.338,.311,d+.04,10)
    k.put('plank',span?cream:0xa75025,x,-.011,0,.185,.111,d+.034,10)
    const m=Math.ceil(d/2.79)
    for(let j=0;j<=m;j++){
      const z=(d-.33)*(j/m-.5),h=kind==='wood'?p.y+3.34:.642
      const y=span?.382:j%2?.601:.421
      k.put('bar',0x713920,x,(y-h)*.5,z,.122,h+y,.122,10)
      k.put('bar',brass,x,y-.046,z,.138,.087,.138)
      k.put('bar',cream,x,y-.152,z,.126,.078,.126)
      if(j)k.line([[x,y-.14,z],[x,.117,z-(d-.33)/m*.5],[x,(span?.382:j%2?.421:.601)-.14,z-(d-.33)/m]],.033,0xeac282,5)
    }
  }
  for(const s of both)k.put('plank',0x8a482b,0,-.275,s*(d*.5-.224),w-.212,.22,.316,10)
  k.horizon=k.index.length
  fixtures(k,p,theme)
  if(kind==='wood')fishery(k,p,theme)
}

function fishery(k,p,theme){
  const d=k.rand()>.54?1:-1,z=p.d*(.25-k.rand()*.5)
  const x=d*(p.w*.5-.161)
  // A tiny apron outside the run, with the previous tenant's catch.
  k.put('plank',0x82472c,x+d*.23,-.12,z,.952,.183,1.653,10)
  for(const sign of both)k.put('plank',0x6a3726,x+d*.224,-.374,z+sign*.61,.161,.921,.153,10,0,-d,sign*.662)
  const bx=x+.278*d
  if(k.rand()>.53){
    k.put('plank',0x914521,bx,.178,z,.671,.406,1.125,10)
    for(let j=0;j<4;j++)k.put('plank',0xc5793a,bx,.089+j*.106,z,.719,.072,1.182,10)
    for(const s of both)k.put('plank',0xe1af72,bx-.365*d,.204,z+s*.484,.057,.483,.094,10)
    for(let i=0;i<18;i++){
      const u=bx+.51*(k.rand()-.5),v=z+.862*(k.rand()-.5)
      k.put('chip',i%2?brass:theme[4],u,.472+k.rand()*.137,v,.157,.143,.142)
    }
  }else{
    k.put('bar',0x995732,bx,.374,z,.33,.81,.33,10)
    for(const h of [.078,.241,.669,.804])k.put('bar',iron,bx,h,z,.344,.049,.344)
    k.put('disc',0xcc8239,bx,.811,z,.303,.024,.303,10)
    for(let j=0;j<4;j++)k.put('loop',0xeac386,bx,.871+.053*j,z,.228,.228,.344,4,-PI*.5)
  }
  const u=-x-d*.096,v=-z-.327
  k.put('bar',0x914423,u,.486,v,.084,1.045,.084,10)
  k.put('bead',brass,u,1.031,v,.107)
  k.put('loop',red,u+d*.093,.493,v,.427,.427,.931,4,.106,-d*.896)
  for(let j=0;j<4;j++){
    const a=j*PI*.5
    k.put('bead',cream,u+d*.093+.267*sin(a),.493+.423*cos(a),v+d*.331*sin(a)+.045*cos(a),.112,.113,.114)
  }
}

function rosette(k,x,y,z,s,theme){
  const [,,leaf,light,bloom]=theme
  // Folded blades spring from the same point. The longer leaves droop
  // over the cliff edge, with an inflorescence tucked into the centre.
  for(let j=0;j<11;j++){
    const a=j*2.4,h=(.97-j*.054)*s*(.64+k.rand()*.46)
    const l=s*(.234+.056*j),w=s*(.088+k.rand()*.133)
    k.surface(4,4,4,(u,v)=>{
      const t=a+.337*v,r=l*v**1.71,b=-tau*u
      const e=.082+sin(PI*v),m=w*e*sin(b)
      return [x+sin(t)*r+cos(t)*m,y+h*v+v*(1-v)*l*.927+cos(b)*e*.041,
        z+cos(t)*r-sin(t)*m,j%3?leaf:light,.43+.772*v]
    })
  }
  if(k.rand()>.39)for(let j=0;j<3;j++){
    const a=j*2.413,h=s*(.991-.139*j),u=x+.197*s*sin(a),v=z+.197*s*cos(a)
    k.line([[x,y,z],[u,y+h*.64,v],[u,y+h,v]],.024,leaf,3)
    k.put('bead',bloom,u,y+h,v,.104*s,.142*s,.106*s)
    k.put('chip',brass,u,y+h+.119*s,v,.047*s)
  }
}
function fringe(k,p,theme,rim){
  const {kind,w,d}=p
  for(let i=0;i<rim.length;i+=3){
    const {nx,nz,a}=rim[i]
    if(abs(nx)<.897||k.rand()>(kind==='garden'?.81:.42))continue
    const x=nx*(w*.5-.105),z=nz*(d*.5-.123)
    const s=.52+k.rand()*.416
    if(kind==='ice'){
      for(let j=0;j<7;j++){
        const m=.237+.707*k.rand()
        k.put('cone',j%2?0x9bddf3:0xd7f3ff,x+.27*cos(j*2),-.24+m*.33,z+.455*sin(j*2),.139,m,.153,4,m-.511,a,.19)
      }
    }else if(kind!=='sand'&&kind!=='bounce')rosette(k,x,-.109,z,(kind==='garden'?1.14:.787)*s,theme)
    for(let j=0;j<4;j++){
      const r=(.107+k.rand()*.216)*s
      k.put('chip',j%2?theme[1]:0xe7bd92,x+.254*sin(j*2)-.217*nx,-.051,z+.174*cos(j*2),r,r*.739,r*1.141,5,a,j*2)
    }
    if(kind==='sand'){
      const path=[]
      for(let j=0;j<19;j++){
        const r=.019+j*.008
        path.push([x-.381*nx+r*sin(j*.6),.097-j*.004,z+r*cos(j*.6)])
      }
      k.line(path,.046,cream,18)
    }
  }
}
function fixtures(k,p,theme){
  const {kind,w,d}=p,r=min(d,w)*.359
  if(kind==='ice'){
    for(let j=0;j<13;j++){
      const x=(k.rand()-.5)*w*.71,z=(k.rand()-.5)*d
      k.put('plank',cream,x,.007,z,.034,.003,.24+k.rand()*.85,4,0,.28)
    }
  }
  if(kind==='bounce'){
    k.put('disc',iron,0,.023,0,r*1.11,.076,r*1.11)
    k.put('disc',0xffbd29,0,.064,0,r,.052,r)
    k.put('loop',red,0,.081,0,r,r,.523,4,-PI*.5)
    k.put('panel',0xffdf82,0,.095,0,r*1.252,r*1.252,1,26,-PI*.5)
    for(let j=0;j<24;j++){
      const a=tau*j/24
      k.put('bar',cream,sin(a)*r,.124,cos(a)*r,.054,.046,.054)
    }
  }
  if(kind==='wind'){
    const a=Math.atan2(-p.dx,-p.dz)
    for(let j=-1;j<=1;j++)for(const d of both){
      const x=d*.317,z=j*.727
      for(const trim of [true,false]){
        k.put('plank',trim?cream:blue,x*cos(a)+z*sin(a),trim?.014:.032,z*cos(a)-x*sin(a),
          trim?.257:.161,.019,trim?.946:.821,4,0,a+d*.942)
      }
    }
    for(const s of both){
      const x=s*(w*.5-.282)
      k.put('bar',iron,x,.675,0,.056,1.341,.056)
      k.put('bead',brass,x,1.341,0,.115)
      for(let j=0;j<4;j++){
        const t=.189+j*.264
        k.put('bar',j%2?cream:red,x-t*sin(a),1.32-.103*t,-t*cos(a),.248-t*.111,.269,.248-t*.111,4,1.46,a)
      }
    }
  }
  if(kind==='lift'||kind==='ferry'||kind==='float'){
    for(const s of both){
      const x=s*(w*.5-.196)
      k.put('plank',iron,x,-.256,0,.422,.377,d,10)
      k.put('plank',theme[4],x,-.467,0,.447,.231,d-.082,10)
      k.put('plank',cream,x,-.618,0,.39,.091,d-.146,10)
      for(let j=-1;j<=1;j++){
        k.put('loop',j?red:brass,x+s*.251,-.332,j*d*.318,.318,.318,.834,4,0,PI*.5)
      }
      if(p.duet)medallion(k,s*w*.192,0,0,.803,s>0?1:0)
      if(kind==='lift'){
        k.put('bar',iron,x,.462,0,.107,1.046,.107)
        for(const h of [.33,.79])k.put('bar',brass,x,h,0,.114,.141,.114)
        k.put('loop',cream,x,1.053,0,.231,.268,.392)
        k.put('panel',cream,x,1.053,.018,.31,.31,1,27)
      }
    }
    for(let j=-1;j<=1;j++)k.put('bar',0x833a23,w*.3*j,-.394,0,.243,d+.213,.243,10,PI*.5)
  }
  if(kind==='garden'){
    for(const s of both){
      const x=s*w*.486,z=d*.25*(-s+k.rand()*.37)
      k.put('cone',0xb46233,x,.341,z,.462,.716,.442,5,PI)
      k.put('disc',cream,x,.731,z,.485,.185,.485,11)
      k.put('disc',0x613924,x,.833,z,.437,.061,.437)
      rosette(k,x,.806,z,1.026,theme)
    }
  }
  if(kind==='ruin'){
    for(const s of both){
      const x=s*(w*.5-.213),z=s*.157*d,h=.386+k.rand()*1.689
      k.put('plank',theme[1],x,.144,z,.731,.321,.77,5)
      k.put('disc',theme[0],x,h*.5+.24,z,.28,h,.28,5)
      for(let i=0;i<9;i++)k.put('bar',theme[0],x+.248*sin(tau*i/9),h*.5+.24,z+.248*cos(tau*i/9),.076,h,.076)
      k.put('disc',cream,x,h+.298,z,.376,.219,.376,11)
      k.put('chip',theme[0],x,h+.461,z,.318,.252,.301,5)
      rosette(k,x,h+.398,z,.393,theme)
    }
  }
  if(kind==='sink'){
    for(const s of both)for(let j=-2;j<=2;j++)k.put('panel',0xffad2f,s*(w*.5-.589),.014,j*d*.181,.423,d*.171,1,25,-PI*.5)
    const crack=[-.127,-.034,-.073,.127,-.045,.123,.081,.134,.054]
    k.surface(1,crack.length-1,5,(u,v,i,j)=>[(crack[j]*w+(u-.5)*(.057+k.rand()*.127)),.011,d*(.5-v),0x4b281d])
  }
}
function district(k,p,chapter,theme){
  // Keep the centre line open. The district's fittings grow on the
  // seaward side, opposite the player's view of the neighbouring route.
  const d=p.x<0?-1:1,x=(p.w*.5-.146)*d,z=(k.rand()-.47)*p.d*.42
  if(chapter===0||chapter===7){
    for(let i=0;i<4;i++){
      const py=-.769-k.rand()*1.11
      const path=[]
      for(let j=0;j<=17;j++){
        const r=.027+j*.013
        path.push([x+d*.096,py+r*sin(j*.61),z+i*.388-.785+r*cos(j*.61)])
      }
      k.put('bead',theme[1],x-d*.213,py,z+i*.388-.785,.354,.343,.29)
      k.line(path,.069,i%2?cream:0xf1ad68,17)
    }
  }else if(chapter===1){
    k.put('plank',0x70422a,x,-.135,z,1.167,.298,1.771,10)
    for(let i=0;i<2;i++){
      const v=z-.394+i*.789
      k.put('cone',0xbc6234,x,.232,v,.415,.502,.416,10,PI)
      k.put('bar',cream,x,.461,v,.436,.099,.434,11)
      for(let j=0;j<14;j++){
        const r=(1-j/15)*.36
        k.put('chip',i?0xfea91d:0xea4723,x+r*sin(j*2.4),.702-r*.53,v+r*cos(j*2.4),.152,.131,.142)
      }
    }
  }else if(chapter===2||chapter===6){
    const c=chapter===6?0xb83e1b:iron
    k.line([[x,-2.057,z-.54],[x,.486,z-.54],[x,.79,z-.33],[x,.79,z+.33],[x,.486,z+.54],[x,-2.058,z+.54]],.143,c,12)
    for(const s of both)for(const h of [.16,.443])k.put('bar',brass,x,h,z+s*.527,.212,.083,.212)
    k.put('loop',brass,x-d*.199,.77,z,.345,.352,.463,4,0,PI*.5)
    for(let i=0;i<3;i++)k.put('bar',brass,x-d*.199,.77,z,.036,.68,.036,4,0,PI*.5,i*PI/3)
  }else if(chapter===3){
    for(let i=0;i<22;i++){
      const l=.296+k.rand()*.862
      k.put('cone',i%2?0x9edff3:cream,(i-10.5)*p.w*.039,-.148-l*.5,p.d*.5-.055,.166,l,.153,4,PI)
    }
  }else if(chapter===4){
    for(let j=0;j<4;j++){
      const v=z+j*.311-.511,h=.37+.49*k.rand()
      k.line([[x,-1,v],[x-.122,.092,v],[x-.096,h*.51,v-.137],[x,h,v-.057]],.061,theme[4],7)
      k.line([[x-.096,h*.51,v-.137],[x+.211,h*.588,v+.068],[x+.175,h*.96,v]],.039,0xf3895e,5)
      k.put('bead',0xffefab,x,h,v-.057,.088)
    }
  }else if(chapter===5){
    k.put('bar',iron,x,.497,z,.082,1.018,.082)
    k.put('bar',brass,x,.217,z,.168,.47,.168)
    k.put('disc',brass,x,.965,z,.401,.16,.401,4,PI*.5)
    k.put('cabochon',0x62d4f4,x,.965,z,.341,.342,.186)
    k.put('bead',cream,x-.092,1.112,z+.17,.056)
  }
}
function pennant(k,x,y,z,s,w,c){
  for(const side of both)k.surface(9,3,4,(u,v)=>{
    const t=side>0?u:1-u
    return [x+s*w*(t-.249*max(0,(t-.6)*2.5)*(1-abs(v-.5)*2)),
      y+w*((v-1)*.494+.071*sin(5*t)),z+w*.124*sin(t*6),c,.847+.15*v]
  })
}
function landmarks(k,p){
  const finish=p.kind==='finish'
  const z=finish?.01:-1.64,h=finish?3.49:1.01
  for(const d of both){
    const x=d*(p.w*.5-.664),c=d>0?blue:red
    k.put('disc',iron,x,.071,z,.412,.171,.412)
    k.put('cone',cream,x,.481,z,.343,.816,.343,11)
    k.put('bar',0x824326,x,h*.5,z,.107,h*1.031,.107,10)
    k.put('bar',c,x,.62,z,.273,.26,.273)
    for(const y of [.212,.782,h-.066])k.put('disc',brass,x,y,z,y<.7?.363:.203,.061,y<.7?.363:.203)
    k.put('cabochon',brass,x,h+.038,z,.154)
    if(!finish){
      k.line([[x,.733,z],[x+d*.26,.384,z+.933],[x+d*.252,.38,z+2.448]],.044,0xf3c273)
      k.put('bar',iron,x+d*.252,.188,z+2.448,.107,.55,.107)
      k.put('bead',brass,x+d*.252,.477,z+2.448,.132)
    }
    if(finish){
      pennant(k,x,h-.178,z,-d,1.694,c)
      for(const y of [1.21,2.375])k.put('bar',c,x,y,z,.151,.349,.151)
      // A finish line is shared. Initials on pressure plates are reserved
      // for positions that actually have to be occupied by one named crab.
      for(let i=0;i<8;i++){
        const u=d*(i+.5)*.417
        for(let j=0;j<2;j++){
          k.put('plank',(i+j)%2?c:cream,u,.013,.416*j-.217,.398,.018,.398)
        }
      }
    }
  }
  if(!finish)return
  const path=[]
  for(let j=-10;j<=10;j++){
    const x=j*(p.w*.5-.664)/10,y=h-.123-.711*cos(j*PI/20)
    path.push([x,y,z-.377])
    if(j%2===0&&abs(j)<7){
      k.put('cone',j<0?red:j>0?blue:brass,x,y-.175,z-.379,.162,.363,.127,4,PI)
    }
  }
  k.line(path,.024,0xd29b46,16)
}
function shipment(k,who,y=0){
  const c=tone(who)
  k.put('plank',0xd58a45,0,y,0,.627,.42,.493,10)
  k.put('plank',c,0,y+.182,0,.654,.113,.524,10)
  for(const d of both){
    k.put('plank',c,.218*d,y,0,.074,.454,.537)
    k.put('plank',cream,.221*d,y+.231,0,.019,.027,.542)
  }
  k.put('panel',cream,0,y,.252,.34,.221,1,24)
  k.put('plank',iron,0,y+.244,0,.645,.021,.036)
  for(const d of both)k.line([[0,y+.245,0],[.125*d,y+.314,0],[.12*d,y+.363,0],[0,y+.25,0]],.016,cream)
  k.put('bead',brass,0,y+.27,0,.043)
}
function medallion(k,x,y,z,r,who){
  k.put('disc',iron,x,y+.022,z,r,.051,r)
  k.put('disc',tone(who),x,y+.051,z,r*.948,.041,r*.948)
  k.put('loop',cream,x,y+.068,z,r*.804,r*.804,r*.235,4,-PI*.5)
  if(who===0||who===1)k.put('panel',0xffffff,x,y+.076,z,r,r,1,22+who,-PI*.5)
  for(let j=0;j<8;j++){
    const a=j*PI*.25
    k.put('bar',brass,x+r*.934*sin(a),y+.077,z+r*.934*cos(a),.038,.02,.038)
  }
}
function object(material,root,q,index,map){
  const {kind,who,duet}=q,c=tone(who),k=new Kiln(material,137+index*91)
  const active=new Kiln(material,9645),part=new Kiln(material,47)
  let y=0
  if(kind==='pad'){
    medallion(k,0,0,0,1.147,who)
    if(duet==='light'){
      // The outer arc fills clockwise while both players sustain the light.
      k.put('loop',iron,0,.074,0,1.181,1.181,.432,4,-PI*.5)
      for(let j=0;j<16;j++){
        const a=j*PI/8
        k.put('chip',0xffbf29,1.293*sin(a),.086,1.293*cos(a),.06,.058,.15,4,0,a)
      }
      part.surface(48,1,4,(u,v)=>{
        const r=1.073+v*.201
        return [r*sin(tau*u),.151,-r*cos(tau*u),0xffdf36,2.2]
      })
    }
    active.put('disc',0x137c5b,0,.078,0,.817,.02,.817)
    active.put('panel',0xffffff,0,.092,0,1.01,1.01,1,30,-PI*.5)
  }
  if(kind==='lever'){
    y=.49
    medallion(k,0,0,0,.657,who)
    for(const s of both){
      const x=s*.262
      k.put('cone',iron,x,.257,0,.182,.434,.192)
      k.put('bar',brass,x,.474,0,.109,.239,.109,4,0,0,PI*.5)
      k.put('bead',c,s*.406,.47,0,.067,.092,.092)
    }
    part.put('bar',0x874125,0,.366,0,.063,.808,.063,10)
    part.put('disc',brass,0,0,0,.153,.371,.153,4,0,0,PI*.5)
    part.put('disc',c,0,.766,0,.111,.541,.111,4,0,0,PI*.5)
    part.put('loop',c,0,.764,0,.237,.248,.676)
    for(const d of both){
      part.put('bead',cream,d*.269,.761,0,.083,.129,.126)
      if(duet)part.put('loop',tone(d>0?1:0),.102*d,.501,.073,.114,.114,.258)
    }
    part.put('panel',cream,0,.776,.118,.177,.177,1,who>=0?22+who:28)
    active.put('loop',0x81f493,0,.103,0,.674,.674,.55,4,-PI*.5)
    active.put('panel',0xffffff,0,.083,.302,.392,.392,1,30,-PI*.5)
  }
  if(kind==='pearl'||kind==='star'){
    const rare=kind==='star'
    y=.641
    medallion(k,0,0,0,.47,who)
    if(rare){
      part.put('star',0xffbd0c,0,0,-.054,1)
      part.put('cabochon',0xfff5a7,0,0,.107,.168,.168,.096)
    }else{
      part.put('cabochon',c,0,0,0,.334)
      part.put('loop',0xfff1ac,0,-.096,0,.324,.324,.175,4,-PI*.5)
      part.put('bead',cream,-.102,.146,.255,.073,.072,.054)
      part.put('bead',cream,.008,.187,.268,.031)
      for(let j=0;j<7;j++){
        const a=tau*j/7
        k.put('bead',j%2?brass:cream,.305*sin(a),.117,.305*cos(a),.123,.091,.193,4,-.417,a)
      }
    }
    for(const s of both){
      part.put('bead',cream,.438*s,.182*s,0,.037,.1,.038)
      part.put('bead',0xffefa9,.438*s,.182*s,0,.103,.027,.038)
    }
  }
  if(kind==='cargo'){
    medallion(k,0,0,0,.594,who)
    const match=map.things.find(t=>t.kind==='socket'&&t.link===q.link)
    if(match){
      const a=Math.atan2(q.x-match.x,q.z-match.z)
      for(const d of both){
        const dx=-sin(a)*.784+d*.127*cos(a),dz=-cos(a)*.784-d*.127*sin(a)
        k.put('plank',tone(match.who),dx,.033,dz,.108,.062,.434,4,0,a+d*.747)
      }
    }
    y=.433
    shipment(part,who)
  }
  if(kind==='socket'){
    medallion(k,0,0,0,.743,who)
    k.put('plank',iron,0,.113,0,.812,.073,.623,10)
    k.put('panel',cream,0,.156,0,.582,.371,1,24,-PI*.5)
    for(const s of both) {
      k.put('bar',c,.394*s,.361,-.322,.053,.576,.053)
      k.put('bead',brass,.394*s,.689,-.322,.086)
    }
    k.put('plank',c,0,.56,-.343,.733,.382,.083,10)
    k.put('panel',cream,0,.56,-.297,.44,.283,1,24)
    shipment(active,who,.365)
    active.put('loop',0x67dcb4,0,.112,0,.673,.673,.409,4,-PI*.5)
  }
  if(kind==='post'){
    k.put('disc',iron,0,.059,0,.378,.145,.378)
    k.put('disc',cream,0,.379,0,.198,.561,.198,11)
    k.put('cone',0x187e79,0,.866,0,.416,.488,.413)
    for(const h of [.172,.539,.628])k.put('bar',brass,0,h,0,.236,.054,.236)
    k.put('bar',iron,0,1.331,0,.044,.852,.044)
    k.put('panel',cream,0,.387,.201,.31,.31,1,28)
    k.put('bead',brass,0,1.779,0,.103)
    pennant(part,0,1.61,0,1,.712,0xee9b21)
    active.put('panel',0xffffff,.267,1.411,.102,.298,.298,1,30)
    active.put('loop',0x35cba2,0,.123,0,.521,.521,.556,4,-PI*.5)
  }
  const m=k.make(root)
  m.position.set(q.x,q.y,q.z)
  const actor=part.index.length?part.make(m):null
  const light=active.index.length?active.make(m):null
  if(light)light.visible=false
  if(actor){
    actor.position.y=y
    if(kind==='lever')actor.rotation.x=.648
  }
  let arrow
  if(duet==='echo'){
    const pointer=new Kiln(material,91)
    pointer.put('cone',0xffbf16,0,0,0,.293,.358,.212,4,PI)
    pointer.put('bead',cream,0,.194,0,.181)
    pointer.put('loop',brass,0,.194,.041,.23,.23,.46)
    arrow=pointer.make(m)
    arrow.position.y=1.891
    arrow.visible=q.who===0
  }
  return {index,m,actor,light,arrow,y}
}
function release(root){
  const mats=new Set()
  root.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material)mats.add(m.material)})
  for(const m of mats)m.dispose()
  root.clear()
}
export function parcel(who){
  const g=new T.Group(),k=new Kiln(glaze(),5)
  shipment(k,who)
  k.make(g)
  g.userData.dispose=()=>release(g)
  return g
}

export function atolls(map){
  const group=new T.Group(),root=new T.Group(),theme=themes[map.chapter],material=glaze()
  group.add(root)
  const moving=[],items=[]
  const land=map.land.map((p,index)=>{
    const k=new Kiln(material,9817+map.index*503+index*37)
    if(['bridge','wood','float','ferry','lift','sink'].includes(p.kind))quay(k,p,theme)
    else outcrop(k,p,theme)
    if(p.kind==='start'||p.kind==='finish')landmarks(k,p)
    if(['rock','ruin','finish'].includes(p.kind))district(k,p,map.chapter,theme)
    const m=k.make(root)
    if(p.kind!=='finish'&&p.kind!=='start')m.userData.horizon=k.horizon
    if(p.z < -43&&m.userData.horizon)m.geometry.setDrawRange(0,k.horizon)
    if(p.z < -62)m.visible=false
    m.position.set(p.x,p.kind==='bridge'?-4:p.y,p.z)
    if(['bridge','sink','ferry','lift','float','wind'].includes(p.kind))moving.push({m,index})
    return m
  })
  group.userData.start=land[0]
  group.userData.finish=land.at(-1)
  map.things.forEach((q,index)=>{
    if(q.kind==='enemy')return
    const item=object(material,root,q,index,map)
    item.m.visible=q.z>=-55
    items.push(item)
  })
  return {group,tick(sim,time,reduced){
    for(const {m,index} of moving){
      const p=sim.land[index]
      m.position.set(p.x,p.y,p.z)
    }
    const t=reduced?0:time,z=(sim.players[0].z+sim.players[1].z)*.5
    // Beyond the fog, omit entire islands. At intermediate distances draw
    // just their skyline from the same index buffer, no geometry swaps.
    for(let i=1;i<land.length;i++){
      const m=land[i],gap=z-m.position.z
      m.visible=gap<62
      if(m.userData.horizon)m.geometry.setDrawRange(0,gap>43?m.userData.horizon:Infinity)
    }
    for(const {m,index,actor,light,arrow,y} of items){
      const q=sim.things[index]
      m.visible=z-q.z<55
      if(!m.visible)continue
      m.position.set(q.x,q.y,q.z)
      const on=q.active||q.done
      if(light)light.visible=!!on
      if(q.kind==='pad')m.position.y-=on?.047:0
      if(q.duet==='light'){
        light.visible=!!q.done
        actor.geometry.setDrawRange(0,6*Math.round(48*(q.done?1:q.charge||0)))
      }
      if(arrow){
        arrow.visible=!!q.next
        arrow.position.y=1.891+.118*sin(6*t)
      }
      if(q.kind==='lever'){
        const target=on?-.81:.648
        actor.rotation.x+=(target-actor.rotation.x)*(reduced?1:.27)
        if(q.duet===true)light.scale.setScalar(q.done?1:.94+.077*sin(16*t))
      }
      if(q.kind==='post'){
        actor.position.y=on?0:-.457
        actor.rotation.y=.139*sin(3.1*t)
      }
      if(q.kind==='cargo'||q.kind==='star'||q.kind==='pearl'){
        m.visible=!q.done
        actor.position.y=y+.084*sin(3*t+index*1.87)
        actor.rotation.y=q.kind==='star'?t*1.46:sin(t*1.67+index)*.317
        if(q.kind==='cargo')actor.scale.setScalar(1.299)
      }
    }
  },dispose(){release(root);group.remove(root)}}
}
