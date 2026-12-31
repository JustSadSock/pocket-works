import * as T from './three.js'

// Five little folded mail gulls trace one jump. The route empties as each
// player catches up. Use one two-sided batch, with colours along the folds.
export function postmarks(scene){
  const count=5,geo=new T.BufferGeometry(),v=[],colors=[]
  const nose=[0,.04,-.42],tail=[0,-.09,.26]
  function facet(a,b,c,ink){
    v.push(...a,...b,...c)
    const rgb=new T.Color(ink).toArray()
    colors.push(...rgb,...rgb,...rgb)
  }
  for(const d of [-1,1]){
    const wing=[d*.42,.07,.16],fold=[d*.105,0,.29]
    facet(nose,tail,fold,0xc85420)
    facet(nose,fold,wing,0xffc035)
    facet(nose,wing,[d*.36,.09,.04],0xfff8d0)
    facet([d*.05,.015,-.15],fold,[d*.28,.065,.21],0xfff6cb)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const flock=new T.InstancedMesh(geo,mat,count),pose=new T.Object3D()
  flock.frustumCulled=false
  scene.add(flock)
  return {
    tick(s,t,reduced){
      const z=Math.max(s.players[0].z,s.players[1].z)
      flock.visible=s.index===0&&z> -13.5&&s.players.some(p=>p.ground<=1)
      if(!flock.visible)return
      if(reduced)t=0
      let n=0
      for(let i=0;i<count;i++){
        const u=i/(count-1),phase=t*3.6-u*5,arc=Math.sin(Math.PI*u),depth=-7.45-5.95*u
        if(z<depth-.43)continue
        pose.position.set(-.15-.55*u+.28*Math.sin(6*u),.67+.72*u+arc*1.77+.072*Math.sin(phase),depth)
        pose.rotation.set(.75-1.29*u,.14-.21*Math.cos(6*u),.26*Math.sin(phase))
        pose.scale.setScalar((.62+.12*Math.cos(phase))*Math.min(1,Math.max(.01,z-depth+.43)))
        pose.updateMatrix()
        flock.setMatrixAt(n++,pose.matrix)
      }
      flock.count=n
      flock.instanceMatrix.needsUpdate=true
    },
    dispose(){flock.dispose();geo.dispose();mat.dispose()}
  }
}
