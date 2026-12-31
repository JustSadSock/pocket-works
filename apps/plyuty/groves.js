// Riparian woods and dry pine terraces. Canopy samples set the local scale and
// density; individual species, stems and ground cover are deterministic scenery.
import * as T from './three.js'
import {rng} from './materials.js'
import {height} from './terrain.js'

const {sin, cos, min, max, floor, imul} = Math
const tau = Math.PI * 2, tile = 128

// Zanaga et al. ESA WorldCover 10 m 2021 v200, https://doi.org/10.5281/zenodo.7254221
// CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
// © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.
// N48E030 class 10, sampled at the nearest pixel on a 106 × 184 local grid.
// Origin (-480,-1100), step 10 m, X first, packed least significant bit first.
const coverMask = atob(`
AAAAAMD/AAAAAAAAAAAAAACOHwcAAAAAAAAAAAAAeD84AAAAAAAAAAAAAOB/gAAAAAAAAAAAAODB/wAGAAAAAAAAAACAD/8BEAAAAAAA
AAAAAAz+AwAAAAAAAAAAAADg8A8AAAAAAAAAAAAAAOJ/AAAAAAAAAAAAAACA/zAAAAAAAAAgAAAAAP5vAMADAAAAAAAAAAD4/wEA/wAA
AAAAAABA4AMP8P8RAAAAAGAAAIEHPMCP7wAAAADwDwAECPABPgAPAAAAwH8AEADABziAPgAAAAD/IQMAAB7AgP8DAAAA/AcEAAAAAAH+
DwAAAPAPBgAAAAAC8AcAAADAETgAAIAAAIAfBAAAAAPAAwBABgAAfCAAAAAcAAcAHAkAAPCDAwAAMAAMAD4AAAAQDw4AAAAAMAD4AQAA
AHh4AAAAAAAA8AcAAACAwwEAAAAAAN4/AAAAAF8XAAAAAAB8fwAAAAD4/QAAAAAA/D0AAAAA6OcHAAAAMPj3EACAAOCffwAAAPD9/2EY
AAaAP/ADAID//+/D4Q8QAXzgBgAA//+/j48/QB9wgIsAAP///76//wP8gA8AAgD8////f35/8AccBDgA8P//7///+Md/wBjAAcD//7//
8+MP/wPwAQcA//9//v/HH/wPoAccAPz///3/Hz/wfwAcIADg///373/8g/8D4AEAAP/Pjz/e+//8PwAHAAD4Pz5+OP//9/8ByAAAwP/w
PMHx/3//D8AHAAD/gxEEh////v8ACAAA/A9wMDz///f/AwAAAPA3kMP//P+f9x8AAADgz0EP//H/f/7/AQAAgD+OP/LP/v/x/w8AAAD/
+P/4H/z/Hf3/AAAA/OO/53/w83Pc/wcAAPjH/4j/4N/HM/4fAADwH/8A/OH/v+/4/wAAwH/+G8DD//8+8/8PAAD/+38EAP/f/tT3/wAA
/P//HwD+D/nzz/8DAPD/D38Q2B/8zw//PwDA/z/8w+08eH8++P8BAP//+B//B/B/8Pu/BwD8/wH//Xzw/4D+/x4A8P8H+MfzwcsB8P94
AMD//+QDn4cvB8A/4AEA//+dDzx+vzwA/4APAPz/fx7A+fvz4f4NNgDw//9pAPz/j9//O/8DwP//jwDw/z////f8BwD//38AAP4f//8B
8R8A/P//F3D4f/D/FwC+D/D////D4//h/z8IPP7B////D57+/zj+APDwD////3/w///nwAOAQXz8////wf//nwMOAALh8////4f//z0e
OAAABP////+f///PMfAAAAjg////////fwfgAQAAgP////////8dwwMAgAD4////////f4wPAAAB4P///////8cRHgAABuD///////8f
Q3gAAAjA////////PwDxAAAAAPz//////3/gxAMAAADA////////gwcHAAAAAP///////38+GAAAAAD8///////7/QAAAAgA8P//////
7/97AAAgcMD//////3/+/wEAQMAB////////+f8PAACAD/z//////4f/PwAAAH/w//////8f/v8BAAD8wP//////f3jyPwAA+AP/////
///jxf8DAOAf/P//////l5//HwOAf/D///////+//38OAPjA////////f95/OADgAf////////8fPwAAAAL8////////f2MAAAAA8P//
//+///8HAAAAAMD/////////HwAAAAAA/////////38AAAAAAPz/////////AQAAAADw/////////wcAAAAAwP/////4//0fAAAAAAD/
///38P/zfwAAAAAA/P//z/v/7/8AAAAAAPD//x/j////AwAAAADA//9/4P///48AAAAAAP////v///0fBwAAAAD8////////fx8AAAAA
9P//8/////9/AAAAANj//8//////+wAAAAD4//8//////v8DAAAA8P////n//4D/DwAAAMD3///v//8D/j8AAAAAzf//f///C/j/AAAA
ABD////9/z/w/wEAAAAA/P//////8O8DAAAAAPD/+f//88O/DwAAAADA/+P//4///zwAAAAAAP+f//8//v/zAAAAAAD8////////xwEA
AAAA8P///////x8DAAAAAMD/////////BQAAAAAA/v///////wcAAAAAAPD///////8fAAAAAACw/////////wAAAAAAwPj/////f/8D
AAAAAAD/////////DwAAAAAA/P//////nz8AAAAAAPD////////+AAAAAADA//////+//wMAAAAAAP/9/+f//+YHAAAAAAD8////////
HwAAAAAA8P////////8BAAAAAMD//f///3/8BwAAAAAA/6///////R8AAAAAAPz/+P////9/AAAAAADw/+f//////wAAAAAAwP+/////
//8DAAAAAAD///+/v///DwAAAAAA/P/////8/z8AAAAAAPD/////8///AQAAAADA///7/9///wcAAAAAAP//j/////t/AAAAAAD8///+
/////wEAAAAA8P//O/6f//8PAAAAAMD//5/+f/z/PwAAAAAA////Hv6H//8BAAAAAPz//2/wM/z/BwAAAQDw//+/gY/z/z4AAAwAwP//
/w98nP/7gAP8AQD///9/8GP4/wMO/B8A/P///9MP4P8HGPz/APD/////H4D/BwD4/wfA/////38A/AcA/P8fAP//////B+AHAPD/fwD8
/////3/AHwDAj38A8P//////M/8BAA/+AcD///9//8//HwB0+AMA/////39+/38AwP0PAPz////v8f//AQD/HwDw////P+L//wcA+H8A
wP/////h//8/AOD/AAD/////n////wAA/wEA/P/////8//8DAPwHAPj/////////HwDwDwDw/////7///38AgD8A8P//////////AQA+
APD//////////w8AfADg////////////APAAwP////////3//wfgAYD////////v//8/wAOA+////////////4AHAO7///////////8H
BwD8/v/////////9PxwAcPn/////////9z8AAODh////////////AADAwf///////////x8AAAP///////////9/AAA+/P//////////
/wEAfPj///////////8HAMCB////////////HwAAP9j///////////8AEPgA/////P//////A3jAw/z/////////Pz7wAQ/w////////
///4wA/4xP/////////3449/wBk=
`)
function covered(i,j) {
  if (i<0 || j<0 || i>=106 || j>=184) return 0
  const k = j*106+i
  return (coverMask.charCodeAt(k>>3) >> (k&7)) & 1
}

// Interpolate the classified edge, not tree heights. This distinguishes tall
// roadside belts from open grass, including where the CHM has no tall returns.
function treeCover(x,z) {
  const u = (x+480)*.1, v = (z+1100)*.1
  const i = floor(u), j = floor(v), a = u-i, b = v-j
  return (1-b)*((1-a)*covered(i,j)+a*covered(i+1,j)) +
            b*((1-a)*covered(i,j+1)+a*covered(i+1,j+1))
}

function seed(i, j) {
  let k = imul(i, 0x9e3779b1) ^ imul(j, 0x85ebca77)
  k = imul(k ^ k >>> 16, 0x7feb352d)
  k = imul(k ^ k >>> 15, 0x846ca68b)
  return (k ^ k >>> 16) >>> 0
}

// Leave clear sight lines at both shelters and the museum sign in places.js.
function byLandmark(x,z) {
  return z>455 && ((x+128.97)**2+(z-467.2)**2<12 || (x+100.13)**2+(z-521.69)**2<12)
    || z< -476 && ((x-189)**2+(z+504)**2<49 || (x-294)**2+(z+487)**2<7)
}

// A random candidate in each 5 m square, thinned by its neighbours' priority.
// The halo uses only world coordinates, so a chunk never depends on load order.
function stand(cell, query, visit) {
  const x0 = floor(cell.x / 5) - 1, z0 = floor(cell.z / 5) - 1
  const w = Math.ceil((cell.x + tile) / 5) + 1 - x0
  const h = Math.ceil((cell.z + tile) / 5) + 1 - z0
  const u = new Float64Array(w*h), v = new Float64Array(w*h), keys = new Uint32Array(w*h)
  for (let j=0, k=0; j<h; j++) for (let i=0; i<w; i++, k++) {
    const s = seed(i+x0, j+z0)
    keys[k] = s
    u[k] = (x0 + i + (s & 65535)/65536) * 5
    v[k] = (z0 + j + (s >>> 16)/65536) * 5
  }
  for (let j=1; j<h-1; j++) {
    next: for (let i=1; i<w-1; i++) {
      const k = j*w+i, x = u[k], z = v[k], priority = imul(keys[k], 0x1b873593)
      if (x<cell.x || z<cell.z || x>=cell.x+tile || z>=cell.z+tile) continue
      for (let a=k-w; a<=k+w; a+=w) for (let b=a-1; b<=a+1; b++) {
        if (imul(keys[b], 0x1b873593)<priority && (x-u[b])**2+(z-v[b])**2 < 12.25) continue next
      }
      const q = query(x,z)
      if (q.skip || q.wet || q.built || q.roadside<1.15 || q.shore<1.8) continue
      if (byLandmark(x,z)) continue
      const r = rng(keys[k] ^ 0x3c6ef372)
      const crowns = q.canopy || 0
      const damp = q.shore<12
      const patch = sin(x*.049 + .8*sin(z*.079)) * cos(.038*z+.7*sin(.083*x))
      const cover = treeCover(x,z)
      const verge = q.roadside<6
      // Shelterbelts run close to both approaches to Malyshka. Short returns
      // in a tree-classified pixel keep a lower level beneath the taller crowns.
      const density = max(cover*(.65+.24*patch), q.forest ? .21+.12*patch : damp ? .19 : verge ? .11 : .017)
      if (r() > min(.97, max(density, (crowns-1.5)*.067))) continue
      const high = q.forest || cover>.52
      const terrace = high && !damp && (x<0 || z>432 || z>120 && x<25)
      const mature = terrace ? 17+patch*3 : high ? 11.8+patch*3 : damp ? 8 : 6
      const base = max(crowns,cover*mature*(.59+r()*.56))
      const h = min(29, max(3.6, (base>3 ? base : mature)*(.84+.37*r())))
      const pine = !damp && r() < (terrace ? .77 : high ? .36 : h>12 ? .43 : .12) + patch*.23
      const birch = !pine && r() < (damp ? .2 : .47)
      const radius = (.047 + h*(pine ? .009 : birch ? .0075 : .014))*(.77+.47*r())
      visit(x,z,radius,h,pine,birch,r)
    }
  }
}

export function stems(cell,query) {
  const points = []
  stand(cell,query,(x,z,r) => points.push([x,z,r]))
  return points
}

// One set of wind uniforms and shadow shaders per texture set, never per tile.
// Match the silhouette in the sunlight and the depth pass. Detail sprays and
// grass taper off before their chunk switches to the distant representation.
const cache = new WeakMap()
function foliage(m) {
  if (cache.has(m)) return cache.get(m)
  const opts = {map:m.branches, alphaTest:.36, side:T.DoubleSide}
  const leaf = new T.MeshLambertMaterial({...opts, vertexColors:true})
  const depth = new T.MeshDepthMaterial({...opts, depthPacking:T.RGBADepthPacking})
  const time = {value:0}
  leaf.onBeforeRender = () => { time.value = performance.now()*.001 }
  leaf.onBeforeCompile = depth.onBeforeCompile = shader => {
    shader.uniforms.groveTime = time
    shader.vertexShader = 'attribute float rangeM; uniform float groveTime;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        float distanceM = distance(root.xz, cameraPosition.xz);
        float scale = 1. - smoothstep(rangeM * .74, rangeM, distanceM);
        float a = dot(root.xz,vec2(.24,.11));
        float gust = sin(a + groveTime*1.43) + .47*sin(a*3.3 - groveTime*2.2 + root.y);
        transformed.x += gust * position.y * position.y * .062;
        transformed.z += (gust*.038 + position.x*.2) * position.y;
        transformed *= scale;
      `)
  }
  const pair = {leaf,depth}
  cache.set(m,pair)
  return pair
}

// Fold branch tips along the midrib. The inset protects the atlas seams.
function sprig(index,detail) {
  const wide = index<2 && detail
  const g = new T.PlaneGeometry(1,1,wide ? 2 : 1,1).translate(0,.5,0)
  const {uv,position:p} = g.attributes
  const colors = []
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    const c = .47+.53*y
    colors.push(c,c,c)
    if (wide) {
      p.setZ(i,-x*x*y*.88)
      p.setY(i,y*(1-.39*x*x))
    }
    uv.setXY(i, .5*(index%2)+.009+.482*uv.getX(i), (index<2 ? .5 : 0)+.008+y*.483)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function timber(detail) {
  const g = new T.CylinderGeometry(.11,1,1,detail ? 7 : 5,detail ? 2 : 1,true)
  const {position:p,uv} = g.attributes
  for (let i=0; i<p.count; i++) {
    const t = uv.getY(i), a = uv.getX(i)*tau
    // Drop the intermediate ring to the root collar and splay the buttress.
    const level = t===.5 ? .042 : t
    const splay = detail ? .58+.36*sin(a*3)+.14*cos(a*5) : .18
    const k = (1-.89*level)/(1-.89*t) + (t===0 ? splay : 0)
    p.setXYZ(i,p.getX(i)*k,level-.5,p.getZ(i)*k)
    uv.setY(i,level*6)
  }
  g.computeVertexNormals()
  return g
}

// Reuse the packing space during streaming. Only the populated slices are
// copied to a mesh, avoiding boxed numbers and large spikes in garbage collection.
function batch(size) {
  return {count:0, matrices:new Float32Array(size*16), colors:new Float32Array(size*3), ranges:new Float32Array(size)}
}
const bins = [4096,4096,4096,2048,256,128,2048].map(batch)
function grow(i) {
  const b = bins[i], next = batch(b.count*2)
  next.matrices.set(b.matrices)
  next.colors.set(b.colors)
  next.ranges.set(b.ranges)
  next.count = b.count
  return bins[i] = next
}

export function grove(scene,m,cell,detail,query) {
  const {leaf,depth} = foliage(m)
  const pos = new T.Vector3(), dim = new T.Vector3(), up = new T.Vector3(0,1,0)
  const rot = new T.Quaternion(), ang = new T.Euler(), tint = new T.Color(), mat = new T.Matrix4()
  for (const b of bins) b.count = 0
  function put(index,color,light,range) {
    let b = bins[index]
    if (b.count === b.ranges.length) b = grow(index)
    mat.compose(pos,rot,dim).toArray(b.matrices,b.count*16)
    tint.setHex(color).multiplyScalar(light).toArray(b.colors,b.count*3)
    if (index<4) b.ranges[b.count] = range
    b.count++
  }
  function wood(index,x,y,z,dx,dy,dz,radius,color) {
    pos.set(x+dx*.5,y+dy*.5,z+dz*.5)
    const length = dim.set(dx,dy,dz).length()
    rot.setFromUnitVectors(up,dim.normalize())
    dim.set(radius,length,radius)
    put(index,color,1)
  }
  function card(index,x,y,z,azimuth,tilt,roll,width,length,color,light,range=210) {
    pos.set(x,y,z)
    dim.set(width,length,width)
    rot.setFromEuler(ang.set(tilt,azimuth,roll,'YXZ'))
    put(index,color,light,range)
  }

  stand(cell,query,(x,z,radius,h,pine,birch,r) => {
    const y = height(x,z)-.19, yaw = r()*tau
    const dx = (r()-.5)*min(3,h*.16), dz = (r()-.5)*min(3,h*.16)
    const bark = pine ? 0xe5d5bd : birch ? 0xfff9f2 : 0xb9a694
    const leaves = pine ? (r()<.6 ? 0xc0d2c5 : 0xe5ddc0)
      : birch ? (r()<.25 ? 0xffbc66 : 0xe0df9e) : (r()<.5 ? 0xa6c49f : 0xc0c790)
    const start = pine ? .32+r()*.29 : birch ? .2+r()*.18 : .17+r()*.18
    const span = min(h*(pine ? .24 : birch ? .27 : .38),pine ? 4.3 : 5.7)*(.74+r()*.52)
    wood(birch ? 5 : 4,x,y,z,dx,h*.96,dz,radius,bark)

    // A high umbrella of needles, a narrow deciduous crown, or a low spreading
    // floodplain crown. The same primary sprays persist through both LODs.
    const index = pine ? 0 : 1
    for (let i=0; i<(detail ? 16 : 12); i++) {
      const a = yaw+i*2.39996+r()*.79
      const f = (i*.41421356+r()*.17)%1
      const level = start + f*(.94-start)
      const sx = x+dx*level/.96, sy = y+h*level, sz = z+dz*level/.96
      const width = span*(pine ? .95+.21*sin(f*5)-.24*f : .63+.49*sin(f*3.14))*(.71+r()*.53)
      const pitch = (pine ? 1.18 : .96)-f*.58+r()*.61
      const length = width*(i<12 ? 1.38 : 1.12)
      const brightness = .72+.54*f+r()*.21
      card(index,sx,sy,sz,a,pitch,r()*.8-.4,length*1.21,length,leaves,brightness,i<12 ? 210 : 61)
      if (detail && i<4) {
        const vx = sin(a)*sin(pitch)*width, vz = cos(a)*sin(pitch)*width, vy = cos(pitch)*width
        wood(6,sx,sy,sz,vx,vy,vz,radius*(pine ? .2 : .33),bark)
        const side = i%2 ? -1 : 1
        card(index,sx+vx*.55,sy+vy*.55,sz+vz*.55,a+side*.91,pitch*.6,side*.51,
          width*.86,width*.89,leaves,brightness,59)
        // Hanging secondary shoots turn in the opposite direction from the
        // sunlit tip. Independent of the stable trunk / primary branch stream.
        if (i<3 && h>6) {
          const length = width*(birch ? .7 : .53)
          card(index,sx+vx*.83,sy+vy*.85,sz+vz*.83,a-side*.67,
            pine ? 1.71 : 1.48+sin(a)*.56,-side*.42,length*1.13,length,
            leaves,brightness*.87,42)
        }
      }
    }
    if (!detail) return
    // Ferns at the root collar break up the trunk-ground seam under older trees.
    if (h>12 && r()<.57) {
      for (let i=0; i<5; i++) {
        const a = yaw+i*2.4
        card(3,x+cos(a)*radius,y+.12,z+sin(a)*radius,Math.PI/2-a,.61+r()*.61,.3-r()*.6,
          radius*(1.3+r()),radius*(2.1+r()*1.4),0xa3b979,.8+r()*.41,33)
      }
    }
    if (pine) {
      // A short weathered fork, with a hanging tip rather than a long spike.
      const f = .13+r()*(start-.12), size = radius*(1.3+r()*2.6)
      const u = x+dx*f/.96, v = z+dz*f/.96, yy = y+h*f
      const ex = size*cos(yaw), ez = size*sin(yaw), ey = size*(r()-.38)
      wood(6,u,yy,v,ex,ey,ez,radius*.24,0xb89e85)
      wood(6,u+ex*.71,yy+ey*.71,v+ez*.71,.24*ez,-size*.29,-.24*ex,radius*.09,0xb89e85)
    } else {
      // Forked alder / birch leaders, each with pendulous outer shoots.
      for (let i=0; i<2; i++) {
        const a = yaw+i*2.64, f = start*.87, rise = h*(.26+.13*r())
        const ox = x+dx*f/.96, oz = z+dz*f/.96, oy = y+h*f
        const ux = span*.63*sin(a), uz = span*.63*cos(a)
        wood(6,ox,oy,oz,ux,rise,uz,radius*.57,bark)
        card(1,ox+ux,oy+rise,oz+uz,a,1.7+r()*.55,.4,span*.82,span*.81,leaves,.89,59)
      }
    }
  })

  if (detail) {
    // Estimated planting along the western margin of the apartment forecourt.
    // Follow the same local road tangent as district.js. Leave service gaps.
    if (cell.x<=8 && cell.x+tile>=-13 && cell.z<435 && cell.z+tile>325) {
      for (let i=0; i<145; i++) {
        const z = 325+i*.75
        if (z<cell.z || z>=cell.z+tile || z>369 && z<375 || z>400 && z<405) continue
        const r = rng(seed(i,871))
        const x = 11.4-.139*(z-334)-6.74+.15*r()
        if (x<cell.x || x>=cell.x+tile) continue
        const q = query(x,z)
        if (q.built || q.skip || q.wet || q.roadside<.3) continue
        const h = .96+.13*sin(z*.45)+.21*r(), y = height(x,z)-.048
        const hue = r()<.18 ? 0xccda83 : 0x93b575
        for (let j=0; j<7; j++) card(1,x,y,z,j*.91,.24+r()*.49,r()*.3-.15,
          h*.85,h*(.72+r()*.41),hue,.66+r()*.32,60)
        card(3,x+.34,y,z,.37,.21,0,.72,.43+r()*.24,0xafc178,.86,37)
      }
    }
    // Strata are used only to sample local landcover. The actual clumps scatter
    // in small colonies with correlated height and colour across tile edges.
    const r = rng(seed(cell.x,cell.z)^0x45d9f3b)
    for (let i=0; i<44; i++) for (let j=0; j<44; j++) {
      const x = cell.x+(i+r())*tile/44, z = cell.z+(j+r())*tile/44
      const q = query(x,z)
      if (q.skip || q.wet || q.built || q.roadside<.13 || byLandmark(x,z)) continue
      const thicket = .5+.25*sin(x*.31+z*.12)+.25*cos(z*.38+sin(x*.21))
      const shore = q.shore<4.6, verge = q.roadside<3.4
      const wooded = q.canopy>5 || q.forest || treeCover(x,z)>.36
      if (!shore && !verge && r() > (wooded ? .45 : .27)+.72*thicket) continue
      const shrub = !shore && q.roadside>1.6 && r()<(wooded ? .54 : .17)*thicket
      const size = (.59+.61*r())*(shrub ? .97+thicket*2.4 : shore ? 1.36+thicket*.6
        : verge ? min(1,.39+q.roadside*.29)*(.52+thicket*.44) : .38+thicket*.46)
      const base = r()*tau
      const color = shore ? (thicket>.52 ? 0xc3cd98 : 0xe4c58c) :
        shrub ? 0x9cb381 : r()<.5 ? 0xa2b576 : 0xe1ce97
      const n = shrub ? 1 : shore ? 6 : verge ? 12 : 3
      const spread = min(verge ? 1.55 : 2.4,q.roadside*.88,q.shore*.87)
      for (let k=0; k<n; k++) {
        const a = base+k*2.4, offset = k ? r()*spread : 0
        const u = x+cos(a)*offset, v = z+sin(a)*offset
        if (offset>1.1 && query(u,v).built) continue
        const y = height(u,v)-.075, h = size*(.55+r()*.78)
        if (shrub) {
          for (let b=0; b<6; b++) card(1,u,y,v,a+1.04*b,.13+r()*1.09,r()*.59-.29,h*(.64+r()*.56),
            h*(.58+r()*.57),color,.63+r()*.61,61)
          // Shorter nettles surround the woody centres of brambles.
          for (let b=0; b<3; b++) {
            const turn = a+b*2.4, w = min(.83,h*.31)
            card(3,u+cos(turn)*w*.63,y,v+sin(turn)*w*.63,
              turn,.41,.31,w*1.71,w,0xabc487,.83,39)
          }
          continue
        }
        const nettles = !shore && r() < (wooded ? .54 : .24)
        const index = nettles ? 3 : 2
        const width = h*(shore ? .66 : nettles ? 1.11 : 1.66)
        const light = (.73+.53*r())*(wooded && !shore ? .88 : 1.02)
        const range = shore ? 62 : 42+thicket*19
        for (let b=0; b<2; b++) card(index,u,y,v,a+1.57*b,.04+r()*.43,r()*.31-.155,
          width,h,nettles ? 0xb5c892 : color,light,range)
        if (shore && r()<.43) {
          const dx = .12*sin(a), dz = .12*cos(a)
          wood(6,u,y,v,dx,h*1.04,dz,.019,0xd5bb6f)
          wood(6,u+dx,y+h*1.04,v+dz,dx*.11,h*.115,dz*.11,.043,0x9c612f)
        }
      }
    }
  }

  // Chunk-local buffers let the streamer release all geometry when leaving.
  for (let i=0; i<bins.length; i++) {
    const {matrices,colors,ranges,count} = bins[i]
    if (!count) continue
    const g = i<4 ? sprig(i,detail) : i<6 ? timber(detail) : new T.CylinderGeometry(.17,1,1,3,1,true)
    if (i<4) g.setAttribute('rangeM',new T.InstancedBufferAttribute(ranges.slice(0,count),1))
    const obj = new T.InstancedMesh(g,i<4 ? leaf : i===5 ? m.birch : m.pine,count)
    obj.instanceMatrix.array.set(matrices.subarray(0,count*16))
    obj.instanceColor = new T.InstancedBufferAttribute(colors.slice(0,count*3),3)
    obj.castShadow = detail && i!==2 && i!==3 && i!==6
    obj.receiveShadow = true
    if (i<4) obj.customDepthMaterial = depth
    obj.name = ['Needles','Leaf sprays','Meadow','Nettles','Timber','Birch','Twigs'][i]
    scene.add(obj)
  }
}
