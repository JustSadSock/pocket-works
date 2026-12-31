import * as T from './three.js'
import {inWind} from './passage.js'

const {PI,min,max,sin,cos,abs,hypot}=Math
const unit=x=>min(1,max(0,x))
const cream=[1,.951,.677],gold=[1,.549,.043],orange=[1,.245,.018]
const sky=[.184,.816,1],white=[1,1,.996],mist=[.35,.927,1]
const mast=[[.25,.073,gold],[.55,.073,gold],[.55,.057,cream],[1.31,.057,cream],
  [1.31,.068],[1.83,.068],[1.83,.1,gold],[1.94,.114,gold],[2.04,.035,cream]]
const tint=[[.853,.042,.009],[.024,.313,.684]]
const blossoms=[gold,cream,orange,[1,.157,.088],cream]

// Paired vertices describe one continuous strip. Banners, petals and all
// the streamlines are drawn together, without translucent depth writes.
function airstream(scene){
  // 236 vertices for both masts and fabrics, 432 for air, 168 for petals,
  // 116 for the two tip vortices. The buffer can be reused for each pass.
  const geo=new T.BufferGeometry(),cap=1024
  const xyz=new T.BufferAttribute(new Float32Array(cap*3),3).setUsage(T.DynamicDrawUsage)
  const rgb=new T.BufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  const order=new T.BufferAttribute(new Uint16Array(cap*3),1).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgb);geo.setIndex(order)
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.visible=mesh.frustumCulled=false
  scene.add(mesh)
  let v=0,n=0,started,wasOpen=false,opening=-1,boost=0,last=0
  function vertex(x,y,z,ink,alpha=1,shade=1){
    xyz.setXYZ(v,x,y,z)
    rgb.setXYZW(v++,ink[0]*shade,ink[1]*shade,ink[2]*shade,alpha)
    if(v<=started+2||v%2)return
    const q=order.array
    q[n++]=v-4;q[n++]=v-3;q[n++]=v-2
    q[n++]=v-2;q[n++]=v-3;q[n++]=v-1
  }

  // Swallowtails tied to the two end posts. Their folds travel away from
  // the fixed edge and accelerate under the same gust as the letter.
  function ribbons(a,d,t){
    const x=a.x+d*(a.w*.5-.179),z=a.z-a.d*.5+.165,ink=tint[d>0?1:0]
    const top=a.y+1.94
    started=v
    for(const [h,r,c=ink] of mast){
      vertex(x-r,a.y+h,z,c,1,.58)
      vertex(x+r,a.y+h,z,c)
    }
    for(let side=-1;side<=1;side+=2){
      started=v
      for(let j=0;j<=24;j++){
        const u=j/24,tail=unit((u-.71)*3.46)
        const bend=t*6.36-9*u+d,fold=t*3.31-5*u
        const cx=x+d*u*(.35+.48*sin(bend)+.194*cos(fold))
        const y=top-.38+u*(.19*sin(fold)+.22*cos(bend*.77)-.16)
        const shade=.82+.16*sin(bend+side*.85)
        const col=j===2||j===3||j===7||j===8?cream:ink
        vertex(cx,y+side*.07*tail,z-3.25*u+.69*tail,col,1,shade)
        vertex(cx+side*.066*sin(bend),y+side*(.292-.18*u),z-3.25*u,col,1,shade+side*.15)
      }
    }
  }

  function petal(x,y,z,r,t,ink,alpha){
    const u=r*cos(t),w=r*sin(t)
    const dx=w*.49*cos(t*.77),dy=r*.56*sin(t*.77),dz=-u*.49*cos(t*.77)
    started=v
    vertex(x-u,y-r*.34,z-w,ink,alpha,.68)
    vertex(x-u*.76,y-r*.36,z-w*.76,ink,alpha,.68)
    vertex(x-dx,y-dy,z-dz,ink,alpha,.79)
    vertex(x+dx,y+dy,z+dz,ink,alpha)
    vertex(x+u,y+r*.71,z+w,ink,alpha,.97)
    vertex(x+u*1.11,y+r*.64,z+w*1.11,ink,alpha)
  }

  function tick(s,t,reduced,from,to){
    const [a,b]=s.players,mid=(a.z+b.z)*.5
    const start=from.z-from.d*.5,end=to.z+to.d*.5,span=start-end
    mesh.visible=s.index===0&&max(a.z,b.z)>end-1.3&&span>5
    if(!mesh.visible)return
    const open=inWind(s,a)||inWind(s,b)
    if(open&&!wasOpen)opening=s.time
    const dt=min(.08,max(0,s.time-last))
    last=s.time;wasOpen=open
    if(open)boost+=dt*.82
    const age=s.time-opening,time=reduced?0:t+boost
    const surge=opening>=0&&!reduced?unit(1-age/.77):0
    const power=open&&!reduced?.17:0
    v=n=0
    if(mid>start-5)for(let d=-1;d<=1;d+=2)ribbons(from,d,time)

    // Keep the foreground clear when the camera follows the crossing.
    const clearance=(x,z)=>unit((min(hypot(a.x-x,a.z-z),hypot(b.x-x,b.z-z))-.96)*1.21)
    for(let j=0;j<8;j++){
      const d=j%2?-1:1
      const curl=j<4,phase=(time*(.392+.036*(j%4))+.31+j*.381966)%1
      const extent=curl?.61:.401,head=phase*(1+extent)
      const flutter=.48*sin(time*1.71+j),wave=curl?.583:.291
      const lane=(curl?2.85:.87)+.23*sin(j*3.76)
      started=v
      for(let k=0;k<=26;k++){
        const u=k/26,f=unit(head-(1-u)*extent),arc=sin(PI*f)
        const twist=10.4*f+3.31*j+flutter
        const x=from.x+(to.x-from.x)*f+d*(lane+wave*cos(twist))
        const z=start-span*f
        const y=from.y+(to.y-from.y)*f+.12+1.59*arc+wave*sin(twist)
        const edge=unit(arc*5.21)*clearance(x,z),taper=sin(PI*u)
        const alpha=((curl?.88:.76)+power*.6)*edge*taper
        // Take the transverse direction from the curved path. The last
        // term approximates its depth component from the shared camera.
        const dx=to.x-from.x-d*wave*10.4*sin(twist)
        const dy=to.y-from.y+4.995*cos(PI*f)+wave*10.4*cos(twist)+.367*span
        const r=((curl?.066:.044)+.058*u)*taper/max(1.3,hypot(dx,dy))
        vertex(x-r*dy,y+r*dx,z,sky,alpha*.58)
        vertex(x+r*dy,y-r*dx,z,white,alpha)
      }
    }
    for(let i=0;i<28;i++){
      const f=(time*(.32+.13*sin(i*2.445))+i*.618034)%1
      const arc=sin(PI*f),spin=13.67*i+time*5.3
      const x=from.x+(to.x-from.x)*f+3.11*sin(i*4.83)+.35*cos(spin*.61)
      const z=start-span*f
      const y=from.y+(to.y-from.y)*f+.61+1.54*arc+.65*cos(i*.77)+.426*sin(f*12+i*4.3)
      const edge=unit(arc*3.27)*clearance(x,z)
      petal(x,y,z,.139+.033*sin(i*2.374),spin,blossoms[i%5],edge)
    }
    // Opening the envelope throws two short vortices clear of the cords.
    if(surge>0){
      const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5,r=.86+abs(a.x-b.x)*.5
      for(let d=-1;d<=1;d+=2){
        started=v
        for(let j=0;j<=28;j++){
          const u=j/28,theta=5.36*u+age*4.6
          const px=x+d*(r+.51+.59*cos(theta)+age*1.33)
          const py=y+1.76+.83*sin(theta)+age
          const pz=mid+1.41-3.36*u-2.9*age
          const w=.092*sin(u*PI)*surge
          vertex(px-w,py-w,pz,mist,surge*.62)
          vertex(px+w,py+w,pz,cream,surge)
        }
      }
    }
    geo.setDrawRange(0,n)
    order.needsUpdate=xyz.needsUpdate=rgb.needsUpdate=true
  }
  return {tick,dispose(){geo.dispose();mat.dispose()}}
}

// Paper gulls glide along the current before either player takes off.
export function postmarks(scene){
  const air=airstream(scene),count=4,geo=new T.BufferGeometry(),v=[],colors=[]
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
  flock.visible=flock.frustumCulled=false
  scene.add(flock)
  return {
    tick(s,t,reduced){
      const from=s.land[1],to=s.land[2]
      air.tick(s,t,reduced,from,to)
      const z=min(s.players[0].z,s.players[1].z)
      const start=from.z-from.d*.5,end=to.z+to.d*.5
      flock.visible=s.index===0&&z>end&&!s.sailing
      if(!flock.visible)return
      if(reduced)t=0
      let n=0
      for(let i=0;i<count;i++){
        const u=(t*.241+(i+.5)/count)%1,phase=t*3.6-u*5,arc=sin(PI*u)
        const depth=start+1.57-(start-end+1.57)*u
        if(z<depth+1.29)continue
        pose.position.set(from.x+(to.x-from.x)*u+.6*sin(6*u),
          from.y+.68+(to.y-from.y)*u+arc*1.93+.079*sin(phase),depth)
        pose.rotation.set(.66-1.29*u,.14-.21*cos(6*u),.26*sin(phase))
        pose.scale.setScalar((.68+.08*cos(phase))*unit(z-depth-1.29)*unit(arc*2.71))
        pose.updateMatrix()
        flock.setMatrixAt(n++,pose.matrix)
      }
      flock.count=n
      flock.instanceMatrix.needsUpdate=true
    },
    dispose(){air.dispose();flock.dispose();geo.dispose();mat.dispose()}
  }
}
