// Enamel dials and brass capstans for the working parts of the quays.
// Every mark is in the world. Neither printer nor pressure valve needs a
// text prompt, and the same shapes are legible with colour disabled.
import * as T from './three.js'
import {wanted,reader,interval,hoistReady} from './sluices.js'

const {PI,sin,cos,max,min,abs}=Math
const tau=2*PI
const brass=0xffba53,iron=0x253e54,cream=0xffefba,celadon=0x2ccaa4
const fore=['#f45833','#299be6','#1fa787','#e49b21']
const shade=['#9f231e','#104491','#125659','#8d410c']
const tones=[0xf94e2c,0x2689ef]
function stamp(c,side,mark){
  const disk=(x,y,r,color)=>{
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
  }
  const enamel=c.createLinearGradient(32,0,202,263)
  enamel.addColorStop(0,fore[side]);enamel.addColorStop(.49,fore[side]);enamel.addColorStop(1,shade[side])
  const metal=c.createLinearGradient(0,0,0,256)
  for(const [f,s] of [[0,'#ffedae'],[.22,'#e6a955'],[.72,'#9a5123'],[1,'#ffc97a']])metal.addColorStop(f,s)
  disk(128,128,127,'#203447')
  disk(128,128,121,metal)
  disk(128,128,110,'#713423')
  disk(128,128,105,enamel)
  c.strokeStyle='#ffecb0';c.lineWidth=3
  c.beginPath();c.arc(128,128,97,0,tau);c.stroke()
  for(let i=0;i<12;i++){
    const a=i*PI/6,x=128+sin(a)*116,y=128+cos(a)*116
    disk(x,y,3.66,'#884421');disk(x,y-1.4,2.6,'#ffefbb')
  }
  // Cut the moon out of brass and stamp the sun with eight diamond rays.
  c.fillStyle='#fff2bc';c.shadowColor='#6d251f';c.shadowBlur=2;c.shadowOffsetY=5
  if(mark===0){
    disk(128,128,43,'#ffe99e')
    for(let i=0;i<8;i++){
      c.save();c.translate(128,128);c.rotate(tau*i/8)
      c.beginPath();c.moveTo(0,86);c.lineTo(-12,62);c.lineTo(0,52);c.lineTo(12,62);c.closePath()
      c.fill();c.restore()
    }
  }else if(mark===1){
    c.beginPath()
    c.moveTo(128,53);c.bezierCurveTo(11,59,47,223,153,197)
    c.quadraticCurveTo(191,186,202,142);c.bezierCurveTo(147,181,75,101,128,53);c.fill()
    c.beginPath()
    c.moveTo(165,60);c.lineTo(174,86);c.lineTo(199,95);c.lineTo(174,103)
    c.lineTo(165,127);c.lineTo(156,103);c.lineTo(132,95);c.lineTo(156,86);c.fill()
  }else{
    c.strokeStyle='#fff5ce';c.lineWidth=21;c.lineCap='round';c.lineJoin='round'
    c.beginPath();c.moveTo(67,132);c.lineTo(111,171);c.lineTo(189,87);c.stroke()
  }
}
function installation(root,parts,land){
  const trash=[],art=new T.Group()
  root.add(art)
  const keep=o=>{trash.push(o);return o}
  const face=keep(new T.PlaneGeometry(1,1)),paints=new Map()
  function badge(color,mark){
    const key=color*3+mark
    if(!paints.has(key)){
      const page=document.createElement('canvas')
      page.width=page.height=256
      stamp(page.getContext('2d'),color,mark)
      const skin=keep(new T.CanvasTexture(page))
      skin.colorSpace=T.SRGBColorSpace;skin.anisotropy=4
      paints.set(key,keep(new T.MeshBasicMaterial({map:skin,alphaTest:.31})))
    }
    return paints.get(key)
  }
  function mesh(geometry,material,x,y,z,size=1){
    const m=new T.Mesh(geometry,material)
    m.position.set(x,y,z);m.scale.setScalar(size);art.add(m);return m
  }
  // Fixed hardware is a single draw per court. The other instance set
  // carries the moving beads and the ratchet teeth that count the prints.
  const helper=new T.Object3D(),color=new T.Color()
  function batch(geometry,material,n){
    const m=keep(new T.InstancedMesh(keep(geometry),keep(material),n))
    m.count=0;m.frustumCulled=false;art.add(m)
    return {
      put(tint,x,y,z,sx,sy=sx,sz=sx,rx=0,rz=0){
        helper.position.set(x,y,z);helper.scale.set(sx,sy,sz)
        helper.rotation.set(rx,0,rz);helper.updateMatrix()
        m.setColorAt(m.count,color.setHex(tint));m.setMatrixAt(m.count++,helper.matrix)
      },
      reset(){m.count=0},
      flush(){
        m.visible=m.count>0
        if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
      }
    }
  }
  const metal=batch(new T.CylinderGeometry(1,1,1,16),new T.MeshPhongMaterial({shininess:32}),96)
  const beads=batch(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial(),104)
  function ring(p,r,tint){
    const m=mesh(keep(new T.RingGeometry(r-.083,r,60,1,PI*.5)),keep(new T.MeshBasicMaterial({color:tint,side:T.DoubleSide})),p.x,p.y+.166,p.z)
    m.rotation.x=-PI*.5
    return m
  }
  function progress(m,f){
    m.visible=f>0
    m.geometry.setDrawRange(0,6*Math.round(60*min(1,max(0,f))))
  }
  const actions=[]
  const ropePaint=keep(new T.MeshPhongMaterial({color:0xc1874b,shininess:12}))
  for(const p of parts){
    const a=land[p.base]
    if(p.lock==='press'){
      const pad=mesh(face,badge(p.who,p.note),p.x,p.y+.113,p.z,1.79)
      pad.rotation.x=-PI*.5
      const circle=ring(p,1.254,cream)
      actions.push(()=>{
        const side=p.active&&p.hit&&p.charge<0?3:p.active&&p.note===wanted(p)?2:p.who
        pad.material=badge(side,p.done?2:p.note)
        pad.position.y=p.y+(p.active?.121:.137)
        progress(circle,p.done?0:p.active?max(.04,p.charge):0)
      })
      if(p.note)continue
      // The porcelain sender on one roof can address the opposite roof.
      // A player follows their own colour even when the cases swap.
      const x=a.x+(p.who?1:-1)*.71,y=p.y+2.28,z=a.z-a.d*.5+.49
      metal.put(iron,x,p.y+1.14,z,.159,2.28,.159)
      for(const [off,w,h,tint] of [[.127,.42,.22,iron],[.25,.37,.09,brass],[.425,.25,.28,iron],[.64,.189,.11,brass],[.99,.213,.129,brass],[3.33,.145,.18,brass]])
        metal.put(tint,x,p.y+off,z,w,h,w)
      const angle=PI/2-.229
      metal.put(iron,x,y,z,1.035,.41,1.035,angle)
      metal.put(brass,x,y+.015,z+.08,1.065,.165,1.065,angle)
      const panel=mesh(face,badge(p.who,0),x,y+.052,z+.218,2.054)
      panel.rotation.x=-.229
      const countdown=ring(p,1.119,0xffdc63)
      countdown.position.copy(panel.position);countdown.rotation.x=panel.rotation.x
      const length=p.sequence.length
      for(let j=0;j<length;j++){
        const h=(j-(length-1)*.5)*.219
        metal.put(iron,x+h,y-1.191,z+.17,.133,.124,.134,PI/2)
      }
      actions.push((t,quiet)=>{
        const owner=reader(p),pulse=quiet?0:max(0,p.hit-(p.charge<0?.22:0))
        const error=p.charge<0&&p.hit>0
        panel.material=badge(p.done?2:owner,p.done?2:wanted(p,owner))
        panel.rotation.z=error?.28*min(1,pulse*5)*sin(42*t):0
        panel.scale.setScalar(2.054+pulse*.27)
        progress(countdown,p.window/interval(p))
        for(let j=0;j<length;j++){
          const h=(j-(length-1)*.5)*.219
          beads.put(j<p.notes?celadon:j===p.notes?brass:0x533328,x+h,y-1.191,z+.262,.082)
        }
        beads.put(error?0xff341b:p.done?celadon:tones[owner],x,y+1.221,z,.171)
      })
    }else if(p.lock==='sluice'){
      const arc=ring(p,1.255,brass)
      actions.push((t,quiet)=>{
        const live=p.notes===p.step||p.step===2&&p.notes===1
        arc.material.color.setHex(p.active||p.done?celadon:brass)
        progress(arc,p.done?0:live?1:0)
        if(live&&!quiet)arc.scale.setScalar(1+.066*sin(t*4))
      })
      if(p.span==null)continue
      const deck=land[p.span],sign=Math.sign(deck.z-p.z)
      const x=deck.x,z=a.z+sign*(a.d*.5-.192),y=a.y+.17
      const dx=Math.sign(x-p.x),corner=x-.43*dx
      const path=new T.CatmullRomCurve3([
        new T.Vector3(p.x+dx*1.14,y,p.z),new T.Vector3(p.x+dx*1.849,y,p.z),
        new T.Vector3(corner,y,p.z),new T.Vector3(x,y,p.z+.36*sign),new T.Vector3(x,y,z)
      ])
      mesh(keep(new T.TubeGeometry(path,36,.049,5,false)),ropePaint,0,0,0)
      metal.put(iron,x,y-.11,z,.313,.162,.312)
      metal.put(brass,x,y+.018,z,.25,.113,.25)
      if(deck.hoist){
        // The handspike is mechanically connected to the far lift.
        // Its glowing brass shuttle sits exactly at the operator's
        // horizontal target and travels in proportion to the rise.
        const stop={x,z:p.z,y:p.y},wheel=ring(stop,1.016,brass)
        const handspike=mesh(keep(new T.TorusGeometry(.747,.083,8,36)),ropePaint,x,p.y+.12,p.z)
        handspike.rotation.x=-PI/2
        metal.put(iron,x,p.y+.052,p.z,.828,.102,.828)
        metal.put(brass,x,p.y+.098,p.z,.344,.132,.344)
        const arrows=keep(new T.BufferGeometry())
        const vertices=[]
        for(const offset of [0,.675])for(const sign of [-1,1]){
          const points=[[0,0],[-.384,.405],[-.585,.405],[-.212,0]]
          for(const j of [0,1,2,0,2,3])vertices.push(dx*(points[j][0]+offset),0,points[j][1]*sign)
        }
        arrows.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
        const signal=mesh(arrows,keep(new T.MeshBasicMaterial({color:cream,side:T.DoubleSide})),0,p.y+.227,p.z)
        const glow=ring({x:p.x,z:p.z,y:p.y+.117},.37,cream)
        actions.push((t,quiet)=>{
          const live=deck.armed&&!p.done,ready=hoistReady(deck)
          signal.visible=live&&!ready
          signal.position.x=(x+p.x)*.5+(quiet?0:.247*dx*sin(t*6))
          glow.visible=live
          glow.position.x=p.x+(x-p.x)*deck.crank
          wheel.material.color.setHex(ready?celadon:live?cream:brass)
          progress(wheel,.06+.94*deck.crank)
          for(let j=0;j<8;j++){
            const angle=tau*(j/8+deck.crank*.391)
            beads.put(live?0xffda57:brass,x+.705*sin(angle),p.y+.18,p.z+.705*cos(angle),.083)
          }
          if(live)for(const sign of [-1,1]){
            const k=quiet?.6:((t*1.22)%1)
            const h=deck.y+.46+k
            for(let j=-2;j<=2;j++)beads.put(cream,x+sign*(deck.w*.5-.052),h-abs(j)*.142,deck.z+.15*j,.063)
          }
        })
      }
      const trail=Array.from({length:42},(_,j)=>path.getPointAt(j/41))
      actions.push((t,quiet)=>{
        const armed=p.notes>=p.step,live=p.done||p.next
        const col=live?0xffdd80:deck.wait?0xf74330:brass
        const pulse=quiet?0:Math.floor(14*t)
        if(!armed)return
        for(let i=0;i<5;i++){
          const v=trail[(i*8+(quiet?3:pulse))%42]
          beads.put(col,v.x,v.y+.061,v.z,live?.102:.071)
        }
        // Rails rise with the deck. When the pressure falls, they flash
        // before the wood leaves the player's feet.
        for(let i=0;i<6;i++)for(const d of [-1,1]){
          const flash=quiet?0:cos(8*t-i*.71)
          const danger=!live&&deck.wait>0
          const light=danger?0xff4627:live?0xffec9e:tones[1-p.who]
          const height=deck.y+.119
          if(height< -2.71)continue
          beads.put(light,x+d*(deck.w*.5-.127),height,deck.z+(i-2.5)*.889,
            .074,.066+.022*flash,.144)
        }
      })
    }else if(p.kind==='socket'){
      const wait=ring(p,1.216,0xffc52b)
      actions.push(()=>progress(wait,p.done?0:p.window/1.85))
    }
  }
  metal.flush()
  return {z:parts[0].z,tick(time,quiet,gap){
    art.visible=gap<29&&gap> -19
    if(!art.visible)return
    beads.reset()
    for(const fn of actions)fn(time,quiet)
    beads.flush()
  },dispose(){art.removeFromParent();for(const item of trash)item.dispose()}}
}

export function locks(scene){
  let current
  const gates=[]
  function dispose(){
    for(const g of gates)g.dispose()
    gates.length=0
  }
  function tick(sim,dt,t,reduced){
    if(current!==sim){
      dispose()
      current=sim
      const groups=new Map()
      for(const p of sim.things){
        if(!p.lock&&!(p.kind==='socket'&&p.twin!=null))continue
        const id=p.lock?p.link:-min(p.id,p.twin)-1
        if(!groups.has(id))groups.set(id,[])
        groups.get(id).push(p)
      }
      for(const parts of groups.values())gates.push(installation(scene,parts,sim.land))
    }
    const z=(sim.players[0].z+sim.players[1].z)/2
    for(const g of gates)g.tick(t,reduced,z-g.z)
  }
  return {tick,dispose}
}
