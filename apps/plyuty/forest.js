import * as T from './three.js'
import {extraWalls} from './architecture.js'
import {west,driveway,width} from './street.js'
import { trees, height, roadX, houses, fenceX, waterY } from './terrain.js'

const tau = 2 * Math.PI, { sin, cos, min, max, abs } = Math
function random(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
}
const bounds = houses.map(p => {
  const x = p.map(v => v[0]), z = p.map(v => v[1])
  return [min(...x), max(...x), min(...z), max(...z)]
})
function vacant(x,z,pad) {
  const delta=x-roadX(z)
  if (abs(delta)<9+pad && driveway(Math.sign(delta),z) ||
      x>4&&x<11.5&&z>-2&&z<13 ||
      extraWalls.some(([a,b,w,d])=>abs(x-a)<w/2+pad&&abs(z-b)<d/2+pad) ||
      x > 1 && x < 14 && abs(z)<1.32 + pad ||
      abs(x - 8.24) < 1.2 + pad && abs(z - 3.3)<.8 + pad ||
      abs(x + 2.85)<1.46 + pad && abs(z - 35)<3.38 + pad ||
      abs(x - roadX(-67) + 3.3)<2.3 + pad && abs(z+67)<1.5 + pad ||
      (abs(x+24)<1+pad || abs(x-72)<1+pad) && abs(z-17)<1+pad) return false
  for (const b of bounds)
    if(x>=b[0]-pad && x<=b[1]+pad && z>=b[2]-pad && z<=b[3]+pad) return false
  return true
}

// Additional saplings and mature roadside trees are an artistic layer, separate from the CHM data.
export const regrowth = []
const accents=[[7.17,2.73,9.9],[6.02,-3,6],[7.27,-9,9.6],[6.54,-13,7],[6.9,23,10],[-5.5,3.1,7],[-6.5,14,5.6],[-7.4,34,5.4],[-5.7,59,6.8],[-7.5,72,19],[-8.21,79,23],[west(-80)+.51,-80,17.2],[west(-89)-2,-89,10],[fenceX(-74)-.22,-74,6],[4.2,55,5.4],[3.91,61,5.3],[3.82,71,6],[3.62,78,5.9],[4.49,101,10]]
export const stand = accents.concat(trees.filter(([x,z])=>vacant(x,z,.59)&&!accents.some(([a,b])=>(x-a)**2+(z-b)**2<7)))
{
  const r = random(31295)
  for (let i=0;i<360;i++) {
    const z=r()*191-114, west=r()<.58
    const x=west ? roadX(z)-7.4-r()**2*22 : fenceX(z)+1.65+r()**2*15
    if (!vacant(x,z,1.35) || (!west && abs(z)<6) ||
      abs(x-roadX(z))<5.6 || abs(z-11)<2 && west ||
      stand.some(([a,b])=>(x-a)**2+(z-b)**2<23)) continue
    const t = [x,z, r()<.42 || x<0&&z>0&&z<70 ? 5+r()*6 : 13+r()*10]
    stand.push(t)
    regrowth.push(t)
  }
}

export function forest(scene, textures, low = false) {
  const wind = { value: new T.Vector2() }
  const atlas = textures.branches
  const blades = new T.MeshLambertMaterial({
    map:atlas, side:T.DoubleSide, alphaTest:.39, vertexColors:true
  })
  // Bend the tip against the 3D direction of the instance, leaving its base anchored.
  blades.onBeforeCompile = shader => {
    shader.uniforms.pineWind = wind
    shader.vertexShader = 'attribute float detailRange; uniform vec2 pineWind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 base = instanceMatrix[3].xyz;
      float walk = distance(base.xz,cameraPosition.xz);
      float detail = 1. - smoothstep(max(2.,detailRange-10.),detailRange-2.,walk);
      transformed *= detail;
      float seed = dot(base.xz,vec2(.46,.17));
      float flutter = sin(pineWind.x*2.6+seed+base.y)*.31 + sin(pineWind.x*1.3+seed*.5);
      float bend = (flutter + .5) * (.048 + pineWind.y*.064) * position.y * position.y;
      float twist = sin(seed*12.3 + base.y*8.) * position.x * position.y * .29;
      transformed.x += bend * detail;
      transformed.z += (bend*.8 + twist) * detail;
      `)
    // Lift the backlit leaves without making them glow at night.
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight *= 1.08;\n#include <opaque_fragment>')
  }
  const matrix = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler()
  const color = new T.Color(), pos = new T.Vector3(), scale = new T.Vector3()
  const up = new T.Vector3(0,1,0)
  const bins=[]
  function pool(geo,mat,size,shadow) {
    const mesh = new T.InstancedMesh(geo,mat,size)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.setColorAt(0, color)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    bins.push(mesh)
    scene.add(mesh)
    return mesh
  }
  function needles(index,size,shadow) {
    const branch = index<2, segments = branch && !low ? 2 : 1
    const geo = new T.PlaneGeometry(1,1,segments,branch?2:1).translate(0,.5,0)
    const {position,uv} = geo.attributes
    const colors = []
    for(let i=0;i<position.count;i++) {
      const y = position.getY(i), x=position.getX(i)
      // Fold the sides around a raised midrib to preserve volume when seen edge-on.
      if (branch) {
        position.setY(i,y*(1-.32*x*x))
        position.setZ(i,-.55*y*(1-y) + .64*x*x*y)
        position.setX(i,x*(.73+.38*sin(y*2.8)))
      }
      const light = (.52 + .48*y) * (index===2 ? .84 : 1)
      colors.push(light, light, light)
      uv.setXY(i, (index%2)*.5+.009+.482*uv.getX(i), (index<2?.5:0)+.008+y*.483)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setAttribute('detailRange',new T.InstancedBufferAttribute(new Float32Array(size),1).setUsage(T.DynamicDrawUsage))
    geo.computeVertexNormals()
    return pool(geo,blades,size,shadow)
  }
  const pine = needles(0,low?11200:18500,!low), birch = needles(1,low?8400:14500,!low)
  const stalks = needles(2,low?5200:12500,false), leaves = needles(3,low?4800:10500,false)
  const bark = new T.CylinderGeometry(.39,1,1,low?7:10,1,true)
  // Repeat the bark vertically instead of stretching one scan over the full tree.
  const uvBark = bark.attributes.uv
  for (let i=0; i<uvBark.count; i++) uvBark.setY(i,uvBark.getY(i)*5)
  const trunk = pool(bark,textures.pine,1150,true), white = pool(bark,textures.birch,850,true)
  const twigs = pool(new T.CylinderGeometry(.19,1,1,5,1,true),textures.pine,6000,!low)
  function put(mesh,shade,strength) {
    if (mesh.count>=mesh.instanceMatrix.count) return
    matrix.compose(pos,q,scale)
    mesh.setMatrixAt(mesh.count,matrix)
    mesh.setColorAt(mesh.count++,color.setHex(shade).multiplyScalar(strength))
  }
  function card(mesh,x,y,z,angle,tilt,roll,w,h,shade,brightness,range) {
    if(mesh.count<mesh.instanceMatrix.count) mesh.geometry.attributes.detailRange.setX(mesh.count,range || 100)
    pos.set(x,y,z)
    scale.set(w,h,w)
    q.setFromEuler(e.set(tilt,angle,roll,'YXZ'))
    put(mesh,shade,brightness)
  }
  function limb(mesh,x,y,z,dx,dy,dz,r,shade=0xffffff,light=1) {
    pos.set(x+dx*.5,y+dy*.5,z+dz*.5)
    const len=scale.set(dx,dy,dz).length()
    q.setFromUnitVectors(up,scale.normalize())
    scale.set(r,len,r)
    put(mesh,shade,light)
  }
  function drawTree(x,z,h,d2,seed) {
    const r=random(seed), y=height(x,z)-.18
    const conifer=h>12 || (seed>accents.length*2309 && r()<.28)
    const dx=(r()-.5)*h*.173,dz=(r()-.5)*h*.165
    const radius=(.078+h*.009)*(.81+r()*.39)
    const hue=conifer?0xdfd7c1:0xfff8e6
    const close=d2<(low?520:1380), mid=d2<(low?1550:3300)
    const wood=conifer?trunk:white
    // A straight lower shaft and crooked, narrowing leader.
    limb(wood,x,y,z,dx*.58,h*.68,dz*.58,radius,hue)
    limb(wood,x+dx*.58,y+h*.673,z+dz*.58,dx*.42,h*.29,dz*.42,radius*.43,hue)
    const tint=conifer?(r()<.45?0xc6d5c9:0xe2dec7):(r()<.24?0xffbf67:0xc9d5b5)
    const start=seed===187?.38:conifer ? .29+r()*.31 : .10+r()*.17
    const span=seed===187?1.44:min(h*(conifer?.34:.44),conifer?3.84:4.25)*(.83+r()*.37)
    if (close) {
      const r=random(seed*239+231)
      for(let j=0;j<6;j++){
        const a=r()*tau,k=.13+r()*(start-.14), l=(.065+r()**2*.37)*span
        const bx=x+dx*k*.86, by=y+h*k, bz=z+dz*k*.86
        const vx=sin(a)*l, vy=(r()-.52)*l, vz=cos(a)*l
        limb(twigs,bx,by,bz,vx,vy,vz,.018+.028*r(),0x9b8372)
        if(l>.54)limb(twigs,bx+vx*.66,by+vy*.66,bz+vz*.66,sin(a+.52)*l*.47,.21*l,cos(a+.52)*l*.47,.016,0x8f7159)
      }
      if (d2<155) for(let j=0;j<5;j++) {
        const a=j*1.256+r()*.45
        limb(wood,x,y+radius*2.6,z,cos(a)*radius*2.3,-radius*2.45,sin(a)*radius*2.3,radius*.57,hue)
      }
    }
    const count=seed===187?18:close?38:mid?23:12
    const crown=conifer?pine:birch
    const scatter=random(seed*71+4158), azimuth=scatter()*tau
    for (let i=0;i<count;i++) {
      // Use independent angular and vertical sequences to avoid a spiral of bare branches.
      const a=azimuth+i*2.39996+r()*.66, f=(i*.41421356+r()*.09)%1
      const level=start+f*(.94-start), elevation=y+h*level
      const width=span*(conifer?.46+.68*sin(.78+f*2.3):.57+.51*sin(f*3.14))*(.67+.52*r())
      const rise=conifer?-.18+r()*.67+f*.56:.22+r()*.83
      const lean=level<.68 ? level*.853 : .58+(level-.673)*1.448
      const sx=x+dx*lean, sz=z+dz*lean, vx=sin(a)*width,vz=cos(a)*width
      const bend=conifer?1.28-rise*.73:1.04-rise*.33
      if (close) limb(twigs,sx,elevation,sz,vx*.87,width*rise*.7,vz*.87,radius*(.135+.076*r()))
      const length=width*(i<12?1.15:1.04)
      const cutoff=i<12?104:i<23?(low?37:55):(low?20:35)
      const light=.8+f*.57+r()*.35
      card(crown,sx+vx*.09,elevation+width*rise*.06,sz+vz*.09,a,bend,r()*.68-.34,length*1.13,length,tint,light,cutoff)
      if (close || i%2===0) {
        const side = i%2 ? 1 : -1
        const tuft = length*(.72+scatter()*.21)
        card(crown,sx+vx*.49,elevation+width*(rise*.29-.041),sz+vz*.49,
          a+side*(.73+scatter()*.71),bend*.48,side*.42,tuft,tuft*.85,
          tint,light*.96,i%2===0?cutoff:(low?21:36))
        // Individual tips dip at the lower edge of each whorl.
        if(conifer && close && (i%2===0 || !low)) {
          const tip=length*(.46+scatter()*.24)
          const tail=i%3===0 ? 1.54 : .62
          card(pine,sx+vx*.69,elevation+width*(rise*.44+.021),sz+vz*.69,
            a-side*.75,tail+scatter()*.52,side*(.25+.64*scatter()),
            tip*1.14,tip,tint,light*(.76+.36*scatter()),low?20:35)
        }
      }
    }
  }
  // Most trees keep their LOD when the player crosses a cell boundary. Reuse their packed
  // transforms and colours until the tier changes. The GPU still animates each tip independently.
  const treeCache = new Array(stand.length)
  const woody = [pine,birch,trunk,white,twigs]
  const herb = [stalks,leaves,birch]
  const patches = new Map()
  function restore(groups) {
    for (const a of groups) {
      const m=a.mesh, start=m.count
      if(start+a.count>m.instanceMatrix.count) continue
      m.instanceMatrix.array.set(a.transforms,start*16)
      m.instanceColor.array.set(a.colors,start*3)
      if(a.detail)m.geometry.attributes.detailRange.array.set(a.detail,start)
      m.count+=a.count
    }
  }
  function capture(meshes,first) {
    const groups=[]
    for(let j=0;j<meshes.length;j++) {
      const mesh=meshes[j], start=first[j], end=mesh.count
      if(start===end) continue
      groups.push({
        mesh, count:end-start,
        transforms:mesh.instanceMatrix.array.slice(start*16,end*16),
        colors:mesh.instanceColor.array.slice(start*3,end*3),
        detail:mesh.geometry.attributes.detailRange?.array.slice(start,end)
      })
    }
    return groups
  }
  function placeTree(index,x,z,h,d2) {
    const tier = d2<155 ? 3 : d2<(low?520:1380) ? 2 : d2<(low?1550:3300) ? 1 : 0
    const old = treeCache[index]
    if(old && old.tier===tier) return restore(old.groups)
    const first=woody.map(m=>m.count)
    drawTree(x,z,h,d2,index*2309+187)
    treeCache[index]={tier,groups:capture(woody,first)}
  }
  function grass(x,z,r,edge,cutoff) {
    const y=height(x,z)-min(.08,edge*.022)
    if(y<waterY-.1 || !vacant(x,z,.12))return
    const wild = (.6+.21*sin(x*.41+z*.67)+.19*cos(z*1.34-x*.49))
    const yellow=r() < .57+.27*cos(x*.3+z*.41)
    const plant=yellow?stalks:leaves
    const shade=yellow?(r()<.49?0xb8b17e:0xb4b997):(r()<.36?0xc5bd76:0xb9cdab)
    const s = (.20+.72*r())*(.4+wild)*min(1,.29+edge)
    const w=s*(.97+r()*.65),a=r()*tau,b=.76+r()*.57
    for(let i=0;i<2;i++){
      card(plant,x,y-.045,z,a+2*i,r()*.38-.08,r()*.25-.125,w,s,shade,b,cutoff)
    }
    if (wild>.49 && r()<.16 && edge>2.20) {
      const h=.86+r()**1.5*1.91
      for(let i=0;i<5;i++)
        card(birch,x,y-.12,z,a+i*1.28,.35+r()*.47,.08,h*.81,h*(.7+r()*.37),0x9baf82,.91,cutoff)
    }
  }
  let lastX=Infinity,lastZ=Infinity
  function update(time,x,z,rain) {
    wind.value.set(time,Number(rain)||0)
    if((x-lastX)**2+(z-lastZ)**2<12.25) return
    lastX=x
    lastZ=z
    for(const mesh of bins) mesh.count=0
    const reach=low?68:89
    for(let i=0;i<stand.length;i++) {
      const [u,v,h]=stand[i], d=(u-x)**2+(v-z)**2
      if(d<reach*reach) placeTree(i,u,v,h,d)
      else if (d>(reach+20)**2) treeCache[i]=undefined
    }
    // Colonies of young shrubs at forest margins remain visible through the low fog.
    for(let i=0;i<stand.length;i++) {
      const [u,v]=stand[i], d=(u-x)**2+(v-z)**2
      if(d>(low?1250:3300)) continue
      const r=random(i*3917+854)
      for(let k=0;k<6;k++) {
        const a=r()*tau, drift=1.8+3.5*r(), x1=u+sin(a)*drift,z1=v+cos(a)*drift
        const y=height(x1,z1)
        if(!vacant(x1,z1,.45) || abs(x1-roadX(z1))<5.9 || y<waterY) continue
        const h=1.04+r()**1.18*2.72
        for(let j=0;j<5;j++) card(birch,x1,y-.17,z1,a+j*1.27,.24+r()*.72,r()-.5,h*.86,h*(.62+r()*.43),0x9dad87,.57+r()*.48,low?35:57)
      }
    }
    // Brambles gather in moist, shaded pockets by the fence, leaving access paths clear.
    const verge=low?25:41
    for(let i=Math.floor(z-verge);i<=Math.ceil(z+verge);i++) {
      for(const side of [-1,1]) {
        const r=random(Math.imul(i,174083)+side*20417)
        if (sin(i*.52+side)+.56*cos(i*.18)+r()<.26 || abs(i)<3) continue
        const u=side===1?fenceX(i)-.29:west(i)+.2
        if((u-x)**2+(i-z)**2>verge*verge || !vacant(u,i,.65) || abs(i-11)<2) continue
        const h=side===1&&i>-45&&i<53?.24+r()*.32:.79+r()*1.39
        for(let j=0;j<3;j++){
          const ux=u+side*(r()-.4)*.52,v=i+r()-.5,y=height(ux,v)-.1
          if (abs(ux-roadX(v))<3.65) continue
          const sz=h*(.56+r()*.49)
          const hue=r()<.16?0xc5aa69:0xb1bf88
          for(let k=0;k<4;k++)card(birch,ux,y,v,k*1.57+r()*.25,.16+.5*r(),.64*r()-.32,sz*.75,sz,hue,.64+r()*.61,verge)
        }
      }
    }
    // Conical evergreens in the south garden and low clipped shrubs along stone walls.
    for(let i=0;i<26;i++){
     const large=i<9,u=large?6.03:3.83,v=large?24.8+i*1.17:-9+(i-9)*.92
     if((u-x)**2+(v-z)**2>39**2||driveway(1,v)||abs(v-1.8)<.42)continue
     const y=height(u,v),r=random(i*3187+315),h=large?4.1+r()*.95:.48+r()*.29
     if(large)limb(trunk,u,y,v,0,h*.91,0,.077,0x886641)
     for(let j=0;j<(large?40:11);j++){
      const angle=j*2.402,f=r(),w=large?.69*(1-f*.74):.32
      card(large?pine:birch,u+cos(angle)*w*.38,y+f*h*(large?.79:.37),v+sin(angle)*w*.38,angle,.18+.48*r(),r()-.5,w*1.47,h*(large?.31:.79),large?0x8ba877:0xb7c580,.77+.66*f,43)
     }
    }
    // Stable cells keep the same tufts as the camera moves through the world.
    const range=low?20:36
    for(const [key,p] of patches) {
      if(abs(p.cx-x)>range+10 || abs(p.cz-z)>range+10) patches.delete(key)
    }
    for(let i=Math.floor((x-range)/5);i<=Math.floor((x+range)/5);i++)
      for(let j=Math.floor((z-range)/5);j<=Math.floor((z+range)/5);j++){
        const cx=i*5+2.5,cz=j*5+2.5,key=i*8192+j
        const d=Math.hypot(cx-x,cz-z)-3.5
        if (d>range) continue
        const tier=d<16?3:d<24?2:d<29?1:0
        const old=patches.get(key)
        if(old && old.tier===tier) {
          restore(old.groups)
          continue
        }
        const first=herb.map(m=>m.count)
        const r=random((Math.imul(i,99181)^Math.imul(j,879439)) + 12538)
        const roadside=abs(i*5+2.5-roadX(j*5+2.5))<10
        const n=roadside ? 128 : 53
        for(let k=0;k<n;k++) {
          const u=(i+r())*5,v=(j+r())*5
          const seed=r()*4294967295
          const edge=abs(u-roadX(v))-width(v)/2-.09
          const cutoff=min(range,k%2===0?16:k%3!==1?24:k%5>1?29:36)
          if(d>cutoff || edge<.05 || (low&&k%3===1)) continue
          grass(u,v,random(seed),edge,cutoff)
        }
        patches.set(key,{tier,cx,cz,groups:capture(herb,first)})
      }
    for(const m of bins){
      m.instanceMatrix.clearUpdateRanges()
      m.instanceColor.clearUpdateRanges()
      if(m.count){
        const detail=m.geometry.attributes.detailRange
        if (detail) {
          detail.clearUpdateRanges()
          detail.addUpdateRange(0,m.count)
          detail.needsUpdate=true
        }
        m.instanceMatrix.addUpdateRange(0,m.count*16)
        m.instanceColor.addUpdateRange(0,m.count*3)
        m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
      }
    }
  }
  update(0,0,0,0)
  return update
}
