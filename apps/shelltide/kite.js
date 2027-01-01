import * as T from './three.js'
// Sight along the silk. The brass guides indicate the required bearing;
// the middle of the line is controlled by BOTH players' world positions.
export function kite(scene){
  const root=new T.Group(),sight=new T.Group(),bead=new T.Group()
  const ink=0x08283e,gold=0xffb122,cream=0xfff7bf,mint=0x08ffba
  const items=[],segments=[]
  const pi=Math.PI
  function mesh(g,geo,color,x=0,y=0,z=0){
    const mat=new T.MeshBasicMaterial({color})
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z)
    g.add(m);items.push(m)
    return m
  }
  function loop(parent,r,t,c,y){
    const m=mesh(parent,new T.TorusGeometry(r,t,7,48),c,0,y)
    m.rotation.x=-pi/2
    return m
  }
  function build(){
    root.add(sight,bead)
    loop(sight,2.45,.235,ink,-.14)
    const rim=loop(sight,2.45,.126,gold,.06)
    for(const sign of [-1,1]){
      for(let j=0;j<3;j++){
        const x=(3.32+1.66*j)*sign
        mesh(sight,new T.BoxGeometry(1.31,.22,.57),ink,x,-.07)
        mesh(sight,new T.BoxGeometry(1.16,.18,.32),gold,x,.057)
      }
      const tip=mesh(sight,new T.ConeGeometry(.84,1.6,4),gold,8*sign)
      tip.rotation.z=-sign*pi/2
      const cord=mesh(root,new T.CylinderGeometry(.055,.055,1,6),sign<0?0xff6741:0x46cfff)
      const inner=mesh(root,new T.CylinderGeometry(.087,.087,1,6),cream)
      segments.push([cord,inner])
    }
    loop(bead,.75,.096,ink,.12)
    loop(bead,.75,.062,cream,.22)
    mesh(bead,new T.OctahedronGeometry(.68),gold,0,.24)
    mesh(bead,new T.OctahedronGeometry(.41),cream,0,.59)
    scene.add(root)
    return rim
  }
  const v=new T.Vector3(),up=new T.Vector3(0,1,0)
  let rim
  function update(s){
    const goal=s.bay?.rings?.find(r=>!r.done)
    root.visible=!!goal&&!(s.index===67&&!s.links[2]||s.index===72&&s.bay.nodes.some(n=>n.kind==='dial'&&!n.done))
    if(!root.visible)return
    rim??=build()
    const [a,b]=s.players
    const y=s.index===62?3.56:4.87
    sight.position.set(goal.x,y,goal.z)
    sight.rotation.y=-goal.angle
    bead.position.set((a.x+b.x)/2,y,(a.z+b.z)/2)
    const dx=b.x-a.x,dz=b.z-a.z
    const straight=Math.hypot(dx,dz)>=18&&Math.abs(dz*Math.cos(goal.angle)-dx*Math.sin(goal.angle))<Math.hypot(dx,dz)*.21
    rim.material.color.set(goal.charge>0?mint:straight?cream:gold)
    rim.scale.setScalar(1-goal.charge*.56)
    for(const [i,p] of s.players.entries()){
      const [cord,inner]=segments[i]
      v.set(p.x,p.y+.86,p.z).sub(bead.position)
      const len=v.length()
      cord.position.copy(bead.position).addScaledVector(v,.58)
      inner.position.copy(bead.position).addScaledVector(v,.08)
      cord.scale.y=len*.84;inner.scale.y=len*.16
      cord.quaternion.setFromUnitVectors(up,v.normalize())
      inner.quaternion.copy(cord.quaternion)
    }
  }
  return {update,dispose(){
    root.removeFromParent()
    for(const m of items){m.geometry.dispose();m.material.dispose()}
  }}
}
