import * as T from './three.js'
const pi=Math.PI
export const seasons=[
  [0x096570,0x46c7b6,0xf3c18b,0xbf5034,0xfff2d0,0x94cae8],
  [0x1e6272,0x38aea8,0xffcd74,0x137987,0xffe6b1,0xf5bf8e],
  [0x273c59,0x547a85,0xbfa273,0x83423d,0xffd089,0xf28e6d],
  [0x3e749f,0x96c9df,0xdee7e5,0x7494b6,0xf4fbff,0xbdddf7],
  [0x092c42,0x135778,0x897a8a,0xa13b61,0xfab78f,0x326994],
  [0x156476,0x52a2ad,0xffdfae,0x225585,0xfff4d2,0x93adc9],
  [0x3d3049,0x925769,0xd99269,0x9e3a37,0xffae79,0xcf7380],
  [0x1a6e80,0x56c4ad,0xffdf92,0xc94725,0xffefbc,0xffc18d]
]
const post=0x603723,cream=0xffefc6,iron=0x19425b,red=0xbf3521

const {sin,cos}=Math, brass=0xeb9e29, mint=0x509175
const sides=[-1,1],tau=2*pi
const lantern=[0xf3ba35,red,0x1e7587,cream]
function dice(seed) { return ()=>((seed=seed*16807%2147483647)/2147483647) }

// Hand-painted slip. One atlas for the whole waterfront. Static geometry
// carries the depth, while ink under the glaze marks shutters, knots and seams.
let paint
function waterfrontAtlas() {
  if(paint) return paint
  const rand=dice(631)
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=768
  const g=sheet.getContext('2d')
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const dot=(x,y,w,h,c,a=0)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,tau);g.fill()
  }
  const line=(c,s,...points)=>{
    g.strokeStyle=c;g.lineWidth=s;g.lineCap='round';g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    g.stroke()
  }
  const arch=(x,y,w,h,tone)=>{
    g.fillStyle=tone;g.beginPath();g.arc(x,y+w,w,pi,0)
    g.lineTo(x+w,y+h);g.lineTo(x-w,y+h);g.closePath();g.fill()
  }
  const blossom=(x,y,r,c)=>{
    for(let i=0;i<6;i++)dot(x+r*.62*sin(i*pi/3),y+r*.62*cos(i*pi/3),r*.38,r*.15,c,pi/2-i*pi/3)
    dot(x,y,r*.19,r*.19,'#bc671c')
  }
  for(let cell=0;cell<16;cell++) {
    g.save();g.translate(cell%4*192,Math.floor(cell/4)*192)
    g.beginPath();g.rect(0,0,192,192);g.clip()
    rect(0,0,192,192,'#fffdfa')
    if(cell===1||cell===9) {
      // Hewn planks with tide stains, copper nails, oval growth rings.
      for(let i=0;i<96;i++) {
        const y=rand()*192,x=rand()*192-85
        line(i%4?'#612d131f':'#4d22143a',rand()*3.5,[x,y],[x+42,y+rand()*3],[x+77,y+rand()*5],[x+102,y+rand()*3])
      }
      dot(71,133,18,9,'#87370e4b');dot(70,134,9,4,'#722b1680')
      if(cell===1)for(const x of [12,180])for(const y of [33,159]){
        dot(x,y,3,11,'#451b119a');dot(x-1,y-2,1.5,6,'#ffe8af')
      }
    } else if(cell===2||cell===3) {
      rect(0,0,192,192,'#6c4835')
      for(let j=0;j<5;j++)for(let i=-1;i<=3;i++) {
        const x=(i+.51*(j%2))*60,y=j*40
        rect(x+2,y+1,59,38,['#ffeddb','#f3d4ae','#e4cdbe','#fedbab'][(rand()*4)|0])
        rect(x+4,y+3,53,3,'#ffffffa1')
        rect(x+3,y+35,51,3,'#58332840')
      }
      const stain=g.createLinearGradient(0,0,0,192)
      stain.addColorStop(0,'#f3e2bc22');stain.addColorStop(1,cell===2?'#182827de':'#5c44203d')
      rect(0,0,192,192,stain)
    } else if(cell>=4&&cell<=7) {
      // The same arched cut is repeated in the window of the shell house.
      rect(0,0,192,16,'#571a1420')
      rect(0,172,192,20,'#8057316e')
      const sky=cell===4||cell===7?'#f9b541':'#344867'
      for(const x of [51,141]){
        arch(x+3,28,28,59,'#60352661')
        arch(x,26,27,57,'#fff8d8');arch(x,31,22,48,'#592e22')
        arch(x,35,18,40,sky)
        rect(x-2,34,4,44,'#693021');rect(x-19,49,38,4,'#693021')
        for(const d of sides){
          rect(x+30*d-6,44,12,35,cell===6?'#ab4630':'#215788')
          for(let i=0;i<4;i++)rect(x+30*d-6,49+i*8,12,3,'#132c4944')
        }
      }
      const a=cell%2?59:128,b=cell%2?135:50
      arch(a,96,36,93,'#ffefd1');arch(a,101,31,85,'#462618')
      arch(a,105,27,79,cell===7?'#822d14':'#1d5a76')
      for(let j=-2;j<=2;j++)rect(a+10*j-1,110+3*Math.abs(j),2,77,'#10193384')
      dot(a+16,153,4,4,'#ffca59')
      arch(b,114,25,46,'#68412a');arch(b,119,20,38,sky)
      rect(b-2,119,4,39,'#622915');rect(b-20,135,40,4,'#622915')
      blossom(96,21,9,'#214c91')
      for(let i=0;i<9;i++)blossom(12+21*i,92,5,'#31598c')
    } else if(cell===8) {
      for(let i=0;i<6;i++) {
        const x=i*31+16
        blossom(x,91,14,'#15418b')
        line('#2d5d86',2,[x,101],[x+6,132],[x,151])
        dot(x-2,128,8,4,'#214886',.72)
      }
      for(const y of [22,31,166])rect(0,y,192,4,'#224084')
    } else if(cell===10) {
      for(let j=0;j<4;j++)for(let i=-1;i<6;i++){
        const x=i*36+18*(j%2)
        dot(x,31+j*46,19,27,'#8e5233');dot(x,27+j*46,18,26,'#f9e4c9')
        dot(x-7,29+j*46,4,16,'#ffffff99')
      }
    } else if(cell===11) {
      for(let i=0;i<4;i++) {
        const x=i*48
        dot(x+21,94,14,27,'#fff6c6')
        dot(x+22,92,10,24,'#153f58')
        dot(x+22,92,6,18,'#ffc550')
      }
    } else if(cell===12) {
      // The post-office crest copied onto the front of each letterbox.
      rect(0,0,192,192,'#083545')
      rect(4,6,184,180,'#fdc568')
      rect(8,12,176,168,'#1c5e70')
      rect(21,35,150,124,'#ffe7bd')
      line('#a55e46',6,[21,158],[96,82],[171,158])
      line('#613139',7,[21,35],[96,119],[171,35])
      dot(96,113,18,24,'#b6253b')
      blossom(96,112,15,'#ffbe62')
    } else if(cell===13) {
      rect(0,0,192,192,'#4b7178')
      for(let j=0;j<4;j++) {
        const x=j*48
        arch(x+24,19,22,158,'#0b3441')
        arch(x+24,26,19,150,'#98bdaf')
        arch(x+24,30,16,147,'#0c4057')
        for(let i=0;i<4;i++) {
          dot(x+24,55+i*32,11,16,'#23858c')
          blossom(x+24,55+i*32,9,'#78e5c6')
        }
      }
    }
    for(let i=0;i<1400;i++){
      const k=i%9===0
      dot(rand()*192,rand()*192,.4+rand()*.9,.4+rand()*.9,k?'#ffffff52':'#70432430')
    }
    const wash=g.createRadialGradient(84,71,42,95,103,134)
    wash.addColorStop(0,'#fff1cb00');wash.addColorStop(1,'#642a0863')
    rect(0,0,192,192,wash)
    g.restore()
  }
  paint=new T.CanvasTexture(sheet)
  paint.colorSpace=T.SRGBColorSpace
  paint.anisotropy=4
  return paint
}

const solids = new Map()
function form(key,make) {
  if(!solids.has(key))solids.set(key,make())
  return solids.get(key)
}
const slab=new T.BoxGeometry(1,1,1)
const pebble=new T.SphereGeometry(1,8,5)
const rail=new T.TorusGeometry(1,.115,5,16)
const panel=new T.PlaneGeometry()
function tubeForm(k,n) { return form('tube'+k+':'+n,()=>new T.CylinderGeometry(k,1,1,n)) }
function truss() {
  return form('gable',()=>{
    const shape=new T.Shape()
    shape.moveTo(-.5,0);shape.lineTo(.5,0);shape.lineTo(0,1);shape.closePath()
    return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
  })
}

// The lost voices. Paired scallop valves breathe around a pearl, their
// bubbles continuing skyward as the shells rock in the returning current.
function voices(group,paths,theatre) {
  const vertices=[],colors=[],indices=[],c=new T.Color(),rim=new T.Color(0xffd9b1)
  const cols=54,rows=8
  for(let i=0;i<=cols;i++) {
    const a=2.44*(i/cols-.5),flute=.5-.5*cos(i*pi/3)
    for(let j=0;j<=rows;j++){
      const t=j/rows,r=.041+t*(.884+.057*flute)
      vertices.push(r*sin(a),r*cos(a),.18*sin(pi*t)+.087*flute*t+.008)
      c.set(j===rows?0xffefb5:j===rows-1?0xff875b:0xfc537a)
      if(j<rows)c.lerp(rim,flute*(.23+.67*t))
      colors.push(c.r,c.g,c.b)
      const k=i*(rows+1)+j
      if(i<cols&&j<rows)indices.push(k,k+rows+1,k+1,k+1,k+rows+1,k+rows+2)
    }
  }
  const valve=new T.BufferGeometry()
  valve.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  valve.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  valve.setIndex(indices);valve.computeVertexNormals()
  const batch=(geo,props,n)=>{
    const mesh=new T.InstancedMesh(geo,new T.MeshPhongMaterial(props),paths.length*n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    // The level releases geometry and materials on changing scenes. Release
    // the GPU transform buffer at the same time, including the bubble batch.
    geo.addEventListener('dispose',()=>mesh.dispose())
    group.add(mesh)
    return mesh
  }
  const shells=batch(valve,{side:T.DoubleSide,vertexColors:true,emissive:0x752738,shininess:43},2)
  const pearls=batch(new T.SphereGeometry(1,8,6),{color:0x87efff,emissive:0x338aa8,shininess:85},5)
  const m=new T.Matrix4(),base=new T.Matrix4(),r=new T.Euler(),v=new T.Vector3()
  group.userData.tick=time=>{
    for(let j=0;j<paths.length;j++){
      const [x,y,z,size]=paths[j],t=time*(.84+.04*(j%4))+2.34*j
      const spread=.56+.31*sin(t*3+.6*cos(t*3))+.15*sin(t*2)
      const dx=x+.195*sin(t*.57),dy=y+.137*sin(t),dz=z+.167*cos(t*.8)
      base.makeRotationFromEuler(r.set((theatre?1.164:.298)+.23*sin(t*.6),.36*sin(t*.8),.57*cos(t*.63)))
        .scale(v.setScalar(size)).setPosition(dx,dy,dz)
      for(let k=0;k<2;k++){
        m.makeRotationFromEuler(r.set(k?-spread:spread,pi*k,0)).premultiply(base)
        shells.setMatrixAt(j*2+k,m)
      }
      const pearl=.147+.039*spread
      pearls.setMatrixAt(j*5,m.makeScale(pearl,pearl,pearl).setPosition(0,.579,0).premultiply(base))
      for(let k=0;k<4;k++) {
        const u=(.096*t+k*.25)%1,b=size*.093*sin(u*pi)*(k%2?.72:1.21)
        m.makeScale(b,b,b).setPosition(dx+.084*cos(t+u*6),dy+size*.5+u*1.85,dz+.054*sin(t+u*9))
        pearls.setMatrixAt(j*5+k+1,m)
      }
    }
    shells.instanceMatrix.needsUpdate=pearls.instanceMatrix.needsUpdate=true
  }
  group.userData.tick(0)
}

// Write transformed vertices directly into one indexed mesh. No house, plant
// or fitting owns a separate material, draw call or per-level texture.
export function harbour(width,height,chapter,location,theatre=false){
  const [, ,wall,roof]=seasons[chapter]
  const group=new T.Group(), vertices=[], normals=[], colors=[], uv=[], indices=[]
  const rand=dice(12345+location*338)
  const v=new T.Vector3(),color=new T.Color(), m=new T.Matrix4(), normal=new T.Matrix3(),rot=new T.Euler()
  let origin=new T.Matrix4()
  function at(x,y,z,angle,fn) {
    const prev=origin
    origin=new T.Matrix4().makeRotationY(angle).setPosition(x,y,z).premultiply(prev)
    fn()
    origin=prev
  }
  function part(geo,c,x,y,z,w=1,h=1,d=1,pattern=0,rx=0,ry=0,rz=0){
    m.makeRotationFromEuler(rot.set(rx,ry,rz,'YZX')).scale(v.set(w,h,d)).setPosition(x,y,z).premultiply(origin)
    normal.getNormalMatrix(m)
    const {position:p,normal:n,uv:t}=geo.attributes,start=vertices.length/3
    color.set(c)
    const u0=(pattern%4+.016)*.25,v0=(3-(pattern>>2)+.016)*.25
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m)
      vertices.push(v.x,v.y,v.z)
      const light=(.92+Math.min(.08,v.y*.12)+.046*rand())*Math.max(.68,Math.min(1,.91+p.getY(i)*.17))
      colors.push(light*color.r,light*color.g,light*color.b)
      v.fromBufferAttribute(n,i).applyMatrix3(normal).normalize()
      normals.push(v.x,v.y,v.z)
      uv.push(u0+.242*Math.max(0,Math.min(1,t.getX(i))),v0+.242*Math.max(0,Math.min(1,t.getY(i))))
    }
    if(geo.index)for(let i=0;i<geo.index.count;i++)indices.push(start+geo.index.getX(i))
    else for(let i=0;i<p.count;i++)indices.push(start+i)
  }
  const box=(x,y,z,w,h,d,c,p=0,a=0,b=0)=>part(slab,c,x,y,z,w,h,d,p,0,a,b)
  const tube=(x,y,z,r,R,h,c,n=10,p=0)=>part(tubeForm(r/R,n),c,x,y,z,R,h,R,p)
  const fruit=(x,y,z,w,h,d,c,a=0,b=0)=>part(pebble,c,x,y,z,w,h,d,0,0,a,b)
  function rope(path,r,c,steps=8) {
    const line=new T.CatmullRomCurve3(path.map(q=>new T.Vector3(...q)))
    const shape=new T.TubeGeometry(line,steps,r,5,false)
    part(shape,c,0,0,0)
  }
  function pot(x,y,z,s,v=0) {
    tube(x,y+.124*s,z,.17*s,.116*s,.26*s,0xc15d32)
    tube(x,y+.257*s,z,.183*s,.18*s,.067*s,v?cream:0xeb9850,10,v?8:0)
    tube(x,y+.293*s,z,.155*s,.15*s,.006*s,post,8)
    for(let j=0;j<7;j++) {
      const a=j*tau/7,u=.39+rand()*.24
      fruit(x+.13*s*cos(a),y+s*u,z-.13*s*sin(a),s*.058,s*(u-.24),s*.085,
        [0x46855b,0x84ab53,0x236c64][j%3],a,-.36-rand()*.74)
      if(j%3===0)fruit(x+.21*s*cos(a),y+s*(u+.15),z-.21*s*sin(a),s*.061,s*.047,s*.05,v?red:brass)
    }
  }
  function shop(x,z,w,h,i,angle) {
    const accents=[iron,red,roof,0xe79921,0x1b797a]
    const awning=accents[(i+chapter)%accents.length],snow=chapter===3
    const plaster=[wall,cream,wall,snow?0xb1c4ce:0xffce88,0xffdfac][i%5]
    at(x,0,z,angle,()=>{
      box(0,h*.5-.09,0,w,h,1.48,plaster)
      const y=h-.09
      part(panel,plaster,0,h*.5-.09,.742,w,h,1,4+(i%4))
      for(const d of sides)part(panel,plaster,d*(w*.5+.002),h*.5-.09,0,1.48,h,1,4+(i+1)%4,0,d*pi/2)
      // Gable and two overlapping baked tiles, ridge and painted chimney.
      const rise=.29*w
      part(truss(),plaster,0,y-.025,0,w,rise,1.48)
      for(const d of sides) {
        box(w*.269*d,y+.38*rise,0,w*.64,.105,1.82,snow?cream:roof,10,0,-d*.52)
        box(w*.269*d,y+.38*rise-.052,.915,w*.643,.076,.051,post,9,0,-d*.52)
        for(let k=-4;k<=4;k++)part(tubeForm(1,6),snow?cream:roof,w*.269*d,y+.38*rise+.056,k*.199,.034,w*.637,.034,0,0,0,pi/2-d*.52)
        box(w*.24*d,y-.45*h,.791,w*.31,.053,.163,cream)
        if(i%3===0) {
          box(w*.24*d,y-.418*h,.819,w*.22,.09,.126,0xbf4e22,9)
          for(let k=-1;k<=1;k++)fruit(w*(.24*d+.064*k),y-.38*h,.824,.067,.061,.076,k===0?red:mint)
        }
      }
      part(tubeForm(1,8),snow?cream:roof,0,y+rise+.036,0,.084,1.87,.084,0,pi/2)
      const flue=i%2?.279:-.294
      box(w*flue,y+.26,-.26,.23,.79,.245,plaster,3)
      box(w*flue,y+.649,-.26,.292,.096,.29,roof)
      tube(0,y+.119,.759,.077,.077,.03,iron,10)
      if(i%4!==2) {
        const Y=h*.47-.082
        for(let j=-4;j<=4;j++) {
          const dx=w*j/9,c=j%2?cream:awning
          part(slab,c,dx,Y-.112,1.072,w/9+.001,.043,.719,0,.395)
          fruit(dx,Y-.264,1.398,w/18,.098,.034,c)
        }
        for(const d of sides) {
          tube(w*.442*d,Y*.5-.166,1.359,.026,.028,Y-.376,post,6)
          box(w*.442*d,Y-.336,1.086,.052,.042,.56,post)
        }
      }
      box(0,-.058,1.065,w*.992,.18,1.334,0xd2a475,3)
      box(0,-.266,1.045,w,.38,1.294,0xcfa678,2)
      box(0,.038,1.643,w,.066,.171,cream,8)
      for(const d of sides){
        tube(d*w*.438,-.102,1.728,.067,.079,.664,post,8)
        tube(d*w*.438,.179,1.728,.074,.075,.064,cream)
      }
      if(i%3===0)pot(.26*w,.042,1.35,.86,1)
      if(i%3===1) {
        box(-.23*w,.172,1.307,.46,.249,.334,post,1)
        for(let j=0;j<8;j++)fruit(-.23*w+rand()*.34-.17,.304+rand()*.033,1.204+rand()*.19,.064,.063,.068,j%3?red:brass)
      }
    })
  }

  function light(x,z,h) {
    const style=chapter===3?iron:red
    at(x,0,z,0,()=>{
      tube(0,h*.45-.24,0,.26,.47,h*.91,cream,20)
      for(let k=0;k<3;k++) {
        const v=k*.295+.07
        tube(0,h*v,0,.454-v*.236,.49-v*.236,h*.125,style,20)
      }
      tube(0,h*.274,0,.393,.425,h*.174,cream,20,11)
      const y=h*.9-.2
      tube(0,y-.061,0,.45,.31,.152,iron,16)
      tube(0,y+.039,0,.493,.49,.062,post,16)
      tube(0,y+.292,0,.246,.246,.485,0xffbf3f,16)
      for(let i=0;i<8;i++){
        const a=tau*i/8
        tube(cos(a)*.278,y+.292,sin(a)*.278,.023,.024,.504,iron,6)
        tube(cos(a)*.436,y+.166,sin(a)*.436,.015,.017,.211,post,6)
      }
      part(rail,iron,0,y+.274,0,.434,.434,.151,0,pi/2)
      tube(0,y+.619,0,.082,.41,.246,style,18)
      tube(0,y+.793,0,.017,.032,.256,iron,7)
      fruit(0,y+.931,0,.054,.056,.054,brass)
      box(.149,y+.862,0,.263,.113,.024,style)
    })
  }
  function hills(x,z,r,c) {
    for(let k=0;k<7;k++) {
      const a=2.4*k
      fruit(x+sin(a)*r*.51,-.39,z+cos(a)*r*.426,r*(.24+rand()*.4),r*(.19+rand()*.34),r*.38,k%3?c:wall,a)
    }
  }
  function ribbons(x,z,endX,endZ,y,y2,n) {
    const sag=Math.min(.56,Math.hypot(x-endX,z-endZ)*.073)
    const pt=u=>[x+(endX-x)*u,y+(y2-y)*u-4*sag*u*(1-u),z+(endZ-z)*u]
    rope([pt(0),pt(.5),pt(1)],.014,post)
    for(let i=1;i<n;i++) {
      const [px,py,pz]=pt(i/n)
      part(tubeForm(10,4),lantern[(i+chapter)%4],px,py-.124,pz,.012,.264,.012,0,.26,.33,.13)
    }
  }
  function spareBoat(x,z,heading,c){
    at(x,0,z,heading,()=>{
      const side=t=>.302*Math.sin(t*pi)**.75
      const rise=t=>.045*(2*t-1)**2
      for(const d of sides) {
        const pts=[]
        for(let j=0;j<=10;j++)pts.push([side(j/10)*d,-.111+rise(j/10),1.56*(j/10-.5)])
        rope(pts,.086,c,12)
        rope(pts.map(([u,y,v])=>[u,y+.072,v]),.027,cream,12)
      }
      fruit(0,-.197,0,.377,.132,.798,c)
      fruit(0,-.192,0,.303,.09,.714,post)
      for(let j=-1;j<=1;j++)box(0,-.08,.383*j,.533-.131*Math.abs(j),.043,.122,0xb6703e,1)
      box(.086,-.013,0,.056,.033,1.112,cream,0,.305)
      fruit(.239,-.012,.527,.076,.036,.161,0xd9984f,.305)
    })
  }
  function barrel(x,z,s) {
    tube(x,.278,s+z,.219,.234,.372,0xad5822,10,9)
    for(const y of [.174,.414])tube(x,y,s+z,.237,.239,.043,iron,10)
    tube(x,.467,s+z,.181,.18,.018,0xe0974e,10,1)
    tube(x+.08,.491,s+z,.034,.034,.037,post,6)
  }
  function dock(x,d) {
    const end=height*.5+2.45,z0=-end
    const n=Math.ceil(end*2/.327)
    // Stagger the ends of the planks. Nails and the darker edge of the
    // stringer are small landmarks when the pier is seen from overhead.
    box(x,.003,0,1.37,.139,end*2,post)
    for(let j=0;j<=n;j++) {
      const z=z0+j*2*end/n
      box(x+rand()*.037,.059,z,1.446+rand()*.074,.114,.319,
        [0xdf9456,0xc67842,0xc4814b,0xdd925c][(j+d+2)%4],1)
      if(j%4===0)for(const side of sides) {
        const u=x+.683*side
        tube(u,-.031,z,.073,.087,.752,post,8)
        tube(u,.271,z,.095,.099,.064,cream)
        if(j)rope([[u,.216,z],[u,.145,z-4*end/n],[u,.216,z-8*end/n]],.024,0xe2ba81,5)
      }
    }
    for(const y of [-1,1]) {
      tube(x,.873,y*(end-1.01),.026,.058,1.54,post,7)
      fruit(x,1.689,y*(end-1.01),.078,.078,.078,brass)
    }
    ribbons(x,-end+1.01,x,end-1.01,1.67,1.67,Math.ceil(end*2.42))
    const p=d<0?-1:1
    pot(x-d*.304,.128,-end+1.93,.96,1);pot(x+d*.166,.126,-end+1.66,.77)
    pot(x-d*.179,.126,end-1.264,1.095,1)
    barrel(x-d*.291,p*1.37,.117);barrel(x+d*.145,p*1.37,.437)
    for(let j=0;j<3;j++)part(rail,j===2?cream:0xd89154,x+.092,.151+.032*j,-p*.816,.231,.231,.238,0,pi/2)
    // Salvage ring suspended over the water.
    const ring=x-d*.657
    part(rail,red,ring,.249,0,.3,.3,.51,0,pi*.41,0)
    for(const sign of sides){
      fruit(ring+.298*sign,.251,0,.083,.064,.067,cream)
      fruit(ring,.251+.073*sign,.293*sign,.072,.061,.089,cream)
    }
    spareBoat(x-d*1.218,d*1.595,d*.134,d<0?red:iron)
    if(chapter===1||chapter===7) {
      for(let k=-3;k<=3;k++)part(slab,k%2?cream:roof,x+k*.231,.913,-.42,.231,.059,1.446,0,.31)
      for(const k of sides)tube(x+k*.67,.53,-.41,.03,.037,.902,post,6)
      for(let k=0;k<12;k++)fruit(x+rand()*.786-.41,.186+rand()*.187,rand()*.67-.647,.099,.087,.087,k%2?red:brass)
    }
  }

  // The old crab's claw arcs behind the town, with teeth along the inner jaw.
  function headland(){
    at(-1.591,-.043,-7.984,.11,()=>{
      origin.scale(new T.Vector3(.727,.538,.753))
      hills(-.844,0,1.619,roof)
      const claw=(path,c)=>{
        const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)))
        const g=new T.TubeGeometry(curve,27,1,11,false)
        const pos=g.attributes.position
        for(let j=0;j<=27;j++){
          const a=curve.getPointAt(j/27),k=j*(path.length-1)/27
          const lo=Math.floor(k),hi=Math.ceil(k)
          const r=path[lo][3]+(path[hi][3]-path[lo][3])*(k-lo)
          for(let i=0;i<12;i++) {
            const index=j*12+i
            v.fromBufferAttribute(pos,index).sub(a).multiplyScalar(r).add(a)
            pos.setXYZ(index,v.x,v.y,v.z)
          }
        }
        g.computeVertexNormals()
        part(g,c,0,0,0)
      }
      claw([[0,-.8,0,.84],[-.31,.82,-.25,.915],[-.23,2.07,0,1.06],[.41,2.73,0,.92],[1.7,2.93,.31,.4],[2.55,2.52,.21,.21],[2.8,2.02,.28,.003]],0xd85124)
      claw([[-.24,.92,0,.516],[.51,1.26,.23,.496],[1.3,1.065,.451,.281],[2.2,1.129,.381,.115],[2.612,1.37,.39,.01]],0xc94725)
      for(let i=0;i<4;i++){
        fruit(.942+i*.312,1.243-.021*i,.338,.136,.141,.13,0xe47725)
        fruit(1.101+i*.301,2.618+.004*i,.229,.146,.192,.138,0xe57725)
      }
    })
  }


  function freighter(x,z) {
    at(x,-.008,z,.09,()=>{
      const t=chapter===7?red:iron
      fruit(0,-.109,0,1.501,.381,.55,post)
      for(const d of sides) {
        rope([[-1.55,.373,0],[-.791,.186,d*.433],[.144,.172,d*.482],[1.153,.264,d*.392],[1.511,.366,0]],.076,t,16)
        rope([[-1.454,.238,0],[-.831,.047,d*.422],[.21,.014,d*.493],[1.19,.136,d*.391],[1.451,.239,0]],.11,post,15)
      }
      for(let j=-2;j<=2;j++)box(j*.463,.373,-.014,.431,.323,.624,0xd2954a,9)
      for(let j=0;j<29;j++)fruit(rand()*1.938-.96,.551+rand()*.119,rand()*.453-.19,.109,.119,.111,j%3===0?red:brass)
      tube(-.274,.982,0,.024,.042,1.931,post,9)
      const canvas=(d,c)=>{
        const sail=new T.BufferGeometry(),pts=[],idx=[],tx=[]
        for(let k=0;k<=9;k++) {
          const p=k/9,r=.017+(d===1?1.27:.873)*(p**.94)
          for(let j=0;j<=3;j++) {
            const s=j/3
            pts.push(-.274+d*(r*s+.036),1.827-.97*p+.11*s*p,.034+.115*(1+sin(p*pi))*sin(s*pi)*p)
            tx.push(s,1-p)
            const a=k*4+j
            if(j<3&&k<9)idx.push(...(d===1?[a,a+4,a+1,a+1,a+4,a+5]:[a,a+1,a+4,a+1,a+5,a+4]))
          }
        }
        sail.setAttribute('position',new T.Float32BufferAttribute(pts,3))
        sail.setAttribute('uv',new T.Float32BufferAttribute(tx,2))
        sail.setIndex(idx);sail.computeVertexNormals()
        part(sail,c,0,0,0,1,1,1,d===1?8:0)
      }
      canvas(1,cream);canvas(-1,t)
      box(-.076,1.921,0,.424,.135,.038,red)
      rope([[-1.55,.357,0],[-.951,.883,0],[-.274,1.887,0],[.542,.981,0],[1.44,.371,0]],.014,post,14)
    })
  }
  function winch(x,z) {
    at(x,0,z,.18,()=>{
      tube(0,.103,0,1.352,1.418,.83,post,16,2)
      for(const d of sides){
        tube(d*.756,1.046,0,.116,.199,1.247,iron,10)
        tube(d*.756,1.691,0,.169,.146,.071,brass,10)
      }
      part(tubeForm(1,17),post,0,1.236,.13,.455,2.147,.455,9,0,0,pi/2)
      for(const d of sides) {
        part(tubeForm(1,17),iron,d*.946,1.236,.13,.674,.19,.674,0,0,0,pi/2)
        part(tubeForm(1,10),brass,d*1.143,1.236,.13,.169,.31,.169,0,0,0,pi/2)
      }
      for(let j=0;j<14;j++)part(rail,j%2?0x995020:brass,(j-6.5)*.122,1.236,.13,.476,.476,.49,0,0,pi/2)
      for(const d of sides)for(let i=0;i<13;i++) {
        const k=i/12
        part(rail,i%2?iron:post,d*(.55+1.311*k),1.116-.816*sin(k*pi*.76)+.3*k,.586+1.264*k,
          .151,.075,.102,0,i%2*.97,-.73*d,d*(-.61+1.24*k))
      }
    })
  }
  function belfry(x,y,z,s) {
    at(x,y,z,0,()=>{
      origin.scale(new T.Vector3(s,s,s))
      tube(0,.314,0,.377,.611,.626,0xcd4470,22,11)
      fruit(0,.59,0,.421,.34,.421,0xd9576a)
      tube(0,.046,0,.668,.664,.074,brass,20)
      part(rail,brass,0,.909,0,.179,.192,.276)
      for(let i=0;i<12;i++) {
        const a=i*pi/6,h=.24+.28*rand()
        const u=sin(a)*.58,v=cos(a)*.58
        rope([[u,0,v],[u+.11,-h*.5,v-.09],[u+.09,-h,v+.139]],.028,0xf7888a)
        fruit(u+.09,-h,v+.139,.049,.05,.049,brass)
      }
      tube(0,-.147,0,.046,.043,.29,post)
      fruit(0,-.31,0,.121,.128,.125,brass)
    })
  }
  function drownedPost() {
    const paths=[]
    function mailbox(x,z,s,yaw,pitch,roll,c) {
      at(x,-.26,z,yaw,()=>{
        origin.multiply(new T.Matrix4().makeRotationFromEuler(rot.set(pitch,0,roll)))
        origin.scale(new T.Vector3(s,s,s))
        const edge=0xffb76a
        tube(0,.42,0,.477,.514,1.85,c,24)
        for(const y of [.038,1.11,1.33]){
          tube(0,y,0,.513,.532,.054,brass,24)
          tube(0,y-.047,0,.519,.518,.03,iron,24)
        }
        fruit(0,1.372,0,.517,.237,.517,c)
        tube(0,1.377,0,.544,.563,.062,edge,24)
        tube(0,1.6,0,.119,.169,.053,brass,12)
        fruit(0,1.67,0,.089,.091,.089,edge)
        box(0,.898,.45,.705,.224,.11,edge)
        box(0,.902,.511,.644,.14,.02,0x170c24)
        part(slab,c,0,1.024,.521,.769,.061,.286,0,.176)
        box(0,.471,.47,.628,.478,.067,brass)
        part(panel,cream,0,.471,.507,.603,.457,1,12)
        for(const d of sides) {
          const a=d*1.514
          part(panel,cream,sin(a)*.518,.663,cos(a)*.518,.527,.392,1,12,0,a)
          for(let i=0;i<4;i++){
            const u=d*(.71+.535*i)
            fruit(.48*sin(u),1.212,.48*cos(u),.032,.032,.032,edge)
          }
        }
        // Limpets on the rim of the half-buried lid.
        for(let k=0;k<7;k++){
          const a=.93+.283*k,r=.03+rand()*.071
          tube(.378*sin(a),1.529,.378*cos(a),r*.55,r,r*1.52,0xfaa590,7)
          tube(.378*sin(a),1.53+r*.77,.378*cos(a),r*.36,r*.36,.01,iron,7)
        }
      })
    }
    function reef(x,z,s,c){
      at(x,-.282,z,rand()*.78-.39,()=>{
        origin.scale(new T.Vector3(s,s,s))
        for(let i=0;i<4;i++){
          const a=i*2.44
          fruit(.38*cos(a),-.12,.32*sin(a),.44,.23+.26*rand(),.55,i%2?0x155068:0x194362,a)
        }
        for(let k=0;k<7;k++){
          const a=k*2.4,h=.32+rand()*.62,u=sin(a)*h,v=cos(a)*h
          fruit(.41*u,.11+.38*h,.41*v,.101,.52*h,.064,
            [0x28b7ac,0x24a0ac,0x177988][k%3],a-pi/2,-.55)
        }
        // Branches fork like coral, ending in pale porcelain polyps.
        const dx=rand()<.5?1:-1
        rope([[0,0,0],[.07,.46,0],[-.09,.72,-.02],[.014,1.04,0]],.044,c,7)
        for(let k=0;k<5;k++){
          const d=k%2?dx:-dx,h=.29+.118*k,u=d*(.49-.065*k),v=rand()*.151
          rope([[(.5-k*.23)*.087,h,0],[u,h+.139,v],[u+.03,h+.343,v]],.036,c,5)
          fruit(u+.03,h+.347,v,.045,.059,.044,0xffce85)
        }
      })
    }
    if(theatre){
      // Remains of the sorting hall. The collapsed arches obscure the old
      // horizon and the small mail slots disappear into the blue behind them.
      box(0,3.28,-11.97,30,8.2,.19,0x134569)
      for(let i=-5;i<=5;i++) {
        const x=i*1.766+.679,h=1.316+.219*cos(i*2.7)
        tube(x,h*.5-.241,-7.94,.234,.341,h,0x257484,12,13)
        tube(x,h-.24,-7.94,.378,.379,.153,0x46ada4,12)
        tube(x,h-.126,-7.94,.321,.344,.063,brass,12)
        const arc=[]
        for(let j=0;j<=8;j++)arc.push([x+.883*(1-cos(j*pi/8)),h-.199+1.51*sin(j*pi/8)+.219*(cos((i+1)*2.7)-cos(i*2.7))*j/8,-7.94])
        rope(arc,.174,0x286080,12)
        rope(arc.map(([a,b])=>[a,b+.135,-7.843]),.039,0x6bb7ad,12)
        for(let k=0;k<4;k++)box(x+.606+k*.21,.084,-9.461,.215,1.917,.23,0x4099ae,13)
        fruit(x,-.31,-7.21,1.171,.59,.874,0x184361)
      }
      for(const d of sides){
        mailbox(d*3.15,-5.128+d*.18,1.024+d*.082,-d*.24,-.29+d*.16,-d*.333+.113,d<0?0xd33c49:0xd46934)
        mailbox(d*1.676,-6.57,.787-d*.139,-d*.51,-.41,d*.22,d<0?0x278f9a:0xb14556)
        mailbox(d*5.116,-4.867,.814,-d*.81,-.38,d*.39,0x508eae)
        reef(d*1.418,-5.846,.571,0x7985eb)
        reef(d*2.326,-5.632,.926-d*.176,0xb76688)
        reef(d*4.417,-4.853,1.129+d*.114,0xff696f)
        reef(d*3.288,-3.476,.557,0x7985eb)
        paths.push([d*2.316,.876+d*.063,-4.455,.359],[d*1.374,1.267-d*.17,-5.36,.261],[d*3.547,.251,-3.744,.187])
      }
      belfry(-.21,.847,-6.174,.771)
      paths.push([.139,1.847,-5.64,.361])
    }else{
      const end=height*.5
      for(const d of sides){
        const x=d*(far-.726)
        for(let i=-2;i<=2;i++) {
          const z=i*(.27*height+.46)
          reef(x+d*(.17+rand()*.514),z,.817+rand()*.29,i%2?0xf38268:0xad73be)
          if(i%2)mailbox(x-d*.144,z-.526,.839,-d*.26,-.752,d*i*.39,i*d<0?0xc64851:0xd8832e)
          else paths.push([x-d*.267,.428,z,.32+.091*rand()])
        }
        for(const k of sides) {
          const z=d*(end+(d<0?1.131:2.12))
          mailbox(k*(width*.26),z,.852,k*.556,-.766,k*.217,d*k<0?0xcd3855:0x366598)
          reef(k*(width*.26+.89),z,.956,0x8175c9)
          reef(k*(width*.26-.771),z+d*.465,.874,0xf39461)
          reef(k*(width*.37),z+d*2.377,1.069,0xce6194)
          paths.push([k*(width*.119),.395,z-d*.553,.401])
        }
        belfry(d*.097,.486,d*(end+3.446),1.14)
      }
    }
    voices(group,paths,theatre)
  }
  function landmark() {
    // Low nested headlands break up the horizon in the wide camera.
    // Nest the colours of today's district inside the line of the coast.
    for(let j=-3;j<=3;j++) {
      const h=1.74+.69*cos(j*2.26)
      fruit(j*1.741,-.31,-13.56,2.233,h,1.063,iron)
    }
    for(let k=-9;k<=9;k++){
      const rise=.21+rand()*.49,x=.654*k
      const z=-11.18-.52*rand()
      fruit(x,-.161,z-.231,.93,rise+.327,.81,0x67706c,.22)
      fruit(x,-.183,z+.434,.66,rise*.51,.644,0x8d7057,.17)
      box(x,rise*.5,z,.545,rise+.31,.504,wall,5+k%2)
      part(truss(),wall,x,rise+.136,z,.567,.193,.516)
      for(const d of sides)box(x+.161*d,rise+.233,z,.403,.071,.607,roof,0,0,-d*.543)
      if(k%2)fruit(x+.223,.26+rise*.28,z+.223,.228,.307,.233,0x315842,.27)
    }
    if(chapter===0||chapter===7)headland()
    if(chapter===0||chapter===3||chapter===5) {
      hills(1.466,-7.217,.844,0xaa7051)
      light(1.439,-7.217,1.211)
    }
    if(chapter===1||chapter===7)freighter(chapter===7?.806:-.016,chapter===7?-5.36:-6.4)
    if(chapter===2||chapter===6)winch(.057,-6.459)
    if(chapter===3)for(let k=0;k<19;k++) {
      const x=rand()*5.223-2.71,z=-6.124-rand()*2.71
      const h=.569+rand()*2.776
      part(tubeForm(.17,5),k%2?0xbce5f8:0xdfedff,x,.104,z,.68,h,.657,0,0,.61,-.41+rand()*.8)
    }
    if(chapter===5) {
      for(const [x,z,h] of [[-1.13,-6.5,1.45],[.246,-8.644,2.485]]) {
        hills(x,z,1.306,roof);light(x,z,h)
      }
    }
  }
  const back=theatre?-5.52:-height*.5-4.35,far=width*.5+1.68
  const offset=(location%7-3)*.151
  if(theatre==='coast'){
    // An entire waterfront is one atlas mesh. Leave the channel between the quays open.
    const side=location%2?1:-1
    const yaw=-side*pi/2
    for(let j=0;j<6;j++){
      const z=5.3-j*2.18+rand()*.26
      const x=side*(1.62+rand()*.87+Math.abs(j-2)*.18)
      // The shop fronts, planters and barrels share a stepped quay. Keep
      // the coping below their feet, clear of the boats alongside.
      const loading=chapter===1||chapter===2
      const lip=x-side*(loading?2.39:1.67),depth=Math.abs(lip-x)+.97
      const masonry=chapter===3?0xb8ddf2:chapter===4?0x496078:chapter===6?0x75433a:0xaf7558
      box(lip+side*depth*.5,-.31,z,depth,.52,2.27,masonry)
      for(let q=-2;q<=2;q++){
        const f=z+q*.437
        box(lip+side*.157,-.086,f,.438,.176,.432,chapter===3?0xe8fbff:q%2?wall:cream)
        if(q%2===0)box(lip+side*.08,-.27,f,.318,.256,.43,masonry)
      }
      for(const q of sides){
        tube(lip-side*.088,.012,z+q*.786,.05,.068,.49,post,7)
        tube(lip-side*.088,.148,z+q*.786,.062,.064,.068,cream,7)
      }
      if(chapter===4){
        if(j%3===0)belfry(x,.14,z,1.14+rand())
        else if(j%3===1)shop(x,z,1.76,2.21+rand(),j+chapter,yaw)
        else for(let k=-2;k<=2;k++){
          const qx=x+.34*k,h=1.47+rand()*1.9
          tube(qx,h*.5,z,.092,.142,h,0x31546f,10)
          fruit(qx,h,z,.22,.39,.22,k%2?0xd9526f:0xe59738,.52*k)
        }
      }else if((chapter===1||chapter===7)&&j%3===1)at(x,0,z,yaw,()=>freighter(0,0))
      else if((chapter===2||chapter===6)&&j%3===2)at(x,0,z,yaw,()=>winch(0,0))
      else if(chapter===5&&j%2===1)light(x,z,3.55+1.37*rand())
      else if(chapter===3&&j%2===0)hills(x,z,3.55,0x94d8f4)
      else if(chapter===6&&j===3)at(x,0,z+6.5,.1,headland)
      else if(j===2&&location%3===0)light(x,z,3.76)
      else if(j===2&&location%3===1)winch(x,z)
      else shop(x,z,1.85+rand()*.19,1.51+rand()*1.95,j+chapter,yaw+rand()*.25-.12)
      if(j%2===0)pot(x-side*1.37,.01,z,.63+rand()*.6,j)
      if(chapter===3)for(let a=0;a<4;a++)part(tubeForm(.02,6),a%2?0xe5f9ff:0x90c9df,x-side*(1.08+rand()*.55),.325,z+rand(),.56,rand()*2+.86,.51,0,.18,-.17,.38*side)
      if((j===1||j===4)&&chapter!==4&&chapter!==3)spareBoat(x-2.75*side,z,yaw+(j===1?.8:-.4),j===1?red:iron)
      if(chapter===1||chapter===2)for(let b=0;b<3;b++)barrel(x-side*(1.61+b*.28),z+.41,.71+rand()*.45)
    }
    if(chapter!==4)ribbons(side*.55,4.36,side*.792,-4.07,2.62,2.86,13)
  }else if(chapter===4){
    drownedPost()
  }else if(theatre){
    landmark()
    for(const d of sides){
      for(let i=0;i<4;i++){
        const x=d*(2.783+1.892*i)+offset
        shop(x,back+i*.185-rand()*.411,1.877+rand()*.077,1.99+rand()*1.16,chapter+2*i+(d+1)/2,-d*.103)
      }
      hills(d*4.62,back+.74,1.25,0xb46d48)
    }
    spareBoat(-2.926+offset,-2.945,1.036,iron)
    ribbons(-2.747+offset,back+.991,2.688+offset,back+1.017,2.457,2.48,18)
    if(chapter===3)for(let i=0;i<9;i++)tube(-1.351+rand()*3.251,-.256,-4.873-rand()*1.11,.012,.334,.56+rand()*.381,0xcaeaff,5)
  }else{
    for(let i=-4;i<=4;i++)if(i!==1){
      shop(i*1.964+offset,back-.863*rand(),1.949,1.777+rand()*1.621,i+5,rand()*.116-.058)
    }
    hills(2.1+offset,back+.45,1.25,0xc98456)
    light(2+offset,back+.781,3.332)
    spareBoat(-1.66+offset,back+2.78,1.12,iron)
    for(const d of sides){
      const x=d*far
      dock(x,d)
      for(let i=0;i<4;i++)shop(x+d*2.314,(1.5-i)*2.03,1.96,1.164+rand()*1.465,i+chapter,-d*pi/2)
      for(let k=0;k<3;k++){
        const rx=d*(width*.5+.641-k*1.074),rz=height*.5+2.273+k*.943
        hills(rx,rz,1.35,0xc28a64)
        if(d===1||k===0)pot(rx,.223,rz,.87+k*.16,k%2)
        else {
          box(rx,-.044,rz,1.096,.466,1.153,0xbe8451,2)
          box(rx,.186,rz,1.154,.112,1.223,cream,8)
          barrel(rx,rz,.06)
        }
      }
      if(chapter===5)light(x+d*.247,.56,2.854)
      if(chapter===2||chapter===6) for(let j=0;j<21;j++)part(rail,j%2?post:iron,x-.5*d,.244,j*.272-2.451,.123,.193,.167,0,pi/2,j%2*.837)
      if(chapter===3)for(let i=0;i<11;i++)tube(x-d*(.83+rand()*.39),-.284,rand()*height-height*.5,.026,.336,.651+rand()*.531,0xd7faff,5)
    }
    ribbons(-width*.54,height*.5+4.827,width*.54,height*.5+4.827,.999,1.037,12)
    for(const d of sides)tube(d*width*.54,.295,height*.5+4.827,.047,.065,1.52,post,7)
  }
  if(chapter===6)for(let k=0;k<18;k++){
    const x=(k%2?1:-1)*(theatre?2.087+rand()*2.236:far-.78+rand()*.247)
    let z=theatre?back+1.753+rand()*.23:rand()*height-height*.5
    if(!theatre&&Math.abs(z-Math.sign(x)*1.595)<.855)z=-z
    rope([[x,-.5,z],[x+.18,.1,z],[x-.09,.35,z],[x,.2+rand(),z]],.055,k%4?0xf78458:0xffbe63)
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  for(const [key,array,size] of [['position',vertices,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,size))
  const town=new T.Mesh(geometry,new T.MeshPhongMaterial({map:waterfrontAtlas(),vertexColors:true,shininess:19,specular:0x30261b}))
  town.castShadow=town.receiveShadow=true
  group.add(town)
  return group
}
