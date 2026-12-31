import * as T from './three.js'

// Five lanes per fold. Two corner cords attach the letter to the travelling
// shells while the surface eases between its folded and wind-filled positions.
function stationery(){
  const c=document.createElement('canvas');c.width=768;c.height=336
  const ctx=c.getContext('2d')
  ctx.fillStyle='#ffefc1';ctx.fillRect(0,0,768,336)
  for(let a=0;a<2;a++){
    ctx.save()
    ctx.beginPath()
    ctx.rect(a?384:0,0,384,336);ctx.clip()
    for(let i=-30;i<850;i+=34){
      ctx.strokeStyle=(i+30)%68?'#c5421c':'#246890'
      ctx.lineWidth=12
      for(const y of [0,318]){
        ctx.beginPath();ctx.moveTo(i,y);ctx.lineTo(i+16,y+18);ctx.stroke()
      }
    }
    ctx.restore()
  }
  ctx.strokeStyle='#d89757';ctx.lineWidth=4
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(384,195);ctx.lineTo(768,0);ctx.stroke()
  ctx.beginPath();ctx.moveTo(12,325);ctx.lineTo(292,157);ctx.moveTo(756,325);ctx.lineTo(476,157);ctx.stroke()
  ctx.fillStyle='#b22c19';ctx.beginPath();ctx.arc(384,186,54,0,Math.PI*2);ctx.fill()
  ctx.strokeStyle='#ffd280';ctx.lineWidth=6;ctx.beginPath()
  for(let n=0;n<110;n++){
    const a=n*.12;ctx.lineTo(384+a*2.8*Math.cos(a),186+a*2.8*Math.sin(a))
  }
  ctx.stroke()
  const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;return m
}
let skin
export function flyingLetter(scene){
  const cloth=new T.PlaneGeometry(1,1,28,8)
  skin??=stationery()
  const wing=new T.Mesh(cloth,new T.MeshPhongMaterial({map:skin,side:T.DoubleSide,shininess:4,specular:0x2d1610}))
  wing.castShadow=true;wing.frustumCulled=false
  const ropes=new T.BufferGeometry()
  ropes.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(24),3))
  const rope=new T.LineSegments(ropes,new T.LineBasicMaterial({color:0x693917}))
  rope.frustumCulled=false
  scene.add(rope,wing);rope.visible=wing.visible=false
  let open=0,bank=0,luff=0,inflation=0
  return {
    update(sim,dt,t,reduced){
      // Show the envelope coming off both backs during the last part
      // of the ascent. Only the simulation can grant lift at the crest.
      const [a,b]=sim.players,dx=b.x-a.x,dz=b.z-a.z
      const ready=!sim.sailing&&Math.min(a.jumpHeld,b.jumpHeld)>.245&&
        a.vy>0&&b.vy>0&&Math.max(a.vy,b.vy)<4.6&&dx*dx+dz*dz<81&&
        !a.grounded&&!b.grounded&&!a.reel&&!b.reel&&!a.fallen&&!b.fallen
      const opening=sim.sailing||ready
      open=reduced?Number(!!sim.sailing):Math.min(sim.sailing?1:ready?.73:1,Math.max(0,open+dt*(opening?7:-10)))
      rope.visible=wing.visible=open>.02
      if(!wing.visible){bank=luff=inflation=0;return}
      const len=Math.max(.04,Math.hypot(dx,dz)),ux=dx/len,uz=dz/len
      // Airflow across the seam fills the arch. A difference in the
      // riders' velocities twists the tips. Keep the cords on the shells.
      const pressure=((a.vz+b.vz)*ux-(a.vx+b.vx)*uz)/13
      const yaw=((b.vz-a.vz)*ux-(b.vx-a.vx)*uz)/Math.max(3,len)
      const kSlow=reduced?1:1-Math.exp(-dt*9)
      bank+=((reduced?0:Math.tanh(.29*yaw+.12*(a.vy-b.vy)))-bank)*kSlow
      luff+=((reduced?0:Math.tanh(pressure))-luff)*kSlow
      inflation+=((sim.sailing?.46+.41*Math.abs(luff):0)-inflation)*kSlow
      const uv=cloth.attributes.uv,p=cloth.attributes.position,r=ropes.attributes.position
      let k=0
      for(let j=0;j<p.count;j++){
        const u=uv.getX(j),v=uv.getY(j),q=u-.5,h=v-.5
        const reach=q*(len+1.82*open),fold=1-Math.pow(q*2,2),sail=open*(h*1.95-.41*luff*fold+.31*bank*q)
        const x=(a.x+b.x)*.5+ux*reach-uz*sail
        const z=(a.z+b.z)*.5+uz*reach+ux*sail
        const flutter=reduced?0:Math.cos(17*q+t*6-h*4)*(.045+.17*Math.abs(bank))*h
        const y=a.y+(b.y-a.y)*u+.8+open*(1.47+fold*(.33+.36*inflation)+flutter+.75*luff*h+bank*q*(.82+h))
        p.setXYZ(j,x,y,z)
        if((u===0||u===1)&&(v===0||v===1)){
          const owner=u?b:a
          r.setXYZ(k++,owner.x,owner.y+.68,owner.z)
          r.setXYZ(k++,x,y,z)
        }
      }
      p.needsUpdate=r.needsUpdate=true
      cloth.computeVertexNormals()
    },
    dispose(){cloth.dispose();ropes.dispose();rope.material.dispose();wing.material.dispose()}
  }
}
