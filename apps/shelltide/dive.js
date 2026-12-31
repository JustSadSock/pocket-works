// Beneath the flooded sorting office. Units are metres, Y is height,
// negative Z is away from the camera. Each key controls one signed axis.
import * as T from './three.js'
import * as Cast from './cast.js'
import {ripples} from './ripples.js'

const {PI,sin,cos,min,max,abs,hypot,exp,atan2}=Math
const TAU=2*PI, gold=0xffbe4b,amber=0xc97531,pearl=0xffffdd,mint=0x67ffda
const ink=0x14385f,teal=0x217879,lapis=0x245e83,paint=[0xff5238,0x459fff]
const clamp=(x,a,b)=>max(a,min(b,x))
const vec=(x,y,z)=>({x,y,z})
const mid=(p,q,w=.5)=>vec(p.x+(q.x-p.x)*w,p.y+(q.y-p.y)*w,p.z+(q.z-p.z)*w)
const dist=(p,q)=>hypot(p.x-q.x,p.y-q.y,p.z-q.z)
const copy=o=>JSON.parse(JSON.stringify(o))
const signs=[-1,1]
const bounds={x:[-5.78,5.78],y:[.62,5.36],z:[-3.1,3.1]}
const names=['Луша','Тюк']
const steps=[
  'К раковинам своего цвета',
  'Луша, держи ноту. Тюк, поймай отзвук',
  'Тюк, держи ноту. Луша, поймай отзвук',
  'Сблизьтесь, чтобы сложить голоса',
  'Жемчужину на струне — в колокол',
  'Голос ближе к Луше. Ведите его вдвоём',
  'Теперь жемчужина у Тюка',
  'Проведите струну сквозь ворота',
  'Разверните струну за золотыми крыльями',
  'Вынесите хор к Донне Динь'
]
const title='Затопленная колокольня'
const hint='Плывите во все стороны. «Всплыть» и «Нырнуть» меняют глубину. Стрелка у краба показывает курс, круглая метка показывает, куда менять глубину. Замрите у раковин своего цвета. Когда голоса станут жемчужиной, натяните между собой струну и несите её вместе.'
const swimmer=i=>({...vec(i?1.92:-1.92,2.38,1.63),vx:0,vy:0,vz:0,facing:i?-.38:.38,glow:0})

function valid(s,index){
  const finite=(v,l,h)=>Number.isFinite(v)&&v>=l&&v<=h
  if(!s||s.index!==index||s.version!==1||s.kind!=='dive'||
    !Number.isInteger(s.stage)||!finite(s.stage,0,steps.length)||
    s.finished!==(s.stage===steps.length)||!finite(s.closing,0,1)||
    !finite(s.time,0,1e8)||!finite(s.progress,0,1)||!finite(s.flash,0,1))return false
  return Array.isArray(s.players)&&s.players.length===2&&s.players.every(p=>p&&
    ['x','y','z'].every(k=>finite(p[k],...bounds[k])&&finite(p['v'+k],-6,6))&&
    finite(p.facing,-4,4)&&finite(p.glow,0,1))
}

// Guides are suggestions, not collision triggers. During the string section
// any formation works as long as it carries the voice into the brass lip.
function reading(data){
  const {stage:n,time:t,players:[a,b]}=data
  const distance=dist(a,b)
  const weight=n===5?.27:n===6?.73:.5
  const knot=mid(a,b,weight)
  let guides,target,mode='shell',lit=[true,true],anchor=-1
  if(n===0)guides=[vec(-4.25,1.12,-.56),vec(4.18,4.26,.65)]
  if(n===1||n===2){
    mode='echo';anchor=n-1
    guides=n===1?[vec(-4.25,1.12,-.56),vec(1.9+sin(t)*.57,1.2,-2.32)]:
      [vec(-1.68,4.56+.38*cos(t),2.26),vec(1.9,1.2,-2.32)]
    lit[1-anchor]=dist(data.players[anchor],guides[anchor])<1.14
  }
  if(n===3){
    mode='meet'
    guides=[knot,knot]
  }
  if(n>=4){
    mode=n<7?'string':'gate'
    const pos=[
      vec(.5,3.74,-1.74),
      vec(-2.42,.99+.28*sin(t*1.1),1.78),
      vec(2.28+sin(t*.95)*.52,4.24,-1.48),
      vec(2.5,1.58,1.64),vec(-2.35,3.96,.6),vec(0,2.48,-2.04)
    ]
    target=pos[min(5,n-4)]
    const axis=[vec(3.6,0,0),vec(4.65,0,0),vec(4.65,0,0),
      vec(3.51,1.45,0),vec(3.14,-2.02,1.4),vec(4.1,0,0)][min(5,n-4)]
    guides=[-weight,1-weight].map(k=>vec(target.x+axis.x*k,target.y+axis.y*k,target.z+axis.z*k))
  }
  const near=guides.map((v,i)=>dist(data.players[i],v))
  const tight=distance>=2.53
  const centered=!!target&&dist(target,knot)<.81
  let aligned=false
  if(mode==='shell'||mode==='echo')aligned=near.every(d=>d<.94)
  if(mode==='meet')aligned=distance<1.66
  if(mode==='string')aligned=tight&&centered
  if(mode==='gate'){
    const u=guides[0],v=guides[1]
    const cosine=((v.x-u.x)*(b.x-a.x)+(v.y-u.y)*(b.y-a.y)+(v.z-u.z)*(b.z-a.z))/
      (max(.01,distance)*dist(u,v))
    aligned=tight&&centered&&cosine>.906&&distance<5.45
  }
  return {guides,target,knot,near,mode,lit,anchor,aligned,centered,tight}
}

function simulate(s,keys,dt,fx,breath){
  s.time+=dt
  if(s.finished){s.closing+=dt;return}
  s.flash=max(0,s.flash-dt*1.46)
  const before=reading(s)
  s.players.forEach((p,i)=>{
    const k=keys[i]
    const x=+k.has('right')-k.has('left'),z=+k.has('down')-k.has('up')
    const y=+k.has('act')-k.has('alt')
    const h=hypot(x,y,z),speed=3.86/max(1,h)
    const speedup=1-exp(-dt*(h?7.6:11.4))
    p.vx+=(speed*x-p.vx)*speedup
    p.vz+=(speed*z-p.vz)*speedup
    p.vy+=(speed*y-p.vy)*speedup
    if(x||z){
      const angle=atan2(x,z)-p.facing
      p.facing+=atan2(sin(angle),cos(angle))*(1-exp(-dt*9))
      p.facing=atan2(sin(p.facing),cos(p.facing))
    }
    for(const d of ['x','y','z']){
      const v=p[d]+p['v'+d]*dt
      p[d]=clamp(v,...bounds[d])
      if(v!==p[d])p['v'+d]=0
    }
    // A direction change releases a pocket of air. At cruising speed
    // alternate the divers' bubbles by distance, never by render frames.
    const air=breath[i],v=hypot(p.vx,p.vy,p.vz)
    air.cool=max(0,air.cool-dt)
    air.span+=dt*v
    const turn=v>1.7&&air.x*p.vx+air.y*p.vy+air.z*p.vz<-.23*v
    if(h&&v>1.1&&!air.cool&&(turn||air.span>2.96)){
      air.span=0;air.cool=.54
      air.x=p.vx/v;air.y=p.vy/v;air.z=p.vz/v
      fx('bubble',i,'water',min(1,v*.154+abs(p.vy)*.07+(turn?.23:0)))
    }
    p.glow=max(0,p.glow-dt*2.6)
  })
  // Give the two carapaces separate silhouettes when the voices meet.
  const [a,b]=s.players,d=dist(a,b)
  if(d<1.08){
    const push=min(.5,dt*11)*(1.08-d)/max(.001,d)
    for(const k of ['x','y','z']){
      const delta=(a[k]-b[k])*push
      a[k]=clamp(a[k]+delta,...bounds[k])
      b[k]=clamp(b[k]-delta,...bounds[k])
    }
  }
  const r=reading(s)
  if(s.stage<3)r.near.forEach((d,i)=>{
    if(r.lit[i]&&d<.94&&(before.near[i]>=.94||!before.lit[i])){
      s.players[i].glow=1;fx('take',i)
    }
  })
  const pace=s.stage===3?.48:s.stage>=7?.57:.45
  s.progress=clamp(s.progress+dt*(r.aligned?1/pace:-2),0,1)
  if(s.progress>=1){
    s.stage++
    s.progress=0;s.flash=1
    for(const p of s.players)p.glow=1
    s.finished=s.stage===steps.length
    fx(s.finished?'win':s.stage===4?'swap':s.stage>4?'gate':'pearl',s.stage%2,'bell')
  }
}

function objective(s,r){
  if(s.finished)return 'Голоса вернулись!'
  const step=(s.stage+1)+'/'+steps.length+' · '
  if(s.progress>0&&r.aligned)return step+'Держите ноту…'
  if(s.stage>=4&&!r.tight)return step+'Разойдитесь, натяните струну'
  if(s.stage>=7&&r.centered&&!r.aligned)return step+'Держитесь за крылья своего цвета'
  if(s.stage<3){
    if(r.anchor>=0&&!r.lit[1-r.anchor])return step+names[r.anchor]+', вернись к раковине'
    for(let i=0;i<2;i++)if(r.near[i]<.94)return step+names[i]+', держи ноту. '+names[1-i]+', плыви к своей'
  }
  return step+steps[s.stage]
}

export function dive(index,fx,done,checkpoint){
  const state=valid(checkpoint,index)?copy(checkpoint):{
    version:1,index,kind:'dive',time:0,stage:0,progress:0,flash:0,finished:false,closing:0,
    players:[swimmer(0),swimmer(1)]
  }
  const keys=[new Set(),new Set()]
  const breath=[2.45,1.63].map(span=>({span,x:0,y:0,z:0,cool:0}))
  let stopped=false
  const world=theatre(),foam=ripples(world.scene,'dive')
  function press(i,key,down){
    if(stopped||!keys[i]||!['up','left','down','right','act','alt'].includes(key))return
    if(down)keys[i].add(key)
    else keys[i].delete(key)
  }
  function tick(dt,ratio,reduced){
    if(stopped)return
    for(let left=clamp(dt,0,.12);left>1e-9;left-=1/120){
      simulate(state,keys,min(left,1/120),fx,breath)
    }
    world.render(state,reading(state),ratio||1.7,reduced,dt)
    foam.tick(state.players,dt,state.time,reduced)
    if(state.closing>.65){stopped=true;done()}
  }
  function snapshot(){
    const r=reading(state)
    return copy({...state,...r,goal:objective(state,r)})
  }
  const save=()=>copy(state)
  function dispose(){stopped=true;foam.dispose();world.dispose()}
  tick(0,1.7,false)
  return {scene:world.scene,camera:world.camera,press,tick,dispose,snapshot,save,title,
    act:'Всплыть',alt:'Нырнуть',hint,get goal(){return objective(state,reading(state))}}
}

function theatre(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera()
  const disposeList=new Set()
  const keep=o=>(disposeList.add(o),o)
  const geometry=new Map(),colors=new Map()
  function geo(kind,...args){
    const k=kind.name+JSON.stringify(args)
    if(!geometry.has(k))geometry.set(k,keep(new kind(...args)))
    return geometry.get(k)
  }
  function finish(tint){
    if(tint.isMaterial)return tint
    if(!colors.has(tint))colors.set(tint,keep(new T.MeshPhongMaterial({
      color:tint,specular:0x438aa4,shininess:53,
      emissive:tint===gold?0x5d3006:tint===pearl?0x75664d:tint===mint?0x21a295:0
    })))
    return colors.get(tint)
  }
  function glow(color,opacity=1){
    return keep(new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}))
  }
  function add(parent,m,x=0,y=0,z=0){m.position.set(x,y,z);parent.add(m);return m}
  const group=(parent,...args)=>add(parent,new T.Group(),...args)
  function solid(parent,shape,color,x,y,z,w=1,h=w,d=w){
    const obj=add(parent,new T.Mesh(shape,finish(color)),x,y,z)
    obj.scale.set(w,h,d)
    return obj
  }
  const orb=(p,c,x,y,z,w,h=w,d=w)=>solid(p,geo(T.SphereGeometry,1,12,8),c,x,y,z,w,h,d)
  const hoop=(p,c,x,y,z,r,t=.035,arc=TAU)=>solid(p,geo(T.TorusGeometry,r,t,7,48,arc),c,x,y,z)
  const flat=(...a)=>{const m=hoop(...a);m.rotation.x=PI/2;return m}
  const cylinder=(p,c,x,y,z,w,h,d=w)=>solid(p,geo(T.CylinderGeometry,1,1,1,36),c,x,y,z,w,h,d)
  const wheel=(p,c,arr)=>solid(p,geo(T.LatheGeometry,arr.map(([x,y])=>new T.Vector2(x,y)),44),c,0,0,0)
  function bake(g){
    // Group fixed glazes by colour. Filigree and shell beads cost one
    // batch per material regardless of the number of repeating ornaments.
    g.updateWorldMatrix(true,true)
    const inv=g.matrixWorld.clone().invert(),mats=new Map()
    g.traverse(m=>{
      if(!m.isMesh)return
      const parts=mats.get(m.material)||[]
      parts.push(m.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)))
      mats.set(m.material,parts)
    })
    g.clear()
    for(const [mat,parts] of mats){
      add(g,new T.Mesh(keep(T.mergeGeometries(parts)),mat))
      for(const part of parts)part.dispose()
    }
  }
  const ice=glow(0xa3fff6),light=paint.map(c=>glow(c)),frost=glow(0x9affee,.3)
  const sun=new T.DirectionalLight(0xffecd1,2.3),rim=new T.DirectionalLight(0x63faff,2.27)
  sun.position.set(-4,8,6);rim.position.set(5,7,-4)
  scene.add(sun,rim,new T.HemisphereLight(0xaddcff,0x655796,1.86))
  scene.background=new T.Color(0x0a3859)
  scene.fog=new T.Fog(0x147292,19,33)
  const browser=typeof document!=='undefined'
  const sky=keep(new T.MeshBasicMaterial({color:0x165377,fog:false,depthWrite:false}))
  if(browser){
    const image=keep(new T.TextureLoader().load('./assets/distance.webp',loaded=>{
      sky.map=loaded;sky.color.setHex(0xaadeef);sky.needsUpdate=true;scene.userData.refreshSky=true
    }))
    image.colorSpace=T.SRGBColorSpace
    image.offset.y=.34;image.repeat.y=.32
  }
  const backdrop=solid(scene,geo(T.PlaneGeometry,1,1),sky,0,-6,-18,38,13,1)
  backdrop.rotation.x=-.465
  backdrop.renderOrder=-10
  const stone=group(scene)
  // Inlaid compass floor of the mailroom, seen through the water column.
  cylinder(stone,ink,0,-.36,0,7.86,.45,5.1)
  const ceramic=keep(new T.MeshPhongMaterial({color:0x164267,specular:0x177893}))
  const clock={value:0}
  ceramic.onBeforeCompile=shader=>{
    shader.uniforms.tide=clock
    shader.vertexShader='varying vec2 wet;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n wet=position.xz;')
    shader.fragmentShader='varying vec2 wet;uniform float tide;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=wet*vec2(.95,1.48);
      float t=tide*.36;
      float w=sin(p.x*2.3+t)+cos(p.y*2.52-.7*t)+sin(p.y*1.8+p.x*2.3+t*1.3);
      float a=abs(sin(w*1.33+cos(p.x*4.-t)*.52));
      float b=abs(cos(w+sin(p.y*3.12+t*.66)*1.7));
      float sparkle=pow(1.-min(a,b),13.)*.067+pow(1.-a*b,7.)*.049;
      float radius=length(p);
      float ring=smoothstep(.925,.99,cos(radius*6.1))*.035;
      outgoingLight+=vec3(.28,.87,.94)*(sparkle+ring+.023*(1.+sin(w)));
      outgoingLight*=1.-.42*smoothstep(5.,7.68,radius);
      #include <opaque_fragment>`)
  }
  cylinder(stone,ceramic,0,-.17,0,7.66,.26,4.98)
  for(let i=0;i<4;i++)flat(stone,i===2?amber:teal,0,-.02,0,[1.15,2.36,4.65,4.88][i],i===2?.043:.031).scale.x=1.52
  for(let i=0;i<36;i++){
    const a=TAU*i/36
    const g=group(stone,6.41*cos(a),.02,4.21*sin(a))
    g.rotation.y=PI/2-a
    orb(g,i%3===0?amber:teal,0,0,0,.055,.037,i%3===0?.26:.13)
  }
  for(let k=0;k<12;k++){
    const a=k*PI/6
    const g=group(stone,1.87*cos(a),.02,1.3*sin(a))
    g.rotation.y=PI/2-a
    orb(g,teal,0,0,0,.138,.034,.48)
  }
  // Pressure arches with brass couplings, alternating fluted lancets,
  // porcelain pendants, ceramic pipes and the suspended post-office bell.
  for(const d of signs){
    for(let j=0;j<2;j++){
      const width=j===0?2.2:1.68
      const x=d*(j===0?4.36:8.24)
      const portal=group(stone,x,0,-4.84-j*.19)
      for(const side of signs){
        const col=group(portal,side*width,0,0)
        wheel(col,teal,[[.51,-.43],[.5,.44],[.37,.69],[.34,1.15],[.27,3.76],[.45,4],[.45,4.24]])
        for(const y of [.4,.84,3.76,4.15])flat(col,y===3.76?amber:gold,0,y,0,y>3.8?.46:.36,.055)
        for(let k=0;k<7;k++){
          const angle=k*TAU/7
          cylinder(col,lapis,.31*cos(angle),2.29,.31*sin(angle),.048,2.68)
        }
      }
      hoop(portal,teal,0,4.11,0,width,.32,PI)
      hoop(portal,gold,0,4.11,.24,width-.16,.052,PI)
      hoop(portal,lapis,0,4.11,.25,width+.18,.13,PI)
      for(let i=1;i<8;i++){
        const a=PI*i/8,x=(width-.02)*cos(a),y=4.12+(width-.02)*sin(a)
        orb(portal,i%2?amber:gold,x,y,.325,.094)
      }
      for(let i=-1;i<=1;i++){
        const x=i*.73,height=1.05+.64*(i===0)
        const roof=4.11+Math.sqrt(width*width-x*x),low=5.49-height
        cylinder(portal,teal,x,(roof+low)*.5,0,.027,roof-low)
        orb(portal,pearl,x,5.49-height,0,.12,.24,.12)
      }
    }
    for(let n=0;n<7;n++){
      const g=group(stone,d*(6.7+.98*sin(n)),0,-3.16+n*.61)
      const y=.67+.6*(1+sin(n*2.73))
      cylinder(g,n%2?teal:lapis,0,.5*y,0,.22,y)
      flat(g,amber,0,y,0,.23,.052)
      cylinder(g,ink,0,y+.006,0,.168,.062)
    }
  }
  const bell=group(scene,0,5.41,-4.37)
  wheel(bell,amber,[[.01,-1.22],[1.29,-1.25],[1.45,-1.16],[1.37,-1.045],[1.15,-.92],[.86,-.44],[.78,.25],[.69,.47],[.43,.68],[.02,.7]])
  for(const [y,r] of [[-1.15,1.38],[-.9,1.13],[-.72,1.01],[.15,.785],[.22,.786],[.53,.59]])flat(bell,gold,0,y,0,r,.058)
  hoop(bell,gold,0,.93,0,.28,.123)
  cylinder(stone,ink,0,7.14,-4.37,.085,1.86)
  hoop(stone,teal,0,5.64,-4.84,2.16,.283,PI)
  hoop(stone,gold,0,5.64,-4.57,2.16,.063,PI)
  hoop(stone,amber,0,7.82,-4.17,.35,.095)
  orb(stone,teal,0,7.82,-4.17,.34,.34,.18)
  orb(stone,pearl,0,7.82,-3.99,.13)
  for(const d of signs){
    cylinder(stone,teal,d*2.16,4.87,-4.84,.283,1.55)
    for(const y of [4.41,5.58])flat(stone,gold,d*2.16,y,-4.84,.291,.04)
  }
  orb(bell,gold,0,-1.4,0,.27,.33,.27)
  for(let i=0;i<18;i++){
    const g=group(bell);g.rotation.y=i*TAU/18
    orb(g,teal,0,-.28,.862,.136,.37,.086).rotation.x=-.17
    orb(g,gold,0,-.27,.95,.066,.14,.052)
  }
  bake(bell)
  // Blade sponges and coral fans grow thicker near broken pipes.
  for(const side of signs)for(let j=0;j<6;j++){
    const g=group(stone,side*(6.31+.68*cos(j*4)),0,3.52-j*1.32)
    for(let k=-2;k<=2;k++){
      const h=.23+.17*(2-abs(k))+.48*(.5+.5*cos(j*8+k))
      const x=k*.151
      const blade=orb(g,[0xdd6242,0xed984b,0x4ed6b4][j%3],x,h*.62,.2*sin(k),.126,h*.78,.096)
      blade.rotation.z=-k*.369
      orb(g,j%2?gold:mint,x+h*.34*k,h*1.22,.2*sin(k),.072)
    }
  }
  // The dial is one storey of a submerged tower, with another arcade
  // continuing below the players' balcony into the blue.
  for(const d of signs){
    cylinder(stone,ink,d*2.17,-12.92,-4.89,.41,26)
    for(let i=0;i<3;i++){
      const x=d*(1.11+i*2.23),z=4.29-.74*i
      const arcade=group(stone,x,-1.93,z)
      arcade.rotation.y=d*i*.266
      hoop(arcade,teal,0,0,0,1.12,.28,PI)
      hoop(arcade,amber,0,.02,.22,1.07,.046,PI)
      for(const side of signs){
        cylinder(arcade,ink,1.12*side,-13,0,.24,26)
        flat(arcade,amber,1.12*side,-.02,0,.279,.051)
      }
      orb(arcade,mint,0,.31,.02,.07,.22,.07)
    }
  }
  flat(stone,amber,0,-.59,0,5,.058).scale.x=1.53
  bake(stone)
  const chorus=Array.from({length:10},(_,i)=>{
    const a=PI*(i+.5)/10,x=-6.83*cos(a),z=4.44*sin(a)
    return orb(scene,finish(amber),x,-.36,z,.118,.112,.119)
  })
  // Two shoals thread the open archways. Each shoal is a single model,
  // well behind the plane occupied by the coloured guidance symbols.
  const shoals=signs.map(d=>{
    const school=group(scene)
    for(let i=0;i<7;i++){
      const x=cos(i*5.84)*1.6,y=.38*sin(i*2.12),z=.45*sin(i*3)
      const fish=group(school,x,y,z)
      const color=i%3?pearl:gold
      orb(fish,color,0,0,0,.138,.067,.042)
      for(const sign of signs)orb(fish,color,-.148*d,sign*.036,0,.077,.044,.018).rotation.z=-sign*d*.57
    }
    bake(school)
    return school
  })
  const rays=keep(new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float clock;
      void main(){
        float x=v.x-.22*v.y+.009*sin(clock*.53+5.*v.y);
        float d=.4+.3*sin(61.*x+clock*.31)+.23*cos(139.*x-clock*.28);
        float ray=pow(d,3.)+.13*sin(87.*x);
        gl_FragColor=vec4(.33,.81,.97,.23*max(0.,ray)*smoothstep(.06,.9,v.y));
      }`
  }))
  const shafts=solid(scene,geo(T.PlaneGeometry,1,1),rays,0,6,6.4,25,15,1)
  shafts.rotation.x=-.465
  shafts.renderOrder=3
  const motes=keep(new T.BufferGeometry())
  const points=new Float32Array(198*3)
  motes.setAttribute('position',new T.BufferAttribute(points,3))
  const motesMat=keep(new T.PointsMaterial({color:0xa9fffe,size:.047,transparent:true,opacity:.62,depthWrite:false}))
  const particles=add(scene,new T.Points(motes,motesMat))
  particles.frustumCulled=false


  const axisY=new T.Vector3(0,1,0),vec3=new T.Vector3()
  function stretch(m,a,b){
    m.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
    vec3.set(b.x-a.x,b.y-a.y,b.z-a.z)
    m.scale.y=max(.001,vec3.length())
    m.quaternion.setFromUnitVectors(axisY,vec3.normalize())
  }
  function plumb(i,target=false){
    const root=group(scene)
    const ring=flat(root,target?light[i]:glow(paint[i],.65),0,.035,0,target?.67:.4,target?.04:.025)
    const line=cylinder(root,glow(paint[i],.51),0,0,0,.015,1)
    const dot=cylinder(root,glow(0x082441,.62),0,.044,0,target?.61:.37,.02)
    return (p,show)=>{
      root.visible=show
      root.position.set(p.x,0,p.z)
      line.position.y=p.y/2
      line.scale.y=p.y
      dot.visible=!target
      if(!target){
        dot.scale.x=dot.scale.z=.34+.037*p.y
        dot.material.opacity=.76-.057*p.y
      }
      ring.visible=show
    }
  }
  const pads=signs.map((d,i)=>{
    const g=group(scene),link=plumb(i,true)
    const marker=group(g)
    const petals=group(marker)
    for(let j=-4;j<=4;j++){
      const a=j*.26
      const fan=group(petals,0,-.38,0)
      fan.rotation.z=a
      const h=.41-.011*abs(j)
      orb(fan,j%2?paint[i]:pearl,0,h,0,.113,h,.095)
      orb(fan,paint[i],0,h,.05,.068,h*.96,.079)
    }
    orb(petals,gold,0,-.36,0,.24,.126,.122)
    bake(petals)
    const bubble=orb(marker,pearl,0,0,.24,.205)
    const orbit=hoop(marker,light[i],0,0,.04,.72,.056)
    hoop(marker,pearl,0,0,.04,.79,.019)
    const flick=hoop(marker,ice,0,0,.04,.86,.038,PI*.5)
    const whisker=flat(g,light[i],0,-.41,0,.49,.034)
    marker.rotation.x=-.48
    return (p,t,r,s)=>{
      const on=s.stage<3||s.stage>=7&&!s.finished
      const hit=r.near[i]<.94&&r.lit[i]
      g.visible=on;link(p,on)
      if(!on)return
      g.position.set(p.x,p.y,p.z)
      petals.visible=s.stage<3
      whisker.visible=s.stage<3
      bubble.visible=petals.visible&&!hit
      orbit.material=r.lit[i]?(hit?ice:light[i]):finish(teal)
      flick.rotation.z=d*t*1.64
      flick.visible=r.lit[i]
      marker.scale.setScalar((hit?.64:1)+.045*cos(t*3.6))
      if(!r.lit[i])marker.scale.multiplyScalar(.64)
    }
  })
  const echo=group(scene)
  const wave=Array.from({length:8},(_,i)=>orb(echo,i%2?mint:pearl,0,0,0,.068))
  const spool=group(scene)
  const pearlCore=orb(spool,pearl,0,0,0,.285)
  for(const d of signs){
    const arc=hoop(spool,d<0?gold:mint,0,0,0,.365,.036)
    arc.rotation.y=.68*d
  }
  const cord=signs.map((d,i)=>cylinder(scene,light[i],0,0,0,.037,1))
  const arch=group(scene),goalHalo=group(arch)
  const crescent=hoop(goalHalo,gold,0,0,0,.8,.091)
  hoop(goalHalo,ice,0,0,0,.68,.026)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    orb(goalHalo,i%3===0?gold:pearl,.927*cos(a),.927*sin(a),0,.055)
  }
  const voice=group(arch)
  wheel(voice,amber,[[.01,-.21],[.38,-.21],[.31,-.12],[.21,.25],[.04,.34]])
  flat(voice,gold,0,-.195,0,.38,.04)
  flat(voice,pearl,0,.168,0,.232,.029)
  orb(voice,gold,0,-.296,0,.09)
  const wings=signs.map(()=>cylinder(scene,glow(gold,.67),0,0,0,.052,1))
  const depthTags=[0,1,2].map(i=>{
    if(!browser)return null
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=100
    const ctx=canvas.getContext('2d')
    ctx.fillStyle=i===2?'#11775d':'#0a243e'
    ctx.strokeStyle=i===2?'#82ffda':'#fff5ca';ctx.lineWidth=4
    ctx.beginPath();ctx.arc(50,50,46,0,Math.PI*2);ctx.fill();ctx.stroke()
    ctx.translate(50,50)
    if(i===1)ctx.rotate(Math.PI)
    ctx.lineJoin=ctx.lineCap='round'
    ctx.lineWidth=9
    ctx.beginPath()
    if(i===2){
      ctx.moveTo(-21,-2);ctx.lineTo(-5,14);ctx.lineTo(21,-15)
    }else{
      ctx.moveTo(-19,-2);ctx.lineTo(0,-22);ctx.lineTo(19,-2)
      ctx.moveTo(0,-22);ctx.lineTo(0,22)
    }
    ctx.stroke()
    const tex=keep(new T.CanvasTexture(canvas));tex.colorSpace=T.SRGBColorSpace
    return keep(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}))
  })
  const pair=signs.map((d,i)=>{
    const p=group(scene),body=add(p,Cast.crab(i),0,-.45,0)
    body.scale.setScalar(1.48)
    const link=plumb(i)
    const tag=browser?add(scene,new T.Sprite(depthTags[0])):null
    if(tag){tag.scale.set(1.28,.44,1);tag.renderOrder=10}
    const arrow=group(p),cursor=group(arrow)
    const edge=glow(ink)
    const pointer=solid(cursor,geo(T.ConeGeometry,.166,.37,3),light[i],0,.883,.075)
    solid(cursor,geo(T.ConeGeometry,.219,.463,3),edge,0,.875,.021)
    const head=hoop(cursor,glow(pearl,.85),0,0,0,.735,.029,.57)
    head.rotation.z=PI/2-.286
    for(const m of [pointer,head])m.renderOrder=5
    arrow.rotation.x=-.47
    let heading=0,previous=0
    return (player,goal,r,s,t,reduced,dt)=>{
      p.position.set(player.x,player.y,player.z)
      link(player,true)
      const speed=hypot(player.vx,player.vy,player.vz)/3.86
      const dx=goal.x-player.x,dz=goal.z-player.z,dy=goal.y-player.y
      const angle=player.facing,change=angle-heading
      const turn=dt>0?clamp(atan2(sin(change),cos(change))/(dt*9),-1,1):0
      const accel=dt>0?clamp((speed-previous)/(dt*8),-1,1):0
      const side=(cos(angle)*player.vx-sin(angle)*player.vz)/3.86
      const forward=(sin(angle)*player.vx+cos(angle)*player.vz)/3.86
      const rise=player.vy/3.86
      const reach=clamp(1.62-hypot(dx,dy,dz),0,1)
      const motion={dt,reduced,swim:1,rise,side,forward,turn,accel,brake:max(0,-accel),reach,
        lookX:clamp((dx*cos(angle)-dz*sin(angle))*.56,-1,1),
        lookY:clamp(dy*.45+rise*.38,-1,1),
        event:player.glow?'grab':null,phase:1-player.glow}
      heading=angle;previous=speed
      body.rotation.set(reduced?0:.056-rise*.34+.033*sin(t*2.9),angle,reduced?0:-.24*turn-.13*side,'YXZ')
      body.userData.pose({time:t,motion,speed,action:player.glow,house:-1,mood:s.flash||s.finished?'happy':'calm'})
      body.position.y=-.45+.048*sin(t*2.84+i*PI)
      const okay=(r.aligned||s.stage<3&&r.lit[i]&&r.near[i]<.94)
      arrow.visible=!s.finished&&!okay&&r.lit[i]&&hypot(dx,dz)>.44
      cursor.rotation.z=atan2(-dx,-dz)
      if(tag){
        tag.scale.set(tagWidth*.41,tagWidth*.41,1)
        tag.visible=!s.finished&&r.lit[i]&&(abs(dy)>.42||okay)
        tag.material=depthTags[okay?2:dy>0?0:1]
        tag.position.set(player.x,player.y+1.14,player.z-.36)
        if(player.y>4.4&&player.z<0)tag.position.set(player.x,player.y-1.08,player.z+.55)
        if(dist(...s.players)<1.86)tag.position.x+=d*tagWidth*.73
      }
    }
  })
  const pulse=Array.from({length:23},(_,i)=>orb(scene,[pearl,mint,gold][i%3],0,0,0,.059))
  let aspect=0,tagWidth=1.28
  const hud=globalThis.document?.getElementById('hud'),task=hud?.querySelector('#task')
  const padsUI=hud?.querySelectorAll('.pad')
  const resize=task&&padsUI.length===2&&globalThis.ResizeObserver?
    new ResizeObserver(()=>{aspect=0}):null
  if(resize)for(const el of [hud,task,...padsUI])resize.observe(el)
  function render(s,r,ratio,reduced,dt){
    if(aspect!==ratio){
      aspect=ratio
      let h=max(4.91,7.82/aspect)
      let pan=aspect<1?-h*.13:0
      // Keep the whole vertical swim envelope away from touch controls.
      // Choose the space between the pads or above them on a narrow phone.
      if(resize&&hud.clientHeight&&task.offsetHeight){
        const {width,height,left,top}=hud.getBoundingClientRect()
        const [a,b]=[...padsUI].map(el=>el.getBoundingClientRect())
        const roof=task.getBoundingClientRect().bottom-top+5
        const floor=min(a.top,b.top)-top-6
        const gap=2*min(left+width/2-a.right,b.left-left-width/2)-10
        const above=min((floor-roof)/8.52,(width-10)/13.34)
        const between=min((height-roof-6)/8.52,gap/13.34)
        const scale=max(above,between)
        if(scale>0){
          h=max(h,height/(2*scale))
          pan=clamp(pan,4.36+2*h*roof/height-h,-4.16+2*h*(above>between?floor:height-6)/height-h)
          tagWidth=clamp(98*h/height,1.28,2.11)
        }
      }
      Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h+pan,bottom:-h+pan,near:.01,far:84})
      camera.position.set(0,10.82,15.8)
      camera.lookAt(0,2.83,0)
      camera.updateProjectionMatrix()
      const height=max(13,h*2.4)
      backdrop.scale.set(max(38,2*h*aspect+1,height*2.6),height,1)
    }
    const t=reduced?0:s.time
    bell.rotation.z=.072*sin(t*1.75)+(reduced?0:s.flash*.3)
    rays.uniforms.clock.value=clock.value=t
    for(let k=0;k<198;k++){
      points[k*3]=9*sin(k*8.3)+.12*sin(k+t)
      points[k*3+1]=((k*2.174+t*(.13+.05*(k%6)))%9)-.6
      points[k*3+2]=5*cos(k*4.171)
    }
    motes.attributes.position.needsUpdate=true
    chorus.forEach((m,i)=>{m.material=i<s.stage?ice:finish(amber)})
    shoals.forEach((m,i)=>{
      const d=signs[i]
      m.position.set(d*((t*1.18+i*17)%28-14),.42+i*2.44+.51*sin(t+i*2),-6.4-i)
      m.rotation.z=.04*sin(t*1.83+i)
    })
    echo.visible=r.anchor>=0&&r.lit[1-r.anchor]
    if(echo.visible)wave.forEach((m,j)=>{
      const f=(j/8+t*.61)%1
      m.position.copy(mid(r.guides[r.anchor],r.guides[1-r.anchor],f))
      m.position.y+=sin(f*PI)*(.44+.26*sin(f*TAU+t*4.6))
      m.scale.setScalar(.046+.034*sin(f*PI))
    })
    spool.visible=s.stage>=3
    const position=s.finished?mid(r.knot,vec(0,4,-4),min(1,s.closing*1.7)):r.knot
    spool.position.copy(position)
    spool.rotation.set(.17*cos(t*3),t*1.34,.36*t)
    pearlCore.scale.setScalar(.258+s.progress*.072)
    arch.visible=s.stage>=4&&!s.finished
    if(r.target)arch.position.copy(r.target)
    voice.visible=s.stage<7
    voice.rotation.z=.28*sin(t*2)
    goalHalo.rotation.set(-.49,0,t*.34)
    crescent.material=r.aligned?ice:finish(gold)
    goalHalo.scale.setScalar(1+.06*sin(t*3.18))
    for(let i=0;i<2;i++){
      const p=s.players[i],guide=r.guides[i]
      pair[i](p,guide,r,s,t,reduced,dt)
      pads[i](guide,t,r,s)
      cord[i].visible=s.stage>=3
      if(cord[i].visible)stretch(cord[i],p,position)
      wings[i].visible=s.stage>=7&&!s.finished
      if(wings[i].visible)stretch(wings[i],guide,r.target)
    }
    pulse.forEach((m,i)=>{
      m.visible=s.flash>0&&!reduced
      if(!m.visible)return
      const v=1-s.flash
      m.position.set(position.x+cos(i*2.4)*v*2.64,position.y+v*(i%6-1),position.z+sin(i*2.4)*v*2.23)
      m.scale.setScalar(.106*Math.sqrt(s.flash))
    })
  }
  function dispose(){
    resize?.disconnect()
    for(const o of disposeList)o.dispose()
    scene.traverse(m=>{if(m.isMesh&&m.name==='Smile')m.geometry.dispose()})
    scene.clear()
  }
  return {scene,camera,render,dispose}
}
