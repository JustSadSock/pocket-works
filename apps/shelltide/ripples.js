import * as T from './three.js'
import {swell} from './glaze.js'

const {PI,sin,cos,min,max,abs,hypot}=Math
const TAU=2*PI
const sprayLimit=96,waveLimit=40,trackLimit=36

// One strip per wave, packed into the same pre-allocated mesh. The inner lip
// fades towards turquoise. The outer edge breaks up as the water settles.
function makeFoam(){
  const n=waveLimit*49*2+4*trackLimit*2
  const positions=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
  const indices=new T.BufferAttribute(new Uint16Array(n*3),1).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setAttribute('color',colors)
  geometry.setIndex(indices)
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geometry,mat)
  mesh.frustumCulled=false;mesh.visible=false
  let count=0,used=0
  function join(first){
    if(!first){
      const ids=indices.array
      ids[used++]=count-2;ids[used++]=count-1;ids[used++]=count
      ids[used++]=count;ids[used++]=count-1;ids[used++]=count+1
    }
    count+=2
  }
  function draw(w,t,water,wind){
    const k=w.age/w.life
    const radius=w.radius+w.speed*w.age*(1-.21*k)
    const crest=w.height*max(0,1-((w.age-.135)/.19)**2)
    const strength=w.opacity*(1-k*k)
    const samples=w.span===TAU?48:16
    for(let j=0;j<=samples;j++){
      const f=j/samples,a=w.dir+(f-.5)*w.span
      const edge=w.span===TAU?1:sin(PI*f)
      const lobe=sin(6*a+w.phase)+.32*sin(10*a-w.age*3)+.24*sin(13*a+w.phase)
      const r=radius+.024*lobe+sin(a*4+w.phase)*.026
      const width=w.width*(1-.59*k)*(.84+.29*lobe)*edge
      const dx=cos(a),dz=sin(a)
      const x=w.x+r*dx,z=w.z+r*dz
      const y=water+.024+wind*swell(x,z,t)
      const lift=crest*(.6+.34*Math.tanh(lobe*1.4))*edge
      const alpha=min(1,max(0,1+.63*lobe-k*.69))*strength*edge
      positions.setXYZ(count,x-width*dx,y,z-width*dz)
      positions.setXYZ(count+1,x+lift*.42*dx,y+lift,z+lift*.42*dz)
      colors.setXYZW(count,.11,.8,.83,alpha*(w.height?.68:.16))
      colors.setXYZW(count+1,.97,1,.87,alpha)
      join(j===0)
    }
  }
  // Sample each boat’s path by time. A steering reversal separates the two
  // old streaks instead of dragging the entire wake around with the bow.
  function trail(a,t,water,wind){
    if(a.head===undefined)return
    for(let sign=-1;sign<=1;sign+=2){
      let first=true
      for(let j=0;j<trackLimit;j++){
        const v=a.track[(a.head-j+trackLimit)%trackLimit]
        const k=(t-v.t)/.92
        if(!v.strength||k<0||k>=1)break
        const foam=sin(v.t*17+sign)+.47*cos(v.t*53-t*4)
        const alpha=(1-k)*v.strength*(.79+.16*foam)
        const w=(.14+.12*v.strength+.048*foam)*(1-k*.7)
        const r=(v.r+k*.74+.029*foam)*sign
        const x=v.x-v.dz*r,z=v.z+v.dx*r
        const y=water+.027+wind*swell(x,z,t)
        positions.setXYZ(count,x+v.dz*w*sign,y,z-v.dx*w*sign)
        positions.setXYZ(count+1,x,y+.025*alpha,z)
        colors.setXYZW(count,.39,.92,.93,.09*alpha)
        colors.setXYZW(count+1,1,.99,.85,alpha)
        join(first)
        first=false
        if(v.gap)break
      }
    }
  }
  function flush(){
    mesh.visible=used>0
    geometry.setDrawRange(0,used)
    if(used)for(const attrib of [indices,positions,colors]){
      attrib.clearUpdateRanges()
      attrib.addUpdateRange(0,attrib===indices?used:count*attrib.itemSize)
      attrib.needsUpdate=true
    }
    count=used=0
  }
  return {mesh,draw,trail,flush}
}

function makeSpray(under){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{bubble:{value:under?1:0}},
    vertexShader:`
      varying vec3 n;
      void main(){
        n=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n;
      uniform float bubble;
      void main(){
        vec3 normal=normalize(n);
        float rim=1.-smoothstep(.12,.71,normal.z);
        float glint=smoothstep(.84,.96,dot(normal,vec3(-.43,.58,.69)));
        vec3 c=mix(vec3(.12,.73,.76),vec3(1.,1.,.85),min(1.,glint+rim*.63+.24*normal.y));
        gl_FragColor=vec4(c,min(1.,.82-.71*bubble+rim*.55+glint*.9));
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,8,5),material,sprayLimit)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.count=0
  return mesh
}

// A passenger braces against acceleration and turns with the boat. Keep the
// last rendered position outside the physics/save state (some rides are on rails).
export function balance(){
  let x,z,a,speed=0
  const motion={}
  return (pos,angle,dt,reduced)=>{
    const dx=pos.x-(x??pos.x),dz=pos.z-(z??pos.z)
    const valid=!reduced&&dt>0&&dt<=.14&&hypot(dx,dz)<.98
    const vx=valid?dx/dt:0,vz=valid?dz/dt:0,v=hypot(vx,vz)
    const side=cos(angle)*vx-sin(angle)*vz
    const change=valid?(v-speed)/max(dt,.02):0
    const turn=angle-(a??angle)
    Object.assign(motion,{
      dt,reduced,
      forward:max(-.2,min(.2,(sin(angle)*vx+cos(angle)*vz)*.042)),
      side:max(-.2,min(.2,side*.042)),
      turn:valid?max(-.4,min(.4,.055*Math.atan2(sin(turn),cos(turn))/dt+.039*side)):0,
      accel:max(-.48,min(.48,change*.024)),
      brake:min(.48,max(0,-change*.018)),
      lookX:max(-.96,min(.96,side*.21)),
      floorDX:valid?dx:0,floorDZ:valid?dz:0
    })
    x=pos.x;z=pos.z;a=angle;speed=v
    return motion
  }
}

export function ripples(scene,mode='shore',water=-2.8){
  const under=mode==='dive'
  const foam=under?null:makeFoam(),spray=makeSpray(under),drop=new T.Object3D()
  const waves=Array.from({length:waveLimit},()=>({life:0,age:0}))
  const drops=Array.from({length:sprayLimit},()=>({life:0,age:0}))
  const decks=[],pending=[]
  const actors=[{},{}]
  if(mode==='boat')for(const a of actors)a.track=Array.from({length:trackLimit},()=>({}))
  let wIndex=0,dIndex=0,seed=71273,uniforms,lastIndex,wind=1
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  if(foam)scene.add(foam.mesh)
  scene.add(spray)
  function wave(x,z,radius,speed,width,life,opacity,height=0,dir=0,span=TAU,age=0){
    Object.assign(waves[wIndex++%waveLimit],{x,z,radius,speed,width,life,opacity,height,dir,span,age,phase:rand()*TAU})
  }
  function burst(x,y,z,size,n,vx=0,vz=0,crest=false){
    for(let i=0;i<n;i++){
      const a=TAU*(i+rand())/n,v=(.68+rand()*1.9)*size
      const p=drops[dIndex++%sprayLimit]
      p.x=x+cos(a)*(under?.09:.28);p.y=y;p.z=z+sin(a)*(under?.09:.28)
      p.vx=vx+cos(a)*v;p.vz=vz+sin(a)*v
      p.vy=under?.76+rand()*.53:(2.75+rand()*3.8)*size
      p.age=0;p.life=under?1.25+rand()*.89:1.2
      p.scale=(.027+.072*rand())*(under?1:size)
      // A thin vertical jet remains visible above the near edge when
      // the falling player is occluded by the pier.
      if(crest&&i%3===0){
        p.vy=9.3+size+rand()*1.15;p.life=1.55
        p.vx*=.42;p.vz*=.42;p.scale*=.85
      }
      p.phase=a
    }
  }
  function splash(x,z,size,i){
    const pulse=i?uniforms?.splash1:uniforms?.splash0
    pulse?.value.set(x,z,0,size)
    wave(x,z,.29,2.58,.2,1.13,.95,size*.91)
    wave(x,z,.27,1.88,.16,1.24,.9,0,0,TAU,-.16)
    burst(x,water+.08,z,size,Math.round(24*size),0,0,mode==='shore'&&size>.86)
  }
  function event(e,p){
    if(p&&(e.type==='fall'||e.type==='rescue'||e.type==='jump'||e.type==='bounce'||e.type==='land')){
      if(pending.length===8)pending.shift()
      pending.push({type:e.type,i:e.i||0,x:p.x,z:p.z,ground:e.platform??p.ground,intensity:e.intensity})
    }
  }
  function player(p,i,dt,t){
    const a=actors[i]
    a.delay=max(0,(a.delay||0)-dt)
    if(under){
      const hit=p.glow>a.glow,v=hypot(p.vx,p.vz)
      if(hit||!a.delay){
        burst(p.x,p.y+.24,p.z+.14,.22,hit?9:1,-p.vx*.35,-p.vz*.35)
        a.delay=(.27+rand()*.21)/(1+.53*v+.84*abs(p.vy))
      }
      a.glow=p.glow
    }else if(mode==='boat'){
      const q=p.raft?.position||p
      const dx=q.x-(a.x??q.x),dz=q.z-(a.z??q.z),distance=hypot(dx,dz)
      const v=dt>0&&distance<.98?distance/dt:0,dir=Math.atan2(dz,dx)
      a.x=q.x;a.z=q.z
      if(v>.46){
        const prev=a.track[a.head],dxUnit=dx/distance,dzUnit=dz/distance
        if(!prev||t-prev.t>.025){
          a.head=prev?(a.head+1)%trackLimit:0
          Object.assign(a.track[a.head],{x:q.x,z:q.z,r:p.raft?.57:.69,t,dx:dxUnit,dz:dzUnit,
            strength:min(1,v*.37),gap:!prev||t-prev.t>.16||prev.dx*dxUnit+prev.dz*dzUnit<.35})
        }
      }
      foam.trail(a,t,water,wind)
      if(v>.46&&!a.delay){
        const k=min(1,v*.26)
        for(let side=-1;side<=1;side+=2){
          wave(q.x,q.z,.55,.42+k*.47,.07+.102*k,.34+.28*k,.39+.34*k,0,dir+side*.93,1.64)
          if(v>4.35)burst(q.x+cos(dir+side)*.35,water+.05,q.z+sin(dir+side)*.35,.42,3)
        }
        a.delay=.091+.11*(1-k)
      }
    }else{
      if(!a.delay&&(p.fallen||(!p.grounded&&!p.reel&&p.y<water+.88))){
        wave(p.x,p.z,.31,.98,.115,.81,.8)
        a.delay=.4
      }
    }
    a.vy=p.vy
  }
  function deck(p,dt){
    if(!['lift','ferry','sink','bridge','float'].includes(p.kind))return
    const d=decks[p.id]??={x:p.x,z:p.z,y:p.y,delay:0}
    const dx=p.x-d.x,dz=p.z-d.z,v=hypot(dx,dz)/max(.001,dt)
    d.delay=max(0,d.delay-dt)
    if((d.y>=water)!==(p.y>=water)){
      for(const side of [-1,1]){
        const x=p.x+side*p.w*.49
        wave(x,p.z,.12,1.83,.21,1.25,1,.65)
        burst(x,water,.79,12)
      }
    }else if(!d.delay&&v>.27&&p.y>water){
      const dir=Math.atan2(dz,dx)
      for(const side of [-1,1])
        wave(p.x-side*sin(dir)*p.w*.43,p.z+side*cos(dir)*p.d*.43,.36,.98,.16,1.04,.89,0,dir+side*1.16,2.5)
      d.delay=.21
    }
    d.x=p.x;d.z=p.z;d.y=p.y
  }
  function footfall(p,e){
    if(!p||!['wood','bridge','float','ferry','sink','lift'].includes(p.kind))return
    const side=e.x<p.x?-1:1,k=e.intensity??.5
    // On a pier, send the impulse through the closest pile (see atolls.js).
    const x=p.x+side*(p.w*.5-.179)
    const span=p.d-.33,step=span/Math.ceil(p.d/2.79)
    const z=p.kind==='wood'?
      p.z+Math.round((e.z-p.z+span*.5)/step)*step-span*.5:e.z
    const stroke=side<0?PI:0
    wave(x,z,.16,.87+.81*k,.095+.083*k,.68+.34*k,.59+.36*k,0,stroke,3.61)
    if(k>.62)wave(x,z,.19,1.15,.096,.84,.65,0,stroke,3.12,-.18)
  }
  function animate(dt,t){
    let count=0
    for(const p of drops){
      if(p.age>=p.life)continue
      p.age+=dt
      const k=p.age/p.life
      if(under){
        const drag=Math.exp(-dt*3.8)
        p.vx*=drag;p.vz*=drag
        p.x+=sin(t*5+p.phase)*.27*dt
      }else{
        p.vy-=dt*14
        p.vx+=dt*(wind-1)*3
      }
      p.x+=p.vx*dt;p.z+=p.vz*dt
      p.y+=dt*p.vy
      if((under?p.y>6.1:p.y<water-.04)||k>=1){p.age=p.life;continue}
      const s=p.scale*min(1,(1-k)*4)*(under?.67+k:.88)
      drop.position.set(p.x,p.y,p.z)
      drop.scale.set(s,s*(under?1:1+.14*abs(p.vy)),s)
      drop.rotation.z=under?0:-p.vx*p.vy*.035
      drop.updateMatrix()
      spray.setMatrixAt(count++,drop.matrix)
    }
    spray.visible=count>0
    spray.count=count
    if(count)spray.instanceMatrix.needsUpdate=true
    if(!foam)return
    for(const w of waves){
      if(w.age>=w.life)continue
      w.age+=dt
      if(w.age>=0&&w.age<w.life)foam.draw(w,t,water,wind)
    }
    foam.flush()
  }
  function reset(){
    decks.length=pending.length=0
    for(const p of drops)p.life=p.age=0
    for(const w of waves)w.life=w.age=0
    for(const a of actors){a.delay=a.glow=a.vy=0;a.x=a.z=a.head=undefined}
    if(uniforms)uniforms.splash0.value.w=uniforms.splash1.value.w=0
    spray.visible=false
    foam?.flush()
  }
  function tick(sim,dt,t,reduced){
    if(!under&&!uniforms)uniforms=scene.children.find(m=>m.material?.uniforms?.splash0)?.material.uniforms
    if(lastIndex!==sim.index||reduced)reset()
    lastIndex=sim.index
    wind=reduced?0:mode==='boat'?.66:sim.chapter===6?1.45:sim.chapter===4?.47:1
    if(uniforms)uniforms.wind.value=wind
    if(reduced)return
    if(uniforms)for(const u of [uniforms.splash0,uniforms.splash1]){
      if(u.value.w>0&&(u.value.z+=dt)>1.38)u.value.w=0
    }
    const players=sim.players||sim
    for(const e of pending){
      if(e.type==='fall')splash(e.x,e.z,mode==='boat'?.74:min(1.2,max(.68,(e.intensity??-(actors[e.i].vy||-10)/15)*1.35)),e.i)
      else if(e.type==='rescue'){
        const from=players[1-e.i].from
        if(from&&from.y<water+1)splash(from.x,from.z,.82,1-e.i)
      }else footfall(sim.land?.[e.ground],e)
    }
    pending.length=0
    for(let i=0;i<players.length;i++)player(players[i],i,dt,t)
    if(sim.land)for(const p of sim.land)deck(p,dt)
    animate(dt,t)
  }
  function dispose(){
    for(const mesh of [spray,foam?.mesh])if(mesh){
      scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()
    }
    spray.dispose()
  }
  return {tick,event,dispose}
}
