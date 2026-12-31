import {oldGrove,occupied,pavement} from './district.js'
import {yardClear} from './yards.js'
import * as T from './three.js'
import {extraWalls} from './architecture.js'
import {west,driveway,width,lipX} from './street.js'
import { crossingZ, trees, height, roadX, houses, fenceX, waterY } from './terrain.js'

const tau = 2 * Math.PI, { sin, cos, min, max, abs } = Math
function random(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
}
// Sample the actual triangle of the deformed landscape rather than assuming
// the smooth DEM matches the interpolated mesh under every stem.
function soilSampler(scene) {
  const grid=scene.getObjectByName('grassSurface')?.geometry
  if(!grid)return height
  const {widthSegments:w,heightSegments:h}=grid.parameters, p=grid.attributes.position
  const left=p.getX(0), north=p.getZ(0), stride=w+1
  const sx=w/(p.getX(w)-left), sz=h/(p.getZ(h*stride)-north)
  return (x,z)=>{
    const u=(x-left)*sx, v=(z-north)*sz
    if(u<0 || v<0 || u>=w || v>=h)return height(x,z)
    const i=Math.floor(u), j=Math.floor(v), a=u-i, b=v-j, k=i+j*stride
    const e=p.getY(k+1), s=p.getY(k+stride)
    return a+b<1 ? e*a+s*b+p.getY(k)*(1-a-b)
      : e*(1-b)+s*(1-a)+p.getY(k+stride+1)*(a+b-1)
  }
}
const bounds = houses.map(p => {
  const x = p.map(v => v[0]), z = p.map(v => v[1])
  return [min(...x), max(...x), min(...z), max(...z)]
})
// Most ground-cover tests hit just one row of building outlines.
const blocks=new Map()
for(const box of bounds.concat(extraWalls.map(([a,b,w,d])=>[a-w/2,a+w/2,b-d/2,b+d/2]))){
  for(let i=Math.floor((box[2]-2)/8);i<=Math.floor((box[3]+2)/8);i++){
    if(!blocks.has(i))blocks.set(i,[])
    blocks.get(i).push(box)
  }
}
function vacant(x,z,pad) {
  if (!oldGrove(x,z) || ((x< -48||x>73||Math.abs(z)>118) && (occupied(x,z)||pavement(x,z).d<pad)))return false
  if (pad < .5 && (yardClear(x,z,pad+.55) || (abs(x+2.32)<.75 && z>8.4 && z<12.6))) return false
  if(x>72&&x<117&&abs(z-crossingZ(x))<2.18+pad)return false
  const delta=x-roadX(z)
  if (abs(delta)<9+pad && driveway(Math.sign(delta),z) ||
      x>4&&x<11.5&&z>-2&&z<13 ||
      x > 1 && x < 14 && abs(z)<1.32 + pad ||
      abs(x - 8.24) < 1.2 + pad && abs(z - 3.3)<.8 + pad ||
      abs(x + 2.85)<1.46 + pad && abs(z - 35)<3.38 + pad ||
      abs(x - roadX(-67) + 3.3)<2.3 + pad && abs(z+67)<1.5 + pad ||
      (abs(x+24)<1+pad || abs(x-72)<1+pad) && abs(z-17)<1+pad) return false
  for (const b of blocks.get(Math.floor(z/8))||[])
    if(x>=b[0]-pad && x<=b[1]+pad && z>=b[2]-pad && z<=b[3]+pad) return false
  return true
}

// Additional saplings and mature roadside trees are an artistic layer, separate from the CHM data.
export const regrowth = []
const bendPine=[west(-80)+.51,-80,17.2]
const accents=[
  [7.17,2.73,9.9],[6.02,-3,6],[7.27,-9,9.6],[6.54,-13,7],[6.9,23,10],
  [-5.5,3.1,7],[-6.5,14,5.6],[-7.4,34,5.4],[-5.7,59,6.8],[-7.5,72,19],
  [-8.21,79,23],bendPine,[west(-89)-2,-89,10],[fenceX(-74)-.22,-74,6],
  [-6.7,-37,6.85],[-6.4,-31.9,6.32],[-6.25,-27.2,4.82],[-6.3,-19,8.3],
  [fenceX(-64)+1.24,-64,6.45],[fenceX(-58)+1.5,-58,5.5],
  [4.2,55,5.4],[3.91,61,5.3],[3.82,71,6],[3.62,78,5.9],[4.49,101,10]
]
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

// Fruit rows west of the lane and clipped hedges behind the timber panels.
// Tree count and spacing are scenic estimates. Keep gates and yard paths open.
const fruitStart=stand.length
for(let row=0;row<8;row++)for(let col=0;col<9;col++){
 const x=-20-row*4.26-col*.22,z=23+col*4.1-row*.23
 if(vacant(x,z,1.46)&&!stand.some(([u,v])=>(u-x)**2+(v-z)**2<9.6))
  stand.push([x,z,4.55+.8*cos(x*4+z)])
}
const skyline=[]
export function forest(scene, textures, low = false) {
  const ground=soilSampler(scene)
  const wind = { value: new T.Vector4() }
  const atlas = textures.branches
  const blades = new T.MeshLambertMaterial({
    map:atlas, side:T.DoubleSide, alphaTest:.436, vertexColors:true
  })
  // Move all crowns under the same travelling gust. Local flutter dies away at
  // the stem. The light pass must see the same bent tips and camera LOD.
  const shade = low ? null : new T.MeshDepthMaterial({
    map:atlas, side:T.DoubleSide, alphaTest:blades.alphaTest, depthPacking:T.RGBADepthPacking
  })
  function bendTips(shader) {
    shader.uniforms.pineWind = wind
    shader.vertexShader = 'attribute float detailRange; uniform vec4 pineWind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 base = instanceMatrix[3].xyz;
      float walk = distance(base.xz,pineWind.zw);
      float detail = 1. - smoothstep(max(2.,detailRange-10.),detailRange-2.,walk);
      float wave = dot(base.xz,vec2(.33,.195))-pineWind.x*1.58;
      float gust = sin(wave)+.43*sin(wave*.53+base.y*.25);
      float flutter = sin(wave*2.91+base.x*4.7+base.y*5.9+position.x*2.1);
      float flex = position.y * position.y * (.052+pineWind.y*.093);
      mat3 axes = mat3(instanceMatrix);
      float len = length(axes[1]);
      vec3 offset = vec3(.84,-.13,.53) * ((gust+.46)*flex*min(len,2.12));
      float span2 = dot(axes[0],axes[0]);
      vec3 lengths = vec3(span2,len*len,span2);
      transformed += (offset * axes) / max(lengths,vec3(.0001));
      transformed.z += flex*.42*flutter + sin(base.x*12.3+base.y*8.)*position.x*position.y*.32;
      transformed *= detail;
      `)
  }
  if(shade)shade.onBeforeCompile=bendTips
  blades.onBeforeCompile = shader => {
    bendTips(shader)
    // Forward scatter behind thin leaves, attenuated by the same light and
    // shadow as diffuse lighting. Needles transmit less than broad leaves.
    const foliage=T.ShaderChunk.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`
      float back = saturate(-dot(geometryNormal, directLight.direction));
      float sun = saturate(-dot(geometryViewDir, directLight.direction));
      float thin = vMapUv.x < .5 ? .42 : .57;
      vec3 transmission = vec3(1.08,.96,.68) * thin * (.28+.72*back) * (.72+sun*sun);
      vec3 irradiance = (vec3(dotNL)+transmission) * directLight.color;`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',foliage)
  }
  const matrix = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler()
  const color = new T.Color(), pos = new T.Vector3(), scale = new T.Vector3()
  const up = new T.Vector3(0,1,0)
  const bins=[]
  function pool(geo,mat,size,shadow) {
    const mesh = new T.InstancedMesh(geo,mat,size)
    mesh.castShadow = shadow
    if(shadow&&mat===blades)mesh.customDepthMaterial=shade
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
    const branch = index<2, segments = (branch || index===3) && !low ? 2 : 1
    const geo = new T.PlaneGeometry(1,1,segments,branch?2:1).translate(0,.5,0)
    const {position,uv} = geo.attributes
    const colors = []
    for(let i=0;i<position.count;i++) {
      const y = position.getY(i), x=position.getX(i)
      // Fold the sides around a raised midrib to preserve volume when seen edge-on.
      if (branch) {
        position.setY(i,y*(1-.47*x*x))
        position.setZ(i,-.68*y*(1-y) + (.13+1.09*x*x)*y*y)
        position.setX(i,x*(.74+.32*sin(y*3.1))-.076*y*y)
      } else if(index===3)position.setZ(i,.66*x*x*y)
      const light = (low?.34+.64*y:.46+.68*y) * (index===2 ? .84 : 1)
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
  const bark = new T.CylinderGeometry(.39,1,1,low?7:10,low?1:2,true)
  // Repeat the bark vertically instead of stretching one scan over the full tree.
  const uvBark = bark.attributes.uv
  for (let i=0; i<uvBark.count; i++) {
    const t=uvBark.getY(i), a=uvBark.getX(i)*tau, p=bark.attributes.position
    const k=1+(1-t)*(.068*cos(4*a+t*1.7)+.047*sin(3*a-t*3))
    p.setX(i,p.getX(i)*k+.16*sin(t*Math.PI))
    p.setZ(i,p.getZ(i)*k-.09*sin(t*Math.PI))
    uvBark.setY(i,t*5)
  }
  bark.computeVertexNormals()
  const trunk = pool(bark,textures.pine,1150,true), white = pool(bark,textures.birch,850,true)
  const twigs = pool(new T.CylinderGeometry(.19,1,1,5,1,true),textures.pine,6000,!low)
  // Continuous bark follows the S-curve all the way through the fork.
  const knots=[[0,0,0],[-.57,2.38,-.25],[-.43,3.4,-.28],[.27,5.85,.02],
    [.36,7.6,.13],[.17,bendPine[2]*.68,-.1]]
  const curve=new T.CatmullRomCurve3(knots.map(p=>new T.Vector3(...p)))
  const shaft=new T.TubeGeometry(curve,low?16:24,1,low?8:13)
  const {position,normal,uv}=shaft.attributes
  for(let i=0;i<position.count;i++){
    const f=uv.getX(i), a=uv.getY(i), origin=curve.getPointAt(f)
    const radius=(.31-.19*f+.092*Math.exp(-f*32))*(1+.051*sin(a*tau*5+f*4))
    position.setXYZ(i,origin.x+normal.getX(i)*radius,origin.y+normal.getY(i)*radius,origin.z+normal.getZ(i)*radius)
    uv.setXY(i,a,6.1*f)
  }
  const crooked=pool(shaft,textures.pine,1,true)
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
  // The roadside Scots pine has an S-shaped lower trunk and one broken bough
  // hanging over the lane. Approximate proportions from the April 2016 view.
  function leaningPine(x,y,z) {
    pos.set(x,y,z)
    scale.set(1,1,1)
    q.identity()
    put(crooked,0xc8b09a,1)
    const run=(mesh,a,b,r,c)=>limb(mesh,x+a[0],y+a[1],z+a[2],
      (b[0]-a[0])*1.04,(b[1]-a[1])*1.04,(b[2]-a[2])*1.04,r,c)
    const fork=[1.57,5.76,.54], tip=[2.68,5.36,.94]
    run(trunk,knots[3],fork,.103,0xc4ac8b)
    run(trunk,fork,tip,.06,0xb69d80)
    run(twigs,tip,[3.76,4.45,1.51],.055,0xb79e8a)
    run(twigs,[3.53,4.65,1.4],[4.34,4.77,1.66],.022,0xa8997b)
    // Follow the bent shaft to each remaining bough. The thickness and
    // broken forks are scenic detail within the existing tree envelope.
    const elbow=[-1.08,3.88,.17], forkLeft=[-1.59,4.16,.56]
    run(trunk,knots[2],elbow,.097,0xb69c87)
    run(trunk,elbow,forkLeft,.059,0xaa9275)
    run(twigs,forkLeft,[-2.1,4.51,.8],.046,0xb69c87)
    run(twigs,elbow,[-1.35,4.35,-.19],.028,0x907960)
    run(twigs,elbow,[-1.37,3.83,.32],.027,0xb69c87)
    run(twigs,knots[1],[-.32,2.49,-.54],.077,0x927557)
    run(twigs,knots[3],[.86,6.18,-.22],.096,0x937759)
    const r=random(14714)
    for(const base of [fork,tip,[3.33,4.83,1.27],forkLeft,knots[4]]){
      for(let i=0;i<5;i++){
        const a=i*2.45+r()*.35,l=.51+r()*.92
        const end=[base[0]+sin(a)*l,base[1]+l*(r()-.51),base[2]+cos(a)*l]
        run(twigs,base,end,.018+r()*.018,0xb39676)
        for(let j=0;j<4;j++){
          const t=.55+r()*.4
          card(pine,x+base[0]+(end[0]-base[0])*t,y+base[1]+(end[1]-base[1])*t,
            z+base[2]+(end[2]-base[2])*t,a+j*1.3,.52+r()*1.51,r()-.5,
            .42+r()*.34,.36+r()*.44,0xbdd0af,.81+r()*.34,76)
        }
      }
    }
  }
  function drawTree(x,z,h,d2,seed,landmark) {
    const bend=landmark===bendPine, gateTree=landmark===accents[0]
    const r=random(seed), y=ground(x,z)-.13
    const fruit=landmark&&seed>=fruitStart*2309
    const conifer=!fruit&&(h>12 || (seed>accents.length*2309 && r()<.28))
    const dx=bend?.17/.58:(r()-.5)*h*.173,dz=bend?-.1/.58:(r()-.5)*h*.165
    const radius=(.078+h*.009)*(.81+r()*.39)
    const hue=conifer?0xdfd7c1:0xfff8e6
    const close=d2<(low?520:1380), mid=d2<(low?1550:3300)
    const wood=conifer?trunk:white
    // A straight lower shaft and crooked, narrowing leader.
    if(bend)leaningPine(x,y,z)
    else limb(wood,x,y,z,dx*.58,h*.68,dz*.58,radius,hue)
    limb(wood,x+dx*.58,y+h*.673,z+dz*.58,dx*.42,h*.29,dz*.42,radius*.43,hue)
    const tint=conifer?(r()<.45?0xc6d5c9:0xe2dec7):(r()<.24?0xffc976:0xc7d6b4)
    const orchard=fruit||!conifer && x>0 && x<6 && z>51 && z<83
    const start=bend?.51:gateTree?.38:conifer ? .37+r()*.26 : orchard?.32+r()*.07:.17+r()*.17
    const span=gateTree?1.44:min(h*(conifer?.34:orchard?.35:.44),conifer?3.84:4.25)*(.83+r()*.37)
    if (close) {
      const r=random(seed*239+231)
      for(let j=0;j<(bend?0:6);j++){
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
    const count=gateTree?18:close?(low||conifer?38:34):mid?23:12
    const crown=conifer?pine:birch
    const spread=conifer?.82:low?.9:.65, reach=conifer?.92:low?.95:.74
    const azimuth=random(seed*71+4158)()*tau
    const detailed=d2<155 && !low
    for (let i=0;i<count;i++) {
      // Use independent angular and vertical sequences to avoid a spiral of bare branches.
      const a=azimuth+i*2.39996+r()*.66, f=(i*.41421356+r()*.09)%1
      const level=start+f*(.94-start), elevation=y+h*level
      const width=span*(conifer?.46+.68*sin(.78+f*2.3):.57+.51*sin(f*3.14))*(.67+.52*r())
      const rise=conifer?-.18+r()*.67+f*.56:.22+r()*.83
      const lean=level<.68 ? level*.853 : .58+(level-.673)*1.448
      const along=bend&&level<.68?curve.getPoint(.8+.2*(h*level-knots[4][1])/(knots[5][1]-knots[4][1])):null
      const sx=x+(along?.x??dx*lean), sz=z+(along?.z??dz*lean), vx=sin(a)*width,vz=cos(a)*width
      const tilt=conifer?1.28-rise*.73:1.04-rise*.33
      const girth=radius*(.135+.076*r())
      if (close) limb(twigs,sx,elevation,sz,vx*.87,width*rise*.7,vz*.87,girth)
      const length=width*(i<12?1.15:1.04)*(conifer?1:.88)
      const cutoff=i<12?(abs(z)>117?151:104):i<23?(low?37:55):(low?20:35)
      const light=(conifer?.84:.8)+f*.57+r()*.35
      card(crown,sx+vx*.09,elevation+width*rise*.06,sz+vz*.09,a,tilt,r()*.68-.34,
        length*spread,length*reach,tint,light,cutoff)
      if (close || i%2===0) {
        const scatter=random(seed*71+Math.imul(i,17653))
        const side = i%2 ? 1 : -1, branchAngle=a+side*(.53+scatter()*.78)
        const tuft = length*(.51+scatter()*.21)
        const tx=sx+vx*.47, ty=elevation+width*rise*.38, tz=sz+vz*.47
        card(crown,tx,ty,tz,branchAngle,tilt*.56,side*.42,tuft,tuft*.96,
          tint,light*.96,i%2===0?cutoff:(low?21:36))
        if(detailed && i%2===0){
          // Split a second shoot from the far end of the woody axis. Different
          // roll and pitch keep a silhouette even when the main spray is edge-on.
          const b=a-side*(.4+scatter()*.83), s=length*(.28+scatter()*.19)
          limb(twigs,tx,ty,tz,sin(b)*s,s*.42,cos(b)*s,girth*.55)
          card(crown,tx,ty,tz,b,.88+scatter()*.47,-side*.57,s*1.11,s*1.3,tint,light*.86,15)
          card(crown,sx+vx*.76,elevation+width*rise*.61,sz+vz*.76,
            a+scatter()-.5,1.31+scatter()*.87,side*.92,s*.83,s,tint,light,15)
        }
        // Side branches bow under their own weight. They share the parent
        // twig and disappear with its LOD instead of floating at a distance.
        if(!conifer && close && (gateTree||(!low&&i%2===1))){
          const angle=a-side*(.21+.68*scatter()), spray=length*(.27+scatter()*.21)
          const ex=sx+vx*.76, ey=elevation+width*rise*.61, ez=sz+vz*.76
          card(birch,ex,ey,ez,angle,1.09+.68*scatter(),side*(.2+.8*scatter()),
            spray*.81,spray,tint,light*1.08,min(cutoff,low?23:37))
          if(gateTree||detailed){
            card(birch,ex,ey,ez,a+.81,.34+scatter()*.88,-side*.65,
              spray,spray*1.41,tint,light,gateTree?23:15)
            const fork=length*(.24+scatter()*.13)
            card(birch,ex,ey,ez,a+scatter()-.5,.8+scatter()*.96,side*.49,
               fork,fork*1.18,tint,light*.93,gateTree?23:15)
          }
        }
        // Individual tips dip at the lower edge of each whorl.
        if(conifer && close && (i%2===0 || !low)) {
          const tip=length*(.39+scatter()*.21)
          const tail=i%3===0 ? 1.54 : .62
          card(pine,sx+vx*.69,elevation+width*(rise*.44+.021),sz+vz*.69,
            a-side*.75,tail+scatter()*.52,side*(.25+.64*scatter()),
            tip*1.14,tip,tint,light*(.76+.36*scatter()),low?20:35)
        }
      }
    }
  }
  // Evergreen silhouettes behind the last fences. A few big, overlapping sprays
  // carry pine shape and irregularity further than the individual crown details.
  function distantPine(x,z,h,seed) {
    const r=random(seed), y=ground(x,z)-.18, a=tau*r(), w=min(6,h*.43)
    const nearRoad=abs(x-roadX(z))<7
    const lean=nearRoad?Math.sign(roadX(z)-x)*1.38:sin(a)*1.13
    const base=nearRoad?.23:.11
    limb(trunk,x,y,z,lean,h*.92,0,.12+h*.008,0xb6ae9e)
    for(let i=0;i<14;i++) {
      const f=i/14, angle=a+i*2.41
      const radius=w*(1-.56*f)*(.81+r()*.54)
      const t=base+f*(.92-base)
      card(pine,x+t*lean,y+t*h,z,angle,.65+r()*.64,r()-.5,
           radius*1.43,radius*1.22,0xb0c0a2,.64+r()*.33+f*.3,156)
    }
    // Broad-leaved understory softens the gap beneath the pine crowns.
    for(let j=0;j<4;j++)card(birch,x,y,z,a+j*1.53,.14+r()*.56,r()-.5,
      2.5+r()*2.1,2.8+r()*3.1,0x8daf88,.62+r()*.28,151)
  }
  // Most trees keep their LOD when the player crosses a cell boundary. Reuse their packed
  // transforms and colours until the tier changes. The GPU still animates each tip independently.
  const visibleTrees=stand.concat(skyline)
  const treeCache = new Array(visibleTrees.length)
  const woody = [pine,birch,trunk,white,twigs,crooked]
  const herb = [stalks,leaves,birch]
  const patches = new Map()
  const undergrowth = new Array(stand.length)
  // Each density increment has a separate seed and cache. Only generate the
  // newly visible plants when moving nearer. [distance, verge count, field count]
  const bands=low ? [[20,43,18],[16,43,18]]
    : [[36,9,4],[29,13,5],[24,42,17],[16,64,27]]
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
    const tier = index>=stand.length && h>=12 ? -1 : d2<155 ? 3 : d2<(low?520:1380) ? 2 : d2<(low?1550:3300) ? 1 : 0
    const old = treeCache[index]
    if(old && old.tier===tier) return restore(old.groups)
    const first=woody.map(m=>m.count)
    if(tier===-1)distantPine(x,z,h,index*2309+187)
    else drawTree(x,z,h,d2,index*2309+187,stand[index])
    treeCache[index]={tier,groups:capture(woody,first)}
  }
  function grass(x,z,r,edge,cutoff) {
    const delta=x-roadX(z)
    if(delta<0 && x>west(z)-.74 && z>-112 && z< -44)return
    if(!vacant(x,z,.12))return
    const y=ground(x,z)
    if(y<waterY-.1)return
    const garden=delta>0 && x<fenceX(z) && z>-120 && z< -44
    const orchard=delta>0 && x<fenceX(z) && z>52 && z<95
    const wild = (.6+.21*sin(x*.41+z*.67)+.19*cos(z*1.34-x*.49))
    if((garden || orchard) && (edge<.2 || r()>wild+.18))return
    const yellow=r() < (garden?.31:orchard?.72:.57)+.27*cos(x*.3+z*.41)
    const plant=yellow?stalks:leaves
    const shade=yellow?(r()<.49?0xb8b17e:0xb4b997):(r()<.36?0xc5bd76:0xb9cdab)
    const s = (.20+.72*r())*(.4+wild)*min(1,.44+edge)*(garden?.68:orchard?.66:1)
    const w=s*(.97+r()*.65),a=r()*tau,b=.76+r()*.57
    for(let i=0;i<2;i++){
      card(plant,x,y-.015,z,a+2*i,r()*.38-.08,r()*.25-.125,w,s,shade,b,cutoff)
    }
    if (!garden && !orchard && wild>.49 && r()<.16 && edge>2.20 &&
        (delta>0?x-fenceX(z):west(z)-x)>2.75) {
      const h=.86+r()**1.5*1.91
      for(let i=0;i<5;i++)
        card(birch,x,y-.12,z,a+i*1.28,.35+r()*.47,.08,h*.81,h*(.7+r()*.37),0x9baf82,.91,cutoff)
    }
  }
  let lastX=Infinity,lastZ=Infinity
  function update(time,x,z,rain) {
    wind.value.set(time,Number(rain)||0,x,z)
    if((x-lastX)**2+(z-lastZ)**2<12.25) return
    lastX=x
    lastZ=z
    for(const mesh of bins) mesh.count=0
    for(let i=0;i<visibleTrees.length;i++) {
      const [u,v,h]=visibleTrees[i], d=(u-x)**2+(v-z)**2
      const reach=abs(v)>117 && abs(u-roadX(v))<(low?21:45) ? 149 : (low?68:89)
      if(d<reach*reach) placeTree(i,u,v,h,d)
      else if (d>(reach+20)**2) treeCache[i]=undefined
    }
    // Colonies of young shrubs at forest margins remain visible through the low fog.
    for(let i=0;i<stand.length;i++) {
      const [u,v]=stand[i], d=(u-x)**2+(v-z)**2
      if(d>(low?1250:3300)){
        if(d>5000)undergrowth[i]=undefined
        continue
      }
      if(undergrowth[i]){
        restore(undergrowth[i])
        continue
      }
      const first=birch.count, r=random(i*3917+854)
      for(let k=0;k<6;k++) {
        const a=r()*tau, drift=1.8+3.5*r(), x1=u+sin(a)*drift,z1=v+cos(a)*drift
        if(!vacant(x1,z1,.45) || (x1>roadX(z1)?x1-fenceX(z1):west(z1)-x1)<3.65)continue
        const y=ground(x1,z1)
        if(y<waterY)continue
        const h=1.04+r()**1.18*2.72
        for(let j=0;j<5;j++) card(birch,x1,y-.17,z1,a+j*1.27,.24+r()*.72,r()-.5,h*.86,h*(.62+r()*.43),0x9dad87,.57+r()*.48,low?35:57)
      }
      undergrowth[i]=capture([birch],[first])
    }
    // The hedge comes up behind the posts and hides the low service roof.
    for(let i=-78;i<=-23;i++){
      if(i>=-46&&i<=-38)continue
      const r=random(83742+i)
      for(let j=0;j<2;j++){
        const v=i+j*.5,u=west(v)-.81-.13*r()
        if((u-x)**2+(v-z)**2>69**2 || yardClear(u,v,.18))continue
        const base=ground(u,v)+1.22,h=1.1+.23*cos(v*.36)+r()*.15
        for(let a=0;a<6;a++)card(birch,u,base,v,a*1.05,.1+r()*.58,r()*.18-.09,1.17,h,0x9aac61,.76+r()*.35,72)
      }
    }
    // Brambles gather in moist, shaded pockets by the fence, leaving access paths clear.
    const verge=low?25:41
    for(let i=Math.floor(z-verge);i<=Math.ceil(z+verge);i++) {
      for(const side of [-1,1]) {
        const r=random(Math.imul(i,174083)+side*20417)
        if (side===-1 && i>=-112 && i<=-44)continue
        if (side===1 && i>=-120 && i<-44) {
          // A low, discontinuous planted border by the white masonry. Keep the
          // curb in sight, and leave driveways and the dirt margin at gates bare.
          if(i<-90 && r()<.52 || abs(i+83)<2)continue
          for(let j=0;j<3;j++){
            const v=i+(j+r())/3
            const u=lipX(1,v)+.7+r()*.26
            if((u-x)**2+(v-z)**2>verge**2 || !vacant(u,v,.31) || driveway(1,v+.31) || driveway(1,v-.31))continue
            const y=ground(u,v)-.035,h=.59+.16*sin(v*1.43)+.19*r()
            const hue=r()<.17?0xddd46d:sin(i*.78)>.28?0xccde93:0x9acf91
            for(let k=0;k<6;k++)card(birch,u,y,v,k*1.04+r()*.31,.17+r()*.68,r()*.48-.24,
              h*(.57+r()*.37),h*(.93+r()*.37),hue,.83+r()*.47,verge)
          }
          continue
        }
        if (sin(i*.52+side)+.56*cos(i*.18)+r()<.26 || abs(i)<3) continue
        const u=side===1?fenceX(i)-.29:west(i)+.2
        if((u-x)**2+(i-z)**2>verge*verge || !vacant(u,i,.65) || abs(i-11)<2) continue
        const tended=side===1&&i>52&&i<95
        if(tended && (r()<.43 || i>81 && i<89))continue
        const h=side===1&&i>-45&&i<53?.24+r()*.32:tended?.38+r()*.39:.79+r()*1.39
        for(let j=0;j<3;j++){
          const ux=u+side*(r()-.4)*.52,v=i+r()-.5,y=ground(ux,v)-.05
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
     const y=ground(u,v)-.035,r=random(i*3187+315),h=large?4.1+r()*.95:.48+r()*.29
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
        let patch=patches.get(key)
        if(!patch){
          patch={cx,cz,layers:[],roadside:abs(cx-roadX(cz))<10}
          patches.set(key,patch)
        }
        for(let b=0;b<bands.length;b++){
          const [cutoff,vergeCount,fieldCount]=bands[b]
          if(d>cutoff)break
          if(patch.layers[b]){
            restore(patch.layers[b])
            continue
          }
          const first=herb.map(m=>m.count)
          const r=random((Math.imul(i,99181)^Math.imul(j,879439)^Math.imul(b,1753793))+12538)
          const count=patch.roadside?vergeCount:fieldCount
          for(let k=0;k<count;k++) {
            const u=(i+r())*5,v=(j+r())*5, seed=r()*4294967295
            const delta=u-roadX(v), side=Math.sign(delta)
            const edge=abs(delta)>6?3:(u-lipX(side,v))*side-.09
            if(edge>.05)grass(u,v,random(seed),edge,cutoff)
          }
          patch.layers[b]=capture(herb,first)
        }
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
