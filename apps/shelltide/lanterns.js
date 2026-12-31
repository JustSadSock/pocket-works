import * as T from './three.js'
import {lightPath} from './freedom.js'

const {sin,cos,PI,abs}=Math
const red=0xff5843,blue=0x29c3ff,ink=0x163451,amber=0xffac23,white=0xffffde,mint=0x55ffbd

// The score is carried on the thread itself. A ring always sits at the
// actual aperture. Its light changes only when the ray passes through it.
export function lanterns(scene){
  let lamp
  return {
    tick(s,t,reduced){
      if(s.chapter!==5){
        if(lamp){lamp.dispose();lamp=null}
        return
      }
      if(!lamp)lamp=rig(scene)
      lamp.draw(s,t,reduced)
    },
    dispose(){lamp?.dispose()}
  }
}

function rig(scene){
  const meshes=[]
  function batch(geo,n,mat=new T.MeshBasicMaterial({toneMapped:false})){
    const m=new T.InstancedMesh(geo,mat,n)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled=false
    meshes.push(m)
    scene.add(m)
    m.count=0
    return m
  }

  // One feathered disc facing the camera per lamp. Kept in a single batch
  // so the luminous edges don't require a full-screen bloom pass.
  const haze=batch(new T.PlaneGeometry(),18,new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 point; varying vec3 tint;
      void main(){
        point=position.xy*2.; tint=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 point; varying vec3 tint;
      void main(){
        float a=max(0.,1.-length(point));
        gl_FragColor=vec4(tint,a*a*.7);
      }`
  }))
  const dots=batch(new T.IcosahedronGeometry(1,1),108)
  const rings=batch(new T.TorusGeometry(1,.073,8,40),18)
  const rods=batch(new T.CylinderGeometry(1,1,1,8),22)
  const marker=new T.Object3D(),dir=new T.Vector3(),up=new T.Vector3(0,1,0)
  const tint=new T.Color()
  function stamp(mesh,x,y,z,c,r,h=r,d=r){
    marker.position.set(x,y,z)
    marker.scale.set(r,h,d)
    marker.updateMatrix()
    mesh.setMatrixAt(mesh.count,marker.matrix)
    mesh.setColorAt(mesh.count++,tint.setHex(c))
    marker.quaternion.identity()
  }
  function bead(x,y,z,c,r){
    stamp(dots,x,y,z,c,r)
    stamp(haze,x,y,z,c,r*11)
  }
  function rod(x,y,z,u,v,w,c,r){
    dir.set(u-x,v-y,w-z)
    const len=dir.length()
    if(len<.001)return
    marker.quaternion.setFromUnitVectors(up,dir.normalize())
    stamp(rods,(x+u)/2,(y+v)/2,(z+w)/2,c,r,len)
  }
  function halo(x,y,z,c,r,turn=0){
    marker.rotation.set(turn?0:-PI/2,turn,0)
    stamp(rings,x,y,z,c,r)
  }
  function target(p,t,ready=false){
    const {x,y,spot:z}=p
    halo(x,y+.086,z,ink,.79)
    halo(x,y+.10,z,ready?mint:amber,.713)
    if(ready)halo(x,y+.15,z,mint,.89)
    halo(x,y+.11,z,white,.56+.067*sin(5*t))
    for(let i=0;i<4;i++){
      const a=i*PI/2
      stamp(dots,x+.72*sin(a),y+.125,z+.72*cos(a),p.who?blue:red,.095)
    }
  }
  function align(a,b,s,t,shift){
    const p=s.players[a.who],q=s.players[b.who]
    const live=(r,k)=>r.ground===k.base&&abs(r.x-k.x)<1.65
    const left=live(p,a),right=live(q,b)
    const zp=left?p.z:a.z,zq=right?q.z:b.z
    const x=b.x-a.x,y=b.y-a.y,z=zq-zp
    const ay=a.y+1.49,by=b.y+1.49
    // Flip the mirrors through the centre while the deck already shows
    // the next footprint. The second lock needs a full crossing on foot.
    const mirror=k=>k.z+(k.spot-k.z)*shift
    const m0=mirror(a),m1=mirror(b)
    for(const [k,hot,end] of [[a,left,zp],[b,right,zq]]){
      target(k,t)
      rod(k.x,k.y+.105,k.z,k.x,k.y+.105,k.spot,white,.032)
      if(shift<1)bead(k.x,k.y+.22,mirror(k),amber,.10)
      if(hot)rod(k.x,k.y+.8,end,k.x,k.y+1.49,end,k.who?blue:red,.034)
      bead(k.x,k.y+1.49,end,k.who?blue:red,.115)
    }
    let hit=0
    for(const u of [.2,.8]){
      const h=a.x+x*u,k=ay+y*u,m=m0+(m1-m0)*u
      const on=shift===1&&left&&right&&abs(zp+z*u-m)<.56
      if(on)hit++
      const turn=(u<.5?1.04:-1.04)*(.45+.55*abs(shift))
      halo(h,k,m,ink,.685,turn)
      halo(h,k,m,on?mint:amber,.606,turn)
      halo(h,k,m,white,.54,turn)
      bead(h,k+.64,m,on?mint:amber,.099)
    }
    const aligned=hit===2
    if(left||right){
      rod(a.x,ay,zp,b.x,by,zq,aligned?mint:amber,aligned?.051:.036)
      rod(a.x,ay,zp+.04,b.x,by,zq+.04,white,.024)
    }
    for(let j=0;j<22;j++){
      const u=(j+(t*4)%1)/22
      stamp(dots,a.x+x*u,ay+y*u,zp+z*u,aligned?mint:white,aligned?.07:.039)
    }
  }
  function fly(a,b,t,s){
    const [src,dst]=a.spot===a.z?[a,b]:[b,a]
    const lit=a.notes%2
    const at=lit?1-a.window:a.boat?a.hit/.42:0
    const p=s.players[dst.who]
    const ready=a.boat&&p.ground===dst.base&&Math.hypot(p.x-dst.x,p.z-dst.spot)<=.91
    target(dst,t,ready)
    if(a.boat){
      // A pair of brass chevrons at the bow and stern shows the two
      // directions the sender can aim without a text prompt.
      if(!lit&&!a.hit)for(const sign of [-1,1]){
        const z=src.z+sign*1.68,h=src.y+.084
        for(const d of [-1,1]){
          const c=sign*(dst.spot-dst.z)>0?(ready?mint:amber):ink
          rod(src.x+d*.35,h,z-sign*.25,src.x,h,z,c,.062)
        }
      }
      if(a.hit>0){
        const u=1-at
        for(let i=0;i<12;i++){
          const r=.44+u*1.1,theta=i*PI/6
          stamp(dots,dst.x+r*sin(theta),dst.y+.15+2.8*u*(1-u),dst.spot+r*cos(theta),amber,.09*at)
        }
      }
    }
    for(let j=0;j<26;j++){
      const u=(j+(t*8)%1)/26
      if(lit&&u<at-.19)continue
      const tail=lit&&u<=at
      lightPath(src,dst,u,dir)
      stamp(dots,dir.x,dir.y,dir.z,tail?white:amber,tail?.064:.041)
    }
    lightPath(src,dst,at,dir)
    const u=dir.x,v=dir.y+(!a.window?.066*sin(t*5):0),w=dir.z
    halo(u,v,w,ink,.244,.33)
    halo(u,v,w,amber,.211,.33)
    bead(u,v,w,white,.17)
    stamp(haze,u,v,w,amber,2.72)
    for(let i=0;i<8;i++){
      const ang=(i+.5)*PI/4+t*.72
      rod(u+.26*sin(ang),v+.26*cos(ang),w,u+.35*sin(ang),v+.35*cos(ang),w,amber,.022)
    }
  }
  function twin(a,b,t){
    const jump=a.signal==='jump'
    for(const p of [a,b]){
      const {x,z}=p,y=p.y+1.48
      const f=jump?p.charge:p.active?.16+.84*p.charge:0
      if(jump&&!p.window){
        const h=y+.26*(1+sin(t*4))
        for(const d of [-1,1]){
          rod(x+d*.28,h-.25,z,x,h,z,ink,.078)
          rod(x+d*.28,h-.25,z+.055,x,h,z+.055,p.active?white:amber,.055)
        }
      }else bead(x,y,z,f?white:amber,.105+.04*f)
      for(let i=0;i<15;i++){
        const u=(i+(t*5)%1)/30,q=p===a?u:1-u
        stamp(dots,a.x+(b.x-a.x)*q,a.y+1.48+(b.y-a.y)*q+.26*sin(q*PI),a.z+(b.z-a.z)*q,
          2*u<f?(p.who?blue:red):white,2*u<f?.068:.032)
      }
    }
  }
  let prev,last,burst,started,round,switched=-1
  function draw(s,t,reduced){
    for(const m of meshes)m.count=0
    if(prev!==s){prev=s;last=burst=null;switched=-1}
    if(last?.done&&!reduced){burst=last;started=s.time}
    const a=s.things.find(o=>o.duet==='light'&&!o.done)
    if(a===last&&a?.signal==='sweep'&&a.notes!==round&&!reduced)switched=s.time
    last=a
    round=a?.notes
    const clock=reduced?0:t
    if(a&&s.players.some(p=>abs(p.z-a.z)<24)){
      const b=s.things.find(o=>o!==a&&o.link===a.link&&o.duet==='light')
      if(a.signal==='ray'||a.signal==='sweep'){
        const u=(s.time-switched)/.31
        align(a,b,s,clock,u<1&&!reduced?-cos(PI*u):1)
      }else if(a.signal==='relay'||a.signal==='return')fly(a,b,clock,s)
      else twin(a,b,clock)
    }
    if(burst&&!reduced&&s.time-started<1){
      const deck=s.land.find(k=>k.kind==='bridge'&&k.link===burst.link)
      if(deck)for(let i=0;i<32;i++){
        const u=(i+.5)/32,age=s.time-started-.56*u
        if(age>0&&age<.44)stamp(dots,deck.x+(i%2?1:-1)*deck.w*.41,deck.y+.11+6*age*(.44-age),
          deck.z+(.5-u)*deck.d,i%3?white:amber,.105*(1-age/.44))
      }
    }
    for(const m of meshes)if((m.visible=m.count>0)){
      m.instanceMatrix.needsUpdate=true
      m.instanceColor.needsUpdate=true
    }
  }
  return {draw,dispose(){for(const m of meshes){
    scene.remove(m)
    m.dispose()
    m.geometry.dispose()
    m.material.dispose()
  }}}
}
