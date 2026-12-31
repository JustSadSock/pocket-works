// The rain organ is built like a music box. The glazed base, switches,
// bells and opening fan are separate castings. Tubes take the actual
// paths of the sound, including the two elevations at a crossing.
import * as T from './three.js'
import {crab} from './cast.js'
import {sea} from './glaze.js'
import {seasons,harbour} from './harbour.js'

const {PI,sin,cos,min,max,hypot,abs,exp}=Math,turn=PI*2
const pitch=2.68,top=.255,radius=pitch/2,drumZ=4.89
const brass=0xe9a143,gold=0xffcf6c,copper=0xb9612b,walnut=0x722e25,umber=0x432a31
const ink=0x162a43,pine=0x155566,reef=0x15878a,milk=0xffebbc,pearl=0xfff7de
const lacquer=[0xda3922,0x1671c4],shine=[0xff7554,0x58e1ff],dark=[0x9e221e,0x193c88]
const xdir=[0,1,0,-1],zdir=[-1,0,1,0]
const clamp=(v,l,h)=>min(h,max(l,v))
const width=15.24,depth=12.42
function inlay(){
  const canvas=document.createElement('canvas')
  const w=1536,h=1248
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')
  let seed=7357
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  g.fillStyle='#482d37';g.fillRect(0,0,w,h)
  for(let i=0;i<24;i++){
    const y=i*52,offset=i%3*126
    for(let x=offset-378;x<w;x+=378){
      g.fillStyle=['#126275','#165a6b','#19586b','#1e5c6c','#185269'][Math.floor(rand()*5)]
      g.fillRect(x+1,y+1,376,50)
      g.fillStyle='#f7efb02a';g.fillRect(x+1,y+2,376,2)
      for(let j=0;j<21;j++){
        g.fillStyle=j%2?'#00212d29':'#9df7e919'
        g.beginPath();g.ellipse(x+44+rand()*290,y+rand()*49,8+rand()*51,.3+rand(),0,0,turn);g.fill()
      }
      g.fillStyle='#071c31aa'
      for(const k of [10,368]){g.beginPath();g.arc(x+k,y+27,2.58,0,turn);g.fill()}
    }
  }
  g.translate(w/2,h/2)
  g.scale(w/width,h/depth)
  function circle(x,z,r,clr,size){
    g.beginPath();g.arc(x,z,r,0,turn);g.lineWidth=size;g.strokeStyle=clr;g.stroke()
  }
  for(let i=0;i<15;i++){
    const x=(i%5-2)*pitch,z=(Math.floor(i/5)-1)*pitch
    g.save();g.translate(x,z)
    g.fillStyle='#0c2d46bd'
    g.beginPath();g.arc(0,0,1.22,0,turn);g.fill()
    circle(0,0,1.204,'#eab1608c',.018)
    circle(0,0,.97,'#c3fbef41',.022)
    for(let j=0;j<20;j++){
      g.rotate(PI/10)
      g.strokeStyle='#a5ddd136';g.lineWidth=.024
      g.beginPath();g.moveTo(0,.28);g.quadraticCurveTo(.19,.6,0,.94);g.stroke()
      g.fillStyle='#fabc6b95';g.fillRect(-.023,1.1,.046,.064)
    }
    g.strokeStyle='#eab16c80';g.lineWidth=.032
    g.beginPath();for(let j=0;j<86;j++){const a=j*.18;g.lineTo(j*.005*cos(a),j*.005*sin(a))}g.stroke()
    g.restore()
  }
  for(const side of [-1,1]){
    g.save();g.scale(side,1)
    for(let i=0;i<31;i++){
      const z=-5.56+i*.368
      circle(7.02,z,.064,'#ecbc6775',.019)
      g.fillStyle='#f7d98e88';g.fillRect(6.896,z-.019,.28,.038)
    }
    for(const z of [-1.34,1.34]){
      for(const x of [1.34,4.02]){
        g.save();g.translate(x,z);g.rotate(PI/4)
        g.fillStyle='#ffd08083';g.fillRect(-.086,-.086,.172,.172)
        for(let i=0;i<4;i++){
          g.rotate(PI/2);g.beginPath();g.ellipse(.26,0,.132,.049,0,0,turn);g.fill()
        }
        g.restore()
      }
    }
    g.restore()
  }
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}

function flowPath(mask,from,to){
  const a=xdir[from],b=zdir[from],x=xdir[to],z=zdir[to]
  const elbow=(mask===3||mask===6||mask===12||mask===9)
  if(to===-1)return new T.LineCurve3(new T.Vector3(0,top,drumZ-pitch-.62),new T.Vector3(0,top,radius))
  if(elbow){
    const v=new T.Vector3(a*radius,top,b*radius),w=new T.Vector3(x*radius,top,z*radius)
    return new T.CubicBezierCurve3(v,new T.Vector3(a*.22,top,b*.22),new T.Vector3(x*.22,top,z*.22),w)
  }
  if(mask===15&&a)return new T.CatmullRomCurve3([
    new T.Vector3(a*radius,top,0),new T.Vector3(a*.65,top+.084,0),
    new T.Vector3(0,top+.31,0),new T.Vector3(x*.65,top+.084,0),new T.Vector3(x*radius,top,0)])
  return new T.CatmullRomCurve3([new T.Vector3(a*radius,top,b*radius),new T.Vector3(0,top,0),new T.Vector3(x*radius,top,z*radius)])
}

export function chimeworks(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(),trash=new Set()
  const palette=seasons[4],water=sea(palette),browser=typeof document!=='undefined'
  const city=browser?harbour(18,13,4,54):null
  if(city)scene.add(city)
  const keep=value=>(trash.add(value),value)
  water.position.y=-.89
  const key=new T.DirectionalLight(0xffe2b4,2.11)
  key.position.set(-7,14,8);key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  key.shadow.normalBias=.014
  Object.assign(key.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:41})
  const edge=new T.DirectionalLight(0xa0fff4,1.34)
  edge.position.set(2,7,-10)
  scene.add(water,key,edge,new T.HemisphereLight(0xffeed9,0xfc91af,1.27))
  scene.background=new T.Color(0x21627a)
  scene.fog=new T.Fog(0x33829a,29,47)
  const shapes=new Map(),paints=new Map()
  function shape(ctor,...args){
    const mark=ctor.name+JSON.stringify(args)
    if(!shapes.has(mark))shapes.set(mark,keep(new ctor(...args)))
    return shapes.get(mark)
  }
  const lit=keep(new T.MeshPhongMaterial({vertexColors:true,shininess:31,specular:0x493629}))
  function material(c){
    if(c.isMaterial)return c
    if(!paints.has(c))paints.set(c,keep(new T.MeshPhongMaterial({color:c,specular:0x634b31,shininess:32})))
    return paints.get(c)
  }
  function enamel(color,opacity=1){
    return keep(new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}))
  }
  const lantern=enamel(0xfffaac),green=enamel(0x91ffcf),black=enamel(ink)
  const amber=enamel(0xffc248),light=shine.map(c=>enamel(c)),shade=enamel(0x170919,.31)
  const add=(root,m,x=0,y=0,z=0)=>{root.add(m);m.position.set(x,y,z);return m}
  const group=(root,...pos)=>add(root,new T.Group(),...pos)
  function solid(root,g,c,x,y,z,u=1,v=u,w=u){
    const mesh=add(root,new T.Mesh(g,material(c)),x,y,z)
    mesh.scale.set(u,v,w)
    mesh.castShadow=mesh.receiveShadow=!mesh.material.isMeshBasicMaterial
    return mesh
  }
  const rod=(p,c,x,y,z,r,h,rz=r)=>solid(p,shape(T.CylinderGeometry,1,1,1,20),c,x,y,z,r,h,rz)
  const ball=(p,c,x,y,z,r,h=r,d=r)=>solid(p,shape(T.SphereGeometry,1,12,8),c,x,y,z,r,h,d)
  const box=(p,c,x,y,z,w,h,d)=>solid(p,shape(T.BoxGeometry,1,1,1),c,x,y,z,w,h,d)
  const ring=(p,c,x,y,z,r,k=.045)=>solid(p,shape(T.TorusGeometry,r,k,6,r<.22?13:r<.59?21:32),c,x,y,z)
  const hoop=(...a)=>{const o=ring(...a);o.rotation.x=-PI/2;return o}
  const hub=(p,c,x,y,z,r)=>{const m=solid(p,shape(T.CircleGeometry,r,40),c,x,y,z);m.rotation.x=-PI/2;return m}
  const spun=(p,c,x,y,z,v)=>solid(p,shape(T.LatheGeometry,v.map(([r,h])=>new T.Vector2(r,h)),32),c,x,y,z)
  function arc(p,c,r,...corners){
    const line=new T.CatmullRomCurve3(corners.map(([x,y,z])=>new T.Vector3(x,y,z)))
    return solid(p,shape(T.TubeGeometry,line,corners.length*4,r,7,false),c,0,0,0)
  }
  // Collapse all solid details of a moving part to one indexed draw.
  function cast(root){
    root.updateWorldMatrix(true,true)
    const local=root.matrixWorld.clone().invert(),parts=[]
    root.traverse(m=>{
      if(!m.isMesh)return
      const g=m.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(local,m.matrixWorld))
      const count=g.attributes.position.count
      if(!g.index)g.setIndex(Array.from({length:count},(_,i)=>i))
      const rgb=new Float32Array(count*3)
      for(let j=0;j<count;j++)m.material.color.toArray(rgb,j*3)
      g.setAttribute('color',new T.BufferAttribute(rgb,3))
      g.deleteAttribute('uv')
      parts.push(g)
    })
    const hull=keep(T.mergeGeometries(parts))
    root.clear();solid(root,hull,lit,0,0,0)
    parts.forEach(g=>g.dispose())
    return root
  }
  const cabinet=group(scene)
  const board=keep(new T.MeshPhongMaterial({color:0xfff5e9,shininess:8,specular:0x152a3c}))
  if(browser)board.map=keep(inlay())
  const plate=solid(scene,shape(T.PlaneGeometry,width,depth),board,0,0,0)
  plate.rotation.x=-PI/2
  solid(cabinet,shape(T.RoundedBoxGeometry,width+.15,.89,depth+.2,3,.19),walnut,0,-.46,0)
  for(const d of [-1,1]){
    for(const [z,w] of [[6.14,.14],[6.03,.058]])box(cabinet,brass,0,.021,z*d,width+.1,.084,w)
    box(cabinet,gold,d*7.52,.051,0,.12,.14,depth+.14)
    box(cabinet,copper,d*7.41,.01,0,.071,.03,depth)
    for(const z of [-5.79,5.79]){
      const x=7.31*d
      spun(cabinet,brass,x,.04,z,[[.36,0],[.38,.09],[.25,.13],[.16,.35],[.26,.46],[.25,.52],[.001,.52]])
      ball(cabinet,reef,x,.59,z,.173)
    }
    for(let n=0;n<7;n++){
      const z=(n-3)*1.32,x=d*(8.36+.27*cos(n*1.19)),h=1.25+.98*cos(n*.55)
      arc(cabinet,copper,.166,[d*7.53,-.37,z],[x,-.33,z],[x,.33,z],[x,h,z])
      for(const y of [.26,h-.1])hoop(cabinet,gold,x,y,z,.178,.036)
      spun(cabinet,brass,x,h,z,[[.161,0],[.199,.15],[.263,.23],[.369,.29],[.36,.33],[.30,.29],[.15,.09],[.121,0]])
      rod(cabinet,umber,x,h+.18,z,.185,.05)
      hoop(cabinet,gold,x,h+.32,z,.35,.042)
    }
    for(let j=0;j<3;j++){
      const x=d*(4.37+j*.59),z=4.69+.35*cos(j*2)
      hoop(cabinet,gold,x,.046,z,.34,.04)
      rod(cabinet,walnut,x,.024,z,.314,.035)
      for(let n=-2;n<=2;n++)box(cabinet,brass,x+n*.111,.067,z,.04,.055,.52-.042*n*n)
    }
    arc(cabinet,brass,.108,[d*7.45,.1,4.7],[d*7.18,.15,5.38],[d*6.59,.13,5.65],[d*6.25,.17,5.35],[d*6.44,.18,5.14])
    ball(cabinet,reef,d*6.44,.17,5.14,.153)
  }


  // A gilded fan of speaking tubes frames four independent bells. Ebony
  // and ivory keys on the lip count up the completed calls.
  for(let n=-11;n<=11;n++){
    const x=.62*n,z=-6.53-.28*cos(n*.53),h=2.35+1.06*cos(.54*n)+1.11*exp(-.22*n*n)
    rod(cabinet,n%2?brass:copper,x,h/2-.27,z,.237,h+.54)
    for(const y of [.31,h-.54,h-.04])hoop(cabinet,gold,x,y,z,.24,.046)
    box(cabinet,ink,x,h-.33,z+.224,.24,.23,.068)
    box(cabinet,brass,x,h-.41,z+.27,.29,.071,.1).rotation.x=.2
    rod(cabinet,umber,x,h+.03,z,.207,.024)
  }
  box(cabinet,pine,0,.12,-5.68,width,.27,1.13)
  box(cabinet,copper,0,.22,-5.16,width,.22,.123)
  box(cabinet,gold,0,.34,-5.16,width,.08,.135)
  const bells=[]
  for(const id of [0,1,3,4]){
    const x=(id-2)*pitch,z=-4.97
    const cradle=group(scene,x,0,z),hood=group(cradle,0,1.83,0)
    const fixed=group(cradle)
    arc(fixed,copper,.1,[-1.01,0,0],[-1.01,1.34,0],[-.74,1.96,0],[0,2.2,0],[.74,1.96,0],[1.01,1.34,0],[1.01,0,0])
    for(const d of [-1,1]){
      for(const y of [.22,.49,1.29])hoop(fixed,gold,d*1.01,y,0,.124)
      ball(fixed,brass,d*.72,1.919,0,.13)
    }
    rod(fixed,walnut,0,.27,.35,.133,.94).rotation.x=PI/2
    rod(fixed,gold,0,.27,.713,.176,.13).rotation.x=PI/2
    cast(fixed)
    // Split casting leaves the swinging skirt independent of its hammer.
    const body=spun(hood,gold,0,-1.26,0,[[.001,.135],[.642,.122],[.758,.072],[.765,.151],[.62,.255],
      [.514,.42],[.455,.719],[.403,.883],[.33,.98],[.181,1.05],[.139,1.2],[.001,1.21]])
    hoop(hood,brass,0,-1.134,0,.735,.067)
    for(const [r,y] of [[.565,-.901],[.46,-.64],[.36,-.324]])hoop(hood,gold,0,y,0,r,.036)
    ring(hood,brass,0,-.018,0,.188,.08)
    ball(hood,gold,0,-1.34,0,.22,.26,.22)
    const face=group(hood,0,-.76,.428)
    face.rotation.x=-.68
    ball(face,ink,0,0,0,.32,.32,.088)
    ring(face,gold,0,0,.026,.303,.038)
    const symbol=[ring(face,lantern,0,0,.09,.152,.049),box(face,lantern,0,0,.08,.267,.267,.041)]
    symbol[1].rotation.z=PI/4
    const halo=hoop(cradle,green,0,.29,.24,.92,.055)
    bells.push({id,cradle,hood,body,symbol,halo})
  }
  // Three lenses open in succession with the call.
  const clock=group(scene,0,.41,-5.12)
  clock.rotation.x=-.47
  const lens=[]
  for(let j=0;j<3;j++){
    const x=(j-1)*.66
    ring(clock,brass,x,.93,.42,.32,.071)
    lens.push(ball(clock,black,x,.93,.42,.27,.27,.26))
  }
  ring(clock,gold,0,.94,.29,1.051,.061)
  ball(clock,pine,0,.94,.02,1.07,1.07,.39)
  const crowns=Array.from({length:4},(_,id)=>{
    const x=(id-1.5)*.427
    box(cabinet,ink,x,.07,5.42,.398,.16,.95)
    const key=box(scene,milk,x,.175,5.42,.348,.131,.91)
    return key
  })
  const gain=Array.from({length:4},(_,id)=>{
    const x=(id-1.5)*.42
    ring(cabinet,brass,x,.35,4.54,.169,.04).rotation.x=-.93
    return ball(scene,black,x,.36,4.56,.147)
  })
  const pads=[-1,1].map((d,i)=>{
    const x=d*pitch,z=drumZ
    rod(cabinet,copper,x,.105,z,.973,.21)
    hoop(cabinet,gold,x,.19,z,.973,.068)
    rod(cabinet,lacquer[i],x,.191,z,.9,.137)
    hoop(cabinet,milk,x,.265,z,.757,.028)
    if(i)box(cabinet,milk,x,.269,z,.62,.035,.62).rotation.y=PI/4
    else hoop(cabinet,milk,x,.269,z,.39,.102)
    for(let j=0;j<12;j++)ball(cabinet,brass,x+.89*cos(j*turn/12),.28,z+.89*sin(j*turn/12),.056)
    rod(cabinet,shine[i],x,.245,z-.865,.16,.34).rotation.x=PI/2
    const pulse=hoop(scene,light[i],x,.322,z,1.046,.086)
    const sign=group(scene,x,.44,z)
    const arrow=group(sign)
    for(const side of [-1,1]){
      const shaft=box(arrow,lantern,side*.205,.38,0,.583,.16,.169)
      shaft.rotation.z=side*-.687
    }
    box(arrow,lantern,0,.12,0,.154,.49,.167)
    const bar=box(sign,light[i],0,.28,0,.8,.187,.14)
    return {sign,pulse,arrow,bar}
  })
  cast(cabinet)

  const masks=new Map()
  function curve(m,a,b){
    const id=[m,a,b].join()
    if(!masks.has(id))masks.set(id,flowPath(m,a,b))
    return masks.get(id)
  }
  const routesByCurve=new Map()
  function tube(path,r){
    if(!routesByCurve.has(path))routesByCurve.set(path,new Map())
    const byWidth=routesByCurve.get(path)
    if(!byWidth.has(r))byWidth.set(r,keep(new T.TubeGeometry(path,14,r,8,false)))
    return byWidth.get(r)
  }
  const library=new Map()
  function wheel(t){
    const key=[t.mask,t.owner,t.link!==-1].join()
    if(library.has(key))return library.get(key).clone()
    const root=new T.Group(),m=t.mask,who=t.owner
    const gear=t.link!==-1
    if(gear){
      rod(root,brass,0,.064,0,1.123,.073)
      for(let n=0;n<16;n++){
        const a=n*PI/8
        box(root,gold,1.164*sin(a),.064,1.164*cos(a),.166,.105,.17).rotation.y=a
      }
    }
    rod(root,who===-1?umber:dark[who],0,.046,0,1.103,.092)
    rod(root,who===-1?pine:lacquer[who],0,.105,0,1.062,.087)
    hoop(root,gear?gold:brass,0,.122,0,1.054,gear?.057:.031)
    if(who>=0){
      hoop(root,milk,0,.147,0,.792,.026)
      for(let j=0;j<4;j++){
        const a=PI/4+j*PI/2,x=.91*sin(a),z=.91*cos(a)
        if(who)box(root,pearl,x,.153,z,.152,.044,.152).rotation.y=a
        else hoop(root,pearl,x,.156,z,.074,.026)
      }
    }
    const dirs=[0,1,2,3].filter(d=>m&(1<<d))
    if(dirs.length===2)solid(root,tube(curve(m,...dirs),.161),milk,0,0,0)
    if(m===15)for(let j=0;j<2;j++)solid(root,tube(curve(m,j,j+2),.154),milk,0,0,0)
    if(dirs.length===3){
      ball(root,milk,0,top,0,.193)
      for(const d of dirs){
        const a=PI*d/2
        const barrel=rod(root,milk,sin(a)*.67,top,-cos(a)*.67,.158,1.34)
        barrel.rotation.set(-PI/2,-a,0,'YXZ')
      }
    }
    for(const d of dirs){
      const barrel=group(root,0,top,0)
      barrel.rotation.set(-PI/2,-PI*d/2,0,'YXZ')
      rod(barrel,brass,0,1.09,0,.203,.137)
      rod(barrel,gold,0,1.248,0,.223,.097)
      rod(barrel,walnut,0,1.326,0,.151,.036)
    }
    cast(root)
    library.set(key,root)
    return root.clone()
  }
  const levers=[0,1].map(i=>{
    const groupRoot=group(scene)
    const guide=hoop(groupRoot,light[i],0,.354,0,1.172,.062)
    const arm=new T.CatmullRomCurve3(Array.from({length:18},(_,j)=>{
      const a=PI*(.95-j*.061)
      return new T.Vector3(1.175*cos(a),.45,1.175*sin(a))
    }))
    const stroke=solid(groupRoot,shape(T.TubeGeometry,arm,20,.062,6,false),lantern,0,0,0)
    const tip=solid(groupRoot,shape(T.ConeGeometry,.159,.37,9),lantern,1.12,.45,-.32)
    tip.rotation.x=-PI/2
    return {groupRoot,guide,stroke,tip}
  })
  const musicians=[0,1].map(i=>{
    const actor=add(scene,crab(i))
    actor.scale.setScalar(1.36)
    const shadow=hub(scene,shade,0,.169,0,.598)
    const mark=hoop(scene,light[i],0,.367,0,.55,.04)
    return {actor,shadow,mark,floor:.278}
  })
  const drops=new T.InstancedMesh(shape(T.SphereGeometry,1,7,5),enamel(pearl),112)
  drops.frustumCulled=false;keep(drops);scene.add(drops)
  const point=new T.Object3D(),v=new T.Vector3()
  let count=0
  function glow(x,y,z,r){
    if(count>=112)return
    point.position.set(x,y,z);point.scale.setScalar(r);point.updateMatrix()
    drops.setMatrixAt(count++,point.matrix)
  }


  const joins=Array.from({length:3},()=>{
    const joint=group(scene)
    // The gold link is offset from the pipe. Its two screws only span
    // mechanically paired wheels, even in a bank of adjacent gears.
    for(const d of [-1,1]){
      box(joint,copper,0,.131,d*.442,.669,.101,.202)
      box(joint,gold,0,.186,d*.442,.614,.044,.126)
      for(const sign of [-1,1])ball(joint,umber,sign*.226,.216,d*.442,.056)
    }
    return cast(joint)
  })
  let wheels=[],routes=[],streamers=[],active
  const underlay=group(scene)
  function wire(tiles,network){
    underlay.clear()
    routes=network.paths.map(({id,from,to,i})=>{
      const t=tiles[id],path=curve(t.mask,from,to)
      const ribbon=solid(underlay,tube(path,.073),light[i],t.x,.177,t.z)
      return {ribbon,path,t,to}
    })
    streamers=network.ends.map(({id,to,i,source})=>{
      const t=tiles[id]
      const x=t.x+xdir[to]*radius,z=t.z+zdir[to]*radius
      const fan=group(underlay,x,.404,z)
      const sign=source?-1:1
      fan.rotation.y=-PI*to/2+(source?PI:0)
      for(let k=0;k<3;k++){
        const pin=ball(fan,light[i],(k-1)*.128,.04,-.14,.048,.064,.19)
        pin.rotation.y=(1-k)*.57
      }
      return {fan,x,z,to,sign,id}
    })
  }
  function tune(tiles,stage,network){
    for(const wheel of wheels)wheel?.root.removeFromParent()
    wheels=tiles.map(t=>{
      if(!t.mask)return
      const root=add(scene,wheel(t),t.x,0,t.z)
      return {root,orientation:0}
    })
    for(const b of bells){
      const n=stage.bells[b.id]
      b.cradle.visible=n!==-1
      if(n!==-1){
        b.body.material=material(lacquer[n])
        b.symbol.forEach((m,j)=>m.visible=j===n)
      }
    }
    joins.forEach((joint,i)=>{
      const edge=stage.links[i]
      joint.visible=!!edge
      if(!edge)return
      const a=tiles[edge[0]],b=tiles[edge[1]]
      joint.position.set((a.x+b.x)*.5,0,(a.z+b.z)*.5)
      joint.rotation.y=a.x===b.x?PI/2:0
    })
    active=tiles
    wire(tiles,network)
  }
  function twist(t,network){
    wheels[t.id].orientation-=PI/2
    if(t.link!==-1)wheels[t.link].orientation+=PI/2
    wire(active,network)
  }
  function placeCamera(ratio){
    const half=max(7.1,8.46/ratio)
    Object.assign(camera,{left:-half*ratio,right:half*ratio,top:half+.13,bottom:-half+.13,near:.1,far:70})
    camera.position.set(0,20,14)
    camera.lookAt(0,.58,0)
    camera.updateProjectionMatrix()
  }
  let previous=0
  function draw(s,tiles,network,stage,drums,period,ratio,quiet,dt){
    const t=quiet?0:s.time,now=stage.calls[s.call]||0
    if(previous!==ratio){previous=ratio;placeCamera(ratio)}
    water.material.uniforms.time.value=t
    count=0
    for(const w of wheels){
      if(!w)continue
      const delta=w.orientation-w.root.rotation.y
      if(abs(delta)>.012){
        w.root.rotation.y+=delta*(quiet?1:1-exp(-27*dt))
      }else w.root.rotation.y=w.orientation
      w.root.position.y=quiet?0:.075*sin(PI*clamp(abs(delta)/1.57,0,1))-(s.stage?.56:0)*max(0,1-s.elapsed*4.4)
    }
    const visible=!s.stage||quiet||s.elapsed>.15
    underlay.visible=visible
    if(underlay.visible){
      for(const {path,t:p,to,ribbon} of routes){
        const w=wheels[p.id]
        ribbon.visible=to===-1||abs(w.root.rotation.y-w.orientation)<.2
        if(quiet||!ribbon.visible)continue
        const speed=to===-1?2.81:1.67
        path.getPoint((t*speed)%1,v)
        glow(v.x+p.x,v.y+.196,v.z+p.z,.114)
      }
      for(const {x,z,to,sign,fan,id} of streamers){
        const w=wheels[id]
        fan.visible=abs(w.root.rotation.y-w.orientation)<.2
        const gap=quiet?0:.12+.11*sin(12.33*t)
        fan.position.x=x+xdir[to]*gap*sign
        fan.position.z=z+zdir[to]*gap*sign
        fan.position.y=.493+gap*.45
      }
    }
    for(const b of bells){
      if(!b.cradle.visible)continue
      const i=stage.bells[b.id],on=network.ok[b.id]
      const ringing=on&&(s.beat<0||!!(now&(1<<i)))
      b.hood.rotation.z=quiet?0:ringing?.19*cos(11*t+i):.027*sin(t*2.72+b.id)
      b.symbol[i].material=on?green:lantern
      b.halo.visible=on
      if(!on||quiet)continue
      const x=b.cradle.position.x
      for(let j=0;j<4;j++){
        const f=(t*1.23+j/4)%1,a=turn*f+j*.63
        glow(x+sin(a)*.81,.52+1.61*f,-4.83+.57*cos(a),.091*(1-f*.65))
      }
    }
    for(let i=0;i<4;i++){
      crowns[i].material=i<=s.stage?green:material(milk)
      gain[i].visible=i<stage.calls.length
      gain[i].material=i<s.call?green:i===s.call?amber:black
    }
    for(let i=0;i<3;i++)lens[i].material=s.finished||s.phrase?green:s.beat>=i?i===2?green:lantern:black
    s.players.forEach((p,i)=>{
      const {actor,shadow,mark}=musicians[i],home=drums[i]
      const near=hypot(p.x-home.x,p.z-home.z)<1.31
      const pad=pads[i],plate=home.z,hit=s.reply&(1<<i),answer=now&(1<<i)
      pad.pulse.visible=s.locked
      pad.pulse.material=hit?green:light[i]
      pad.pulse.scale.setScalar(quiet?1:near?1+.11*sin(t*7):1.15+.16*sin(t*5.82))
      pad.sign.visible=s.locked&&!s.finished&&!s.phrase
      pad.arrow.visible=!!answer
      pad.bar.visible=!answer
      pad.arrow.children.forEach(m=>m.material=s.beat===2?green:lantern)
      pad.sign.position.y=near?2.57+p.y*.8+(quiet?0:.14*sin(8*t)):.58
      pad.sign.position.z=plate-.24
      pad.sign.rotation.x=-.7
      let best=1.56,tool
      for(const tile of tiles){
        const d=hypot(tile.x-p.x,tile.z-p.z)
        if(tile.owner===i&&d<best){best=d;tool=tile}
      }
      const glint=levers[i].groupRoot
      glint.visible=!!tool&&!s.locked
      if(glint.visible){
        glint.position.set(tool.x,0,tool.z)
        glint.rotation.y=quiet?0:-.45*sin(t*5.49)
      }
      const speed=min(1,hypot(p.vx,p.vz)/6.56)
      const mus=musicians[i]
      let support=near?.278:.035
      for(const tile of tiles){
        const dx=p.x-tile.x,dz=p.z-tile.z,r=hypot(dx,dz)
        if(r>1.63||!tile.mask)continue
        const weight=clamp((1.54-r)*2.5,0,1)
        let h=.137
        for(let d=0;d<4;d++){
          if(!(tile.mask&(1<<d)))continue
          const along=dx*xdir[d]+dz*zdir[d],side=abs(dx*zdir[d]-dz*xdir[d])
          if(along<0)continue
          const arch=tile.mask===15&&d%2?.31*max(0,1-along):0
          h=max(h,.137+(.269+arch)*clamp((.698-side)*1.9,0,1))
        }
        support=max(support,weight*h)
      }
      mus.floor+=(support-mus.floor)*(quiet||!dt?1:1-exp(-dt*21))
      const floor=mus.floor
      shadow.position.set(p.x,floor+.014,p.z)
      shadow.scale.setScalar(1.17-.27*p.y)
      mark.position.set(p.x,floor+.183,p.z)
      actor.position.set(p.x,p.y+floor+.013,p.z)
      actor.rotation.set(quiet?0:-p.vy*.018,p.facing,p.hit*.24,'YXZ')
      actor.scale.y=1.36-(quiet?0:.12*p.land)
      const spin=p.turning/.154
      const motion={dt,land:p.land,stride:p.distance,reduced:quiet,air:p.grounded?0:1,
        side:(cos(p.facing)*p.vx-sin(p.facing)*p.vz)/6.56,forward:speed,rise:p.vy*.113,
        turn:spin,reach:spin,event:spin?'lever':s.finished?'win':'',phase:spin?1-spin:s.closing,
        lookY:near&&s.locked?.75:-.36}
      actor.userData.pose({time:t,speed,house:i,action:p.action,hit:p.hit,motion,mood:s.flash||s.finished?'happy':p.hit?'shock':'calm'})
    })
    if(!quiet&&(s.flash||s.finished)){
      const g=s.finished?s.closing*1.45:1-s.flash
      for(let i=0;i<38;i++){
        const o=drums[i%2],a=i*2.39,w=.33+g*2.6
        glow(o.x+w*sin(a),.45+(4+i%9)*g-8*g*g,o.z+w*cos(a),.084*(1-g))
      }
    }
    drops.count=count
    drops.visible=count>0
    if(count)drops.instanceMatrix.needsUpdate=true
  }
  function dispose(){
    for(const m of trash)m.dispose()
    for(const root of [city,water])root?.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    scene.traverse(m=>{if(m.name==='Smile'&&m.isMesh)m.geometry.dispose()})
    key.shadow.dispose()
    scene.clear()
  }
  return {scene,camera,draw,tune,turn:twist,dispose}
}
