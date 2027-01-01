// Three meetings at the end of a boss's last pier. The same controls
// operate either edge of a scale, two cases of voices and a pair of locks.
import * as T from './three.js'
import {crab,foe} from './cast.js'
import {harbour,seasons} from './harbour.js'
import {sea} from './glaze.js'

const {abs,sin,cos,atan2,PI,min,max,hypot,exp}=Math
const tau=PI*2, ivory=0xffeaca,ink=0x103455,brass=0xffb237,copper=0xad4925
const paint=[0xe32b17,0x10489b],mint=0x49f5bf,sides=[-1,1]
const clamp=(x,l,h)=>min(h,max(x,l))
const wheels=[[2,6],[5,1],[7,4]]
// With one side parked, even at full lift the marble at x=0
// reaches 1.203. Keep the opening ring beyond that single-seat arc.
const catches=[[0,1.54],[-1.58,.63],[1.63,1.24],[-.35,.58]]
const faces=[[4,1,5,0,2,3],[3,2,0,5,4,1]]
const styles=[0xffab35,0x37e3b7,0xff9273,0xfff5cf,0xf599d3,0x85d7ff]
const counters=['Кольцо','Треугольник','Сердце','Звезда','Ракушка','Капля']
const specs=[
  ['Таможенные весы','Стопор','Вверх и вниз поднимают ваш край весов. Выведите жемчужину в зелёное кольцо и ненадолго удержите её там. Чтобы замедлить шар, зажмите стопор.'],
  ['Хор в ракушках','Открыть','Стрелками выберите ракушку на своей половине и откройте её. Найдите по одному одинаковому знаку с каждой стороны. Ошибки безопасны. «Эхо» ненадолго покажет все знаки.'],
  ['На третий удар','Стук','Стрелками влево и вправо подведите свой указатель к золотому штырю. Когда оба совпадут, дождитесь двух ударов и вместе нажмите «Стук». После первого замка шестерни сцепятся.']
]
export function duet(index,fx,done,checkpoint){
  const mode=[35,59,94].indexOf(index)
  if(mode<0)throw new RangeError('No boss at pier '+index)
  const chapter=Math.floor(index/12),pal=seasons[chapter]
  const [title,act,hint]=specs[mode]
  const scene=new T.Scene(),camera=new T.OrthographicCamera()
  const ocean=sea(pal),shore=harbour(6,4,chapter,index,true)
  // The orthographic lens would project a full sea plane over the sky.
  ocean.scale.set(1.8,.177,1);scene.add(ocean,shore)
  scene.fog=new T.Fog([0xe5a074,0x18517d,0xe59585][mode],15.9,27.2)
  const key=new T.DirectionalLight(mode===1?0xeaffff:0xffecd3,2.34)
  const rim=new T.DirectionalLight([0xffb449,0x3eeeff,0xff8e62][mode],3.2)
  key.position.set(-4.2,7,4.6);rim.position.set(1,6,-5)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.15,far:20})
  key.shadow.normalBias=.011
  scene.add(key,rim,new T.HemisphereLight(mode===1?0x96dff9:0xfff3e9,mode===1?0x7659a4:0xe9ae95,1.37))
  const geos=new Map(),mats=new Map(),textures=[]
  function geo(type,...args){
    const k=type.name+':'+args.join(',')
    if(!geos.has(k))geos.set(k,new type(...args))
    return geos.get(k)
  }
  function coat(color){
    if(color?.isMaterial)return color
    if(!mats.has(color))mats.set(color,new T.MeshPhongMaterial({color,shininess:39,specular:0x5a462a,emissive:color===mint?0x12684c:0}))
    return mats.get(color)
  }
  function add(parent,obj,x,y,z){
    obj.position.set(x,y,z);parent.add(obj)
    return obj
  }
  const group=(p,x=0,y=0,z=0)=>add(p,new T.Group(),x,y,z)
  function solid(parent,shape,tint,x,y,z,w=1,h=w,d=w){
    const m=add(parent,new T.Mesh(shape,coat(tint)),x,y,z)
    m.castShadow=m.receiveShadow=true
    m.scale.set(w,h,d);return m
  }
  const box=(p,c,x,y,z,w,h,d)=>solid(p,geo(T.RoundedBoxGeometry,w,h,d,1,min(h,w,d)*.16),c,x,y,z)
  const ball=(p,c,x,y,z,s)=>solid(p,geo(T.SphereGeometry,1,16,10),c,x,y,z,s)
  const ring=(p,c,x,y,z,r,t=.035)=>solid(p,geo(T.TorusGeometry,r,t,7,40),c,x,y,z)
  const disc=(p,c,x,y,z,r,h)=>solid(p,geo(T.CylinderGeometry,1,1,1,30),c,x,y,z,r,h,r)
  const portal=(...args)=>{const b=disc(...args);b.rotation.x=PI/2;return b}
  // The customs pier is varnished walnut, the submerged music box has a
  // nacre lining, and the final sorting office is built of red lacquer.
  // Paint at instrument scale and keep every dial's marks in its own UVs.
  function enamel(id,w,h,draw,basic=false){
    if(mats.has(id))return mats.get(id)
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const c=canvas.getContext('2d')
    draw(c,w,h)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const mat=basic?new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}):
      new T.MeshPhongMaterial({map,shininess:31,specular:0x43382e})
    textures.push(map);mats.set(id,mat)
    return mat
  }
  function fade(c,h,colors){
    const g=c.createLinearGradient(0,0,0,h)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function ringInk(c,x,y,r,stroke,w=2){
    c.strokeStyle=stroke;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,tau);c.stroke()
  }
  function beam(c,x,y,r,colors){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  function rose(c,r,n){
    for(let i=0;i<n;i++){
      const h=r*(i%2?.62:1)
      for(const s of sides){
        c.fillStyle=s>0?'#efcd80':'#af713c'
        c.beginPath();c.moveTo(0,-h);c.lineTo(s*r*.112,-r*.115)
        c.lineTo(0,0);c.fill()
      }
      c.rotate(tau/n)
    }
  }
  const sky=enamel('dusk',1200,720,(c,w,h)=>{
    c.fillStyle=fade(c,h,[
      ['#4e4464','#dc7258','#ffcd82','#fce9ac','#bd5961'],
      ['#06223d','#186887','#134568','#11254b','#32265a'],
      ['#372858','#b75d77','#ff9769','#ffd487','#f08055']
    ][mode])
    c.fillRect(0,0,w,h)
    const sun=mode===2?445:742
    if(mode===1){
      c.clearRect(0,0,w,h)
      c.globalCompositeOperation='screen'
      for(let i=0;i<14;i++){
        c.fillStyle=fade(c,455,['#91f6ff22','#3b9eff00'])
        const x=90+i*80
        c.beginPath();c.moveTo(x,0);c.lineTo(x+39+24*sin(i),0)
        c.lineTo(x-245,460);c.lineTo(x-361,460);c.fill()
      }
    }else{
      beam(c,sun,76,290,['#fffcb3','#ffbc56a0','#ff6e3d00'])
      c.fillStyle='#fff2af';c.beginPath();c.arc(sun,76,51,0,tau);c.fill()
      for(let i=0;i<27;i++){
        c.fillStyle=i%2?'#ffa78966':'#ffe99577'
        c.beginPath();c.ellipse(600+431*sin(3.42*i),32+i*8,41+56*(1+sin(i*7)),1+i%5,-.024,0,tau);c.fill()
      }
    }
    for(let j=1;j<=(mode===1?38:175);j++){
      c.fillStyle=j%2?'#ffe9b3a1':'#fffac962'
      c.beginPath();c.arc(w*(.5+.48*cos(j*17.2)),3+(j*47)%213,.42+j%4*.44,0,tau);c.fill()
    }
  },true)
  scene.background=mode===1?new T.Color(0x134568):sky.map
  shore.position.set(0,[-1.17,-.22,-1.62][mode],-1.24)
  shore.traverse(o=>{if(o.material?.color)o.material.color.set([0xce9896,0x93b5cf,0xce8e85][mode])})
  const flat=(parent,mat,x,y,z,w,h)=>{
    const plate=solid(parent,geo(T.PlaneGeometry,w,h),mat,x,y,z)
    plate.castShadow=false
    return plate
  }
  if(mode===1){
    sky.fog=false
    const rays=flat(scene,sky,0,1.32,-3.1,13,7)
    rays.receiveShadow=false
  }
  const floor=enamel('floor',1024,544,(c,w,h)=>{
    c.fillStyle=fade(c,h,[
      ['#662e24','#c47f45','#9b522b'],
      ['#123d61','#2aa797','#164466'],
      ['#452537','#cb6e48','#a14d41']
    ][mode])
    c.fillRect(0,0,w,h)
    if(mode===1){
      for(let y=-32;y<620;y+=32)for(let j=-1;j<=16;j++){
        const x=68*j+(y%64?34:0)
        for(const r of [32,26,21]){
          c.strokeStyle=r===32?'#0c435a':'#99e8bc50';c.lineWidth=r===32?4:2
          c.beginPath();c.arc(x,y,r,PI,2*PI);c.stroke()
        }
      }
    }else{
      for(let j=0;j<12;j++){
        c.fillStyle=j%2?'#290d221c':'#ffc06b14'
        c.fillRect(0,h*j/12,w,h/12)
        c.fillStyle='#4b1827bb';c.fillRect(0,h*j/12,w,2)
        c.fillStyle='#ffc68065';c.fillRect(0,h*j/12+2,w,1.5)
      }
      for(let j=0;j<530;j++){
        const x=(j*131)%1092-90,y=(j*61)%h
        c.strokeStyle=j%2?'#fec66c24':'#41152732';c.lineWidth=.9+j%3
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+33,y+8*sin(j*2.21),x+22+101*(j%7)/6,y)
        c.stroke()
      }
    }
    c.strokeStyle='#eab567'
    for(const a of [11,21,33]){
      c.lineWidth=a===21?6:2;c.strokeRect(a,a,w-a*2,h-a*2)
    }
    c.translate(w*.5,245)
    for(const r of [196,187,164,154,80])ringInk(c,0,0,r,'#f2c18b',r===187?5:2)
    for(let j=0;j<48;j++){
      c.fillStyle='#f5d592';c.fillRect(-2,-184,4,j%4?8:16);c.rotate(tau/48)
    }
    rose(c,151,16)
  })
  const front=enamel('frieze',1024,80,(c,w,h)=>{
    c.fillStyle=fade(c,h,['#c78146','#502736','#192d44','#162939','#b15d35'])
    c.fillRect(0,0,w,h)
    for(const y of [6,13,67,74]){c.fillStyle='#f4bb68';c.fillRect(0,y,w,2)}
    for(let i=0;i<22;i++){
      c.save();c.translate(i*48,40);c.rotate(PI/4)
      c.strokeStyle='#cf8647';c.lineWidth=2;c.strokeRect(-13,-13,26,26)
      c.fillStyle=i%2?'#dc4d30':'#4096a0';c.fillRect(-8,-8,16,16)
      c.restore()
    }
  })
  const soft=enamel('pool',160,160,c=>beam(c,80,80,80,['#0b0b23db','#220d286b','#1f131d00']),true)
  const pool=(x,y,z,w,d)=>{const m=flat(scene,soft,x,y,z,w,d);m.rotation.x=-PI/2;m.receiveShadow=false;return m}
  const deck=group(scene,0,0,0)
  box(deck,ink,0,-.31,-.1,6.58,.49,3.45)
  box(deck,copper,0,-.22,-.1,6.64,.5,3.56)
  box(deck,brass,0,.006,-.09,6.57,.131,3.55)
  flat(deck,floor,0,.074,-.09,6.485,3.476).rotation.x=-PI/2
  flat(deck,front,0,-.22,1.687,6.45,.411)
  for(const d of sides){
    box(deck,brass,d*3.18,-.213,1.682,.171,.482,.079)
    portal(deck,ink,d*3.18,-.198,1.733,.072,.044)
    pool(d*2.46,.079,.79,2,2)
    pool(d*2.46,.19,.79,1.68,1.28)
  }
  const shadow=pool(0,.081,-.64,4.19,2.26)
  for(let k=-5;k<=5;k++)ball(deck,brass,k*.575,-.19,1.706,.049)
  const boss=add(scene,foe(['seal','bell','collector'][mode]),0,.085,-.82)
  boss.scale.setScalar([3.45,3.64,3.67][mode])
  const pair=sides.map((d,i)=>{
    const hero=add(scene,crab(i),d*2.46,.197,.79)
    hero.scale.setScalar(1.16);hero.rotation.y=-d*.85
    disc(deck,paint[i],d*2.46,.125,.79,.738,.122)
    ring(deck,brass,d*2.46,.19,.79,.675).rotation.x=PI/2
    return hero
  })
  const keys=[new Set(),new Set()],hands=[0,0]
  let pulse=0,stopped=false,aspect=0
  function sound(c,i=0){fx(c,i,['seal','bell','collector'][mode])}
  const data={version:1,index,time:0,stage:0,finished:false,closing:0}
  const state=mode===0?{ends:[.38,.38],x:0,v:0,held:0}:mode===1?
    {slot:[0,0],flipped:[-1,-1],pairs:0,review:0,echo:0}:
    {gears:[0,0],ready:0,strikes:[0,0]}
  Object.assign(data,state)
  function award(total){
    data.stage++;pulse=1
    if(data.stage>=total){
      data.finished=true;sound('win')
    }else sound('gate')
  }
  const confetti=Array.from({length:23},(_,i)=>ball(scene,[mint,brass,ivory][i%3],0,0,0,.04))
  function scale(){
    const tap=[0,0],teeth=[0,0],clickAfter=[0,0],brakeAfter=[0,0]
    const rail=group(scene,0,0,1.43)
    box(rail,ink,0,0,0,5.56,.16,.39)
    box(rail,brass,0,.073,.204,5.56,.04,.045)
    flat(rail,enamel('ruler',1024,40,(c,w,h)=>{
      c.fillStyle=fade(c,h,['#2b6981','#113650','#130f30'])
      c.fillRect(0,0,w,h)
      for(let i=0;i<81;i++){
        c.fillStyle=i%5?'#ffce80':'#fff5ca'
        c.fillRect(i*12.8-1,0,3,i%5?13:26)
      }
    }),0,-.01,.197,5.19,.13)
    for(const d of sides){
      box(rail,d<0?paint[0]:paint[1],d*2.66,.093,0,.143,.38,.45)
      portal(rail,ivory,2.64*d,.04,.253,.07,.048)
    }
    const lift=sides.map((d,i)=>{
      const g=group(scene,d*2.64,0,1.46)
      box(g,paint[i],0,-.57,0,.146,1.18,.204)
      box(g,brass,0,-.65,0,.18,.11,.26)
      return g
    })
    const marble=group(scene)
    const pearl=enamel('pearl',192,96,(c,w,h)=>{
      c.fillStyle=fade(c,h,['#fbefbc','#ffffef','#e1f8fb','#cba5cc','#835e8a'])
      c.fillRect(0,0,w,h)
    })
    pearl.shininess=68
    ball(marble,pearl,0,0,0,.233)
    ring(marble,copper,0,0,0,.202,.031).rotation.y=.814
    ball(marble,0xffffff,.075,.107,.177,.041)
    const collar=group(scene)
    const rim=ring(collar,mint,0,0,.335,.34,.039)
    ring(collar,ink,0,0,.328,.385,.034)
    const pips=sides.map(d=>ball(collar,mint,d*.458,0,.328,.056))
    const halo=ring(collar,brass,0,0,.34,.411,.026)
    function height(){return .303+(data.ends[0]+data.ends[1])*.5+(data.ends[1]-data.ends[0])*data.x/5.3}
    return {
      get goal(){return 'Вверх и вниз · шар в кольцо · '+data.stage+'/4'},
      snapshot(){return {ends:[...data.ends],marble:{x:data.x,y:height(),v:data.v},target:catches[data.stage],held:data.held}},
      command(i,c){
        if(c==='act'){
          if(data.time>=brakeAfter[i]){
            brakeAfter[i]=data.time+.34
            if(abs(data.v)>.22)fx('brake',i,'brass',min(1,abs(data.v)*.49))
            else sound('drop',i)
          }
        }else if(c!=='alt')tap[i]=c==='up'||c==='right'?1:-1
      },
      step(dt){
        for(let i=0;i<2;i++){
          const k=keys[i],v=Number(k.has('up')||k.has('right'))-Number(k.has('down')||k.has('left'))
          const old=data.ends[i]
          data.ends[i]=clamp(old+(v*dt||tap[i]*.066)*1.12,.18,1.42)
          // Only the part of the lift that moved can make a ratchet click.
          const change=abs(data.ends[i]-old)
          teeth[i]+=change
          if(change&&teeth[i]>=.31&&data.time>=clickAfter[i]){
            teeth[i]=0;clickAfter[i]=data.time+.23
            fx('ratchet',i,'brass',.42)
          }
          tap[i]=0
        }
        const braking=keys.some(k=>k.has('act'))
        data.v=(data.v+dt*6.5*(data.ends[0]-data.ends[1]))*exp(-dt*(braking?15.8:1.56))
        data.x+=data.v*dt
        if(abs(data.x)>2.37){
          data.x=Math.sign(data.x)*2.37;data.v*=-.38
          if(abs(data.v)>.4)fx('bump',data.x<0?0:1,'wood',min(1,abs(data.v)*.77))
        }
        const [tx,ty]=catches[data.stage]
        const near=hypot(tx-data.x,ty-height())<.277
        data.held=near?data.held+dt:max(0,data.held-2*dt)
        if(data.held>.403){data.held=0;data.v=0;award(4)}
      },
      draw(){
        rail.rotation.z=atan2(data.ends[1]-data.ends[0],5.3)
        rail.position.y=(data.ends[0]+data.ends[1])*.5
        marble.position.set(data.x,height(),1.45)
        marble.rotation.z=-data.x/.233
        lift.forEach((m,i)=>m.position.y=data.ends[i])
        const [x,y]=catches[min(3,data.stage)]
        collar.position.set(x,y,1.45)
        rim.material=coat(data.held?0xffffe0:mint)
        halo.scale.setScalar(1+.53*(1-clamp(data.held/.4,0,1)))
        halo.visible=!!data.held
        for(const p of pips)p.visible=!data.held
        collar.visible=!data.finished
      }
    }
  }
  function choir(){
    const chimeAfter=[0,0]
    // Each porcelain lid has an embossed symbol so color is never the only clue.
    function face(k){
      const c=document.createElement('canvas');c.width=c.height=160
      const ctx=c.getContext('2d')
      ctx.fillStyle='#'+styles[k].toString(16).padStart(6,'0');ctx.fillRect(0,0,160,160)
      ctx.translate(80,80)
      ctx.fillStyle=ctx.strokeStyle='#142d4a';ctx.lineWidth=14
      ctx.beginPath()
      if(k===0){ctx.arc(0,0,39,0,tau);ctx.stroke()}
      if(k===1){ctx.moveTo(0,-52);ctx.lineTo(45,34);ctx.lineTo(-45,34);ctx.fill()}
      if(k===2){
        ctx.moveTo(0,48);ctx.bezierCurveTo(-106,-25,-20,-73,0,-31)
        ctx.bezierCurveTo(20,-73,106,-25,0,48);ctx.fill()
      }
      if(k===3){for(let m=0;m<10;m++){const r=m%2?23:53;ctx.lineTo(r*sin(m*PI/5),-r*cos(m*PI/5))}ctx.fill()}
      if(k===4){
        for(let m=-2;m<3;m++){ctx.beginPath();ctx.ellipse(0,-5,8,41,m*.365,0,tau);ctx.fill()}
        ctx.fillRect(-22,24,44,12)
      }
      if(k===5){ctx.moveTo(0,-55);ctx.bezierCurveTo(-116,80,116,80,0,-55);ctx.fill()}
      const t=new T.CanvasTexture(c)
      textures.push(t);t.colorSpace=T.SRGBColorSpace
      const mat=new T.MeshBasicMaterial({map:t})
      mats.set('sign'+k,mat)
      return mat
    }
    const art=styles.map((_,i)=>face(i))
    const shell=enamel('nacre',192,192,(c,w,h)=>{
      c.fillStyle=fade(c,h,['#6cacc9','#155986','#183466','#0b214b'])
      c.fillRect(0,0,w,h)
      c.translate(96,142)
      for(let j=-4;j<=4;j++){
        c.save();c.rotate(j*.337)
        c.fillStyle=j%2?'#91ede2':'#ffebb0'
        c.beginPath();c.ellipse(0,-54+1.96*j*j,10,51-1.68*j*j,0,0,tau);c.fill()
        c.restore()
      }
      c.fillStyle='#ffc679';c.fillRect(-26,-9,52,14)
    })
    const lacquer=(color,i)=>enamel('lacquer'+i,624,424,(c,w,h)=>{
      c.fillStyle=fade(c,h,color)
      c.fillRect(0,0,w,h)
      c.lineWidth=6;c.strokeStyle='#ffd68f'
      c.strokeRect(13,14,w-26,h-28)
      for(let j=0;j<6;j++){
        const x=w*.5+(j%3-1)*202,y=h*.5+(j<3?-104:104)
        beam(c,x,y,100,['#061028','#152535aa','#12233500'])
        ringInk(c,x,y,92,'#ffdfa787',3)
      }
    })
    const rows=sides.map((d,i)=>{
      const g=group(scene,d*2.15,1.84,-.01)
      box(g,ink,0,0,0,2.19,1.58,.16)
      box(g,paint[i],0,0,.052,2.1,1.49,.118)
      flat(g,lacquer(i?['#336fa2','#184380','#222657']:['#db5c33','#ad2620','#702030'],i),0,0,.115,2.098,1.49)
      for(const side of sides){
        box(g,brass,side*1.048,0,.066,.055,1.5,.128)
        ball(g,ivory,side*1.047,.737,.14,.064)
        ball(g,ivory,side*1.047,-.737,.14,.064)
      }
      for(const y of [-.737,.737])box(g,brass,0,y,.114,2.12,.065,.028)
      return faces[i].map((k,n)=>{
        const r=group(g,(n%3-1)*.68,n<3?.355:-.355,.185)
        const trim=ring(r,ivory,0,0,.073,.289,.024)
        const knob=group(r)
        portal(knob,copper,0,0,0,.25,.102)
        const stamp=solid(knob,geo(T.CircleGeometry,.246,28),art[k],0,0,.054)
        stamp.castShadow=false
        const lid=portal(knob,ink,0,0,-.06,.246,.038)
        lid.castShadow=false
        const seal=solid(knob,geo(T.CircleGeometry,.239,28),shell,0,0,-.094)
        seal.rotation.y=PI;seal.castShadow=false
        ring(knob,brass,0,0,-.103,.221,.013)
        ball(knob,ivory,0,0,-.108,.069)
        knob.rotation.y=PI
        return {knob,trim}
      })
    })
    const solved=(i,n)=>data.pairs>>faces[i][n]&1
    const fresh=(i)=>faces[i].findIndex((_,n)=>!solved(i,n))
    function turn(i,c){
      if(data.review>0)return
      if(c==='alt'){data.echo=1.38;sound('mirror',i);return}
      let n=data.slot[i]
      if(c==='act'){
        if(solved(i,n))return
        data.flipped[i]=data.flipped[i]===n?-1:n
        if(data.flipped[i]<0)sound('move',i)
        else if(data.time>=chimeAfter[i]){
          chimeAfter[i]=data.time+.14
          fx('chime',i)
        }
        const [a,b]=data.flipped
        if(a>=0&&b>=0){
          if(faces[0][a]===faces[1][b]){
            data.pairs|=1<<faces[0][a];data.flipped=[-1,-1]
            award(6)
            if(!data.finished)data.slot=[fresh(0),fresh(1)]
          }else{data.review=.95;sound('no',i)}
        }
      }else{
        if(c==='up'||c==='down')n=(n+3)%6
        if(c==='left'||c==='right')n=3*Math.floor(n/3)+(n+3+(c==='left'?-1:1))%3
        data.slot[i]=n;sound('move',i)
      }
    }
    return {
      get goal(){
        if(data.review)return 'Разные голоса · запомните их места'
        if(data.flipped[0]>=0)return 'Тюк, найди пару · '+counters[faces[0][data.flipped[0]]]
        if(data.flipped[1]>=0)return 'Луша, найди пару · '+counters[faces[1][data.flipped[1]]]
        return 'Откройте одинаковые знаки · '+data.stage+'/6'
      },
      snapshot(){return {slot:[...data.slot],flipped:[...data.flipped],review:data.review,
        cases:faces.map((row,i)=>row.map((k,n)=>data.echo||solved(i,n)||data.flipped[i]===n?k:null))}},
      command:turn,
      step(dt){
        data.echo=max(0,data.echo-dt)
        if(data.review>0){data.review=max(0,data.review-dt);if(!data.review)data.flipped=[-1,-1]}
      },
      draw(t,quiet,dt){
        rows.forEach((row,i)=>row.forEach(({knob,trim},n)=>{
          const ok=solved(i,n),lit=data.flipped[i]===n,here=data.slot[i]===n
          trim.material=coat(here?0xfff3b2:ok?mint:lit?brass:ink)
          trim.scale.setScalar(here?1.125:1)
          trim.scale.z=here?2.7:1
          trim.parent.position.z=here?.352:.185
          knob.rotation.y+=((ok||lit||data.echo?0:PI)-knob.rotation.y)*(quiet?1:1-exp(-dt*22))
        }))
      }
    }
  }
  function finalLock(){
    const compass=enamel('compass',384,384,(c,w,h)=>{
      c.fillStyle=fade(c,h,['#163758','#133e54','#0b2135','#071729'])
      c.fillRect(0,0,w,h)
      c.translate(192,192)
      for(const r of [61,97,110,120,161,173]){
        ringInk(c,0,0,r,'#ce9554',r===110?4:2)
      }
      for(let i=0;i<64;i++){
        c.fillStyle=i%4?'#8baeba':'#fee9ac'
        c.fillRect(-1,-167,3,i%4?9:17);c.rotate(tau/64)
      }
      c.rotate(PI/8);rose(c,96,16)
    })
    const locks=sides.map((d,i)=>{
      const g=group(scene,d*2.235,2.29,1.214)
      const target=group(g),arm=group(g)
      portal(g,ink,0,0,0,.887,.243)
      solid(g,geo(T.CircleGeometry,.816,48),compass,0,0,.123).castShadow=false
      ring(g,copper,0,0,.125,.86,.076)
      ring(g,brass,0,0,.195,.864,.028)
      for(let k=0;k<8;k++){
        const a=k*PI/4
        portal(g,ivory,.672*sin(a),.672*cos(a),.126,.065,.05)
        box(g,ink,.908*sin(a),.908*cos(a),0,.216,.199,.179).rotation.z=-a
      }
      ring(target,brass,0,.658,.247,.178,.052)
      box(arm,ivory,0,.281,.198,.197,.56,.119)
      box(arm,i?0x258bf7:0xf13c21,0,.281,.215,.134,.56,.147)
      ball(arm,ivory,0,.642,.304,.112)
      portal(g,brass,0,0,.245,.194,.176)
      const hub=portal(g,paint[i],0,0,.344,.135,.079)
      for(let j=0;j<5;j++){
        const link=ring(scene,j%2?copper:brass,d*(.207+j*.263),.514+.043*j,.942,.153,.042)
        link.scale.y=.589;link.rotation.x=j%2?.93:.07
      }
      return {arm,target,hub}
    })
    const lamps=[-1,0,1].map(i=>{
      const g=group(scene,i*.35,.535,1.108)
      portal(g,ink,0,0,0,.166,.192)
      ring(g,brass,0,0,.099,.139,.017)
      return ball(g,ivory,0,0,.133,.099)
    })
    const letter=group(scene)
    box(letter,ivory,0,0,0,.63,.404,.046)
    for(const i of sides)box(letter,copper,i*.132,.09,.028,.31,.016,.013).rotation.z=i*.54
    portal(letter,paint[0],0,0,.045,.066,.04)
    const aligned=i=>data.gears[i]===wheels[min(data.stage,2)][i]
    function reset(){data.ready=0;data.strikes=[0,0]}
    function rotate(i,c){
      if(c==='act'){
        // Early knocks restart just the count. Keep the solved gears.
        if(data.ready<1.1){reset();sound('no',i);return}
        if(!data.strikes[i]){data.strikes[i]=1;sound('drop',i)}
        if(data.strikes.every(Boolean)){award(3);reset()}
        return
      }
      if(c==='alt')return
      const sign=c==='right'||c==='up'?1:-1
      reset()
      data.gears[i]=(data.gears[i]+8+sign)%8
      if(data.stage===i+1)data.gears[1-i]=(data.gears[1-i]+8-sign)%8
      sound('mirror',i)
    }
    return {
      get goal(){
        if(data.ready>=1.1)return data.strikes[0]?'Тюк, твой стук!':data.strikes[1]?'Луша, твой стук!':'Сейчас! Стучите вместе'
        if(data.ready>0)return data.ready>.55?'Два…':'Раз…'
        return ['Подведите стрелки к золотым кольцам','Луша крутит оба замка, Тюк свой','Тюк крутит оба замка, Луша свой'][data.stage]
      },
      snapshot(){return {gears:[...data.gears],target:wheels[data.stage],ready:data.ready,strikes:[...data.strikes]}},
      command:rotate,
      step(dt){
        if(aligned(0)&&aligned(1)){
          const old=data.ready
          data.ready+=dt
          if(!old||old<.55&&data.ready>=.55)sound('drop',old?1:0)
          if(old<1.1&&data.ready>=1.1)sound('pearl')
          if(data.ready>2.55)reset()
        }
      },
      draw(t,quiet,dt){
        locks.forEach(({arm,target,hub},i)=>{
          target.rotation.z=-wheels[min(data.stage,2)][i]*PI/4
          const a=-data.gears[i]*PI/4-arm.rotation.z
          arm.rotation.z+=atan2(sin(a),cos(a))*(quiet?1:1-exp(-dt*19))
          hub.material=coat(aligned(i)?mint:paint[i])
        })
        lamps.forEach((m,i)=>m.material=coat(data.finished||data.ready>i*.55?mint:ink))
        letter.position.set(0,data.finished?.47+data.closing*1.1:.242+data.stage*.025,1.59-data.closing*1.89)
      }
    }
  }
  const game=[scale,choir,finalLock][mode]()
  function valid(s){
    if(!s||s.index!==index||s.version!==1||!Number.isFinite(s.time)||s.time<0||
      !Number.isInteger(s.stage)||s.stage<0||s.stage>[4,6,3][mode]||
      s.finished!==(s.stage===[4,6,3][mode])||!Number.isFinite(s.closing)||s.closing<0||s.closing>.72)return false
    const pair=(a,l,h,ints=true)=>Array.isArray(a)&&a.length===2&&a.every(v=>Number.isFinite(v)&&v>=l&&v<=h&&(!ints||Number.isInteger(v)))
    if(!mode)return pair(s.ends,.18,1.42,false)&&abs(s.x)<=2.37&&abs(s.v)<10&&s.held>=0&&s.held<.42&&[s.x,s.v,s.held].every(Number.isFinite)
    if(mode===1)return pair(s.slot,0,5)&&pair(s.flipped,-1,5)&&Number.isInteger(s.pairs)&&s.pairs>=0&&s.pairs<64&&
      [...s.pairs.toString(2)].filter(c=>c==='1').length===s.stage&&pair([s.review,s.echo],0,1.4,false)
    return pair(s.gears,0,7)&&pair(s.strikes,0,1)&&Number.isFinite(s.ready)&&s.ready>=0&&s.ready<=2.55
  }
  if(valid(checkpoint))for(const k of Object.keys(data))data[k]=Array.isArray(checkpoint[k])?[...checkpoint[k]]:checkpoint[k]
  function press(i,c,down){
    if((i!==0&&i!==1)||stopped||data.finished||!['up','down','left','right','act','alt'].includes(c))return
    if(!down){keys[i].delete(c);return}
    if(keys[i].has(c))return
    keys[i].add(c);hands[i]=1
    game.command(i,c)
  }
  function tick(dt,ratio,reduced){
    if(stopped)return
    dt=clamp(dt,0,.12)
    for(let rem=dt;rem>0;rem-=1/120){
      const delta=min(rem,1/120)
      data.time+=delta
      if(data.finished)data.closing+=delta
      else game.step(delta)
      pulse=max(0,pulse-delta*1.78)
      for(let i=0;i<2;i++)hands[i]=max(0,hands[i]-delta*2.38)
    }
    if(aspect!==ratio||!aspect){
      aspect=ratio||1.7
      const h=max(2.54,3.7/aspect,aspect>1?4.82/aspect:0)
      const shift=aspect<1?-h*.209:.258
      Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h+shift,bottom:-h+shift,near:-90,far:120})
      camera.position.set(0,4.43,14.8);camera.lookAt(0,1.36,0);camera.updateProjectionMatrix()
    }
    const t=reduced?0:data.time
    ocean.material.uniforms.time.value=t
    const heave=mode===1?.061*sin(t*2.4):.014*sin(t*2.15)
    boss.position.y=.085+heave
    boss.rotation.z=.01*sin(t*1.6)
    shadow.scale.setScalar(1-heave)
    rim.intensity=3.2+.24*sin(t*1.91)+(reduced?0:pulse*.84)
    game.draw(t,reduced,dt)
    boss.userData.pose({time:t,action:pulse,mood:data.finished||pulse||mode===1&&data.stage>=3?'happy':mode?'sad':'angry'})
    for(let i=0;i<2;i++){
      const a=pair[i]
      a.position.y=.197+(data.finished&&!reduced?.13*abs(sin(t*9)):0)
      a.userData.pose({time:t,speed:0,action:max(hands[i],pulse),house:mode===0?i:-1,mood:data.finished||pulse?'happy':'calm'})
    }
    confetti.forEach((bead,i)=>{
      bead.visible=pulse>0&&!reduced
      if(bead.visible){
        const p=1-pulse
        bead.position.set(cos(i*2.4)*p*2.26,.64+p*(i%5+3.4)-4*p*p,1.25+sin(i*2.4)*p)
      }
    })
    if(data.closing>.65){stopped=true;done()}
  }
  function dispose(){
    stopped=true
    for(const g of geos.values())g.dispose()
    for(const m of mats.values())m.dispose()
    for(const t of textures)t.dispose()
    for(const o of [ocean,shore])o.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    scene.traverse(m=>{if(m.isMesh&&m.name==='Smile')m.geometry.dispose()})
    scene.clear();key.shadow.dispose()
  }
  const goal=()=>data.finished?'Теперь вместе!':game.goal
  function snapshot(){return {index,time:data.time,stage:data.stage,goal:goal(),finished:data.finished,...game.snapshot()}}
  function save(){return JSON.parse(JSON.stringify(data))}
  tick(0,1.7,false)
  return {scene,camera,press,tick,dispose,snapshot,save,title,act,
    get cue(){
      if(data.finished)return null
      if(!mode)return ['height',data.stage+'/4','height']
      if(mode===2&&data.ready>=1.1)return [data.strikes[0]?'ok':'act',data.stage+'/3',data.strikes[1]?'ok':'act']
    },
    alt:mode===1?'Эхо':'',hint,get goal(){return goal()}}
}
