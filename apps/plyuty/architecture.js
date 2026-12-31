import * as T from './three.js'
import { houses, roadX, height } from './terrain.js'
import { PI, V, rng } from './materials.js'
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
  [8,111,6.25,7.7,-.072]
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
    for(const [key,data] of groups) {
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(data.points,3))
      g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
      g.computeVertexNormals()
      const mat=key==='ivy'
        ?new T.MeshLambertMaterial({map:m.branches,alphaTest:.41})
        :m[key==='cladding'?'plain':key].clone()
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
      }
      mat.side=T.DoubleSide;mat.vertexColors=true
      const mesh=new T.Mesh(g,mat)
      mesh.castShadow=key!=='ivy';mesh.receiveShadow=true
      scene.add(mesh)
    }
  }
  return {face,finish}
}

export function housesAndYard(scene,k,layout) {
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
      f.box(u,base+h*.5,.073,w,h,.03,'plain',sky)
      f.box(u,base+h*.28,.094,w,h*.56,.014,'plain',0x1d2223)
      if(rand()>.4) {
        const dw=w*(.19+rand()*.19)
        f.box(u-r+dw*.5,base+h*.38,.11,dw,h*.76,.016,'wood',0x877668)
      }
    }
    for(const s of [-1,1])f.box(u+r*s,base+h*.5,.13,.115,h+.12,.136,'oak',paint)
    f.box(u,base-.012,.14,w+.14,.13,.168,'oak',paint)
    f.box(u,base-.103,.146,w+.32,.085,.31,'iron',0x978777)
    f.box(u,high,.136,w+.15,.088,.15,'oak',paint)
    if(!open)f.box(u,base+h*.67,.15,w,.059,.087,'oak',paint)
    const arc=x=>high+rise*(1-(x/r)**2)
    for(let i=0;i<10;i++){
      const x=-r+w*i/10, v=-r+w*(i+1)/10
      face('plain',sky,[f.at(u,high,.087),.5,0],[f.at(u+x,arc(x),.087),i/10,1],[f.at(u+v,arc(v),.087),(i+1)/10,1])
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

  function downpipe(f,u,h,v=.18) {
    const base=f.at(u,.38,v), upper=f.at(u,h-.45,v)
    k.rod(base,upper,.057,'brass',lead)
    k.rod(upper,f.at(u,h-.18,v+.45),.061,'brass',lead)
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
    windowHead(frame(k,b.x,0,b.z,houseAngle).shifted(0,0,.207),0,a+.04,b.w-.055,l-a-.04,a?.24:.16,true)
  }
  k.box(15.21,.055,0,8.57,.115,10.18,'floor',0xcbb99f)
  k.box(15.39,3.28,0,8.9,.24,10.38,'stone',0xe6ddcc)
  k.box(8.33,.04,0,6.9,.09,2.93,'stone',0xbcbab3)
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
  for(const u of [-13.64,-9.39,6.36])windowHead(frontFace,u,.93,1.62,1.35,.275)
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
    gable(body,w,d,h,1.49,'roof',0x807d73,0xe4dabf,.49,true)
    trim(f,w,h)
    garageDoor(f,.59,2.77,2.27,0x746557)
    windowHead(f,-1.72,1.19,.93,.95,.145)
    downpipe(f,2.66,h)
    const bay=shell([11.62,26,14.47,10.17,-.139],west,3.04,'plain',0xe0d0b4)
    hip(bay.body,bay.w,bay.d,bay.h,1.98,'roof',0x918272)
    trim(bay.facade,bay.w,bay.h)
    for(const u of [-3.16,0,3.16])windowHead(bay.facade,u,.92,1.62,1.28,.175)
    for(const u of [-1.62,1.62])bay.facade.box(u,1.59,.068,.14,2.94,.148,'oak',timber)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[1],west,2.95,'plain',0xe6dfcb)
    hip(body,w,d,h,.96,'roof',0x996a54)
    for(const u of [-1.54,1.54])windowHead(f,u,1.04,1.22,1.08,.136, false,0x675347)
    const flank=body.shifted(w/2,0,0,east)
    windowHead(flank,-.35,1.02,1.33,1.22,.164)
    downpipe(f,-2.71,h)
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
    const {body,facade:f,w,d,h}=shell([-11.15,-29.55,7.09,10.03,0],east,6.05,'plain',0xe7d5b5)
    hip(body,w,d,h,2.22,'roof',0x896553)
    f.box(0,3.02,.039,w,.166,.145,'stone',paper)
    for(const u of [-3.25,0,3.25])for(const y of [.85,3.72])windowHead(f,u,y,1.67,1.52,.208)
    const flank=body.shifted(-w/2,0,0,west)
    for(const u of [-1.88,1.88])for(const y of [.84,3.73])windowHead(flank,u,y,1.52,1.47,.174)
    downpipe(f,4.61,h)
    ivy(f,-3.97,1.95,5.8)
    ivy(f,1.34,1.54,4.8)
    ivy(flank,2.84,1.13,5.3)
    const back=shell([-23.61,-28.77,18.5,8.29,.002],east,3.32,'plain',0xd9c9ae)
    gable(back.body,back.w,back.d,back.h,2,'roof',0x936b51,0xdfcdac,.39)
    const garden=back.body.shifted(-back.w/2,0,0,west)
    for(let i=0;i<5;i++)windowHead(garden,(i-2)*3.46,1.16,1.52,1.28,.08)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[3],east,3.33,'lime',0xfef9ec)
    hip(body,w,d,h,3.36,'roof',0xeaa887)
    garageDoor(f,-1.84,3.21,2.48,0x724c3a)
    garageDoor(f,1.84,3.21,2.48,0x724c3a)
    const dormer=f.shifted(0,h+1.18,-.79)
    dormer.box(0,.224,-.62,1.68,1.63,1.94,'plain',0xe9ddc8)
    dormer.box(0,-.28,.34,1.85,.162,.28,'iron',lead)
    for(const s of [-1,1])dormer.box(s*.788,.373,.341,.082,1.34,.084,'oak',timber)
    gable(dormer.shifted(0,0,-.65),1.68,1.89,1.03,.59,'roof',0xda8d70,0xf1ddbe,.147)
    windowHead(dormer.shifted(0,0,.35),0,.15,.89,.61,.11)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[4],east,2.64,'wood',0x51463b)
    gable(body,w,d,h,1.32,'iron',0x504c47,0x443731,.28)
    garageDoor(f,.41,2.08,2.21,0x5e574e)
    for(let i=-10;i<=10;i++)f.box(i*.23,h+(10-Math.abs(i))*.054,.046,.212,.25+(10-Math.abs(i))*.108,.104,'wood',0x655748)
  }
  {
    const {body,facade:f,w,d,h}=shell(extraWalls[5],west,3.03,'brick',0xdcb595)
    hip(body,w,d,h,1.68,'iron',0x497166)
    garageDoor(f,-.94,3.65,2.24,0x51413a)
    windowHead(f,2.10,1.19,1.21,.89,.14)
    f.box(0,h-.2,.087,w,.26,.204,'plain',0xe9d5b4)
    for(const a of [-1,1])f.box(a*(w/2-.13),1.57,.043,.26,2.86,.127,'plain',0xd5c3a1)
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
    ivy(side,2.12,1.36,2.18)
    const court=shell([19.77,-126.14,10.81,8.75,-.665],east,3.07,'lime',0xe0dcca)
    hip(court.body,court.w,court.d,court.h,1.62,'iron',0x687173)
    for(const u of [-2.62,.16,2.76])windowHead(court.facade,u,1.18,1.45,1.16,.132)
  }
  // The remaining houses retain the mapped wall segments and their original collision outlines.
  const dressed = new Set([3,4,5,8,26,31])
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
     f(u,a,0,1.47,1.49,.415,'plain',[0x243233,0x303b3c,0x191f21,0x292422][(l+i+t)%4])
     const curtain=.21+((i+l*7+t*3)%5)*.096
     if((i+l+t)%4!==0)for(const sign of [-1,1])f(u+sign*(.69-curtain/2),a,0,curtain,1.44,.422,'stone',l%3?0xa7957d:0x988279)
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
  finish()
}
