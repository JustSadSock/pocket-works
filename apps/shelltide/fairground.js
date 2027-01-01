// Brass inlays and hanging targets built around the live physics deck.
import * as T from './three.js'
import {arc,isFair} from './fair.js'
const {PI,sin,cos,abs,min,max}=Math
const tau=2*PI
const ink=0x143045,gold=0xffac24,cream=0xfff6bb,mint=0x43ffd4
const colors=[0xee371e,0x077bdf]
const skins=['#df361b','#0865c5']
const paper='#fff1c3'

function inlay(type,i=0){
  const page=document.createElement('canvas')
  page.width=page.height=512
  const c=page.getContext('2d')
  c.translate(256,256)
  const path=(d,fill)=>{c.fillStyle=fill;c.fill(new Path2D(d))}
  const disc=(x,y,r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  const rect=(w,h,r,fill)=>{c.fillStyle=fill;c.beginPath();c.roundRect(-w/2,-h/2,w,h,r);c.fill()}
  const dark='#13293b',brass='#ffb036'
  if(type==='court'){
    rect(512,512,55,dark);rect(503,503,48,'#bd6e22');rect(493,493,42,'#fce487')
    const g=c.createRadialGradient(-48,-98,4,0,0,337)
    g.addColorStop(0,'#268783');g.addColorStop(1,'#073147')
    rect(482,482,38,g)
    for(let n=0;n<4;n++){
      path('M-220 -182L-220 -220H-181L-194 -214H-213L-213 -193Z','#f6c774')
      for(let j=-4;j<5;j++)disc(j*41,-228,2.5,paper)
      c.rotate(PI/2)
    }
    for(let j=-3;j<=3;j++){
      c.fillStyle='#86cbac3c';c.fillRect(j*59-1,-215,2,430);c.fillRect(-215,j*59-1,430,2)
    }
    disc(0,0,146,'#9ff4c83a');disc(0,0,137,'#184255')
    for(let k=0;k<8;k++){
      path('M-27 -28L0 -131L28 -28L0 -9Z','#377a72')
      path('M0 -131L28 -28L0 -9Z','#225766')
      c.rotate(PI/4)
    }
    disc(0,0,24,'#499886')
  }else if(type==='rail'){
    rect(505,283,127,dark);rect(496,270,124,brass);rect(485,247,114,paper)
    rect(473,232,105,skins[i])
    for(let k=0;k<2;k++){
      for(const x of [110,162]){
        c.save();c.translate(x,0)
        path('M-20 -62L36 0L-20 62H-54L-2 0L-54 -62Z',paper)
        c.restore()
      }
      c.rotate(PI)
    }
    disc(0,0,55,dark);disc(0,0,47,brass);disc(0,0,39,skins[i])
    if(i)path('M-28 -17L0 5L28 -17V18H-28Z M-23 -22H23L0 -3Z',paper)
    else{disc(0,0,24,paper);disc(6,0,17,skins[i]);disc(3,4,9,paper)}
  }else{
    disc(0,0,252,dark);disc(0,0,239,brass);disc(0,0,219,skins[i])
    disc(0,0,188,paper);disc(0,0,173,skins[i])
    for(let k=0;k<12;k++){disc(0,204,8,paper);c.rotate(PI/6)}
    path('M-138 1L0 -124L138 1L91 29L28 -27L28 104H-28V-27L-91 29Z',paper)
  }
  const tex=new T.CanvasTexture(page)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

export function fairground(scene){
  const root=new T.Group()
  let last=null,update=()=>{}
  const geometries=new Map(),materials=new Map()
  function mesh(parent,id,shape,mat,x,y,z){
    if(!geometries.has(id))geometries.set(id,shape())
    if(!materials.has(mat))materials.set(mat,typeof mat==='string'?
      new T.MeshBasicMaterial({map:inlay(...mat.split(':').map((s,i)=>i?+s:s)),transparent:true,depthWrite:false}):
      new T.MeshStandardMaterial({color:mat,roughness:.37,metalness:mat===gold?.24:.04,
        emissive:mat===mint?0x155e51:mat===gold?0x67320a:0}))
    const m=new T.Mesh(geometries.get(id),materials.get(mat))
    m.position.set(x,y,z)
    m.castShadow=m.receiveShadow=typeof mat==='number'
    parent.add(m)
    return m
  }
  function token(g,c,x,y,z,r,h=r,d=r){
    const m=mesh(g,'bead',()=>new T.SphereGeometry(1,22,16),c,x,y,z)
    m.scale.set(r,h,d)
    return m
  }
  function ring(g,c,x,y,z,r,t=.043){
    const id='ring'+r+':'+t
    const m=mesh(g,id,()=>new T.TorusGeometry(r,t,7,44),c,x,y,z)
    m.rotation.x=PI/2
    return m
  }
  function plane(g,c,x,y,z,w,d=w){
    const m=mesh(g,'tile',()=>new T.PlaneGeometry(),c,x,y,z)
    m.rotation.x=-PI/2;m.scale.set(w,d,1)
    return m
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group()
    g.position.set(x,y,z);parent.add(g)
    return g
  }
  function bead(g){
    const pearl=group(g)
    token(pearl,cream,0,0,0,.36)
    ring(pearl,gold,0,0,0,.35,.033).rotation.x=1.28
    token(pearl,0xffffff,-.135,.17,.246,.072)
    const shade=token(g,ink,0,.087,0,.38,.014,.31)
    return (x,y,z,t)=>{
      pearl.position.set(x,y,z)
      pearl.rotation.y=t*2.2
      shade.position.set(x,.088,z)
      shade.scale.x=shade.scale.z=.36/(.82+y*.32)
    }
  }
  function counter(g,a){
    const lights=a.course.map((_,j)=>{
      const x=(j-(a.course.length-1)*.5)*.65,z=-a.d*.5+.29
      token(g,ink,x,.115,z,.284,.125)
      ring(g,gold,x,.191,z,.21,.034)
      return token(g,mint,x,.21,z,.182,.077)
    })
    return ()=>lights.forEach((v,j)=>{v.visible=j<a.beat})
  }
  function machine(a){
    const g=group(root,a.x,a.y+.076,a.z),count=counter(g,a)
    const board=plane(g,'court',0,.005,0,6.12)
    board.renderOrder=1
    const pearl=bead(g)
    const cup=group(g)
    ring(cup,ink,0,.08,0,.64,.094)
    ring(cup,gold,0,.16,0,.62,.071)
    ring(cup,cream,0,.12,0,.47,.026)
    const spark=ring(cup,mint,0,.13,0,.87,.04)
    for(let i=0;i<8;i++){
      const k=i*tau/8
      token(cup,gold,cos(k)*.74,.125,sin(k)*.74,.066)
    }
    const rails=[0,1].map(i=>{
      const side=group(g,i?4.75:-4.75,.032,0)
      plane(side,'rail:'+i,0,0,0,4.22)
      const glow=ring(side,mint,0,.045,0,1.03,.049)
      return {side,glow}
    })
    return t=>{
      count()
      const coord=a.course[a.beat]
      cup.visible=!!coord
      if(coord)cup.position.set(coord[0],0,coord[1])
      cup.rotation.y=t*.9
      spark.scale.setScalar(.89+.12*sin(t*4.7))
      pearl(a.ball.x,.445,a.ball.z,t)
      for(const [i,{side,glow}] of rails.entries()){
        side.rotation.y=(i^+a.reverse)*PI/2
        glow.visible=a.lit[i]&&cup.visible
      }
    }
  }
  function catchGame(a){
    const g=group(root,a.x,a.y+.067,a.z),count=counter(g,a)
    const pearl=bead(g)
    const ends=a.course.map(([x,z,i])=>{
      const at=group(g,x,0,z)
      plane(at,'jump:'+i,0,.012,0,2.47)
      const cue=ring(at,gold,0,.12,0,1.37,.064)
      const crown=ring(at,colors[i],0,1.12,0,1.21,.058)
      return {at,cue,crown}
    })
    const trail=Array.from({length:9},()=>token(g,cream,0,0,0,.067))
    return t=>{
      count()
      for(const [j,{at,cue,crown}] of ends.entries()){
        at.visible=a.beat===j
        cue.scale.setScalar(1+(1-min(1,a.flight))*.42)
        crown.position.y=.67+.11*sin(t*5)+min(1,a.flight)*.5
      }
      const point=arc(a)
      pearl(point.x-a.x,a.beat===ends.length?.47:point.y-a.y,point.z-a.z,t)
      for(const [i,m] of trail.entries()){
        const flight=a.flight-(i+1)*.035
        m.visible=flight>0&&a.beat<ends.length
        if(m.visible){
          const p=arc({...a,flight})
          m.position.set(p.x-a.x,p.y-a.y,p.z-a.z)
        }
      }
    }
  }
  function boat(a,sim){
    const g=group(root,a.x,a.y+.059,a.z),count=counter(g,a)
    const rails=[0,1].map(i=>{
      const arm=group(g)
      plane(arm,'rail:'+i,0,.033,0,5.1,3.9)
      const glow=ring(arm,mint,0,.086,0,1.13,.044)
      return {arm,glow}
    })
    const gates=a.course.map(([x],j)=>{
      const gate=group(root,x,a.y,a.oz-(j+1)*6.8)
      for(const sign of [-1,1]){
        const buoy=group(gate,sign*5.25,0,-1.64)
        token(buoy,gold,0,-1.52,0,.44,1.34)
        token(buoy,ink,0,-.34,0,.53,.23)
        token(buoy,cream,0,.17,0,.095,1.75)
        for(const k of [-.38,.24,.86])token(buoy,0xd34b22,0,k,0,.106,.27)
        token(buoy,gold,0,1.92,0,.19)
        ring(buoy,cream,0,-2.6,0,.92,.07)
      }
      return gate
    })
    const hoop=group(root)
    ring(hoop,ink,0,0,0,1.23,.129).rotation.x=.26
    ring(hoop,gold,0,0,.066,1.24,.088).rotation.x=.26
    const latch=ring(hoop,mint,0,0,.117,1.11,.071)
    latch.rotation.x=.26
    const basket=group(g)
    ring(basket,gold,0,0,0,.88,.099)
    const pearl=token(basket,cream,0,.17,0,.247)
    const vane=group(g)
    const wing=mesh(vane,'triangle',()=>new T.ConeGeometry(.39,.79,3),gold,0,0,0)
    wing.rotation.z=-PI/2
    const outline=mesh(vane,'arrowEdge',()=>new T.ConeGeometry(.5,1.11,3),ink,0,-.112,-.055)
    outline.rotation.z=-PI/2
    return t=>{
      count()
      g.position.set(a.x,a.y+.105,a.z)
      const goal=a.course[a.beat]
      hoop.visible=vane.visible=basket.visible=!!goal
      gates.forEach((gate,j)=>{gate.visible=j>=a.beat;gate.position.y=a.y+sin(2.3*t+j)*.09})
      for(const [i,{arm,glow}] of rails.entries()){
        arm.position.z=a.rudder===i?1.64:-1.64
        const helm=a.rudder===i
        glow.position.x=helm||!goal?0:goal[1]
        glow.visible=!!goal&&a.lit[i]&&(helm?abs(goal[0]-a.x)<1.04:abs(sim.players[i].x-a.x-goal[1])<.94)
      }
      if(!goal)return
      hoop.position.set(goal[0],a.y+1.27,a.oz-(a.beat+1)*6.8)
      const delta=goal[0]-a.x
      latch.visible=abs(delta)<1.04
      basket.position.set(goal[1],.164,-1.64)
      pearl.position.y=.29+.12*sin(3*t)
      vane.visible=!latch.visible
      vane.position.set(Math.sign(delta)*(2.61+.16*cos(t*5)),.49,1.64)
      vane.rotation.y=delta<0?PI:0
    }
  }
  function load(sim){
    last=sim;root.clear()
    const actors=sim.land.filter(isFair).map(a=>a.table?machine(a):a.volley?catchGame(a):boat(a,sim))
    if(actors.length)scene.add(root)
    else root.removeFromParent()
    return t=>{for(const tick of actors)tick(t)}
  }
  return {
    update(sim,dt,reduced){
      if(last!==sim)update=load(sim)
      update(reduced?0:sim.time)
    },
    dispose(){
      root.removeFromParent();root.clear()
      for(const g of geometries.values())g.dispose()
      for(const m of materials.values()){m.map?.dispose();m.dispose()}
    }
  }
}
