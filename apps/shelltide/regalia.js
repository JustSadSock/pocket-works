import * as T from './three.js'
import {pigment} from './glaze.js'
const {sin,cos,PI,hypot,min,max}=Math
const tau=2*PI

// The scratched ice is drawn at the same scale as the puck and goal hoop.
// The blue and red lanes meet at the snowflake centre mark.
function frost(c){
  c.scale(256/9,256/6.24)
  c.translate(4.5,3.12)
  c.lineJoin=c.lineCap='round'
  let seed=257
  const random=()=>((seed=seed*48271%2147483647)/2147483647)
  const wash=c.createLinearGradient(-3,-3,2,3)
  wash.addColorStop(0,'#c6ffffa9');wash.addColorStop(.48,'#73badb90');wash.addColorStop(1,'#c9f8fff0')
  c.fillStyle=wash
  c.fillRect(-4.5,-3.12,9,6.24)
  function line(color,w,...points){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath()
    for(let j=0;j<points.length;j+=2)c.lineTo(points[j],points[j+1])
    c.stroke()
  }
  function circle(x,y,r,color,w){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,tau);c.stroke()
  }
  for(let n=0;n<250;n++){
    const x=random()*9-4.5,z=random()*6.24-3.12
    circle(x,z,.02+random()**3*.082,'#fff8',.015)
  }
  for(const s of [-1,1]){
    const color=s<0?'#d9433e85':'#046aaba6'
    line(color,.08,1.53*s,-2.89,1.53*s,2.89)
    line('#ffffffb0',.026,1.62*s,-2.89,1.62*s,2.89)
    for(const z of [-1.51,1.51]){
      circle(2.94*s,z,.59,color,.043)
      circle(2.94*s,z,.084,color,.077)
      circle(2.94*s,z,.695,'#fff8',.033)
    }
    for(const x of [-4.28,4.28]){
      let a=x,b=2.82*s
      for(let j=0;j<6;j++){
        const nx=a+random()*.31*Math.sign(-x),ny=b+random()*.33*-s
        line('#f1ffffef',.025,a,b,nx,ny)
        line('#28778f84',.018,a+.022,b,nx+.024,ny)
        if(j%2===0)line('#ffffffcf',.023,nx,ny,nx+.3,ny+.08)
        a=nx;b=ny
      }
    }
  }
  circle(0,0,.994,'#317ca395',.069)
  circle(0,0,1.102,'#fffffff1',.046)
  for(let n=0;n<6;n++){
    line('#f7ffffd0',.073,0,0,0,.79)
    line('#f7ffffd0',.053,-.186,.466,0,.614,.186,.466)
    c.rotate(PI/3)
  }
  for(let n=0;n<84;n++){
    const x=random()*9-4.5,y=random()*6.24-3.12
    c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+1,y-.3,x+1.62,y+random()-.3)
    c.strokeStyle='#ffffff5e';c.lineWidth=.009;c.stroke()
  }
  for(let n=0;n<3;n++){
    c.strokeStyle=['#135077','#ecfffc','#3f9fb9'][n]
    const pad=.045+n*.068
    c.lineWidth=[.098,.079,.038][n]
    c.beginPath();c.roundRect(-4.5+pad,-3.12+pad,9-pad*2,6.24-pad*2,.37);c.stroke()
  }
}

export function coveDetails(scene,chapter,players){
  const root=new T.Group(),assets=[]
  const own=obj=>{assets.push(obj);return obj}
  scene.add(root)
  // Each pinion has a lacquered tip and a pale wooden blade. Movement
  // is tied to the boat's impulse, including its braking stroke.
  const brass=own(new T.MeshStandardMaterial({color:0xffaf32,roughness:.28,metalness:.25}))
  const bone=own(new T.MeshStandardMaterial({color:0xffedbb,roughness:.48}))
  const trim=[0xa63019,0x0655ac].map(color=>own(new T.MeshStandardMaterial({color,roughness:.5})))
  const blade=own(new T.SphereGeometry(1,12,8))
  const rod=own(new T.CylinderGeometry(.021,.024,.48,8))
  function part(g,shape,material,x,y,z){
    const m=new T.Mesh(shape,material)
    m.position.set(x,y,z);m.castShadow=true;g.add(m)
    return m
  }
  const oars=players.map(p=>[-1,1].map(sign=>{
    const pivot=new T.Group()
    p.raft.add(pivot)
    pivot.position.set(sign*.404,-.023,.19)
    part(pivot,rod,brass,sign*.141,.018,0).rotation.z=PI/2
    part(pivot,blade,trim[p.i],sign*.38,.021,0).scale.set(.149,.029,.084)
    part(pivot,blade,bone,sign*.405,.029,0).scale.set(.044,.03,.081)
    return pivot
  }))
  let tracks
  if(chapter===3){
    const face=own(new T.MeshBasicMaterial({map:pigment('winter-rink',frost,1024),transparent:true,depthWrite:false}))
    const rink=part(root,own(new T.PlaneGeometry(9,6.24)),face,0,-.181,0)
    rink.rotation.x=-PI/2;rink.renderOrder=2;rink.castShadow=false
    tracks=players.map((p,i)=>{
      const color=own(new T.MeshBasicMaterial({color:i?0x389bec:0xe96354,transparent:true,opacity:.47,depthWrite:false}))
      const mesh=own(new T.InstancedMesh(blade,color,38))
      mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=3
      root.add(mesh)
      return {mesh,index:0,x:p.x,z:p.z,spots:[]}
    })
  }
  // Narrow shoals glide behind the players and below the ropes.
  const fishInk=own(new T.MeshBasicMaterial({color:0x083952,transparent:true,opacity:.25,depthWrite:false}))
  const fish=own(new T.InstancedMesh(blade,fishInk,24))
  fish.frustumCulled=false;fish.renderOrder=-1;root.add(fish)
  const stamp=new T.Object3D()
  const phases=[0,0]
  function draw(dt,time,quiet){
    for(const [i,p] of players.entries()){
      const speed=hypot(p.vx,p.vz)
      if(!quiet)phases[i]+=min(.1,dt)*min(14,1.6+speed*2.67)
      for(const [j,oar] of oars[i].entries()){
        const k=j?1:-1,t=phases[i]+.36*j
        oar.rotation.z=k*(-.23+.26*cos(t))
        oar.rotation.y=k*(.26+sin(t)*min(.82,.13+speed*.23))
      }
      if(!tracks)continue
      const a=tracks[i]
      if(!quiet&&hypot(p.x-a.x,p.z-a.z)>.115){
        a.spots[a.index++%38]={x:p.x,z:p.z,born:time,dir:Math.atan2(p.vx,p.vz)}
        a.x=p.x;a.z=p.z
      }
      let count=0
      for(const s of a.spots){
        const remain=1-(time-s.born)/2.3
        if(remain<=0||quiet)continue
        stamp.position.set(s.x,-.159,s.z)
        stamp.scale.set(.041*remain,.005,.227)
        stamp.rotation.y=s.dir
        stamp.updateMatrix();a.mesh.setMatrixAt(count++,stamp.matrix)
      }
      a.mesh.count=count;a.mesh.instanceMatrix.needsUpdate=true
    }
    let count=0
    if(chapter!==3)for(let s=0;s<2;s++){
      const d=s?-1:1
      for(let j=0;j<6;j++){
        const x=d*((time*.77+2.15+7*s+j*.257)%15-7.5)
        const z=d*(1.92+.58*sin(time*1.17+j*.21)+.21*sin(j*15))
        const angle=.27*sin(time*3+j)+d*.15
        stamp.rotation.y=angle
        stamp.position.set(x,-.205,z);stamp.scale.set(.147,.015,.044)
        stamp.updateMatrix();fish.setMatrixAt(count++,stamp.matrix)
        stamp.position.x-=d*.173;stamp.position.z+=d*.163*sin(angle)
        stamp.scale.set(.047,.012,.064);stamp.updateMatrix();fish.setMatrixAt(count++,stamp.matrix)
      }
    }
    fish.count=count;fish.instanceMatrix.needsUpdate=true
  }
  return {draw,dispose(){
    for(const pair of oars)for(const oar of pair)oar.removeFromParent()
    root.removeFromParent()
    for(const obj of assets)obj.dispose()
  }}
}
