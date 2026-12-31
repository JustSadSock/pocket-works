import * as T from './three.js'

const {sin,cos,abs,min,max,sqrt,hypot,exp,PI}=Math
const unit=x=>min(1,max(0,x))

// Preserve the island batches. Only the affected ranges of each position
// buffer move. The very same vertices cast shadows in the depth pass.
export function rig(mesh,ranges){
  if(!ranges.length)return
  const p=mesh.geometry.attributes.position
  p.setUsage(T.DynamicDrawUsage)
  for(const r of ranges)r.rest=p.array.slice(r.start,r.end)
  mesh.userData.flex=ranges
}

function deform(buffer,r,time,wind,touchX,touchZ,load,wave,sideways,spin){
  const {x,y,z,size,style,rest,hand}=r
  const angle=.31*wave+.12*wind,sa=sin(angle),ca=cos(angle)
  const phase=4.35*time+z*1.86+x*.54
  const bendX=touchX+wind*.062+wave*hand*.18,bendZ=touchZ+sin(phase)*.037+.16*sideways
  for(let j=0;j<rest.length;j+=3){
    const a=rest[j]-x,b=rest[j+1]-y,c=rest[j+2]-z
    let u=a,v=b,w=c
    switch(style){
      case 'board': {
        const t=unit(1-(2*a/size)**2)
        v-=min(.037,(.016*load+.041*wave)*(.65+.35*t))
        break
      }
      case 'post': {
        const t=unit(b/size)
        u+=t*(.062*wave*hand+.035*touchX)
        w+=t*(.058*sideways+.034*touchZ)
        break
      }
      case 'rope': {
        const t=unit(1-(2*c/size)**2)
        u+=t*(.24*wave*hand+.18*touchX+.022*wind)
        v+=t*(.135*sideways+.033*sin(phase))
        break
      }
      case 'leaf': {
        const t=unit(b/size)
        // Bend towards the tips. Pull the bent blade down as it bows.
        const f=t*(.24+.76*t)
        u+=size*f*bendX;w+=size*f*bendZ
        v-=f*(.29*size*(bendX*bendX+bendZ*bendZ)+.31*(a*bendX+c*bendZ))
        break
      }
      case 'garland': {
        const t=unit(1-(2*a/size)**2)
        w+=t*(.17*wind+.23*wave+.047*sin(a*2-phase))
        v+=t*(.062*wind+.12*sideways)
        break
      }
      case 'flag': {
        const t=unit(a*hand/size),curl=phase*1.39-5.1*t+1.48*b/size
        w+=a*hand*(.174*sin(curl)+.134*wind+.33*sideways)
        v+=a*hand*(.049*sin(curl+.8)+.048*wind+.057*wave)
        u-=a*.036*(1+cos(2*curl))
        break
      }
      case 'sail': {
        const t=unit(abs(a)/size)*unit(b/size)
        w+=t*(.61*wind+.183*sin(phase-b))
        break
      }
      case 'sock': {
        const t=unit(hypot(a,c)/size)
        v+=t*(.118*sin(phase*1.66-3.2*t)+.071*wind+.18*wave)
        u+=t*.124*wind;w+=t*.108*cos(phase*.772)
        break
      }
      case 'ring':
        v=b*ca-c*sa;w=b*sa+c*ca
        break
      case 'fruit':
        v+=abs(.163*wave*(1+.5*sin(23*a+17*c)))
        u+=.033*wave*hand
        break
      case 'trampoline':
        v-=min(.065,.057*wave+.023*load)
        break
      case 'valve': {
        const q=spin+.23*wave
        const x1=a*cos(hand)+c*sin(hand)
        const offset=x1*(cos(q)-1)-b*sin(q)
        u+=offset*cos(hand);w+=offset*sin(hand)
        v=x1*sin(q)+b*cos(q)
        break
      }
    }
    buffer[r.start+j]=u+x
    buffer[r.start+j+1]=v+y
    buffer[r.start+j+2]=w+z
  }
}

// The wave reaches nearby planks first. Each contact has an origin fixed
// in deck space, so a boat can move while the ropes are still oscillating.
function articulate(m,time,sim,deck,pulses,reduced,near){
  const flex=m.userData.flex
  if(!flex)return
  let first=Infinity,last=0
  const p=m.geometry.attributes.position,now=sim?.time||0
  for(const r of flex){
    let load=0,wave=0,sideways=0,dx=0,dz=0,spin=0
    const {style,x,z}=r
    const board=style==='board',plant=style==='leaf'
    const cloth=style==='garland'||style==='flag'||style==='rope'||style==='sail'||style==='ring'||style==='sock'
    if(!reduced&&near&&deck){
      for(const player of sim.players){
        const a=x+deck.x-player.x,c=z+deck.z-player.z
        if(player.ground===deck.id)load+=board?unit(1.2-abs(c)*1.52):1
        if(board||player.fallen||abs(player.y-deck.y)>.98||abs(a)>1.69||abs(c)>1.74)continue
        const dist=hypot(a,c),k=unit(1.34-dist*.94)*.59/max(.37,dist)
        dx+=k*(a+.052*player.vx);dz+=k*(c+.052*player.vz)
      }
      for(const h of pulses){
        if(h.id!==deck.id)continue
        const d=board?abs(z-h.z):hypot(x-h.x,z-h.z)
        const age=now-h.t-d*.049
        if(age<0)continue
        const k=h.power*max(0,1-d/(board?2.45:4.3))
        const strength=k*exp(-age*(board?8.5:4.4))
        wave+=strength*sin(age*(board?29:17.5))
        sideways+=strength*sin(age*19.3+.36)
        if(style==='valve'&&h.blunt)spin+=h.power*unit(1-d/2.8)*PI*sin(PI*unit(age/.9))
      }
    }
    const live=!reduced&&(cloth||plant||abs(dx)+abs(dz)+abs(wave)+abs(sideways)+abs(spin)>.00015||load&&(board||style==='trampoline'))
    if(!live&&!r.awake)continue
    r.awake=live
    if(live){
      const wind=.73*sin(2.34*time-z*.88+x*.51)+.29*sin(5.06*time-x*.61+z*.22)
      deform(p.array,r,time,wind,dx,dz,load,max(-1,min(1,wave)),max(-1,min(1,sideways)),spin)
    }else p.array.set(r.rest,r.start)
    first=min(first,r.start);last=max(last,r.end)
  }
  if(last){
    p.clearUpdateRanges()
    p.addUpdateRange(first,last-first)
    p.needsUpdate=true
  }
}


// Radial ice fractures, chitin prints in wet sand, and paired ice runners.
// All marks share one transparent batch and one lazily painted texture.
let trailAtlas
function paintTrails(){
  if(trailAtlas)return trailAtlas
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  c.lineJoin=c.lineCap='round'
  c.translate(128,128)
  const branch=(pts,thickness)=>{
    for(const d of [-2,1]){
      c.beginPath();c.strokeStyle=d<0?'#3b8dbc':'#f9ffff'
      c.lineWidth=thickness
      for(const [x,y] of pts)c.lineTo(x+d,y)
      c.stroke()
    }
  }
  for(let n=0;n<8;n++){
    c.rotate(PI*.25)
    const end=95+16*cos(n*13.451),h=13*sin(n*2.16)
    branch([[0,0],[23,8],[38+h*.3,-6],[57,h],[69+h*.6,1],[end,h-12]],2.9)
    branch([[57,h],[64,16+h],[81+h,24],[92,35+h]],1.9)
    branch([[23,8],[29,17],[19,25]],2.1)
    if(n%2)branch([[38+h*.3,-6],[34,-19],[47,-39]],1.46)
  }
  c.translate(256,0)
  for(const d of [-1,1])for(let i=0;i<3;i++){
    c.save();c.translate(d*(69+i*5),59*(i-1));c.rotate(d*(.38*i-.5))
    for(const [w,y,color] of [[20,7,'#fff1bdd9'],[18,1,'#99552dc0'],[11,-6,'#76442db0']]){
      c.fillStyle=color;c.beginPath();c.ellipse(0,y,w,22,0,0,PI*2);c.fill()
    }
    c.restore()
  }
  c.translate(0,256)
  for(const d of [-1,1])for(const i of [-1,1]){
    const x=d*75+i*8
    branch([[x-1,-121],[x,0],[x+1,121]],4.8)
  }
  c.translate(-256,0)
  for(let i=0;i<25;i++){
    c.rotate(2.39996)
    c.fillStyle=i%2?'#fcfcfda0':'#fefdefce'
    c.beginPath();c.ellipse(23+72*sin(i*4.91),0,7,3,0,0,PI*2);c.fill()
  }
  const tex=trailAtlas=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function traces(root){
  const n=48,geo=new T.BufferGeometry()
  const coords=new T.BufferAttribute(new Float32Array(n*12),3).setUsage(T.DynamicDrawUsage)
  const ink=new T.BufferAttribute(new Float32Array(n*16),4).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(n*8),2).setUsage(T.DynamicDrawUsage)
  const order=[]
  for(let i=0;i<n;i++){
    const a=i*4
    order.push(a,a+2,a+1,a,a+3,a+2)
  }
  geo.setIndex(order);geo.setAttribute('position',coords);geo.setAttribute('color',ink);geo.setAttribute('uv',uv)
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({map:paintTrails(),vertexColors:true,transparent:true,depthWrite:false}))
  m.visible=m.frustumCulled=false;root.add(m)
  const marks=[],corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
  function add(p,a,t,style,size,len=size){
    const margin=min(a.w*.5-abs(p.x-a.x),a.d*.5-abs(p.z-a.z))-.12
    const k=unit(margin/max(size,len))
    if(k<.27)return
    if(style===0&&marks.some(q=>q.style===0&&hypot(q.x-p.x,q.z-p.z)<.89&&t-q.t<2))return
    const theta=style===0?t*6.771:style===3?Math.atan2(p.vx,p.vz):p.facing
    if(marks.length===n)marks.shift()
    marks.push({x:p.x,y:a.y+.019,z:p.z,theta,size:size*k,len:len*k,style,t,
      duration:style===0?3.38:style===1?6.2:style===3?1.39:.5})
  }
  function draw(t){
    let count=0
    for(let i=marks.length-1;i>=0;i--){
      const q=marks[i],u=(t-q.t)/q.duration
      if(u>=1){marks.splice(i,1);continue}
      const c=cos(q.theta),s=sin(q.theta)
      const alpha=unit((1-u)*2.56)*(q.style===3?.71:q.style===1?.52:q.style===0?.834:.65)
      const scale=q.style===0?.32+.68*unit(u*28):q.style===2?.6+u*.67:1
      for(const [dx,dz] of corners){
        const x=dx*q.size*scale,z=dz*q.len*scale
        coords.setXYZ(count,q.x+c*x+s*z,q.y,q.z+c*z-s*x)
        uv.setXY(count,.25+.5*(q.style&1)+dx*.244,.75-.5*(q.style>>1)-dz*.244)
        ink.setXYZW(count++,1,1,1,alpha)
      }
    }
    m.visible=count>0
    if(m.visible){
      geo.setDrawRange(0,count*1.5)
      ink.needsUpdate=coords.needsUpdate=uv.needsUpdate=true
    }
  }
  return {add,draw}
}

// Keep kinetic fragments sparse, local and brief. Leaves have much more
// drag and less weight than enamel chips. Each fleck bounces at most once.
function fragments(root){
  const maxCount=84,geo=new T.IcosahedronGeometry(1,0)
  const paint=new T.MeshLambertMaterial()
  const m=new T.InstancedMesh(geo,paint,maxCount)
  m.visible=m.frustumCulled=false
  root.add(m)
  const pose=new T.Object3D(),flecks=[]
  const hues=[[0x247764,0x90cb53,0xff6233,0xffd364],[0xebffff,0x7de6ff,0xb8feff],[0xffbf57,0xd59445,0xffedb8],[0xff8028,0xffbf17,0xc34117]]
    .map(row=>row.map(c=>new T.Color(c)))
  function burst(x,y,z,ground,t,type,count,force){
    for(let j=0;j<count;j++){
      const angle=t*9.616+j*2.39996,r=1.25+1.95*abs(sin(t*7+j*4.14)),leaf=type===0
      const u=sin(angle),w=cos(angle)
      if(flecks.length>=maxCount)flecks.shift()
      flecks.push({x:x+.15*u,y,z:z+.15*w,ground,t,u:u*r,w:w*r,angle,
        gravity:leaf?9:21,vy:(1.83+2.8*abs(cos(6*angle)))*(.58+force*.53),
        size:(leaf?.096:type===1?.081:type===3?.112:.057)*(.54+.46*abs(u)),type,
        hue:hues[type][j%hues[type].length],life:leaf?1.27:type===3?.83:.64})
    }
  }
  function draw(t){
    let i=0
    for(let k=flecks.length-1;k>=0;k--){
      const f=flecks[k],age=t-f.t
      if(age>=f.life){flecks.splice(k,1);continue}
      const g=f.gravity,leaf=!f.type,r=f.size*unit((f.life-age)*5),dy=f.y-f.ground
      const landing=(f.vy+sqrt(f.vy*f.vy+max(0,2*g*dy)))/g,b=max(0,age-landing)
      const a=age-b,fall=dy+f.vy*a-.5*g*a*a
      const h=fall+max(0,b*(g*landing-f.vy)*.35-.5*g*b*b)
      const travel=(1-exp(-(leaf?3.4:2.33)*(a+b*.56)))/(leaf?3.4:2.33)
      pose.position.set(f.x+f.u*travel+(leaf?.32*age:0),f.ground+h+.041,f.z+f.w*travel)
      const turn=f.angle+age*14.22
      pose.rotation.set(turn,turn*.58,-turn*1.03)
      pose.scale.set(r,leaf?r*.293:r*.754,leaf?r*1.41:r)
      pose.updateMatrix()
      m.setMatrixAt(i,pose.matrix);m.setColorAt(i++,f.hue)
    }
    m.visible=i>0;m.count=i
    if(i){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
  }
  return {burst,draw,dispose(){m.dispose()}}
}


export function flutter(m,time,reduced){
  articulate(m,time,null,null,null,reduced,false)
}

const motion=new Set(['land','dash','jump','bounce','fight','attack','hit','bump','drop','switch','pickup','foot'])
export function docklife(root,land){
  const marks=traces(root),bits=fragments(root),pulses=[],skates=[]
  let quiet=false
  function react(e,p,sim){
    if(quiet||!p||!motion.has(e.type))return
    const a=sim.land[e.platform??p.ground]
    if(!a?.active)return
    const now=sim.time,foot=e.type==='foot'
    const power=unit(e.intensity??(foot?.6:e.type==='drop'?.43:.84))*(foot?.45:1)
    const x=p.x-a.x,z=p.z-a.z
    const blunt=e.type==='fight'||e.type==='attack'||e.type==='dash'||e.type==='bounce'||e.type==='land'&&power>.66
    if(pulses.length>=20)pulses.shift()
    pulses.push({id:a.id,x,z,t:now,power,blunt})
    if(a.kind==='ice'&&!foot){
      if(blunt)marks.add(p,a,now,0,.63+.83*power)
      marks.add(p,a,now,2,.43+.37*power)
      bits.burst(p.x,a.y+.04,p.z,a.y,now,1,blunt?11:4,power)
    }
    if(a.kind==='sand'){
      marks.add(p,a,now,1,foot?.41:.52)
      bits.burst(p.x,a.y+.04,p.z,a.y,now,2,foot?3:9,power)
    }
    for(const r of land[a.id].userData.flex||[]){
      const leaf=r.style==='leaf'
      if((!leaf&&(r.style!=='fruit'||!blunt))||now<r.ready||r.y>1.2)continue
      if(hypot(r.x-x,r.z-z)>(blunt?2.16:foot?1.05:1.46))continue
      bits.burst(a.x+r.x,a.y+r.y+r.size*.71,a.z+r.z,a.y,now,leaf?0:3,blunt?5:2,power)
      r.ready=now+(leaf?.52:.96)
    }
  }
  function tick(sim,time,reduced){
    quiet=reduced
    const now=sim.time
    while(pulses.length&&(quiet||now-pulses[0].t>1.27))pulses.shift()
    for(let i=0;i<land.length;i++){
      const m=land[i],a=sim.land[i],f=m.userData
      if(!f.flex)continue
      const gap=min(abs(sim.players[0].z-a.z),abs(sim.players[1].z-a.z))-a.d*.5
      const near=m.visible&&gap<16&&!quiet
      if(!near&&!f.wasNear)continue
      articulate(m,time,sim,a,pulses,!near,gap<5)
      f.wasNear=near
    }
    for(let i=0;i<sim.players.length;i++){
      const p=sim.players[i],a=sim.land[p.ground],last=skates[i]
      if(!quiet&&a?.kind==='ice'&&p.vx*p.vx+p.vz*p.vz>4){
        if(last&&hypot(last.x-p.x,last.z-p.z)<.47)continue
        marks.add(p,a,now,3,.38,.55)
        skates[i]={x:p.x,z:p.z}
      }else skates[i]=null
    }
    marks.draw(quiet?Infinity:now)
    bits.draw(quiet?Infinity:now)
  }
  return {tick,react,dispose:bits.dispose}
}
