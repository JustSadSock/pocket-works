import * as T from './three.js'
import {docklife,rig,flutter} from './docklife.js'
import {support} from './mechanics.js'
import {arrived,farLine} from './passage.js'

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
  // Woven runners, fired fish scales, a sun chart, and the toothed
  // bronze inlay of the clock. All four fit in unused atlas squares.
  swatch(29,()=>{
    for(let i=-12;i<12;i++){
      const x=8*i
      line(['#ca5336','#ffe0a0','#ffc078','#ffe8ba'][i&3],8,[x+4,-96],[x+4,96])
      for(let y=-88;y<96;y+=16)line('#8c421d35',1.3,[x,y+1],[x+8,y-1])
    }
    for(const d of both){
      line('#24496a',12,[-96,d*75],[96,d*75])
      for(let j=-6;j<=6;j++){
        const x=16*j,y=d*75
        line('#fff1c4',2,[x-8,y],[x,y-4],[x+8,y],[x,y+4],[x-8,y])
        oval('#ed6323',x,y,3,3)
      }
    }
  })
  swatch(33,()=>{
    for(const [r,c] of [[150,'#346385'],[95,'#e49933'],[91,'#264064'],[79,'#efbc58'],[74,'#ffc75d'],[72,'#fff5d2']])oval(c,0,0,r,r)
    for(let j=0;j<32;j++){
      g.rotate(PI/16)
      line('#ffeea1',2,[0,82],[0,j%4===0?90:85])
      if(j%2)continue
      const r=j%4?37:65
      for(const d of both){
        g.fillStyle=d===1?'#f7b23e':'#b76623'
        g.beginPath();g.moveTo(0,r);g.lineTo(9*d,8);g.lineTo(0,1);g.fill()
      }
    }
    oval('#294579',0,0,19,19);oval('#ffc669',0,0,15,15)
  })
  swatch(34,()=>{
    for(let j=-5;j<=6;j++)for(let i=-4;i<=4;i++){
      const x=30*i+15*(j&1),y=j*21
      oval('#d9f9ec',x,y,16,23)
      oval(['#50b4bc','#85d8d1','#74d6cd'][Math.floor(rand()*3)],x,y+2,14,22)
      oval('#c2fff4',x-5,y-12,5,1.77,-.53)
    }
  })
  swatch(35,()=>{
    oval('#642c25',0,0,148,147)
    for(const [r,c] of [[95,'#bb5832'],[92,'#572120'],[84,'#f6a54c'],[77,'#763627'],[61,'#923d25'],[59,'#d77c33']])oval(c,0,0,r,r)
    for(let j=0;j<24;j++){
      g.rotate(PI/12)
      line('#ffdf8a',7,[0,83],[0,90])
      line('#ffb75c',2,[0,67],[0,75])
      if(j%4===0)line('#ffbe63',9,[0,0],[0,61])
    }
    oval('#652728',0,0,18,18);oval('#fcb252',0,0,15,15)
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
import {promenade,skyline} from './quayside.js'
class Kiln {
  constructor(material,seed){
    this.material=material;this.rand=dice(seed+17)
    this.flex=[];this.xyz=[];this.uv=[];this.rgb=[];this.index=[]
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
  pin(start,style,x,y,z,size=1,hand=1){
    this.flex.push({start,end:this.xyz.length,style,x,y,z,size,hand})
  }
  make(parent){
    const geo=new T.BufferGeometry()
    geo.setIndex(this.index)
    for(const [key,arr,n] of [['position',this.xyz,3],['color',this.rgb,3],['uv',this.uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,this.material)
    mesh.castShadow=mesh.receiveShadow=true
    rig(mesh,this.flex)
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
function outcrop(k,p,theme,chapter) {
  const {kind,w,d}=p,[ivory,clay]=theme
  const sand=kind==='sand',ice=kind==='ice',garden=kind==='garden'
  const start=kind==='start'
  // Keep the blue snowflake exclusively on slippery ground. Powder
  // at the glacier landing has the same footing as the dry quays.
  const floor=start?[0,29,10,5,34,33,35,24][chapter]:0
  const c=start?(chapter===2?0x986452:chapter===3?0xe3fbff:ivory):
    ice?0x8be3ff:sand?0xffdb91:garden?0xe5edb6:ivory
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
  const pattern=floor||(ice?16:sand?17:0)
  k.surface(n,4,pattern,(u,v,i,j)=>{
    const {nx,nz,erode,a,tone}=rim[i%n],r=.137+erode
    const f=[1,.908,.67,.412,0][j]
    if(floor)return [nx*(w*.5-r)*f,0,nz*(d*.5-r)*f,c,.79+.218*v,.5+.498*f*nx,.5-.498*f*nz]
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
  if(!floor)fringe(k,p,theme,rim)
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
const boards=[
  [0xc58a55,0xe9b97a,0xcd8e57,0xe59e60,0xc07b4b],
  [0xcb7736,0xf3bd67,0xe49d48,0xe88939,0xb55531],
  [0x99573f,0xbb774c,0x814534,0x96543c,0x964834],
  [0x737687,0x939fb0,0x84adb3,0x99b9bb,0xc5d3d3],
  [0x5d998f,0x67a6a7,0x519092,0x548387,0x7bb3ad],
  [0xce9956,0xecbe63,0xe1af59,0xf8c472,0xffd189],
  [0x965047,0xab5738,0x9a4a35,0x7c3125,0xb66445],
  [0xf3d7a1,0xf4e2bd,0xdec49c,0xefcd90,0xf0dda4]
]
function quay(k,p,theme,chapter){
  const {w,d,kind}=p
  const span=kind==='bridge',lift=kind==='lift',ferry=kind==='ferry'
  const n=Math.ceil(d/.517),edge=span?0xd13f2b:lift?iron:0x8a4731
  k.put('plank',0x623223,0,-.184,0,w-.184,.121,d-.072,10)
  const timbers=kind==='wood'?boards[chapter]:boards[0]
  const coping=kind==='wood'?[0xa75025,0xc3361d,iron,cream,0xda7c81,iron,brass,blue][chapter]:span?cream:0xa75025
  for(let i=0;i<n;i++){
    const row=k.xyz.length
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
    k.pin(row,'board',0,0,z,w)
  }
  for(const s of both){
    const x=s*(w*.5-.179)
    k.put('plank',edge,x,-.218,0,.338,.311,d+.04,10)
      k.put('plank',coping,x,-.011,0,.185,.111,d+.034,10)
    const m=Math.ceil(d/2.79)
    for(let j=0;j<=m;j++){
      const z=(d-.33)*(j/m-.5),h=kind==='wood'?p.y+3.34:.642
      const pile=k.xyz.length,y=span?.382:j%2?.601:.421
      k.put('bar',0x713920,x,(y-h)*.5,z,.122,h+y,.122,10)
      k.put('bar',brass,x,y-.046,z,.138,.087,.138)
      k.put('bar',cream,x,y-.152,z,.126,.078,.126)
      k.pin(pile,'post',x,0,z,y,s)
      const cable=k.xyz.length
      if(j)k.line([[x,y-.14,z],[x,.117,z-(d-.33)/m*.5],[x,(span?.382:j%2?.421:.601)-.14,z-(d-.33)/m]],.033,0xeac282,5)
      if(j)k.pin(cable,'rope',x,0,z-(d-.33)/m*.5,(d-.33)/m,s)
    }
  }
  for(const s of both)k.put('plank',0x8a482b,0,-.275,s*(d*.5-.224),w-.212,.22,.316,10)
  k.horizon=k.index.length
  fixtures(k,p,theme)
  if(kind==='wood'){
    if(chapter&&chapter!==7)district(k,p,chapter,theme)
    else fishery(k,p,theme)
  }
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
    const goods=k.xyz.length
    for(let i=0;i<18;i++){
      const u=bx+.51*(k.rand()-.5),v=z+.862*(k.rand()-.5)
      k.put('chip',i%2?brass:theme[4],u,.472+k.rand()*.137,v,.157,.143,.142)
    }
    k.pin(goods,'fruit',bx,.45,z,.45,d)
  }else{
    k.put('bar',0x995732,bx,.374,z,.33,.81,.33,10)
    for(const h of [.078,.241,.669,.804])k.put('bar',iron,bx,h,z,.344,.049,.344)
    k.put('disc',0xcc8239,bx,.811,z,.303,.024,.303,10)
    for(let j=0;j<4;j++)k.put('loop',0xeac386,bx,.871+.053*j,z,.228,.228,.344,4,-PI*.5)
  }
  const u=-x-d*.096,v=-z-.327
  k.put('bar',0x914423,u,.486,v,.084,1.045,.084,10)
  k.put('bead',brass,u,1.031,v,.107)
  const hoop=k.xyz.length
  k.put('loop',red,u+d*.093,.493,v,.427,.427,.931,4,.106,-d*.896)
  for(let j=0;j<4;j++){
    const a=j*PI*.5
    k.put('bead',cream,u+d*.093+.267*sin(a),.493+.423*cos(a),v+d*.331*sin(a)+.045*cos(a),.112,.113,.114)
  }
  k.pin(hoop,'ring',u,1.031,v)
}

function rosette(k,x,y,z,s,theme){
  const first=k.xyz.length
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
  k.pin(first,'leaf',x,y,z,s,Math.sign(x)||1)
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
    const mat=k.xyz.length
    k.put('disc',iron,0,.023,0,r*1.11,.076,r*1.11)
    k.put('disc',0xffbd29,0,.064,0,r,.052,r)
    k.put('loop',red,0,.081,0,r,r,.523,4,-PI*.5)
    k.put('panel',0xffdf82,0,.095,0,r*1.252,r*1.252,1,26,-PI*.5)
    for(let j=0;j<24;j++){
      const a=tau*j/24
      k.put('bar',cream,sin(a)*r,.124,cos(a)*r,.054,.046,.054)
    }
    k.pin(mat,'trampoline',0,0,0,r)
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
      const ribbon=k.xyz.length
      for(let j=0;j<4;j++){
        const t=.189+j*.264
        k.put('bar',j%2?cream:red,x-t*sin(a),1.32-.103*t,-t*cos(a),.248-t*.111,.269,.248-t*.111,4,1.46,a)
      }
      k.pin(ribbon,'sock',x,1.32,0)
    }
  }
  if(kind==='lift'||kind==='ferry'||kind==='float'){
    for(const s of both){
      const x=s*(w*.5-.196)
      k.put('plank',iron,x,-.256,0,.422,.377,d,10)
      k.put('plank',theme[4],x,-.467,0,.447,.231,d-.082,10)
      k.put('plank',cream,x,-.618,0,.39,.091,d-.146,10)
      for(let j=-1;j<=1;j++){
        const ballast=k.xyz.length
        k.put('loop',j?red:brass,x+s*.251,-.332,j*d*.318,.318,.318,.834,4,0,PI*.5)
        k.pin(ballast,'ring',x+s*.251,-.037,j*d*.318)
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
    const d=p.x<0?-1:1,x=(p.w*.5+(p.kind==='wood'?.39:-.146))*d,z=(k.rand()-.47)*p.d*.42
    if(p.kind==='wood'&&chapter!==3)k.put('plank',0x733d25,x-d*.31,-.166,z,.97,.317,1.46,10)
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
      const goods=k.xyz.length
      for(let j=0;j<14;j++){
        const r=(1-j/15)*.36
        k.put('chip',i?0xfea91d:0xea4723,x+r*sin(j*2.4),.702-r*.53,v+r*cos(j*2.4),.152,.131,.142)
      }
      k.pin(goods,'fruit',x,.45,v,.39,d)
    }
  }else if(chapter===2||chapter===6){
    const c=chapter===6?0xb83e1b:iron
    k.line([[x,-2.057,z-.54],[x,.486,z-.54],[x,.79,z-.33],[x,.79,z+.33],[x,.486,z+.54],[x,-2.058,z+.54]],.143,c,12)
    for(const s of both)for(const h of [.16,.443])k.put('bar',brass,x,h,z+s*.527,.212,.083,.212)
    const axle=k.xyz.length
    k.put('loop',brass,x-d*.199,.77,z,.345,.352,.463,4,0,PI*.5)
    for(let i=0;i<3;i++)k.put('bar',brass,x-d*.199,.77,z,.036,.68,.036,4,0,PI*.5,i*PI/3)
    k.pin(axle,'valve',x-d*.199,.77,z,1,-PI*.5)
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
  const first=k.xyz.length
  for(const side of both)k.surface(9,3,4,(u,v)=>{
    const t=side>0?u:1-u
    return [x+s*w*(t-.249*max(0,(t-.6)*2.5)*(1-abs(v-.5)*2)),
      y+w*((v-1)*.494+.071*sin(5*t)),z+w*.124*sin(t*6),c,.847+.15*v]
  })
  k.pin(first,'flag',x,y,z,w,s)
}
// The launch posts change silhouette along with the material underfoot.
// Nothing here projects inwards over the two departure lanes.
function launch(k,p,chapter){
  if(!chapter){landmarks(k,p);return}
  for(const side of both){
    const x=side*(p.w*.5-.447),z=-1.78,c=side<0?red:blue
    k.put('plank',chapter===3?0xeefbff:brass,x,.012,.25,.097,.052,4.97)
    for(let i=0;i<6;i++)k.put('bar',cream,x,.048,.82*i-1.35,.08,.043,.08)
    if(chapter===1){
      district(k,{x,w:8.17,d:.91},chapter,themes[chapter])
      k.put('bar',0x763620,x,1.027,z,.079,2.083,.079,10)
      pennant(k,x,2.037,z,side,1.3,c)
      for(let j=0;j<4;j++)k.put('bar',j%2?0xef7638:cream,x,.25+j*.245,z,.146,.246,.146)
    }else if(chapter===2){
      k.put('bar',iron,x,.129,z,.41,.29,.41)
      k.put('bar',brass,x,.414,z,.32,.36,.32)
      k.put('bar',cream,x,1.026,z,.153,1.144,.153,25)
      k.put('cone',iron,x,1.62,z,.34,.256,.34)
      k.put('bead',brass,x,1.78,z,.16)
      k.put('plank',0xffe386,x,.974,z+.15,.635,.654,.046,28)
      k.put('plank',brass,0,.003,side*2.17,7.86,.019,.121)
      for(let i=0;i<5;i++)k.put('plank',0x4a342b,side*(i+.5)*.768,.002,0,.032,.012,4.24)
    }else if(chapter===3){
      for(let j=0;j<12;j++){
        const h=(1.31-.085*j)*(.63+k.rand()*.96)
        k.put('chip',j%2?0x83d7fa:0xd8ffff,x+side*k.rand()*.28,.1,z+j*.332,.25,h,.24,4,.12,j,-side*h*.17)
        k.put('bead',cream,x-.072*side,.01,z+.379*j,.36,.128,.418)
      }
    }else if(chapter===4){
      for(let j=0;j<6;j++){
        const h=.62+k.rand()*1.04,v=z+j*.612,u=x+.214*side*sin(j)
        const coral=j%2?0xff706f:0xf45687
        k.line([[u,-.3,v],[u+.04,.536*h,v],[u,h,v+.213]],.111,coral)
        k.line([[u,.421*h,v],[u+.25*side,.51*h,v],[u+.25*side,.84*h,v]],.077,coral)
        k.put('bead',0xffe78a,u,h,v+.213,.147)
        k.put('bead',cream,u+.25*side,h*.84,v,.094)
      }
    }else if(chapter===5){
      k.put('cone',iron,x,.48,z,.42,.954,.42)
      for(const y of [.08,.28,.901])k.put('bar',brass,x,y,z,.445-.227*y,.113,.445-.227*y)
      k.put('bead',0xffda57,x,1.288,z,.288,.483,.288)
      for(let i=0;i<6;i++)k.put('bar',iron,x+.271*sin(i*PI/3),1.33,z+.271*cos(i*PI/3),.028,.771,.028)
      k.put('cone',c,x,1.82,z,.468,.318,.468)
      k.put('bead',brass,x,2.017,z,.11)
    }else if(chapter===6){
      k.line([[x,.016,z],[x,.743,z],[x,1.047,z+.283],[x,.948,z+1.69],[x,.07,z+2.066]],.154,0x7f351e,14)
      const axle=k.xyz.length
      k.put('loop',brass,x,1.03,z+.622,.466,.466,.59,4,0,-side*.633)
      for(let i=0;i<3;i++)k.put('bar',brass,x,1.03,z+.622,.059,.913,.067,4,0,-side*.633,i*PI/3)
      k.put('bead',c,x,1.03,z+.622,.14)
      k.pin(axle,'valve',x,1.03,z+.622,1,side*.633)
    }else{
      for(let j=0;j<3;j++){
        const v=z+j*.733,h=.271+.158*j
        k.put('plank',j===1?0xf6b951:cream,x,h,v,.778,h*2,.709,j?10:24,0,.24*side)
        k.put('plank',c,x,h+.012,v,.113,h*2+.025,.728,4,0,.24*side)
      }
      rosette(k,x,0,.86,1.23,themes[7])
    }
  }
}

function landmarks(k,p){
  const finish=p.kind==='finish'
  const z=finish?farLine(p)-p.z-.36:-1.64,h=finish?3.49:1.01
  for(const d of both){
    const x=d*(p.w*.5-(finish?.48:.664)),c=d>0?blue:red
    k.put('disc',iron,x,.071,z,.412,.171,.412)
    k.put('cone',cream,x,.481,z,.343,.816,.343,11)
    k.put('bar',0x824326,x,h*.5,z,.107,h*1.031,.107,10)
    k.put('bar',c,x,.62,z,.273,.26,.273)
    for(const y of [.212,.782,h-.066])k.put('disc',brass,x,y,z,y<.7?.363:.203,.061,y<.7?.363:.203)
    k.put('cabochon',brass,x,h+.038,z,.154)
    if(!finish){
      const cable=k.xyz.length
      k.line([[x,.733,z],[x+d*.26,.384,z+.933],[x+d*.252,.38,z+2.448]],.044,0xf3c273)
      k.pin(cable,'rope',x,.4,z+1.224,2.448,d)
      k.put('bar',iron,x+d*.252,.188,z+2.448,.107,.55,.107)
      k.put('bead',brass,x+d*.252,.477,z+2.448,.132)
    }
    if(finish){
      pennant(k,x,h-.178,z,d,1.694,c)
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
}
// The barrier is an object on the landing, not a replacement for its
// surface. Each side has a shell badge that turns into a brass tick when
// that player arrives. A second flag may be earned while the first is aloft.
function signalLine(deck,p,material){
  const flags=new Kiln(material,178)
  landmarks(flags,p)
  const arch=flags.make(deck)
  const k=new Kiln(material,179),r=p.w/2-.48
  const path=[]
  for(let i=-8;i<=8;i++)path.push([r*i/8,.93+.18*(i/8)**2,0])
  const rope=k.xyz.length
  k.line(path,.065,0xffbd59,24)
  for(let i=-8;i<=8;i++){
    const x=i*r/9
    for(const side of both)k.surface(4,2,4,(u,v)=>{
      const a=x+(u-.5)*.389*side*v
      return [a,.93+.18*(a/r)**2-.424*(1-v),.065*sin(u*PI),i%2?cream:i<0?red:i>0?blue:brass,.9+.09*v]
    })
  }
  k.pin(rope,'garland',0,.93,0,2*r)
  const line=k.make(deck)
  line.position.z=farLine(p)-p.z-.36
  const lamps=both.map((s,i)=>{
    const m=new Kiln(material,212+i),c=tone(i)
    m.put('disc',iron,0,0,0,.399,.123,.399,4,PI/2)
    m.put('disc',c,0,0,.068,.364,.035,.364,4,PI/2)
    m.put('loop',cream,0,0,.096,.314,.314,.21)
    // Two eye stalks and claws on the waiting face, check on the reverse.
    m.put('bead',cream,0,-.06,.109,.155,.084,.038)
    for(const d of both){
      m.put('bead',cream,.079*d,.069,.112,.076)
      m.put('bead',iron,.066*d,.067,.175,.032)
      m.put('bead',cream,.19*d,-.013,.121,.056)
    }
    m.put('disc',brass,0,0,-.071,.354,.044,.354,4,PI/2)
    m.put('plank',cream,.126,-.079,-.108,.103,.23,.056,4,0,0,-.82)
    m.put('plank',cream,-.071,.001,-.108,.103,.406,.056,4,0,0,.69)
    const lamp=m.make(line)
    lamp.position.set(s*1.81,1.119,.074)
    return lamp
  })
  let last
  return (s,t,reduced,opened)=>{
    const age=opened?s.time:0
    const dt=last==null?1:opened&&last>s.time?s.time:max(0,s.time-last)
    last=s.time
    // Lower just the line. Keep the chequered stones and flags in place
    // until both players have run out of camera range.
    if(!opened&&s.players.every(q=>q.z-p.z>42))return
    arch.visible=!opened||s.players.some(q=>q.z>-14)
    if(arch.visible)flutter(arch,t,reduced)
    line.visible=!opened||!reduced&&age<.35
    if(!line.visible)return
    const drop=min(1,age/.35)
    line.position.y=-1.61*drop*drop*(3-2*drop)
    flutter(line,t,reduced)
    for(const [i,lamp] of lamps.entries()){
      const lit=opened||arrived(s.players[i],s.land.at(-1))
      const goal=lit?PI:0
      lamp.rotation.y+=reduced?goal-lamp.rotation.y:
        max(-dt*17,min(dt*17,goal-lamp.rotation.y))
      lamp.scale.setScalar(lit||reduced?1:1+.097*sin(t*6))
    }
  }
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
    shipment(part,who,.365)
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
    if(kind==='socket')actor.visible=false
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

// Working craft pass outside the navigable channel. One mesh per craft,
// with a second batch only when the lens or a cog turns on its bearings.
function flotilla(root,material,map){
  const {chapter,index,land}=map,boats=[]
  const pigments=[0xd84032,0xf0a729,0x146a8a,0x258189]
  const spacing=22+(index%4)*2.41
  for(let j=0,z=-9.7-(index%3)*1.51;z>land.at(-1).z+6;j++,z-=j===1?13.6:spacing){
    const k=new Kiln(material,index*1231+j*831),rotor=new Kiln(material,25)
    const d=(index+j)%2?-1:1,c=pigments[(index+j)%4]
    const high=j%2===0
    const scale=high?1-(index%4)*.036:.79
    let clearance=high?9.56:10.8
    for(const p of land)if(abs(p.z-z)<p.d*.5+5.8)
      clearance=max(clearance,p.x*d+p.w*.5+4.32)
    const x=d*clearance
    const base=0x6c3726
    let y=-2.74,spin=0,heave=.13,tilt=.061,yaw=-d*.41
    if(chapter===0||chapter===7){
      // The same sailing fleet brings the mail home. Its sails have
      // been patched with addressed envelopes by the return crossing.
      const post=chapter===7
      y=-2.985;heave=.08
      k.surface(24,4,10,(u,v,i,l)=>{
        const a=u*tau,r=[.42,.87,1,1.052,.89][l]
        return [2.96*r*sin(a),v*1.32-.45+.48*sin(a)**4,.972*r*cos(a),
          [iron,c,c,cream,base][l],.62+v*.48]
      })
      k.put('bead',base,0,.847,0,2.79,.048,.915)
      for(const s of both){
        const wash=Array.from({length:11},(_,i)=>{
          const a=.12+i*.29
          return [2.752*cos(a),.32-.087*cos(3*a),s*1.019*sin(a)]
        })
        k.line(wash,.041,0xddffff,11)
      }
      k.put('bar',base,0,3.33,0,.085,5.17,.085)
      k.put('bar',brass,.246,1.48,0,.061,4.76,.061,4,0,0,PI*.5)
      k.put('bead',brass,0,5.955,0,.144)
      pennant(k,0,5.891,0,d,1.514,c)
      for(const s of both){
        const w=post?1.913:s===1?2.42:1.81
        const bolt=k.xyz.length
        k.surface(8,8,post?24:4,(u,v,i)=>{
          const r=(1-s)*.5+s*u
          return [s*(.096+w*r*(1-v*(post?.35:.946))),1.561+v*(s===1||post?3.69:2.83)+r*.132,
            .12+.729*sin(PI*r)*sin(PI*v),post||i%4<2?cream:c,.85+v*.29]
        })
        k.pin(bolt,'sail',0,1.56,0,w,s)
        k.line([[0,5.57,0],[s*2.377,1.43,0],[s*2.73,1.10,0]],.022,base)
        for(let i=0;i<3;i++)k.put('bar',brass,s*(i+.43)*.696,.548,.939-i*.081,.124,.104,.124,4,PI*.5)
      }
    }else if(chapter===1){
      // Citrus merchants travel by air, the peel-coloured gores sewn
      // directly into the balloon with an embroidered equator.
      y=-1.86;heave=.41
      for(let l=0;l<12;l++)k.surface(4,8,4,(u,v)=>{
        const a=(u+l)*tau/12,b=PI*(.038+.923*v),r=1.946*sin(b)*(.81+.293*v)*(.966+.055*sin(PI*u))
        return [r*sin(a),3.168-2.206*cos(b),r*cos(a),l%2?cream:c,.67+.48*v]
      })
      k.put('disc',brass,0,1.131,0,.513,.212,.513)
      k.put('bar',base,0,.081,0,.851,.959,.851,10)
      k.put('bar',cream,0,.445,0,.914,.218,.914,11)
      for(let i=0;i<6;i++){
        const a=i*PI/3
        k.line([[.804*sin(a),.363,.804*cos(a)],[1.872*sin(a),2.99,1.872*cos(a)]],.029,base)
        k.put('bead',i%2?0xff7832:brass,.52*sin(a),.636,.52*cos(a),.329)
      }
      k.put('bead',brass,0,5.406,0,.242)
      pennant(k,0,5.373,0,d,1.629,c)
    }else if(chapter===2){
      // Swing the entire chain about its sheave on the customs crane.
      y=4.78;heave=tilt=0
      const post=2.69*d
      k.put('cone',iron,post,-4.06,0,.821,8.75,.821)
      k.put('plank',0x9b4222,1.39*d,.209,0,4.031,.295,.534,10)
      k.put('plank',brass,1.39*d,.207,.27,4.044,.165,.052,25)
      k.line([[post,-2.314,0],[1.887*d,-.786,0],[.248*d,.183,0]],.164,iron)
      for(let i=0;i<3;i++)k.put('bar',brass,post,-1.873+.477*i,0,.487,.104,.487)
      k.put('bar',iron,0,0,0,.457,.728,.457,4,PI*.5)
      k.put('bar',brass,0,0,0,.194,.844,.194,4,PI*.5)
      rotor.put('bar',iron,0,-4.58,0,.24,3.21,.24)
      rotor.put('bar',brass,0,-3.774,0,.187,2.691,.187,4,0,0,PI*.5)
      rotor.put('loop',brass,0,-2.666,0,.574,.574,1.52)
      for(let i=0;i<4;i++)rotor.put('loop',iron,0,-1.793+.587*i,0,.263,.41,.85,4,0,i%2?1.12:0)
      for(const s of both){
        rotor.put('bead',iron,s*1.374,-3.774,0,.26)
        rotor.line([[0,-6.03,0],[s*1.145,-5.712,0],[s*1.84,-4.797,0]],.184,iron)
        rotor.put('cone',brass,1.84*s,-4.713,0,.432,.764,.31,4,0,0,-s*.28)
      }
      for(let i=0;i<4;i++)rotor.put('bar',brass,0,-5.732+.334*i,0,.272,.146,.272)
    }else if(chapter===3){
      k.put('chip',0x7dd5ef,0,.016,0,3.28,1.323,2.33)
      for(let i=-3;i<=3;i++){
        const h=(3.79-abs(i)*.794)*(.819+.453*k.rand())
        const q=i*.643,b=.71*sin(i*2.01)
        k.surface(6,4,4,(u,v,l,row)=>{
          const a=u*tau+.343,r=[.472,.648,.517,.414,.002][row]
          return [q*(1+v*.467)+r*sin(a),h*[0,.26,.741,.87,1.49][row],b+r*cos(a),
            l%2?0x42b4e9:0xd6fcff,.584+v*.717]
        })
        k.put('bead',cream,q,.951,b,.826,.423,.864)
      }
    }else if(chapter===4){
      // The postal medusae drift vertically with a letter suspended
      // between two of the streamers under their porcelain bells.
      y=1.87;heave=.657;tilt=.162
      for(let l=0;l<10;l++)k.surface(4,6,4,(u,v)=>{
        const a=(l+u)*tau/10,r=1.877*cos(v*PI*.5)
        return [r*sin(a),1.686*sin(v*PI*.5)-.341*sin(u*PI)*(1-v),r*cos(a),
          l%2?0xff6282:0xffad79,1.11+.461*v]
      })
      k.put('bead',0xffd980,0,.018,0,1.686,.741,1.686)
      k.put('plank',cream,0,-1.521,.312,1.562,1.089,.12,24,0,0,-.185)
      for(const s of both){
        k.put('bead',iron,s*.409,.67,1.639,.154,.247,.124)
        k.put('bead',cream,s*.409+.026,.763,1.738,.056)
        k.line([[s*.63,-.98,.35],[s*.84,-.78,.684],[s*1.121,.067,.365]],.064,brass)
      }
      for(let i=0;i<10;i++){
        const a=i*tau/10,r=1.457
        k.put('bead',0xffecb3,1.837*sin(a),.132,1.837*cos(a),.133)
        const path=Array.from({length:8},(_,n)=>[r*sin(a)+.205*sin(n*1.43+a),-n*(i%2?.41:.56),r*cos(a)+.249*sin(n+a)])
        k.line(path,.073,i%2?0xff9569:0xff80a6,12)
        k.put('bead',0xffefc7,...path.at(-1),.166)
      }
    }else{
      const sun=chapter===5
      spin=sun?.317:-.54
      y=1.05;heave=0;tilt=0
      k.put('cone',iron,0,-2.86,-.42,1.289,6.122,1.289,31)
      for(let i=0;i<3;i++)k.put('bar',brass,0,-2.714+i*.267,-.42,1.14-i*.101,.138,1.14-i*.101)
      k.put('bar',base,0,0,0,.441,1.479,.441,4,PI*.5)
      if(sun){
        k.put('loop',iron,0,0,0,2.368,2.368,1.224)
        k.put('cabochon',0xffb231,0,0,0,.893)
        for(let i=0;i<3;i++)rotor.put('loop',brass,0,0,0,2.041,2.041,1.17,4,0,1.091,i*PI/3)
        for(let i=0;i<8;i++){
          const a=i*PI/4
          k.put('cone',brass,2.637*sin(a),2.637*cos(a),0,.23,.614,.23,4,0,0,-a)
        }
        rotor.put('bead',cream,0,2.014,0,.323)
      }else{
        for(let i=0;i<16;i++){
          const a=i*PI/8
          rotor.put('plank',brass,2.206*sin(a),2.206*cos(a),0,.485,.676,.671,4,0,0,-a)
          rotor.put('bar',iron,1.87*sin(a),1.87*cos(a),.31,.097,.141,.097,4,PI*.5)
        }
        rotor.put('loop',0xc56d2b,0,0,0,1.882,1.882,3.37)
        for(let i=0;i<4;i++)rotor.put('plank',brass,0,0,0,.243,3.59,.341,4,0,0,i*PI/4)
        rotor.put('disc',0x9b3019,0,0,0,.691,.952,.691,4,PI*.5)
        rotor.put('bar',iron,0,0,0,.316,1.112,.316,4,PI*.5)
      }
    }
    const m=k.make(root)
    m.castShadow=false
    m.scale.setScalar(scale)
    m.position.set(x,y,z)
    m.rotation.y=yaw
    m.visible=z>-38
    const wheel=rotor.index.length?rotor.make(m):null
    if(wheel)wheel.castShadow=false
    boats.push({m,y,yaw,heave,tilt,wheel,spin,phase:j*1.64+index*.827})
  }
  return (time,z,reduced)=>{
    for(const {m,y,yaw,heave,tilt,wheel,spin,phase} of boats){
      const distance=z-m.position.z,wasVisible=m.visible
      m.visible=distance<38&&distance>-9
      if(!m.visible){
        if(wasVisible)flutter(m,time,true)
        continue
      }
      const t=time+phase
      flutter(m,t,reduced)
      m.position.y=y+heave*sin(t*1.21)
      m.rotation.set(tilt*.67*cos(t),yaw+tilt*sin(t*.69),tilt*sin(t*1.21))
      if(wheel)wheel.rotation.z=spin?t*spin:.113*sin(t*1.47)
    }
  }
}

// One retractable harbour line. A submerged bridge has no visible deck
// to carry it, so its piles reach down to the water at the charted edge.
function harbourLine(root,material,map,c,index){
  const k=new Kiln(material,index),deck=map.land[c.to],y=deck.y
  const span=c.right-c.left,r=span*.5-min(.34,span*.09),mid=(c.left+c.right)*.5
  const deep=c.kind==='bridge'?max(.33,y+3.14):.41
  // A single line can span two adjacent banks of different heights.
  // Mount each eye on its own coping, keeping the cable on the charted z.
  const bank=x=>abs(x-deck.x)<=deck.w*.5?deck:map.land.find(p=>
    abs(x-p.x)<=p.w*.5&&abs(c.edge-p.z-p.d*.5)<.56)||deck
  const left=bank(mid-r).y-y,right=bank(mid+r).y-y
  for(const side of both){
    const x=side*r,h=side<0?left:right
    k.put('bar',iron,x,h+(.86-deep)*.5,0,.092,.86+deep,.092)
    if(c.kind!=='bridge')k.put('plank',iron,x,h-.104,-.348,.253,.172,.896)
    k.put('bar',brass,x,h+.082,0,.145,.152,.145)
    k.put('bar',red,x,h+.49,0,.095,.487,.095)
    for(const band of [.35,.626])k.put('bar',cream,x,h+band,0,.098,.105,.098)
    k.put('bar',brass,x,h+.808,0,.116,.129,.116)
    k.put('bead',iron,x,h+.882,0,.111,.082,.111)
  }
  const start=k.xyz.length,sag=min(.174,r*.053)
  const height=x=>.812+left+(right-left)*(.5+x/(2*r))-sag*(1-(x/r)**2)
  const path=[]
  for(let i=-4;i<=4;i++)path.push([r*i/4,height(r*i/4),0])
  k.line(path,.037,0xe8b763,16)
  const n=min(13,max(3,2*Math.round(r/.736)-1)),step=2*r/(n+1),w=min(.398,step*.71)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*step
    for(const side of both)k.surface(4,2,4,(u,v)=>{
      const dx=(u-.5)*w*side*(.054+.946*v)
      return [x+dx+.047*(1-v),height(x+dx)-w*(1-v),.058*sin(PI*u)*(1-.88*v),i%2?cream:red,.87+.16*v]
    })
  }
  k.pin(start,'garland',0,.812,0,r*2)
  const mesh=k.make(root)
  mesh.castShadow=false
  mesh.position.set(mid,y,c.edge)
  mesh.visible=c.edge>=-43
  let last,phase,previous
  return (sim,time,reduced,z)=>{
    // On a split sluice, release just the rider's line when the rider
    // boards. The other half stays closed until its own plate is held.
    const open=sim.crossings[index].open||
      (c.kind==='sluice'&&sim.things[sim.land[c.from].pressure+1].marked>=0)
    if(last==null||reduced)phase=open?1:0
    else if(previous===open)phase=max(0,min(1,phase+(open?1:-1)*(sim.time-last)/.31))
    last=sim.time;previous=open
    mesh.visible=z-c.edge<43&&phase<1
    if(!mesh.visible)return
    mesh.position.y=y-1.11*phase*phase*(3-2*phase)
    flutter(mesh,time+index,reduced||z-c.edge>23)
  }
}

export function atolls(map){
  const group=new T.Group(),root=new T.Group(),theme=themes[map.chapter],material=glaze()
  group.add(root)
  const moving=[],items=[]
  const harbour=map.bay&&skyline(map,root,Kiln,material)
  const drift=flotilla(root,material,map)
  const lines=[]
  map.crossings?.forEach((c,i)=>{
    if(!['sail','boost','bounce'].includes(c.kind))lines.push(harbourLine(root,material,map,c,i))
  })
  const land=map.land.map((p,index)=>{
    // Identical seed and departure fittings also survive saving and
    // reloading immediately after crossing the line.
    const end=p.kind==='finish'
    const k=new Kiln(material,9817+(end?(map.index+1)*503:map.index*503+index*37))
    if(p.alley)promenade(k,p)
    else if(['bridge','wood','float','ferry','lift','sink'].includes(p.kind))quay(k,p,theme,map.chapter)
    else if(end){
      const shared={...p,kind:'start'}
      outcrop(k,shared,theme,map.chapter)
      launch(k,shared,map.chapter)
    }
    else outcrop(k,p,theme,map.chapter)
    if(p.kind==='start')launch(k,p,map.chapter)
    if(['rock','ruin'].includes(p.kind))district(k,p,map.chapter,theme)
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
  const gate=signalLine(land.at(-1),map.land.at(-1),material)
  let departure
  function connect(previous){
    // Keep the exact mesh under both pairs of feet (including waving
    // flags). Rebind it before the previous island's material is disposed.
    const shared=previous.group.userData.finish
    land[0].removeFromParent()
    land[0].geometry.dispose()
    root.add(shared)
    shared.traverse(mesh=>{if(mesh.material)mesh.material=material})
    shared.position.set(0,0,0)
    shared.visible=true
    group.userData.start=land[0]=shared
    departure=previous.gate
  }
  map.things.forEach((q,index)=>{
    if(q.kind==='enemy')return
    const item=object(material,root,q,index,map)
    item.m.visible=q.z>=-55
    items.push(item)
  })
  const stage=docklife(root,land)
  return {group,gate,connect,react:stage.react,tick(sim,time,reduced){
    for(const {m,index} of moving){
      const p=sim.land[index]
      m.position.set(p.x,p.y,p.z)
      m.rotation.set(p.pitch||0,0,p.roll||0)
    }
    const t=reduced?0:time,z=(sim.players[0].z+sim.players[1].z)*.5
    gate(sim,t,reduced,false)
    departure?.(sim,t,reduced,true)
    drift(t,z,reduced)
    if(harbour)harbour(sim,t)
    for(const line of lines)line(sim,t,reduced,z)
    // Beyond the fog, omit entire islands. At intermediate distances draw
    // just their skyline from the same index buffer, no geometry swaps.
    for(let i=1;i<land.length;i++){
      const m=land[i],gap=z-m.position.z
      m.visible=gap<62
      if(m.userData.horizon)m.geometry.setDrawRange(0,gap>43?m.userData.horizon:Infinity)
    }
    stage.tick(sim,t,reduced)
    for(const item of items){
      const {m,index,actor,light,arrow,y}=item
      const q=sim.things[index]
      const wasVisible=m.visible
      m.visible=z-q.z<55
      if(!m.visible){
        if(wasVisible&&q.kind==='post')flutter(actor,t,true)
        continue
      }
      const a=sim.land[q.base]
      m.position.set(q.x,a?.roll||a?.pitch?q.oy+support(a,q.x,q.z)-a.oy:q.y,q.z)
      m.rotation.set(a?.pitch||0,0,a?.roll||0)
      const on=!!(q.active||q.done)
      if(item.on!==on){
        item.transition=item.on==null?-10:sim.time
        item.on=on
      }
      const age=reduced?10:sim.time-item.transition
      const recoil=age>.65?0:Math.exp(-9*age)*cos(14*age)
      if(light)light.visible=on
      if(q.kind==='pad')m.position.y-=.047*(on?1-recoil:recoil)
      if(q.kind==='socket'){
        actor.visible=on
        actor.position.y=.34*abs(recoil)
        actor.rotation.z=.22*recoil
      }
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
        actor.rotation.x=target+(on?1.458:-1.458)*recoil
        if(q.duet===true)light.scale.setScalar(q.done?1:.94+.077*sin(16*t))
      }
      if(q.kind==='post'){
        actor.position.y=-.457*(on?recoil:1-recoil)
        actor.rotation.y=.139*sin(3.1*t)
        flutter(actor,t,reduced)
      }
      if(q.kind==='cargo'||q.kind==='star'||q.kind==='pearl'){
        const cargo=q.kind==='cargo',lift=q.done?min(1,age/.29):0
        m.visible=!q.done||(!cargo&&lift<1)
        actor.position.y=y+.084*sin(3*t+index*1.87)+lift*.94
        actor.rotation.y=(q.kind==='star'?t*1.46:sin(t*1.67+index)*.317)+PI*lift
        actor.scale.setScalar(cargo?1.299:1-lift*lift)
      }
    }
  },dispose(){stage.dispose();release(root);group.remove(root)}}
}
