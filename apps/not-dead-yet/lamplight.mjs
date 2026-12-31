import * as T from './three.mjs'

// One program for all rooms. Openings and lamp coordinates are local, in metres.
export function roomFinish(map) {
  const mat = new T.MeshLambertMaterial({ map, vertexColors: true })
  const window = new T.Vector4(),
    shade = new T.Vector3(),
    bulb = new T.Vector4()
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      sash: { value: window },
      lampshade: { value: shade },
      bulb: { value: bulb },
    })
    shader.vertexShader =
      'attribute float gloss; varying vec4 surface;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n surface=vec4(position,gloss);',
      )
    shader.fragmentShader =
      glass +
      '\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', response + '\n#include <opaque_fragment>')
  }
  return { mat, window, shade, bulb }
}
const glass = `
varying vec4 surface;
uniform vec4 sash,bulb;
uniform vec3 lampshade;
float boxEdge(vec2 p,vec2 size,float feather) {
  vec2 d=abs(p)-size;
  return 1.-smoothstep(-feather,feather,max(d.x,d.y));
}
float panes(vec2 p,float blur) {
  float outer=boxEdge(p,vec2(.78,.654),blur);
  float vertical=boxEdge(p-vec2(.164,0.),vec2(.055,.82),blur*.75);
  float horizontal=boxEdge(p-vec2(0.,.317),vec2(.95,.033),blur*.75);
  return outer*(1.-.93*max(vertical,horizontal));
}
`
const response = `
{
  vec3 pt=surface.xyz;
  vec3 N=normal*mat3(viewMatrix);
  vec3 eye=normalize(vViewPosition)*mat3(viewMatrix);
  vec3 ray=reflect(-eye,N);
  // Keep detail in plaster and bright enamel close to the ceiling light.
  if(pt.y>2.52&&N.y<-.9)outgoingLight/=1.+outgoingLight*.36;
  float polish=surface.w;
  float edge=1.-clamp(dot(N,eye),0.,1.);
  float f=.33+edge*edge*1.65;
  vec3 tint=diffuseColor.rgb;
  vec2 axis=sash.zw;
  if(dot(axis,axis)>.5){
    vec2 tangent=vec2(axis.y,-axis.x);
    vec2 rel=pt.xz-sash.xy;
    float depth=dot(axis,rel);
    vec2 atGlass=vec2(dot(rel,tangent),pt.y-1.53);
    vec2 projected=atGlass+depth*vec2(-.27,.62);
    float beam=panes(projected,.014+.02*abs(depth));
    float facing=max(.0,dot(N,normalize(vec3(-axis.x,.62,-axis.y))));
    float bounce=1./(1.+2.1*dot(rel,rel)+atGlass.y*atGlass.y);
    outgoingLight+=tint*vec3(.23,.54,1.)*(1.08*bounce+beam*facing*1.33*smoothstep(.0,.25,depth))/(1.+outgoingLight*.56);
    float incidence=-dot(axis,ray.xz);
    if(incidence>.04 && polish>.0 && depth>.0){
      vec2 hit=atGlass+vec2(dot(ray.xz,tangent),ray.y)*depth/incidence;
      float glint=panes(hit,.035+min(.45,depth*(.16-.12*polish)));
      outgoingLight+=vec3(.17,.32,.49)*glint*f*polish/(1.+depth*.28);
    }
  }
  if(polish>.0){
    vec3 bulbDir=bulb.xyz-pt;
    float focus=max(0.,dot(ray,normalize(bulbDir)));
    float peak=pow(focus,16.+94.*polish);
    outgoingLight+=vec3(1.,.79,.54)*peak*f*polish*bulb.w/(1.+.34*dot(bulbDir,bulbDir));
    vec3 s=vec3(lampshade.x,1.37,lampshade.z)-pt;
    float lamp=pow(max(0.,dot(ray,normalize(s))),36.);
    outgoingLight+=vec3(1.,.48,.18)*lamp*f*polish*lampshade.y/(1.+.44*dot(s,s));
  }
  if(lampshade.y>.0){
    vec3 s=vec3(lampshade.x,1.37,lampshade.z)-pt;
    float d2=dot(s,s);
    float spill=dot(N,s)*inversesqrt(max(.001,d2));
    float beam=smoothstep(.43,.74,abs(s.y)*inversesqrt(max(.001,d2)));
    outgoingLight+=vec3(1.,.45,.132)*tint*(.48+1.39*beam)*max(0.,spill)/(.28+d2);
  }
}
`

// Depth-tested motes share one draw call across the entire game.
export function houseDust(scene) {
  const g = new T.BufferGeometry(),
    p = new Float32Array(480 * 3)
  for (let i = 0; i < p.length; i++)
    p[i] = ((i + 31) * 0.61803398875 + Math.sin(i * i * 0.61) * 0.268 + 1) % 1
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  const u = {
    t: { value: 0 },
    size: { value: new T.Vector2() },
    lamp: { value: new T.Vector3() },
    sash: { value: new T.Vector4() },
    torch: { value: 1 },
    px: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms: u,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
    uniform vec2 size;
    uniform vec3 lamp;
    uniform vec4 sash;
    uniform float t,px,torch;
    varying vec3 glow;
    void main(){
      vec3 v=(position-.5)*vec3(size.x,2.4,size.y)+vec3(0.,1.34,0.);
      float a=t*.39+position.y*34.;
      v+=vec3(.084*sin(a),.13*cos(a*.57+v.x),.082*cos(a+position.z*7.));
      vec4 eye=modelViewMatrix*vec4(v,1.);
      float d=-eye.z;
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(px*(.65+position.x*.7)/max(.3,d),1.,3.);
      float cone=1.-smoothstep(.08,.38,length(eye.xy)/max(.01,d));
      vec2 rel=v.xz-sash.xy;
      float z=dot(rel,sash.zw);
      float shaft=(1.-smoothstep(.5,.85,abs(dot(rel,vec2(sash.w,-sash.z))-.27*z)))*(1.-smoothstep(.38,.74,abs(v.y+z*.62-1.53)))*dot(sash.zw,sash.zw);
      vec3 light=vec3(.27,.52,1.)*shaft+vec3(1.,.58,.24)*lamp.y*max(.0,1.-length(vec3(lamp.x,1.3,lamp.z)-v)*.78);
      glow=.53*(light+torch*vec3(.44,.35,.21)*cone)*smoothstep(.22,1.,d)*(.66+.34*sin(a*2.2));
    }`,
    fragmentShader: `
    varying vec3 glow;
    void main(){vec2 p=gl_PointCoord-.5; gl_FragColor=vec4(glow,max(.0,1.-4.*dot(p,p)));}`,
  })
  const dust = new T.Points(g, material)
  dust.frustumCulled = false
  scene.add(dust)
  return (room, time, p, quality, height) => {
    const l = room.b.light
    dust.position.set(room.x, 0, room.z)
    g.setDrawRange(0, quality === 0 ? 190 : 480)
    u.t.value = time
    u.px.value = height / 405
    u.size.value.set(room.w - 0.38, room.d - 0.38)
    u.sash.value.copy(l.window)
    u.lamp.value.copy(l.shade)
    u.torch.value = +!!p.torch
  }
}

// A soft contact print on the wall or floor. Shared material and one indexed
// batch per room, so it also falls across rugs under the furniture.
let shadeMaterial
export function contactPrints(X, Z) {
  const pos = [],
    rgb = [],
    indices = []
  function print(x, y, z, w, h, blur, strength, wall = false) {
    const start = pos.length / 3
    const edge = (l, i) => [-l / 2 - blur, -l / 2 + blur * 0.34, l / 2 - blur * 0.34, l / 2 + blur][i]
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const a = x + edge(w, i),
          v = edge(h, j),
          c = wall ? z : z - v
        pos.push(X(a, c), wall ? y + v : y, Z(a, c))
        rgb.push(0.008, 0.003, 0.002, i * j * (3 - i) * (3 - j) ? strength : 0)
        if (i * j) {
          let k = start + j * 4 + i
          indices.push(k - 5, k - 4, k, k - 5, k, k - 1)
        }
      }
  }
  function add(group) {
    if (!pos.length) return
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 4))
    geometry.setIndex(indices)
    shadeMaterial ??= new T.MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false })
    group.add(new T.Mesh(geometry, shadeMaterial))
    pos.length = rgb.length = indices.length = 0
  }
  return { print, add }
}
