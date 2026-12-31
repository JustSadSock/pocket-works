import * as T from './three.js'
import { houses, roadX, height, fenceX } from './terrain.js'
import { PI, V, rng } from './materials.js'
import { poles, width as roadWidth, west as westEdge } from './street.js'
import { segment } from './physics.js'

// Auxiliary buildings whose outlines are incomplete in the base layer.
// Dimensions are [centre x,z, extent along local x,z, yaw], in metres.
export const extraWalls = [
  [10.65,18.5,8.4,5.7,-.091],
  [6,-26,5,6,0],
  [-9.7,-12.68,6.35,5.73,.04],
  [roadX(-111)-8.5,-111,5.5,8.3,-.612],
  [-12,90,6.6,5.1,.058],
  [9.35,46.55,6.75,7.05,-.068],
  [8,111,6.25,7.7,-.072],
  [-7.73,-53.4,7.2,9.48,-.201]
]
const west=-PI/2, east=PI/2
const cream=0xe2dacc, paper=0xffedc8, timber=0x875e48, ebony=0x55443a
const lead=0x4e504c, tile=0xcb9077, red=0xe3b29f
const front=z=>11.446-.09183*z, houseAngle=west-Math.atan(.09183)

function along(k,b) {
  return (u,h,v,w,t,d,m,c)=>k.box(b.x+b.cos*u+b.sin*v,h,b.z-b.sin*u+b.cos*v,w,t,d,m,c,b.yaw)
}

// Model in facade space. U runs along the frontage, and positive depth faces outside.
function frame(k,x,y,z,angle) {
  const c=Math.cos(angle),s=Math.sin(angle)
  const at=(u,h,v=0)=>V(x+c*u+s*v,y+h,z-s*u+c*v)
  const box=(u,h,v,w,t,d,m,col,rx=0,rz=0)=>{
    k.box(x+c*u+s*v,y+h,z-s*u+c*v,w,t,d,m,col,angle,rx,rz)
  }
  function beam(u,h,a,b,v,w=.12,d=.15,col=timber,m='oak') {
    box((u+a)*.5,(h+b)*.5,v,Math.hypot(a-u,b-h)+.015,w,d,m,col,0,Math.atan2(b-h,a-u))
  }
  function shifted(u,h,v,turn=0) {
    const pt=at(u,h,v)
    return frame(k,pt.x,pt.y,pt.z,angle+turn)
  }
  return {at,box,beam,shifted,angle}
}

// Triangulate the gables, hipped roof planes, segmental window heads and ivy into
// a few shared surfaces. UVs on each roof run along its pitch and across its eaves.
// Painted glazing in the sealed outbuildings reflects the sky and an approximate
// tree line. The two playable ground-floor panes stay in the interactive layer.
function sealedGlass(m) {
  const reflections=`      uniform float lightLevel,wet;
      uniform sampler2D foliage,residue;
      float seed(float t){return fract(sin(t*13.169)*22345.97);}
      float grain(float x){
        float f=fract(x);
        return mix(seed(floor(x)),seed(floor(x)+1.),f*f*(3.-2.*f));
      }
      // Rain residue follows the surface. The scale fades before subpixel
      // droplets could alias across a distant facade.
      float beads(vec2 uv){
        vec2 p=uv*vec2(75.,60.);
        vec2 cell=floor(p);
        float h=seed(dot(cell,vec2(63.3,1.13)));
        vec2 d=fract(p)-vec2(.28+.42*h,.47);
        float bead=1.-smoothstep(.065,.23,length(d));
        return bead*smoothstep(.52,.82,h)*(1.-smoothstep(.32,.83,length(fwidth(p))));
      }
      // A tree line, gaps of sky, and two nearer layers of branches. The
      // projection is shared by adjacent panes and follows the viewer.
      vec3 reflection(vec3 r, float along){
        float x=dot(r.xz,vec2(N.z,-N.x))+.073*along;
        float y=r.y+.068*P.y;
        float gap=.18*grain(4.*x)+.13*grain(23.*x)+.055*grain(126.*x+17.*y);
        float sky=smoothstep(gap-.018,gap+.08,y);
        vec3 cloud=mix(vec3(.25,.38,.49),vec3(.83,.87,.91),
          smoothstep(.32,.71,.68*grain(x*7.+y*3.)+.32*grain(x*18.-y*14.)));
        vec3 light=mix(vec3(.032,.048,.041)*(.42+grain(x*15.)),cloud,sky);
        vec2 q=vec2(x-.016*y,y)+.058*vec2(along,P.y);
        float pine=texture2D(foliage,vec2(0.,.5)+.5*fract(.95*q+vec2(.31,-.06))).a;
        float birch=texture2D(foliage,vec2(.5)+.5*fract(1.34*q+vec2(.8,-.52))).a;
        float trunk=abs(fract(.83*q.x+.022*grain(6.*y))-.5);
        float leaf=max(pine,.87*birch);
        float veil=max(leaf,1.-smoothstep(.008,.015+fwidth(trunk),trunk));
        return mix(light,vec3(.028,.038,.023),veil*.94);
      }
`
  const uniforms={
    lightLevel:{value:1},wet:{value:0},
    foliage:{value:m.branches},residue:{value:m.stone.map}
  }
  // Patch only the street-facing surface of the existing moving pane.
  // Breaking it therefore removes the reflection as well as the glass.
  m.glass.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 P, N;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=normalize(mat3(modelMatrix)*normal);`)
    shader.fragmentShader='varying vec3 P, N;\n'+reflections+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        if(N.x<-.75){
          vec3 gaze=normalize(P-cameraPosition);
          float span=dot(P.xz,vec2(N.z,-N.x));
          float fleck=texture2D(residue,vec2(2.6*span,.63*P.y)).r;
          float drops=wet*beads(vec2(span,P.y));
          vec3 ray=reflect(gaze,normalize(N+vec3(0.,.18*drops,fleck*(.018+.04*wet))));
          float rim=pow(1.-clamp(abs(dot(gaze,N)),0.,1.),3.);
          outgoingLight+=reflection(ray,span)*lightLevel*(.54+.19*wet)+(fleck*.066+.45*drops)*lightLevel;
          diffuseColor.a+=.068+.48*rim;
        }
        #include <opaque_fragment>`)
  }
  return new T.ShaderMaterial({
    uniforms,
    vertexColors:true,
    vertexShader:`
      varying vec3 P, N, tint;
      varying vec2 panel;
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=normalize(mat3(modelMatrix)*normal);
        tint=color;
        panel=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 P, N, tint;
      varying vec2 panel;
      ${reflections}
      void main(){
        vec3 look=normalize(P-cameraPosition);
        vec3 normal=normalize(N);
        vec3 tangent=vec3(normal.z,0.,-normal.x);
        float alignment=clamp(abs(dot(normal,look)),0.,1.);
        float fresnel=pow(1.-alignment,3.);
        float along=dot(P,tangent);
        vec2 p=vec2(along,P.y);
        float streak=texture2D(residue,p*vec2(2.6,.63)).r;
        float drops=wet*beads(p);
        float fog=texture2D(residue,p*.93).r;
        float edge=min(min(panel.x,1.-panel.x),min(panel.y,1.-panel.y));
        float grime=(1.-smoothstep(.0,.074,edge))*.48+smoothstep(.16,.38,streak)*.24;
        float wave=(grain(15.*along+P.y)+streak-.7)*(.009+.028*wet);
        vec3 r=reflect(look,normalize(normal+tangent*wave+vec3(.0,.18*drops,.0)));
        vec3 light=reflection(r,along);
        // Folds and the lower hem sit behind the glazing, not on its surface.
        float variant=fract(67.*tint.r);
        vec2 slip=vec2(dot(look,tangent),look.y)*.17/max(.23,alignment);
        vec2 back=panel+slip;
        float fold=(along+slip.x*1.28)*52.+grain(4.*along)*7.+back.y*.42;
        float weave=.57+(.32*cos(fold)+.1*cos(2.*fold+.3))*max(0.,1.-fwidth(fold)*.27);
        float openWidth=.078+.23*variant+.057*sin(back.y*3.);
        float gap=abs(back.x-.46)-openWidth;
        float blind=smoothstep(-.014,.014,gap)*smoothstep(.056,.071,back.y);
        float hem=1.-smoothstep(.003,.01,abs(back.y-.1));
        vec3 cloth=mix(vec3(.15,.104,.067),vec3(.235,.214,.17),variant);
        vec3 behind=mix(tint*.24,cloth*weave*(1.-.5*hem),blind);
        behind*=.51+.49*smoothstep(.0,.19,edge);
        vec3 glass=behind*(1.-fresnel)+light*(.20+.065*wet+fresnel*.56);
        glass=mix(glass,vec3(.16,.145,.121)*(.58+fog),grime)+drops*.34;
        gl_FragColor=vec4(glass*lightLevel,1.);
      }`
  })
}

function surfaces(scene,m) {
  const groups=new Map()
  const rgb=new T.Color()
  function face(key,col,...vertices) {
    let data=groups.get(key)
    if(!data){data={points:[],colors:[],uv:[]};groups.set(key,data)}
    rgb.setHex(col)
    for(let j=2;j<vertices.length;j++)for(const i of [0,j-1,j]) {
      const [p,u,v]=vertices[i]
      data.points.push(p.x,p.y,p.z)
      data.colors.push(rgb.r,rgb.g,rgb.b)
      data.uv.push(u,v)
    }
  }
  function finish() {
    let panes
    for(const [key,data] of groups) {
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(data.points,3))
      g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
      g.computeVertexNormals()
      const mat=key==='pane'?sealedGlass(m):key==='ivy'
        ?new T.MeshLambertMaterial({map:m.branches,alphaTest:.41})
        :m[key==='cladding'?'plain':key==='plaster'?'stone':key].clone()
      if(key==='iron'){
        // Neutralise rust colour; let painted metal and weathered slate retain their hue.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec3 iron=texture2D(map,vMapUv).rgb;
            diffuseColor.rgb*=.53+iron.r*1.74;
          `)
        }
      }
      if(key==='plaster'){
        mat.normalScale.setScalar(.31)
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec3 worn=texture2D(map,vMapUv).rgb;
            float damp=texture2D(map,vMapUv*vec2(2.31,.73)).r;
            float base=1.-smoothstep(.12,.41,vMapUv.y+.28*(damp-.22));
            float edge=1.-smoothstep(.078,.19,worn.r);
            float flake=edge*smoothstep(.17,.29,damp+.17*base);
            vec3 chalk=mix(vec3(.76)+worn*.82,vec3(.36,.29,.21)+worn,flake*.71);
            diffuseColor.rgb*=chalk*(1.-base*.24);
          `)
        }
      }
      if(key==='cladding'){
        // Filter the narrow seams in the siding as they recede from the viewer.
        const pixels=new Uint8Array(64*64*4)
        const noise=rng(581)
        for(let i=0;i<4096;i++){
          const y=Math.floor(i/64)
          const value=Math.floor(249-68*Math.exp(-y*.33)-y*.092+noise()*6)
          pixels.set([value,value,value,255],i*4)
        }
        const map=new T.DataTexture(pixels,64,64)
        map.wrapS=map.wrapT=T.RepeatWrapping
        map.magFilter=T.LinearFilter
        map.minFilter=T.LinearMipmapLinearFilter
        map.colorSpace=T.SRGBColorSpace
        map.generateMipmaps=true
        map.needsUpdate=true
        mat.map=map
        mat.onBeforeCompile=shader=>{
          shader.uniforms.patina={value:m.stone.map}
          shader.fragmentShader='uniform sampler2D patina;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            vec3 coat=texture2D(patina,vMapUv*vec2(.24,.045)).rgb;
            float seal=.79+.27*smoothstep(.04,.27,coat.r);
            diffuseColor.rgb*=seal*vec3(.975,.967,.951);
          `)
        }
      }
      mat.side=T.DoubleSide;mat.vertexColors=true
      const mesh=new T.Mesh(g,mat)
      if(key==='pane')panes=mat.uniforms
      mesh.castShadow=key!=='ivy'&&key!=='pane';mesh.receiveShadow=true
      scene.add(mesh)
    }
    return (minutes,rain)=>{
      if(!panes)return
      panes.wet.value=rain
      panes.lightLevel.value=Math.max(.09,Math.min(1,.54+.71*Math.sin((minutes-320)/1440*PI*2)))*(1-rain*.42)
    }
  }
  return {face,finish}
}

// Continue the street beyond the walkable area. Take both ends from the live
// barrier plan so changes to the playable section cannot leave a visible gap.
function streetDistance(k,layout) {
  function wire(a,b,sag,r=.018) {
    let prev=a
    const n=Math.ceil(a.distanceTo(b)/4)
    for(let j=1;j<=n;j++){
      const t=j/n,pt=a.clone().lerp(b,t)
      pt.y-=4*sag*t*(1-t)
      k.rod(prev,pt,r,'plain',0x282622,r,4)
      prev=pt
    }
  }
  for(const side of [-1,1])for(const dir of [-1,1]){
    const end=dir*220
    let last=null
    for(const b of layout.barriers)if(b.side===side){
      for(const mul of [-.5,.5]){
        const z=b.z-b.sin*b.w*mul
        if(!last || dir*z>dir*last[1])last=[b.x+b.cos*b.w*mul,z]
      }
    }
    if(!last||last[1]*dir>=220)continue
    const edge=side<0?westEdge:fenceX
    const total=Math.abs(last[1]-end),count=Math.ceil(total/2.84)
    const z0=last[1]
    for(let i=1;i<=count;i++){
      const z=z0+(end-z0)*i/count,pt=[edge(z),z]
      const b=segment(last,pt,.2)
      const run=i*(total/count)
      const pair=dir===1?(side<0?0:1):(side<0?2:3)
      const gate=(i+pair*2)%10===5||(i+pair*2)%10===6
      const style=(pair+Math.floor(run/24))%4
      const h=[1.85,1.68,1.94,1.95][style]
      const mat=gate?'wood':['stone','wood','lime','lime'][style]
      const tint=gate?0x945843:[0xaeaaa2,0x817361,0xead8b3,0xebe8dc][style]
      const y=height(b.x,b.z)
      k.box(b.x,y+h/2-.18,b.z,b.w+.04,h+.37,.16,mat,tint,b.yaw)
      if(!gate&&style===0)for(let l=1;l<=4;l++)
        k.box(b.x,y+l*.36,b.z,b.w,.035,.184,'plain',0x696258,b.yaw)
      k.box(b.x,y+h,b.z,b.w+.045,.082,.237,'plain',style===1?0x514039:0x696258,b.yaw)
      if(!gate||(i+pair*2)%10!==5){
        const postW=style===1?.129:.297
        k.box(pt[0],y+h/2-.09,z,postW,h+.39,postW,mat,tint,b.yaw)
        k.box(pt[0],y+h+.124,z,postW+.085,.106,postW+.085,'plain',0x696258,b.yaw)
      }
      last=pt
    }
    const near=poles.filter(a=>a[2]===side).sort((a,b)=>dir*(b[1]-a[1]))[0]
    if(!near)continue
    let foot=V(near[0],height(near[0],near[1]),near[1])
    for(let z=near[1]+dir*(side<0?32:29);dir*z<232;z+=dir*30){
      const x=roadX(z)+side*(roadWidth(z)/2+.56),y=height(x,z)
      const base=V(x,y,z)
      k.rod(V(x,y-.36,z),V(x,y+7.86,z),.138,'stone',0xe8e7d8,.091)
      k.box(x,y+7.43,z,1.46,.086,.111,'brass',lead)
      for(const dx of [-.61,0,.61]){
        k.rod(V(x+dx,y+7.43,z),V(x+dx,y+7.72,z),.061,'plain',cream)
        const v=V(dx,7.71,0)
        wire(foot.clone().add(v),base.clone().add(v),.85+dx*.34,.024)
      }
      foot=base
    }
  }
  // Secondary service drops terminate at roof clamps.
  for(const [side,z,x2,z2,h2] of [[1,48,7,44,3.66],[1,-36,7,-28,3.65],[-1,-36,-8,-30,6.59],
    [-1,72,-9,88.6,3.49],[-1,-101,roadX(-111)-6.3,-110,4.68],[1,107,5.14,109.2,3.74]]){
    const pole=poles.find(a=>a[1]===z && a[2]===side)
    if(!pole)continue
    const x=pole[0],y=height(x,z),top=height(x2,z2)+h2
    k.rod(V(x2,top-1.26,z2),V(x2,top,z2),.039,'brass',lead)
    k.box(x2,top,z2,.119,.165,.13,'plain',0x696258)
    wire(V(x,y+5.78,z),V(x2,top,z2),.44,.016)
  }
}

export function housesAndYard(scene,k,layout) {
  streetDistance(k,layout)
  const {parts,walls}=layout
  const rand=rng(43519)
  const {face,finish}=surfaces(scene,k.m)

  function gable(f,w,d,eave,h,mat='roof',col=tile,wall=cream,over=.58,detail=false) {
    const run=w*.5, span=run+over, l=d*.5
    const apex=eave+h, end=eave-over*h/run, slope=Math.hypot(span,apex-end)
    const yRoof=u=>apex-Math.abs(u)*h/run
    const z0=l+over
    for(const side of [-1,1]){
      const panel=(u,v)=>[f.at(u,yRoof(u),v),v/3,(span-Math.abs(u))/span*slope/3]
      face(mat,col,panel(0,-z0),panel(side*span,-z0),panel(side*span,z0),panel(0,z0))
      const verge=side*z0
      f.beam(0,apex-.07,span,end-.07,verge,.17,.16,timber)
      f.beam(0,apex-.07,-span,end-.07,verge,.17,.16,timber)
      f.box(side*span,end-.06,0,.13,.16,2*z0,'oak',timber)
      const v=side*(l+.018)
      face('plain',wall,[f.at(-run,eave-.12,v),0,0],[f.at(run,eave-.12,v),1,0],[f.at(0,apex-.035,v),.5,1])
      if(detail) {
        f.box(0,eave-.075,v,w+.22,.17,.17,'oak',timber)
        f.box(0,eave+h/2-.04,v,.155,h,.17,'oak',timber)
        for(const s of [-1,1]){
          f.beam(s*run*.24,eave,s*run*.58,yRoof(run*.58)-.09,v,.125,.15,timber)
          f.beam(0,apex-.16,s*run,eave-.16,v,.155,.18,timber)
        }
        k.rod(f.at(side*(span+.04),end-.08,-z0),f.at(side*(span+.04),end-.08,z0),.08,'brass',lead)
        for(let u=-run+.42;u<run;u+=.72){
          f.box(u,yRoof(u)-.15,side*(l+over*.48),.104,.14,over+.09,'oak',ebony)
        }
        for(let z=-l+.16;z<=l;z+=.82)
          f.beam(side*(run-.07),eave-.125,side*(span-.06),end-.105,z,.12,.13,timber)
      }
    }
    k.rod(f.at(0,apex,-z0),f.at(0,apex,z0),detail?.118:.086,mat,col)
  }

  function hip(f,w,d,eave,h,mat,col) {
    const a=w/2+.48, b=d/2+.48, top=eave+h, ridge=Math.max(.05,a-b)
    const p=(x,y,z,uv)=>[f.at(x,y,z),uv/3,(y-eave)*.74]
    for(const sign of [-1,1]){
      face(mat,col,p(-a,eave,sign*b,-a),p(a,eave,sign*b,a),
        p(ridge,top,0,ridge),p(-ridge,top,0,-ridge))
      face(mat,col,p(sign*a,eave,b,b),p(sign*a,eave,-b,-b),p(sign*ridge,top,0,0))
      f.box(0,eave-.07,sign*b,a*2+.1,.17,.106,'oak',timber)
      f.box(sign*a,eave-.07,0,.106,.17,b*2+.1,'oak',timber)
      for(const s of [-1,1])k.rod(f.at(sign*a,eave,b*s),f.at(sign*ridge,top,0),.096,mat,col)
    }
    k.rod(f.at(-ridge,top,0),f.at(ridge,top,0),.108,mat,col)
  }

  // A curved transom sits above the rectangular, breakable panes.
  function windowHead(f,u,base,w,h,rise=.26,open=false,paint=timber) {
    const r=w*.5, high=base+h, bars=open?3:w>1.85?4:w>1.15?3:2
    const sky=[0x344547,0x283335,0x303a40,0x475450][Math.floor(rand()*4)]
    if(!open) {
      f.box(u,base+h*.5,.03,w+.19,h+.13,.073,'plain',ebony)
      const p=(a,y)=>[f.at(a,y,.087),(a-u+r)/w,(y-base)/h]
      face('pane',sky,p(u-r,base),p(u+r,base),p(u+r,high),p(u-r,high))
      if(rand()>.4) {
        const dw=w*(.19+rand()*.19)
        if(dw>.32*w&&h<1.8){
          // One mismatched pair of replacement boards under the transom.
          for(let j=0;j<2;j++){
            const x=u-r+(j+.5)*dw*.48
            f.box(x,base+h*.343,.109,dw*.47,h*.68,.018,'wood',j?0x9b907d:0x746658)
            for(const t of [.14,.62])f.box(x,base+h*t,.124,.018,.018,.009,'brass',lead)
          }
        }
      }
    }
    for(const s of [-1,1])f.box(u+r*s,base+h*.5,.13,.115,h+.12,.136,'oak',paint)
    f.box(u,base-.012,.14,w+.14,.13,.168,'oak',paint)
    f.box(u,base-.103,.146,w+.32,.085,.31,'stone',0xbaa691)
    f.box(u,base-.068,.164,w+.34,.024,.34,'brass',0x817568,.055)
    if(!open&&h>.97) {
      const side=Math.sin(u*9+base*67)>0?1:-1
      // Two weathered hinge plates anchored to the outward edge of the sash.
      const jamb=u+side*(r-.028)
      for(const t of [.22,.82]){
        const y=base+h*t
        f.box(jamb,y,.204,.044,.105,.018,'brass',0x736951)
        f.box(jamb-side*.027,y,.203,.015,.122,.039,'brass',0x9f8971)
      }
      for(const sign of [-1,1]){
        f.box(u+sign*(r-.059),base+h*.51,.152,.02,h-.075,.043,'wood',0xb8aa8e)
      }
    }
    f.box(u,high,.136,w+.15,.088,.15,'oak',paint)
    if(!open)f.box(u,base+h*.67,.15,w,.059,.087,'oak',paint)
    const arc=x=>high+rise*(1-(x/r)**2)
    for(let i=0;i<10;i++){
      const x=-r+w*i/10, v=-r+w*(i+1)/10
      face('pane',sky,[f.at(u,high,.087),.5,0],[f.at(u+v,arc(v),.087),(i+1)/10,(arc(v)-high)/rise],[f.at(u+x,arc(x),.087),i/10,(arc(x)-high)/rise])
      f.beam(u+x,arc(x)+.03,u+v,arc(v)+.03,.13,.113,.158,paint)
    }
    for(let i=1;i<bars;i++){
      const x=-r+w*i/bars, lo=open?high:base
      f.box(u+x,(lo+arc(x))/2,.148,.044,arc(x)-lo,.078,'oak',paint)
    }
  }
  function garageDoor(f,u,w,h,shade) {
    f.box(u,h/2,.053,w+.18,h+.11,.125,'oak',ebony)
    f.box(u,h/2,.13,w,h,.064,'plain',shade)
    for(let a=-w/2+.11;a<w/2;a+=.175) f.box(u+a,h*.5,.176,.034,h-.07,.035,'plain',shade)
    f.box(u,.091,.187,w,.182,.087,'iron',0x896c59)
    for(const u0 of [-w/2,0,w/2])f.box(u+u0,h*.5,.19,.068,h,.086,'iron',0x69534b)
    for(const s of [-1,1]){
      f.box(u+s*.095,h*.46,.25,.063,.235,.084,'brass',lead)
      for(const t of [.24,.79])f.box(u+s*(w/2-.14),t*h,.2,.35,.091,.068,'iron',lead)
    }
    f.box(u,h+.075,.15,w+.49,.14,.28,'stone',paper)
  }

  function downpipe(f,u,h,v=.18,reach=.45) {
    const base=f.at(u,.38,v), upper=f.at(u,h-.45,v)
    k.rod(base,upper,.057,'brass',lead)
    k.rod(upper,f.at(u,h-.18,v+reach),.061,'brass',lead)
    k.rod(base,f.at(u,.18,v+.26),.061,'brass',lead)
    for(let t=.62;t<h-.52;t+=1.52)f.box(u,t,v,.16,.049,.167,'iron',0x7d7b74)
  }

  function ivy(f,base,width,drop) {
    const green=[0x889759,0xb2b776,0x849363,0xc6ad6b]
    for(let i=0;i<10;i++){
      const u=base+(rand()-.5)*width
      const len=(.28+.72*rand())*drop
      let last=f.at(u,.06,.06)
      for(let j=0;j<len;j+=.28){
        const x=u+Math.sin(i+j*2)*.20, y=j+.23
        const p=f.at(x,y,.145)
        k.rod(last,p,.013,'plain',0x5d5a31,.01,4)
        last=p
        const w=.37+rand()*.44,d=.13+rand()*.29, skew=(rand()-.5)*.54
        face('ivy',green[(i+Math.floor(j))%green.length],
          [f.at(x-w*.5,y-.1,d),.513,.51],[f.at(x+w*.5,y-.1,d),.985,.51],
          [f.at(x+w*.5+skew,y+w,d+.08),.985,.984],[f.at(x-w*.5+skew,y+w,d-.06),.513,.984])
      }
    }
  }

  // Soldier-course arches follow the woodwork. Individual radial joints cast
  // a narrow shadow rather than painting another arch onto the wall texture.
  function brickCourse(f,u,base,w,rise) {
    const count=Math.round(w/.093)|1,r=w/2+.065
    const color=[0xbe684c,0xb35a3d,0xa95b42,0xba674d,0xa2543e,0xbd6e52]
    for(let i=0;i<count;i++) {
      const t=(i+.5)*2/count-1,slope=-2*rise*t/r
      const h=.102+rise*(1-t*t)
      f.box(u+t*r,base+h+.056,.056,w/count*Math.sqrt(1+slope*slope),.146,.126,
        'plain',color[(i*7+(i%4)*2)%color.length],0,Math.atan(slope))
    }
  }
  function wallLight(f,u,y,shade) {
    f.box(u,y,.046,.14,.275,.097,'brass',lead)
    const socket=f.at(u,y+.15,.258)
    k.rod(f.at(u,y+.08,.066),socket,.023,'brass',lead)
    k.rod(socket,f.at(u,y+.02,.258),.042,'brass',lead,.144,8)
    k.rod(f.at(u,y+.02,.258),f.at(u,y-.175,.258),.103,'plain',shade,.068,6)
    k.rod(f.at(u,y-.175,.258),f.at(u,y-.208,.258),.09,'brass',lead,.057,6)
    for(const side of [-1,1]){
      k.rod(f.at(u+side*.1,y+.024,.284),f.at(u+side*.065,y-.176,.284),.009,'brass',lead)
    }
  }
  function plantBox(f,u,y,w) {
    const pot=[0x994d38,0x96543d,0xb86752]
    f.box(u,y-.055,.265,w+.19,.049,.408,'wood',0x8f6147)
    for(const side of [-1,1]) {
      const x=u+side*(w/2-.1)
      k.rod(f.at(x,y-.41,.061),f.at(x,y-.068,.439),.023,'brass',lead)
    }
    const n=Math.max(2,Math.round(w/.36))
    for(let i=0;i<n;i++){
      const x=u+w*((i+.5)/n-.5),h=.17+.054*Math.sin(i)
      k.rod(f.at(x,y-.03,.281),f.at(x,y+h,.281),.084,'plain',pot[i%3],.136,9)
      k.rod(f.at(x,y+h-.042,.281),f.at(x,y+h+.012,.281),.146,'plain',pot[(i+2)%3],.15,9)
      k.rod(f.at(x,y+h+.012,.281),f.at(x,y+h+.014,.281),.131,'plain',0x35241e)
      for(let j=0;j<4;j++) {
        const a=PI*j*.25,dx=.231*Math.cos(a),dz=.231*Math.sin(a)
        const p=(s,v)=>[f.at(x+s*dx+Math.sin(i+j)*v*.44,y+h+v,.278+s*dz),s>0?.985:.513,v<0?.016:.488]
        const t=.316+.1*Math.sin(3*i+j)
        face('ivy',j%2?0xd5c579:0x849946,p(-1,-.037),p(1,-.037),p(1,t),p(-1,t))
      }
    }
  }

  // Keep the playable interior and all its apertures on the physics wall segments.
  for(const b of walls){
    const f=along(k,b)
    f(0,1.54,0,b.w,3.35,b.d,'stone',0xdbcfb3)
    f(0,.22,0,b.w,.47,b.d+.036,'brick',0x967562)
    f(0,3.08,0,b.w,.23,b.d+.12,'oak',cream)
    f(0,.17,0,b.w,.17,b.d+.066,'oak',cream)
    if(b.d>.20) {
      f(0,1.64,b.d/2+.033,b.w+.011,3.34,.062,'brick',red)
      f(0,.134,b.d/2+.076,b.w+.01,.41,.116,'stone',0x9b9286)
      f(0,3.215,b.d/2+.05,b.w+.09,.18,.213,'oak',timber)
    }
  }
  for(const b of parts.filter(b=>b.kind==='glass'||b.id==='entry')){
    const f=along(k,b),a=b.kind==='glass'?.91:0,l=b.kind==='glass'?2.4:2.32
    if(a)f(0,.45,0,b.w,.94,.29,'stone',cream)
    f(0,(3.28+l)/2,0,b.w,3.28-l,.29,'stone',cream)
    for(const sign of [-1,1])f(sign*(b.w/2+.035),1.26+a/2,0,.14,2.53-a,.38,'oak',paper)
    f(0,l+.03,0,b.w+.32,.14,.39,'oak',paper)
    f(0,a+.03,0,b.w+.32,.087,.57,'wood',paper)
    // The glass is free to shatter. Only the transom and perimeter stay fixed.
    if(a) {
      f(0,.44,.17,b.w,.91,.067,'brick',red)
      f(0,.134,.213,b.w,.41,.116,'stone',0x9b9286)
    }
    f(0,(3.31+l)/2,.17,b.w,3.31-l,.067,'brick',red)
    f(0,3.215,.207,b.w+.01,.18,.221,'oak',timber)
    const edge=frame(k,b.x,0,b.z,houseAngle).shifted(0,0,.207)
    windowHead(edge,0,a+.04,b.w-.055,l-a-.04,a?.24:.16,true)
    brickCourse(edge,0,l,b.w-.055,a?.24:.16)
  }
  // Follow the skew of the facade. A rectangular slab would protrude under
  // the windows and through the beam separating the two storeys.
  function roomSlab(y,mat,tint,repeat) {
    const p=(x,z)=>[V(x,y,z),x/repeat,-z/repeat]
    face(mat,tint,p(front(-5.08),-5.08),p(front(5.08),5.08),p(19.56,5.08),p(19.56,-5.08))
  }
  roomSlab(.1125,'floor',0xcbb99f,3)
  roomSlab(3.16,'stone',0xe6ddcc,3.8)
  frame(k,front(0),0,0,houseAngle).box(0,3.065,-.188,10.022,.166,.078,'oak',cream)
  // Join the paved path around the garden to the entrance. Continuous world
  // UVs keep the individual paving stones in register with the gate approach.
  k.box(7.77,.015,0,3.53,.09,2.93,'stone',0x928f89)
  function paving(x0,x1,z0,z1) {
    const p=(x,z)=>[V(x,.084,z),x/1.75,-z/1.75]
    face('paver',0xc1c5c2,p(x0,z0),p(x0,z1),p(x1,z1),p(x1,z0))
  }
  paving(6.015,9.435,-1.465,-.83)
  paving(7.66,9.435,-.83,1.465)
  function edging(x,z,u,v,n) {
    const b=segment([x,z],[u,v],.099)
    for(let i=0;i<n;i++) {
      const t=(i+.5)/n
      k.box(x+(u-x)*t,.036,z+(v-z)*t,b.w/n-.007,.133,.106,'stone',i%3?0xd3caba:0xb7ac9b,b.yaw)
    }
  }
  edging(5.963,-1.47,5.963,4.052,11)
  edging(6.013,-1.51,9.432,-1.51,7)
  edging(7.711,1.51,9.432,1.51,4)
  edging(7.711,1.53,7.711,2.18,2)
  edging(7.711,3.38,7.711,4.04,2)
  // Leave a shallow bed at the tree in the path. Its cap sits clear of the
  // paving mesh and remains outside the walker's route to the latch.
  const tree=V(7.17,.088,2.73)
  k.rod(tree,V(tree.x,.099,tree.z),.412,'peat',0x826344,.41,18)
  for(let i=0;i<18;i++) {
    const a=i*PI/9
    k.box(tree.x+.445*Math.sin(a),.075,tree.z+.445*Math.cos(a),
      .149,.115,.09,'brick',i%3?0xcc997b:0xa88472,a)
  }
  k.box(10.44,.103,0,2.05,.146,3.26,'brick',0x81746a)

  const frontFace=frame(k,front(0),0,0,houseAngle).shifted(0,0,.209)
  const upper=frontFace.shifted(1,0,-10.39)
  // The taller gable faces the road. The longer service wing sits a storey lower.
  upper.box(0,4.83,0,15.77,3.19,20.78,'plain',0xf1e2bd)
  gable(upper,15.77,20.78,6.38,2.73,'roof',tile,0xefe0bb,.72,true)
  const wing=frontFace.shifted(-11.53,0,-18.02)
  wing.box(0,3.24,0,9.49,.24,36.09,'stone',0x9e8c74)
  gable(wing,9.49,36.09,3.39,1.78,'roof',0xb48269,0xddcba6,.51,true)
  // A recessed strip in the courtyard joins the wing to the back wall.
  frontFace.box(-6.25,3.22,-28.31,1.68,.23,15.61,'iron',0x887c6e)
  frontFace.box(1,3.24,.071,15.87,.234,.216,'oak',timber)
  frontFace.box(1,3.351,.107,15.87,.071,.219,'brass',0x6b5240)
  for(const u of [-13.64,-9.39,6.36]){
    windowHead(frontFace,u,.93,1.62,1.35,.275)
    brickCourse(frontFace,u,2.28,1.62,.275)
  }
  wallLight(frontFace,-1.088,1.98,0xd9c8a4)
  plantBox(frontFace,6.36,.835,1.44)
  plantBox(frontFace,-9.39,.835,1.37)
  for(const u of [-5.66,8.55]){
    frontFace.box(u,1.701,.054,.33,2.805,.118,'brick',0xdbac8b)
    for(let y=.39;y<3.17;y+=.309)frontFace.box(u,y,.087,.413,.119,.137,'brick',0xeac4a7)
  }
  for(const u of [-5.98,-2.27,1.03,4.32,7.92]){
    const peak=6.31+(1-Math.abs(u-1)/7.9)*2.68
    const bottom=u===1.03?6.70:3.25
    frontFace.box(u,(peak+bottom)/2,.047,.179,peak-bottom,.16,'oak',timber)
  }
  function siding(f,u,w){
    const p=(x,y)=>[f.at(u+x,y,.012),x/.89,(6.32-y)/.185]
    face('cladding',0xf9efda,p(-w/2,3.32),p(w/2,3.32),p(w/2,6.29),p(-w/2,6.29))
  }
  siding(frontFace,1,15.74)
  for(const [u,w,h] of [[-4.15,2.08,2.12],[1.02,.97,2.56],[6.18,2.08,2.12]])
    windowHead(frontFace,u,3.77,w,h,.285)
  for(const u of [-2.32,1.02,4.37]) {
    const top=8.99-Math.abs(u-1)*.345
    frontFace.box(u,top-.18,.22,.215,.255,.94,'oak',ebony)
    frontFace.box(u,3.38,.16,.27,.23,.26,'oak',ebony)
  }
  for(const s of [-1,1]) {
    const f=upper.shifted(s*7.885,0,0,s*PI/2)
    siding(f,0,20.76)
    f.box(0,3.235,.07,20.9,.216,.19,'oak',timber)
    for(let i=0;i<7;i++) {
      const u=(i-3)*3.4
      f.box(u,4.8,.057,.186,3.21,.16,'oak',timber)
      for(const sign of [-1,1])f.beam(u,4.95,u+sign*.94,6.245,.054,.131,.125,timber)
      if(i<6 && (i%2===0 || s>0))windowHead(f,u+1.7,3.92,1.19,1.52,.17)
      if(s>0 && i<6)windowHead(f,u+1.7,.985,1.49,1.24,.19)
    }
  }
  for(const u of [-15.72,-6.42,8.51])downpipe(frontFace,u,u<-10?3.4:6.33)
  for(const [u,v,h] of [[3.27,-5.4,9.34],[-2.81,-14.77,9.06]]) {
    frontFace.box(u,h-1.67,v,.68,3.34,.88,'brick',0xe6bfac)
    frontFace.box(u,h-.16,v,.81,.18,.99,'brick',0xcead92)
    frontFace.box(u,h,v,.89,.13,1.07,'iron',lead)
  }
  // Small timber canopy with paired front posts and exposed rafters.
  const canopy=frontFace.shifted(0,0,1.18)
  gable(canopy,3.42,2.38,2.72,.61,'roof',0xba8360,0xb49069,.19,true)
  for(const s of [-1,1]) {
    canopy.box(s*1.58,1.4,.97,.155,2.73,.176,'oak',timber)
    canopy.box(s*1.58,.274,.97,.205,.375,.213,'iron',0x65584f)
    canopy.beam(s*1.58,1.97,s*.96,2.62,1,.098,.136,ebony)
    canopy.box(s*1.58,2.57,0,.165,.16,2.75,'oak',timber)
  }
  for(const s of [-1,1]){
    const u=s*1.58
    for(const y of [.56,2.04,2.38])canopy.box(u,y,.976,.187,.056,.196,'brass',lead)
    for(const y of [.56,2.04])canopy.box(u,y,1.089,.029,.03,.031,'brass',0x96785f)
    canopy.box(u,2.267,.607,.105,.111,1.011,'oak',timber,.704)
  }
  k.rod(canopy.at(0,2.55,.26),canopy.at(0,3.32,.26),.025,'brass',lead)
  canopy.box(0,2.51,.26,.38,.10,.34,'brass',lead)
  canopy.box(0,2.455,.26,.26,.058,.26,'plain',0xf2eacf)

  // Street landmarks are fitted to the nearest mapped outbuildings; extraWalls
  // describes only the extensions and freestanding footprints used by physics.
  function shell(rect,side,h,mat='plain',col=cream) {
    const [x,z,d,w,yaw]=rect
    const body=frame(k,x,height(x,z),z,yaw+side)
    body.box(0,h*.5-.36,0,w,h+.72,d,mat,col)
    body.box(0,-.066,0,w+.095,.62,d+.095,'stone',0x988f7f)
    body.box(0,h-.09,0,w+.17,.18,d+.16,'oak',timber)
    const facade=body.shifted(0,0,d/2)
    if(mat==='plain'){
      // Thin render on the road-facing elevations. Use metre-scaled UVs,
      // including the darker band of splash-back at the base of each wall.
      const p=(x,y)=>[facade.at(x,y,.009),x/4.17+rect[0]*.46,y/4.17]
      face('plaster',col,p(-w/2,.08),p(w/2,.08),p(w/2,h-.06),p(-w/2,h-.06))
    }
    return {body,facade,w,d,h}
  }
  function trim(f,w,h) {
    for(const s of [-1,1]) {
      f.box(s*(w/2-.12),h*.5,.042,.186,h,.128,'oak',timber)
      f.beam(s*(w/2-.14),h-1.17,s*(w/2-1.03),h-.14,.037,.133,.124,timber)
    }
    f.box(0,.35,.022,w,.125,.124,'oak',timber)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[0],west,3.21,'plain',0xe6d7b9)
    gable(body,w,d,h,1.49,'iron',0x807d73,0xe4dabf,.49,true)
    trim(f,w,h)
    garageDoor(f,.59,2.77,2.27,0x746557)
    windowHead(f,-1.72,1.19,.93,.95,.145)
    downpipe(f,2.66,h)
    const bay=shell([11.62,26,14.47,10.17,-.139],west,3.04,'plain',0xe0d0b4)
    hip(bay.body,bay.w,bay.d,bay.h,1.98,'iron',0x918272)
    trim(bay.facade,bay.w,bay.h)
    for(const u of [-3.16,0,3.16])windowHead(bay.facade,u,.92,1.62,1.28,.175)
    wallLight(bay.facade,-1.613,2.27,0xc5b49c)
    for(const u of [-1.62,1.62])bay.facade.box(u,1.59,.068,.14,2.94,.148,'oak',timber)
    const side=bay.body.shifted(bay.w/2,0,0,east)
    for(const u of [-4.53,-1.91,2.28,4.69])windowHead(side,u,1.03,1.39,1.34,.095,false,0xb2a68a)
    downpipe(side,-6.94,bay.h)
    side.box(0,.235,.065,bay.d,.64,.178,'stone',0x9c8a79)
    side.box(0,2.91,.102,bay.d,.133,.243,'oak',0xb49672)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[1],west,2.95,'plain',0xe6dfcb)
    hip(body,w,d,h,.96,'roof',0x996a54)
    for(const u of [-1.54,1.54])windowHead(f,u,1.04,1.22,1.08,.136, false,0x675347)
    const flank=body.shifted(w/2,0,0,east)
    windowHead(flank,-.35,1.02,1.33,1.22,.164)
    downpipe(f,-2.71,h)
    plantBox(f,-1.54,.939,1.12)
    wallLight(f,2.46,2.24,0x9a8b62)
    f.box(0,.401,.025,w,.33,.057,'stone',0xccc1ac)
    f.box(0,.54,.027,w,.12,.064,'stone',0xf2debf)
    f.box(0,2.73,.02,w+.06,.125,.16,'stone',paper)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[2],east,2.88,'lime',0xece9d8)
    const peak=2.17
    gable(body,w,d,h,peak,'iron',0x657079,0x665d54,.33)
    for(let j=0;j<29;j++) {
      const u=(j-14)*w/29, a=peak*(1-2*Math.abs(u)/w)
      f.box(u,h+a*.5-.04,.065,w/29-.012,a+.09,.1,'wood',[0x9b9388,0x7e766a,0x85837c,0x695e50][j%4])
    }
    for (const s of [-1,1]) {
      f.beam(0,h+peak-.15,s*w/2,h-.15,.14,.148,.127,0x655e53,'wood')
      f.box(s*1.38,1.23,.052,.066,2.46,.14,'wood',0x695f53)
    }
    f.box(0,1.14,.055,2.65,2.28,.109,'wood',0x817664)
    for(let i=0;i<16;i++)f.box((i-7.5)*.164,1.14,.127,.146,2.25,.05,'wood',i%3?0x84796a:0x716d67)
    for(const s of [-1,1]) {
      f.beam(s*.068,.38,s*1.24,1.9,.17,.098,.062,0x756a59,'wood')
      for(const y of [.35,1.99])f.box(s*.69,y,.166,1.33,.1,.06,'wood',0x957866)
    }
    f.box(0,h+.78,.131,.61,.42,.08,'plain',ebony)
    for(let j=0;j<4;j++)f.box(0,h+.61+j*.104,.2,.62,.039,.07,'wood',0x857968)
    const back=shell([-11.89,-19.45,9.02,8.23,.05],east,3.02,'lime',0xe9e8d8)
    gable(back.body,back.w,back.d,back.h,1.72,'iron',0x69767a,0x8b7e70,.29)
    for(let j=0;j<33;j++) {
      const u=(j-16)*back.w/33, rise=1.72*(1-2*Math.abs(u)/back.w)
      back.facade.box(u,back.h+rise*.5-.05,.059,back.w/33-.01,rise+.07,.1,'wood',[0x9d9386,0x837965,0x847e77][j%3])
    }
    for(const u of [-1.88,1.88])windowHead(back.facade,u,1.26,1.18,.91,.115)
  }
  {
    // The near part of the long courtyard house has a taller bay.
    const {body,facade:f,w,d,h}=shell([-11.15,-29.55,7.09,10.03,0],east,5.42,'lime',0xf1ebd9)
    gable(body.shifted(0,0,0,east),d,w,h,1.53,'iron',0x786b5e,0xd6d2bf,.33)
    f.box(0,3.02,.039,w,.166,.145,'stone',paper)
    for(const u of [-3.25,0,3.25])for(const y of [1.14,3.66])windowHead(f,u,y,1.14,1.23,.071,false,0xdedbcf)
    const flank=body.shifted(w/2,0,0,east)
    for(const u of [-1.76,1.76])windowHead(flank,u,1.15,1.21,1.17,.067)
    windowHead(flank,-.62,3.51,1.39,1.18,.047,false,0xdbd6bf)
    flank.box(.82,3.96,.093,.98,2.04,.146,'wood',0xb19a85)
    flank.box(.82,4.34,.179,.74,.91,.051,'plain',0x354440)
    flank.box(.09,2.9,.675,3.46,.173,1.34,'stone',0xd8d3bc)
    for(const t of [3.12,3.87])flank.box(.09,t,1.32,3.44,.049,.069,'brass',lead)
    for(let i=-9;i<=9;i++)flank.box(.09+i*.184,3.43,1.32,.029,.888,.03,'brass',lead)
    for(const sign of [-1,1]){
      flank.box(.09+sign*1.66,3.87,.66,.067,.051,1.36,'brass',lead)
      flank.box(.09+sign*1.66,3.32,.13,.054,1.14,.054,'brass',lead)
      k.rod(flank.at(.09+sign*1.3,2.11,.1),flank.at(.09+sign*1.3,2.87,1.23),.057,'brass',lead)
    }
    downpipe(f,4.61,h)
    for(const u of [-4.45,-2.69,-1.32,.63,2.08,3.52,4.47])ivy(f,u,1.37,5.64)
    for(const u of [-2.85,-1.96,-.91,.56,1.87,2.94])ivy(flank,u,1.44,5.68)
    for(const u of [-1.37,1.47])ivy(flank.shifted(0,0,1.17),u,.7,3.97)
    const back=shell([-23.61,-28.77,18.5,8.29,.002],east,3.32,'plain',0xd9c9ae)
    gable(back.body,back.w,back.d,back.h,2,'roof',0x936b51,0xdfcdac,.39)
    const garden=back.body.shifted(-back.w/2,0,0,west)
    for(let i=0;i<5;i++)windowHead(garden,(i-2)*3.46,1.16,1.52,1.28,.08)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[3],east,3.33,'lime',0xfef9ec)
    hip(body,w,d,h,3.36,'roof',0xeaa887)
    garageDoor(f,-1.84,3.21,2.48,0x503b31)
    garageDoor(f,1.84,3.21,2.48,0x493b34)
    const dormer=f.shifted(0,h+1.18,-.79)
    dormer.box(0,.224,-.62,1.68,1.63,1.94,'plain',0xe9ddc8)
    dormer.box(0,-.28,.34,1.85,.162,.28,'iron',lead)
    for(const s of [-1,1])dormer.box(s*.788,.373,.341,.082,1.34,.084,'oak',timber)
    gable(dormer.shifted(0,0,-.65),1.68,1.89,1.03,.59,'roof',0xda8d70,0xf1ddbe,.147)
    windowHead(dormer.shifted(0,0,.35),0,.15,.89,.61,.11)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[4],east,2.64,'wood',0xa18368)
    gable(body,w,d,h,1.32,'iron',0x504c47,0x443731,.28)
    garageDoor(f,.41,2.08,2.21,0x5e574e)
    for(let i=-10;i<=10;i++)f.box(i*.23,h+(10-Math.abs(i))*.054,.046,.212,.25+(10-Math.abs(i))*.108,.104,'wood',0x655748)
    const flank=body.shifted(-w/2,0,0,west)
    for(let j=0;j<14;j++)flank.box(0,j*.185+.111,.04,d,.18,.072,'wood',j%2?0x9c8465:0xb4a084,.09)
    for(const u of [-3.17,-1.58,1.58,3.17])flank.box(u,1.34,.093,.094,2.65,.134,'wood',0xc4a684)
    windowHead(flank.shifted(0,0,.1),1.13,1.36,1.78,.79,.07,false,0xb3c7ca)
    k.rod(flank.at(-d/2-.24,h-.18,.336),flank.at(d/2+.24,h-.18,.336),.081,'brass',lead)
    downpipe(flank,2.93,h,.16,.176)
    wallLight(flank,-1.39,1.93,0xcea16b)
    const hook=flank.at(-2.41,1.67,.21)
    k.rod(flank.at(-2.41,1.67,.073),hook,.025,'brass',lead)
    for(let j=0;j<3;j++){
      const loop=i=>{
        const a=i*PI/8,r=.303+.023*j
        return flank.at(-2.41+r*Math.cos(a),1.342+r*Math.sin(a),.182+j*.018)
      }
      for(let i=0;i<16;i++)k.rod(loop(i),loop(i+1),.017,'plain',0x455a4c,.017,5)
    }
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[5],west,3.03,'brick',0xdcb595)
    hip(body,w,d,h,1.68,'iron',0x497166)
    garageDoor(f,-.94,3.65,2.24,0x51413a)
    windowHead(f,2.10,1.19,1.21,.89,.14)
    f.box(0,h-.2,.087,w,.26,.204,'plain',0xe9d5b4)
    for(const a of [-1,1])f.box(a*(w/2-.13),1.57,.043,.26,2.86,.127,'plain',0xd5c3a1)
    const orchard=body.shifted(-w/2,0,0,west)
    for(const u of [-1.92,.09,1.98])windowHead(orchard,u,1.25,1.254,1.034,.14,false,0x815944)
    orchard.box(0,.19,.105,d,.492,.236,'stone',0x9f907c)
    orchard.box(0,2.834,.067,d,.199,.196,'plain',0xf4e5d2)
    downpipe(orchard,2.95,h)
    wallLight(orchard,-.86,2.42,0xad9b61)
    const rear=shell([10.81,56.25,12.56,8.18,-.12],west,3.08,'brick',0xead4b8)
    gable(rear.body,rear.w,rear.d,rear.h,2.21,'iron',0x526f59,0xe9d5b3,.36)
    for(const u of [-2.3,.24,2.7])windowHead(rear.facade,u,1.15,1.43,1.09,.155)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[6],west,2.64,'lime',0xe9e7dd)
    const peak=1.42
    gable(body,w,d,h,peak,'iron',0x787e83,0x9c9488,.34)
    for(let j=0;j<31;j++){
      const u=(j-15)*w/31, rise=peak*(1-2*Math.abs(u)/w)
      f.box(u,h+rise*.5-.04,.038,w/31-.008,rise+.06,.075,'wood',j%2?0xaaa399:0x9b9991)
    }
    garageDoor(f,-1.32,3.16,2.29,0x657169)
    windowHead(f,1.96,1.44,1.27,.61,.086)
    downpipe(f,3.61,h)
    for(const s of [-1,1]){
      const flank=body.shifted(s*w/2,0,0,s*east)
      for(const u of [-1.46,1.46])windowHead(flank,u,1.58,1.18,.51,.078)
    }
  }
  {
    // The low garage in the bend and the courtyard opposite follow two mapped
    // rectangles. Hipped roofs keep the tall dormer a distinct street landmark.
    const {body,facade:f,w,d,h}=shell([29.435,-106.61,5.6,7.77,-.598],west,2.66,'lime',0xefefdf)
    hip(body,w,d,h,.88,'iron',0x707980)
    garageDoor(f,.65,3.12,2.21,0x884333)
    const side=body.shifted(w/2,0,0,east)
    windowHead(side,.49,1.4,1.32,.68,.07,false,0x725c47)
    f.box(-2.16,1.04,.085,1.09,2.09,.12,'plain',0x844534)
    f.box(-1.82,1.09,.187,.14,.047,.084,'brass',lead)
    f.box(-2.17,2.18,.123,1.24,.144,.32,'stone',paper)
    downpipe(f,3.48,h)
    wallLight(f,-.992,2.26,0xc8c1a4)
    ivy(side,2.12,1.36,2.18)
    const court=shell([19.77,-126.14,10.81,8.75,-.665],east,3.07,'lime',0xe0dcca)
    hip(court.body,court.w,court.d,court.h,1.62,'iron',0x687173)
    for(const u of [-2.62,.16,2.76])windowHead(court.facade,u,1.18,1.45,1.16,.132)
  }
  // The western frontage at the bend conceals a low timber utility shed.
  // Keep the ivy-covered end of the next house clear above its roofline.
  {
    const [x,z,w,d,yaw]=extraWalls[7]
    const body=frame(k,x,height(x,z),z,yaw+PI)
    const f=body.shifted(0,0,d/2),h=2.24
    body.box(0,h*.5-.32,0,w,h+.64,d,'wood',0x8f7969)
    body.box(0,.011,0,w+.087,.43,d+.08,'stone',0x847564)
    gable(body,w,d,h,.538,'iron',0x714d3a,0x725643,.383)
    const side=body.shifted(-w/2,0,0,west)
    for(const face of [f,side]){
      const span=face===f?w:d
      for(let j=0;j<12;j++)face.box(0,.201+j*.174,.053,span,.171,.076,'wood',j%3?0x896e55:0x8c7361,.059)
      for(const u of [-.477,-.18,.202,.477])face.box(span*u,1.11,.086,.102,2.205,.113,'wood',0x726151)
      face.box(0,h-.111,.117,span,.153,.146,'oak',timber)
    }
    for(const u of [-2.38,1.97])windowHead(side.shifted(0,0,.11),u,1.39,1.14,.486,.051,false,0x8e867a)
    for(let i=-4;i<=4;i++)f.box(i*.137,1.06,.115,.13,2.091,.094,'wood',0xb1906e)
    f.beam(-.53,.17,.53,1.93,.193,.119,.067,timber)
    for(const y of [.175,1.912])f.box(0,y,.153,1.25,.104,.095,'wood',timber)
    for(const s of [-1,1]){
      k.rod(body.at(s*(w/2+.358),h-.12,-d/2-.38),body.at(s*(w/2+.358),h-.12,d/2+.38),.066,'brass',lead)
      for(let j=-4;j<=4;j++)body.beam(s*w/2,h-.078,s*(w/2+.38),h-.142,j*1.05,.102,.102,0x917461,'wood')
    }
  }

  function cottage(rect,side,h,rise,material,wall,roof,hipped=false) {
    const unit=shell(rect,side,h,material,wall)
    const {body,facade:f,w,d}=unit
    if(hipped)hip(body,w,d,h,rise,'iron',roof)
    else gable(body,w,d,h,rise,'iron',roof,wall,.46)
    const bays=Math.max(1,Math.floor(w/2.65))
    for(let i=0;i<bays;i++){
      const u=w*((i+.5)/bays-.5)
      for(const y of h>5?[1.03,3.85]:[1.01]) {
        f.box(u,y+.625,.056,1.33,1.25,.11,'plain',0x27322f)
        f.box(u,y+.625,.137,.073,1.27,.071,'plain',cream)
        f.box(u,y-.038,.086,1.54,.076,.271,'plain',cream)
        f.box(u,y+1.28,.064,1.44,.149,.147,'oak',cream)
      }
    }
    const peak=h+rise
    body.box(-w*.208,peak-.54,-.85,.49,2.41,.57,'brick',0xd6b99f)
    body.box(-w*.208,peak+.67,-.85,.62,.12,.69,'iron',lead)
    return unit
  }
  // Continuations of the mapped roofs. The dimensions describe enclosing
  // rectangles of the same open building-footprint layer used by terrain.js.
  {
    const first=cottage([37.72,-149.17,11.14,5.67,-.746],east,3.28,1.9,'lime',0xdfd8c9,0x656865)
    const side=first.body.shifted(-first.w/2,0,0,west)
    for(const u of [-3.37,.05,3.33])windowHead(side,u,1.04,1.16,1.27,.102)
    cottage([85.86,-167.04,15.46,9.34,-.586],west,4.18,2.74,'brick',0xe1af8d,0x6d655c,true)
    const wing=shell([87.62,-156.55,5.57,12.26,-.586],west,2.87,'lime',0xe1d0bc)
    gable(wing.body.shifted(0,0,0,east),wing.d,wing.w,wing.h,1.74,'iron',0x796555,0xbbb09d,.35)
    cottage([-11.45,163.16,8.91,8.67,.043],east,3.15,2.67,'lime',0xcbbfa7,0x625953)
    const shed=shell([-11.37,172.55,6.38,2.47,.171],east,2.48,'wood',0x736a59)
    gable(shed.body,shed.w,shed.d,shed.h,.89,'iron',0x989186,0x706455,.24)
    cottage([28.65,185.8,10.51,8.96,.045],west,5.75,2.77,'lime',0xefdfc8,0x814739,true)
    cottage([50.15,193.58,8.14,8.02,.044],west,2.91,2.1,'brick',0xe9a388,0x786655)
  }
  {
    // The white garden cottage is set well back from the road. A lower bay
    // follows the return in its footprint, leaving the orchard open in front.
    const {body,facade:f,w,d,h}=shell([-34.54,-1.2,7.1,14.01,.05],east,3.16,'lime',0xf0edda)
    hip(body,w,d,h,2.76,'iron',0x787e81)
    for(const u of [-5.04,-1.49,2.08,5.15]) {
      windowHead(f,u,1.03,1.33,1.22,.079,false,0xffedde)
      f.box(u,2.47,.15,1.79,.155,.28,'plain',cream)
    }
    const back=shell([-41.98,1.96,7.54,8.62,.05],east,2.82,'lime',0xdcdacf)
    hip(back.body,back.w,back.d,back.h,1.92,'iron',0x8a8482)
    body.box(-1.12,h+1.68,-1.73,.48,3.02,.62,'brick',0xb69883)
    downpipe(f,-6.51,h)
    const small=cottage([19.06,84.4,5.3,6.88,.02],west,2.94,1.95,'wood',0x9d795a,0x64655d)
    small.facade.box(-1.69,1.19,.071,1.22,2.38,.15,'wood',0x885438)
    const store=shell([15.04,86,3.06,3.75,.02],west,2.59,'wood',0xb6a085)
    gable(store.body,store.w,store.d,store.h,.77,'iron',0x515d59,0x8e7158,.26)
  }
  {
    // A green standing-seam roof, paired dormers and a raised entrance distinguish
    // the brick courtyard house from the low garage in front of it.
    const {body,facade:f,w,d,h}=shell([41.39,47.09,13.16,17.31,-.036],west,4.45,'brick',0xffcfab)
    const green=0x3d5949
    gable(body.shifted(0,0,0,east),d,w,h,4.23,'iron',green,0xc5926a,.53)
    for(let u=-w/2-.21;u<w/2+.52;u+=.493)
      k.rod(body.at(u,h+4.23,0),body.at(u,h-.32,d/2+.53),.031,'plain',0x31463d,.031,4)
    f.box(0,h-.43,.07,w,.167,.24,'lime',0xdcb087)
    f.box(0,.51,.069,w,.51,.27,'stone',0xad947b)
    for(const sign of [-1,1]) {
      const u=sign*5.37
      const dormer=f.shifted(u,h-.37,-1.22)
      dormer.box(0,.98,-1.29,2.48,2.28,2.61,'brick',0xfacaa6)
      gable(dormer.shifted(0,0,-1.25),2.47,2.54,2.11,1.08,'iron',green,0xdbb795,.24)
      windowHead(dormer,0,.23,1.22,1.53,.124)
      for(const a of [-1.14,1.11])windowHead(f,u+a,1.02,1.43,2.12,.185)
      f.box(sign*8.35,h*.5,.055,.39,h,.226,'lime',0xe9b091)
    }
    const porch=f.shifted(0,0,-1.58)
    porch.box(0,3.08,-.09,5.26,6.18,3.62,'brick',0xfed3bc)
    gable(porch,5.26,3.84,6.15,1.77,'iron',green,0xe1b48c,.39)
    const middle=porch.shifted(0,0,1.78)
    for(const u of [-1.12,1.12])windowHead(middle,u,3.61,1.38,1.99,.166)
    middle.box(0,1.39,.027,1.87,2.73,.139,'oak',0xd5ad9b)
    middle.box(0,3.16,.15,5.55,.33,.87,'iron',lead)
    body.box(3.03,7.82,1.22,.68,2.88,.69,'brick',0xe6c099)
    body.box(3.03,9.29,1.22,.89,.169,.9,'iron',lead)
    const flank=body.shifted(-w/2,0,0,west)
    for(const u of [-4.66,-1.49,1.47,4.55])windowHead(flank,u,1.14,1.43,1.72,.148)
  }
  {
    const {body,facade:f,w,d,h}=shell([31.41,-31.49,10.07,24.22,-.071],west,3.29,'lime',0xdec4a6)
    gable(body.shifted(0,0,0,east),d,w,h,2.74,'iron',0x898173,0xc7ac8c,.47)
    for(const u of [-9.69,-6.55,-1.44,1.46,6.31,9.51])windowHead(f,u,1.14,1.51,1.36,.065)
    const wing=shell([36.99,-26.49,2.79,15.23,-.071],east,2.91,'wood',0x77634f)
    hip(wing.body,wing.w,wing.d,wing.h,.92,'iron',0x706654)
    for(const u of [-8.5,5.33])body.box(u,4.84,-1.48,.61,2.74,.58,'brick',0xd4ae96)
    const canopy=f.shifted(-4.11,0,-2.02)
    gable(canopy,3.82,4.86,3.27,1.61,'iron',0x796d63,0x846a52,.23)
    canopy.box(0,1.41,2.18,2.62,2.79,.51,'wood',0x96816e)
    windowHead(canopy.shifted(0,0,2.45),0,1.13,1.69,1.16,.1)
  }
  // The remaining houses retain the mapped wall segments and their original collision outlines.
  const dressed = new Set([3,4,5,6,7,8,11,19,26,31,36,41])
  houses.slice(1).forEach((poly,i)=>{
   if(dressed.has(i+1))return
   const [x,z]=poly[0],y=height(x,z),h=(i!==5&&(i%4===2||i===0)?5.95:3.16)+rand()*.4
   const near=Math.hypot(x,z)<98
   let longest=0,angle=0
   for(let j=1;j<poly.length;j++){
    const b=segment(poly[j-1],poly[j],.33),f=along(k,b)
    if(b.w>longest){longest=b.w;angle=b.yaw}
    f(0,y+h/2-.72,0,b.w+.18,h+1.44,.32,i%3?'brick':'stone',[0xe8e2d6,0xbbb3a3,0xdac0a3,0xaa8e75][i%4])
    if(!near)continue
    f(0,y+.08,0,b.w+.23,.54,.45,'stone',0x817d73)
    const n=Math.floor(b.w/3.3)
    for(let l=0;l<n;l++)for(let t=0;t<(h>5?2:1);t++){
     const u=(l+.5)*b.w/n-b.w/2,a=y+1.73+t*2.8
     const tint=[0x243233,0x303b3c,0x191f21,0x292422][(l+i+t)%4]
     f(u,a,0,1.47,1.49,.415,'plain',tint)
     // These wall loops run clockwise. Reuse the shared glazing batch on
     // the exterior face without creating rooms behind the mapped outline.
     const pane=(s,h)=>{
       const x=u+s*.735
       return [V(b.x+b.cos*x+b.sin*.216,a+h*.745,b.z-b.sin*x+b.cos*.216),.5+.5*s,.5+.5*h]
     }
     face('pane',tint,pane(-1,-1),pane(1,-1),pane(1,1),pane(-1,1))
     f(u,a-.83,0,1.73,.06,.75,'iron',0xc9ccba)
     for(const v of [-.75,0,.75])f(u+v,a,0,.069,1.6,.49,'wood',0xbeafa0)
     for(const v of [-.77,.77])f(u,a+v,0,1.59,.088,.52,'plain',cream)
    }
   }
   const c=Math.cos(angle),s=Math.sin(angle)
   const xx=poly.map(([a,b])=>a*c-b*s),zz=poly.map(([a,b])=>a*s+b*c)
   const u=(Math.max(...xx)+Math.min(...xx))/2,v=(Math.max(...zz)+Math.min(...zz))/2
   const a=u*c+v*s,b=v*c-u*s,w=Math.max(...xx)-Math.min(...xx),d=Math.max(...zz)-Math.min(...zz)
   const roof=frame(k,a,y,b,angle+PI/2)
   if(i===5)hip(frame(k,a,y,b,angle),w,d,h,2.21,'iron',0x687476)
   else gable(roof,d,w,h,Math.min(d*.33,3.6),i%3?'roof':'iron',[0x91979a,0xa37562,0x815345,0xaba08c][i%4],0xb7a994,.37)
   k.box(a+1.1,y+h+2.6,b-1,.55,2.8,.64,'brick',0x9a8974)
  })
  return finish()
}
