// Eight tide passages. The red and blue boats use the same controls as on
// land. Physics runs independently from rendering, retaining short taps.
import * as T from './three.js'
import {crab,foe} from './cast.js'
import {harbour,seasons} from './harbour.js'
import {coveDetails} from './regalia.js'
import {sea,swell} from './glaze.js'
import {balance,ripples} from './ripples.js'

const {PI,sin,cos,atan2,hypot,abs,max,min,exp}=Math
const tau=PI*2, ink=0x142f4b, ivory=0xfff2cd, gold=0xffb116, copper=0xa0441a,
  mint=0x3eeeb8, colors=[0xe43520,0x095ec0], names=['Луша','Тюк']
const clamp=(x,a,b)=>max(a,min(b,x))
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const angleDiff=(x,y)=>atan2(sin(x-y),cos(x-y))
const point=(x,z)=>({x,z})
const place=(obj,p,y=0)=>obj.position.set(p.x,y,p.z)
const hull=[[-.12,.02],[-.06,.32],[.035,.46],[.134,.49],[.173,.55],[.19,.55],[.19,.50],[.12,.45],[.1,0]]

export function crossing(chapter,effect,done,checkpoint=null){
  let restoring=false
  const fx=(...args)=>{if(!restoring)effect(...args)}
  const scene=new T.Scene(), camera=new T.OrthographicCamera()
  const season=seasons[chapter],water=sea(season,true)
  const foam=ripples(scene,'boat',water.position.y),riders=[balance(),balance()]
  const town=harbour(9,6,chapter,chapter*12+5)
  const key=new T.DirectionalLight(season[4],2.31)
  key.position.set(-5,8,4)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.3,far:27})
  key.shadow.normalBias=.012
  key.shadow.bias=-.00025
  const rim=new T.DirectionalLight(0xffe6bd,1.48)
  rim.position.set(4,4,-5)
  scene.background=new T.Color(season[5])
  scene.fog=new T.Fog(season[5],16,30)
  scene.add(town,water,key,rim,new T.HemisphereLight(0xfff4e0,0xf4bc9c,1.95))
  let t=0, motion=0, finished=false, closing=0, stopped=false, reduced=false
  const geos=new Map(),mats=new Map()
  const group=(parent=scene)=>{
    const g=new T.Group()
    parent.add(g)
    return g
  }
  function model(g,id,make,color,x,y,z,w=1,h=w,d=w){
    if(!geos.has(id))geos.set(id,make())
    if(!mats.has(color))mats.set(color,new T.MeshPhongMaterial({color,shininess:42}))
    const m=new T.Mesh(geos.get(id),mats.get(color))
    g.add(m)
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    m.castShadow=m.receiveShadow=true
    return m
  }
  const pot=(g,id,contour,...v)=>model(g,id,()=>new T.LatheGeometry(contour.map(([y,r])=>new T.Vector2(r,y)),24),...v)
  const bead=(g,...v)=>model(g,'drop',()=>new T.SphereGeometry(1,14,9),...v)
  const block=(g,...v)=>model(g,'bread',()=>new T.RoundedBoxGeometry(1,1,1,1,.1),...v)
  const pin=(g,...v)=>model(g,'pin',()=>new T.CylinderGeometry(1,1,1,12),...v)
  const ring=(g,color,x,y,z,r,b=.044)=>{
    const m=model(g,'hoop'+b/r,()=>new T.TorusGeometry(1,b/r,6,40),color,x,y,z,r)
    m.rotation.x=PI/2
    return m
  }
  const line=(color,r=.034)=>{
    const rope=pin(scene,color,0,0,0,r,1,r)
    rope.rotation.x=PI/2
    return (a,b,y)=>{
      rope.scale.y=max(.001,distance(a,b))
      rope.rotation.z=-atan2(b.x-a.x,b.z-a.z)
      rope.position.set((a.x+b.x)/2,y,(a.z+b.z)/2)
    }
  }
  function mark(color,who=-1){
    const g=group()
    ring(g,ink,0,-.067,0,.605,.092)
    const loop=ring(g,color,0,-.002,0,.605,.071)
    const ticks=group(g)
    for(let i=0;i<6;i++){
      const a=i*tau/6
      bead(ticks,ivory,.6*cos(a),.017,.6*sin(a),.072)
    }
    if(who!==-1){
      // A fork on Lusha's buoy, a crossbar and stem on Tyuk's.
      for(const k of [-1,1]){
        const m=block(g,ivory,who?0:k*.11,.006,who&&k===1?-.18:0,.08,.046,.44)
        m.rotation.y=who?(k===1?PI/2:0):k*.49
      }
    }
    return {obj:g,on(yes){loop.material=mats.get(yes?mint:color);ticks.rotation.y=motion*(yes?2.2:.35)}}
  }
  const streak=Array.from({length:32},(_,i)=>{
    const beadlet=bead(scene,i%2?ivory:gold,0,0,0,.04)
    beadlet.visible=false
    return {beadlet,born:-10}
  })
  let free=0
  function pop(p,kind='pearl',i=0,n=11){
    fx(kind,i)
    for(let k=0;k<n;k++){
      const b=streak[free++%streak.length]
      b.born=t;b.x=p.x;b.z=p.z;b.angle=k*2.39;b.speed=1.42+k%6*.39
    }
  }
  function win(p){
    if(finished)return
    finished=true
    pop(p,'win',0,28)
  }
  const keys=[{},{}], fired=[{},{}],edge=[{},{}]
  function press(i,cmd,down){
    if(stopped||finished||!keys[i])return
    if(down&&!keys[i][cmd]){fired[i][cmd]=true;edge[i][cmd]=.084}
    keys[i][cmd]=!!down
  }
  const held=(i,c)=>keys[i][c]||edge[i][c]>0
  const players=[0,1].map(i=>{
    const raft=group(),actor=crab(i)
    raft.name=names[i]
    const body=pot(raft,'hull',hull,ivory,0,-.17,0)
    body.scale.z=1.03
    ring(raft,colors[i],0,-.021,0,.516,.054)
    ring(raft,copper,0,-.073,0,.468,.026)
    for(let j=0;j<12;j++)bead(raft,j%2?ivory:gold,.52*sin(j*PI/6),.012,.52*cos(j*PI/6),.037,.024,.037)
    actor.position.y=-.071
    actor.rotation.y=i?-.82:.82
    raft.add(actor)
    const wake=ring(scene,ivory,0,-.245,0,.59,.024)
    return {i,actor,raft,wake,x:i?2:-2,z:1,vx:0,vz:0,action:0,hit:0,angle:actor.rotation.y,house:i}
  })
  // Permanent origin marks for the navigation limits. Boundaries reflect
  // force rather than wedging either body outside the cove.
  const limits={x:4.05,z:2.63}
  for(const d of [-1,1]){
    for(let j=-2;j<=2;j++){
      const g=group()
      g.position.set(d*4.58,-.08,j*1.43)
      pot(g,'marker',[[-.22,.17],[-.05,.16],[.08,.1],[.17,.075],[.18,0]],j%2?ivory:copper,0,0,0)
      ring(g,gold,0,.028,0,.136,.025)
    }
  }
  // Acoustic phase is local to this crossing. It never enters a
  // checkpoint or changes a steering decision during replay.
  const oars=[.98,.46],oarRest=[0,0]
  function move(p,dt,drag=9,force=3.03){
    const startX=p.x,startZ=p.z
    const i=p.i,x=Number(held(i,'right'))-Number(held(i,'left')),z=Number(held(i,'down'))-Number(held(i,'up'))
    const v=force/max(1,hypot(x,z)),gain=1-exp(-drag*dt)
    p.vx+=(x*v-p.vx)*gain;p.vz+=(z*v-p.vz)*gain
    if(held(i,'alt')){
      p.vx*=exp(-dt*36);p.vz*=exp(-dt*36)
    }
    if(fired[i].act&&game.dash){
      // A stroke follows the live heading. The short tap buffer can still
      // contain the opposite arrow just after a turn.
      const k=keys[i]
      let dx=Number(!!k.right)-Number(!!k.left),dz=Number(!!k.down)-Number(!!k.up)
      if(!dx&&!dz){
        if(x||z){dx=x;dz=z}
        else if(hypot(p.vx,p.vz)>.24){dx=p.vx;dz=p.vz}
        else{dx=sin(p.angle);dz=cos(p.angle)}
      }
      // Set the launch velocity once, even on a reversal. Repeated strokes
      // can maintain it but cannot accumulate unlimited momentum.
      const launch=force*1.88/hypot(dx,dz)
      p.vx=dx*launch;p.vz=dz*launch;p.action=.9
      fx('slide',i)
      oars[i]=0;oarRest[i]=.35
    }
    p.x+=p.vx*dt;p.z+=p.vz*dt
    bound(p)
    const span=hypot(p.x-startX,p.z-startZ)
    oarRest[i]=max(0,oarRest[i]-dt)
    if((x||z)&&span>dt*.45&&!held(i,'alt')){
      oars[i]+=span
      if(oars[i]>1.69&&!oarRest[i]){
        if(chapter===3)fx('foot',i,'ice',min(.76,span/(dt*4.2)))
        else fx('stroke',i,'water',min(1,span/(dt*3.35)))
        oars[i]=0;oarRest[i]=.41
      }
    }
  }
  function bound(p){
    for(const k of ['x','z']){
      const m=limits[k]
      if(abs(p[k])>m){p[k]=clamp(p[k],-m,m);p['v'+k]*=-.23}
    }
  }
  function separate(){
    const [a,b]=players
    const d=distance(a,b)
    if(d>=1.025)return
    const x=d?(a.x-b.x)/d:1,z=d?(a.z-b.z)/d:0
    for(const p of players){
      const u=(p.i?-1:1)*(1.025-d)*.5
      p.x+=x*u;p.z+=z*u;bound(p)
    }
  }
  function steer(dt,drag,force){
    players.forEach(p=>move(p,dt,drag,force))
    separate()
  }
  function guide(g,color){
    for(const s of [-1,1])block(g,color,.105*s,.08,0,.101,.075,.332).rotation.y=-s*.76
  }
  function letter(g){
    block(g,copper,0,0,0,.72,.111,.49)
    block(g,ivory,0,.051,0,.68,.056,.457)
    for(const d of [-1,1])block(g,0xbd8247,.156*d,.091,-.066,.027,.02,.38).rotation.y=-d*1.03
    pin(g,colors[0],0,.105,.035,.083,.043,.083)
    bead(g,gold,0,.131,.035,.034,.018,.034)
  }
  function drum(g,color){
    pot(g,'gong',[[-.29,.32],[-.05,.39],[.01,.46],[.18,.41],[.26,.35],[.26,0]],color,0,0,0)
    ring(g,gold,0,.21,0,.389)
    ring(g,copper,0,.011,0,.451)
    pin(g,ivory,0,.27,0,.306,.04,.306)
    for(let k=0;k<6;k++){
      const a=k*PI/3
      bead(g,color,.146*sin(a),.295,.146*cos(a),.041,.015,.101).rotation.y=a
    }
    bead(g,gold,0,.302,0,.074,.019,.074)
  }
  const base={act:'Рывок',alt:'Тормоз',dash:true}
  const blink=(g,p,base=-.107)=>{place(g,p,base+.043*sin(motion*3.5))}
  const [red,blue]=players

  function dredge(){
    // Only the brass bob in the middle of the shared line can lift a rivet.
    const cord=line(ink,.055),bob=group(),target=mark(gold)
    const braids=[0,1].map(i=>line(i?0x207ddf:0xff5331,.04))
    const route=[[.4,-1.68],[2.43,.36],[-2.21,1.39],[-1.56,-1.32],[1.62,1.51],[.25,-.49]]
    const loop=ring(bob,copper,0,.08,0,.26,.062)
    ring(bob,gold,0,.127,0,.26,.024)
    const bolt=group();bolt.name="rivet"
    pin(bolt,copper,0,0,0,.18,.33,.18)
    pin(bolt,gold,0,.142,0,.248,.14,.248)
    block(bolt,ink,0,.217,0,.302,.022,.065)
    ring(bolt,ink,0,.166,0,.285,.042)
    ring(bolt,ivory,0,.207,0,.224,.018)
    for(let i=0;i<10;i++){
      const a=i*tau/10
      block(bolt,copper,.306*sin(a),.106,.306*cos(a),.114,.119,.115).rotation.y=a
    }
    let turn=0,progress=0,near=false
    return {...base,title:'Зубы улицы',
      get cue(){const a=near?'alt':'aim';return [a,turn+'/6',a]},
      get goal(){return (near?'Удержите кольцо':'Накройте винт серединой троса')+' · '+turn+'/6'},
      hint:'Луша и Тюк гребут каждый в свою сторону. Подведите маленькое кольцо в центре троса к жёлтому винту. Подержите на нём полсекунды. Якорь поможет не сдвигаться с места.',
      alt:'Якорь',
      pack:()=>[turn,progress],
      unpack(row){[turn,progress]=row},
      step(dt){
        steer(dt)
        const [x,z]=route[min(turn,route.length-1)]
        const a=point(x+.19*sin(t*1.6)*min(1,turn/3),z+.215*cos(t)*min(1,turn/3))
        const mid=point((red.x+blue.x)*.5,(red.z+blue.z)*.5)
        near=distance(mid,a)<.48
        progress=clamp(progress+dt*(near?2.15:-2),0,1)
        blink(target.obj,a,-.197);target.on(near)
        place(bolt,a,-.09+progress*.37);bolt.rotation.y=.7+progress*PI
        cord(red,blue,.064);braids[0](red,mid,.112);braids[1](blue,mid,.112);place(bob,mid,.08+progress*.2)
        loop.material=mats.get(near?mint:copper)
        if(progress>=1){
          red.action=blue.action=1
          if(++turn===route.length)win(a)
          else pop(a,'gate')
          progress=0
        }
      }
    }
  }
  function courier(){
    // Outbound mail is alive: its feet paddle against the market current.
    const mail=group(),legs=[],delivery=group(),target=mark(gold)
    mail.name="letter";delivery.name="postbox";letter(mail)
    for(let j=0;j<4;j++)legs.push(bead(mail,copper,(j%2?1:-1)*.341,-.049,(j<2?1:-1)*.157,.126,.044,.05))
    const routes=[[1.67,-1.5,-2.91,-1.97],[-2.58,-1.3,3.15,.54],[1.45,-2,-3.14,.86],[-2.39,1.5,3.1,-1.62]]
    const slot=block(delivery,ink,0,.282,0,.5,.038,.15)
    pot(delivery,'post',[[-.25,.37],[.11,.396],[.164,.44],[.256,.411],[.282,.324],[.282,0]],gold,0,0,0)
    ring(delivery,ivory,0,.112,0,.398,.045)
    let turn=0,phase=0
    return {...base,title:'Беглая почта',
      pack:()=>[turn,phase],
      unpack(row){[turn,phase]=row},
      get goal(){
        const i=turn%2
        return [names[i]+', лови конверт', 'Сблизьтесь для передачи',names[1-i]+', к жёлтому ящику'][phase]+' · '+turn+'/4'
      },
      hint:'Догоните письмо тем, чьё имя появилось сверху. У другого будет свой рейс. Встретьтесь бортами и несите конверт уже второй лодкой к жёлтой щели. Кнопка рывка усиливает гребок.',
      step(dt){
        steer(dt)
        const [x,z,u,v]=routes[turn],i=turn%2
        const p=players[i],q=players[1-i],dock=point(u,v)
        const a=point(x+(.72+turn*.15)*sin(t*(1.31+turn*.08)),z+.48*sin(t*1.8))
        for(const [k,leg] of legs.entries())leg.rotation.y=.72*sin(t*11+PI*k*.5)
        mail.rotation.y=phase?0:sin(t*2.21)*.36
        delivery.visible=phase===2
        if(!phase&&distance(p,a)<.758){
          pop(p,'take',i);p.action=1;phase=1
        }else if(phase===1&&distance(p,q)<1.36){
          red.action=blue.action=1
          pop(q,'swap',q.i);phase=2
        }else if(phase===2&&distance(q,dock)<.77){
          if(++turn===routes.length)win(dock)
          else{pop(dock,'pearl',q.i);phase=0}
        }
        if(!phase)blink(mail,a,.03)
        else blink(mail,phase===1?p:q,1.08)
        const dest=[a,q,dock][phase]
        blink(target.obj,dest,-.195);target.on(phase===1)
        blink(delivery,dock,0)
        slot.rotation.y=.1*sin(t)
      }
    }
  }
  function shutter(){
    const light=group(),patrol=foe('gull'),spots=[mark(colors[0],0),mark(colors[1],1)],covers=players.map(()=>ring(scene,ivory,0,0,0,.628,.066))
    light.name="scanner";spots.forEach((s,i)=>s.obj.name="spot"+i);const pages=[[-2.94,-1.49,2.69,-1.49],[2.91,-.8,-2.95,.82],[1.58,1.69,-1.68,-1.65],[-2.26,.29,2.72,1.69]]
    for(const d of [-1,1])block(light,gold,d*.229,-.119,0,.06,.067,6.38)
    const layer=block(light,0xff8520,0,-.159,0,.43,.061,6.31)
    layer.material.transparent=true;layer.material.opacity=.38
    light.add(patrol);patrol.position.set(0,.25,-3.07)
    let stage=0,progress=0,warning=0
    const starts=players.map(p=>point(p.x,p.z))
    return {...base,alt:'Укрыться',title:'Запретный том',
      pack:()=>[stage,progress,warning,starts[0].x,starts[0].z,starts[1].x,starts[1].z],
      unpack(row){[stage,progress,warning,starts[0].x,starts[0].z,starts[1].x,starts[1].z]=row},
      get cue(){const a=warning>0?'alt':'foot';return [a,stage+'/4',a]},
      get goal(){return (warning>0?'В луче прячьтесь под дом':'Вместе на метки Л и Т')+' · '+stage+'/4'},
      hint:'Встаньте на метки своих цветов одновременно. Чайка возвращает замеченных к началу последней страницы. Когда подлетит золотая полоса, зажмите «Укрыться». Укрытие работает и на метке.',
      step(dt){
        steer(dt,11,3.55)
        const q=pages[stage],beam=4.7*sin(t*.716-1.46)
        light.position.x=beam
        patrol.userData.pose({time:motion,action:warning>0?.91:.13})
        warning-=dt
        let count=0
        for(const p of players){
          const i=p.i,a=point(q[i*2],q[i*2+1]),cover=held(i,'alt')
          const guard=covers[i]
          guard.visible=cover;place(guard,p,.227);p.raft.scale.y=cover?.58:1
          if(abs(p.x-beam)<.32&&!cover&&p.hit<=0){
            pop(p,'hit',i);p.hit=1;p.x=starts[i].x;p.z=starts[i].z;p.vx=p.vz=0
            warning=1.8
          }
          const close=distance(a,p)<.685
          if(close)count++
          blink(spots[i].obj,a,-.144);spots[i].on(close)
        }
        progress=clamp(progress+(count===2?1.8:-2)*dt,0,1)
        if(progress>=1){
          for(const p of players){starts[p.i]=point(p.x,p.z);pop(p,'gate',p.i)}
          if(++stage===pages.length)win(blue)
          progress=0
        }
      }
    }
  }
  function ice(){
    const rink=block(scene,0xb5e7f0,0,-.274,0,9.04,.17,6.27)
    rink.material.transparent=true;rink.material.opacity=.73
    const puck=group(),cap=group(puck),target=mark(gold)
    puck.name='jar';target.obj.name='hole';pot(puck,'jar',[[-.161,.242],[-.112,.31],[.129,.31],[.181,.258],[.21,.256],[.21,0]],0xc03824,0,0,0)
    ring(puck,ivory,0,.052,0,.295,.026)
    ring(cap,copper,0,.223,0,.273,.018)
    for(let i=0;i<12;i++){
      const a=i*PI/6
      bead(cap,ivory,.26*sin(a),.239,.26*cos(a),.021)
    }
    pin(cap,gold,0,.218,0,.279,.075,.279)
    block(cap,copper,0,.266,0,.324,.032,.063)
    const stamps=[-1,1].map((s,i)=>bead(cap,colors[i],0,.283,.134*s,.079,.026,.079))
    const routes=[point(2.32,-1.65),point(-2.58,.92),point(.31,-1.75)]
    const body={x:0,z:0,vx:0,vz:0}
    let goals=0,touched=0
    return {...base,title:'Мамин компот',act:'Пас',dash:false,
      pack:()=>[goals,touched,body.x,body.z,body.vx,body.vz,cap.rotation.y],
      unpack(row){[goals,touched,body.x,body.z,body.vx,body.vz,cap.rotation.y]=row},
      get goal(){return ['К банке! Коснитесь оба','Тюк, прими пас','Луша, прими пас','Ударьте банку в жёлтый круг'][touched]+' · '+goals+'/3'},
      hint:'На льду скользят обе лодки и банка. Для своей печати толкните банку на ходу или нажмите тормоз перед приёмом. Вплотную к банке нажмите «Пас». Сначала отправите её партнёру, а после двух касаний прямо к отмеченной лунке.',
      step(dt){
        steer(dt,3.79,3.16)
        const goal=routes[goals]
        for(const p of players){
          const d=distance(body,p),pass=fired[p.i].act&&d<1.49
          // A brake tap braces the boat for an incoming pass. Holding it
          // before the first serve cannot sign for every subsequent jar.
          p.charged=fired[p.i].alt ? .86 : max(0,(p.charged||0)-dt)
          if(fired[p.i].act&&!pass){p.hit=.51;fx('no',p.i)}
          if(pass||d<.832){
            const nx=d?(body.x-p.x)/d:1,nz=d?(body.z-p.z)/d:0
            const impact=1.52*max(0,(p.vx-body.vx)*nx+(p.vz-body.vz)*nz)
            // A parked hull still rebounds the jar. To earn its seal the
            // receiver must skate, brace with the brake or return the pass.
            const receive=pass||hypot(p.vx,p.vz)>.08||p.charged>0
            if(receive&&!(touched&(1<<p.i))){pop(p,'take',p.i,5);p.action=1;touched|=1<<p.i}
            if(pass){
              p.action=1;fx("slide",p.i)
              const dest=touched===3?goal:players[1-p.i]
              const speed=clamp(distance(body,dest)*1.58,2.7,8.9)/max(.02,distance(body,dest))
              body.vx=(dest.x-body.x)*speed;body.vz=(dest.z-body.z)*speed
            }else{
              body.vx+=impact*nx;body.vz+=impact*nz
              body.x+=(.832-d)*nx;body.z+=(.832-d)*nz
            }
          }
        }
        for(const k of ['x','z']){
          const v='v'+k
          body[v]=clamp(body[v],-9,9)*exp(-.74*dt);body[k]+=body[v]*dt
          if(abs(body[k])>limits[k]){body[k]=clamp(body[k],-limits[k],limits[k]);body[v]*=-.67}
        }
        place(puck,body,.026)
        cap.rotation.y+=dt*(body.vz+body.vx)
        for(const i of [0,1])stamps[i].visible=!!(touched&(1<<i))
        blink(target.obj,goal,-.08);target.on(touched===3)
        if(touched===3&&distance(body,goal)<.899){
          if(++goals===routes.length)win(goal)
          else pop(goal)
          body.x=body.z=body.vx=body.vz=touched=0
          red.charged=blue.charged=0
        }
      }
    }
  }

  function echo(){
    // A visual rhythm that can be played with sound disabled. A missed
    // reply repeats just that pulse; long presses don't generate new hits.
    const bell=foe('bell'),sticks=players.map(p=>{
      p.x=p.i?2.36:-2.36;p.z=1.24
      const g=group();drum(g,colors[p.i]);g.position.set(p.x,0,-.12)
      return g
    })
    scene.add(bell);bell.position.set(0,.18,-1.48);bell.scale.setScalar(1.83)
    const rings=players.map(p=>ring(scene,ivory,p.x,-.067,-.12,.81,.06))
    const sequence=[1,2,3,2,1,3,1,1,2,2,3,3]
    const dots=sequence.map((n,j)=>{
      const g=group()
      for(const i of [0,1])if(n&(1<<i))bead(g,colors[i],n===3?(i?1:-1)*.081:0,0,0,n===3?.084:.136,.108,.136)
      g.position.set((j-5.5)*.52,.04,2.46)
      return g
    })
    let index=0,timer=0,hits=0,miss=0
    const pulse=ring(scene,ivory,0,-.15,0,.82,.055)
    return {title:'Стук из ракушки',act:'Стук',alt:'Эхо',
      pack:()=>[index,timer,hits,miss],
      unpack(row){
        [index,timer,hits,miss]=row
        dots.forEach((dot,n)=>{dot.visible=n>=index})
      },
      hint:'Смотрите на барабаны. Когда белый обод сожмётся и станет зелёным, ударьте один раз. Один обод зовёт одного из вас, два обода зовут обоих. Любая стрелка тоже действует. Пропустили удар? Он повторится. «Эхо» начинает текущий отсчёт заново.',
      get cue(){
        const next=sequence[index]||3,hit=timer<.71?'ring':'act'
        return [next&1?hit:null,index+'/12',next&2?hit:null]
      },
      get goal(){return (miss>0?'Ещё раз! ':timer<.71?'Готовьтесь · ':'Стучите! ')+['','Луша','Тюк','Вместе'][sequence[index]||3]+' · '+index+'/12'},
      step(dt){
        timer+=dt;miss-=dt
        if(fired.some(f=>f.alt)){timer=hits=0;fx('mirror')}
        const need=sequence[index]
        const ready=timer>=.71
        let wrong=false
        bell.userData.pose({time:motion,action:max(0,1-timer*3)})
        pulse.position.z=-1.5;pulse.scale.setScalar(.48+timer*1.66)
        pulse.visible=timer<.97
        for(const p of players){
          const i=p.i,k=1<<i
          rings[i].visible=!!(need&k)
          rings[i].scale.setScalar(.76+max(0,.71-timer))
          rings[i].material=mats.get(ready?mint:ivory)
          sticks[i].position.y=.04+.2*p.action
          dots[index].position.y=.18
          if(Object.keys(fired[i]).some(cmd=>cmd!=='alt')){
            p.action=1
            if(timer>.58&&(need&k)&&!(hits&k)){hits|=k;fx('move',i)}
            else{p.hit=.7;fx('no',i);wrong=true}
          }
          if(hits&k)rings[i].visible=false
        }
        // Judge both seats together. A correct stroke can't hide the
        // other drummer's mistake, even on the very same physics tick.
        if(wrong){
          timer=hits=0;miss=.64
        }else if(hits===need&&ready){
          dots[index].visible=false
          timer=hits=0
          if(++index===sequence.length)win(point(0,-1.48))
          else pop(point(0,-1.48),'pearl',0,5)
        }else if(timer>2.41){
          timer=hits=0;miss=.5
        }
      }
    }
  }
  function lantern(){
    const teeth=[0,0]
    const beam=players.map(()=>line(0xffdf62,.055))
    const poles=players.map(p=>{
      const g=group()
      pot(g,'lamp',[[-.36,.42],[.12,.31],[.5,.24],[.52,.29],[.59,.29],[.6,0]],ivory,0,0,0)
      ring(g,colors[p.i],0,.224,0,.278,.065)
      pin(g,copper,0,.533,0,.312,.084,.312)
      bead(g,gold,0,.754,0,.238,.238,.238)
      g.position.set(p.i?3.55:-3.55,0,2.22)
      p.x=g.position.x;p.z=2.22
      p.theta=p.i?-.32:.32
      return g
    })
    const ship=group(),goal=mark(gold)
    ship.name='barge';pot(ship,'hull',hull,0x138459,0,-.151,0,1.83,1,.89)
    pin(ship,copper,0,.38,0,.038,.86,.038)
    block(ship,ivory,.286,.605,0,.55,.326,.056)
    // The barge is recognisable by its line of pale laundry.
    block(ship,copper,0,.398,.22,1.46,.025,.029)
    for(const x of [-.695,.695])pin(ship,copper,x,.224,.22,.025,.387,.025)
    for(const x of [-.51,-.24,0,.24,.51]){
      block(ship,ivory,x,.312,.23,.076,.18,.037)
      block(ship,ivory,x+.029,.249,.23,.124,.079,.043)
      block(ship,colors[1],x,.354,.24,.077,.025,.046)
    }
    const route=[[-2.22,-1.16],[1.65,-1.23],[.12,.35],[2.4,-.71],[-1.39,-1.99]]
    const ticks=players.map(()=>ring(scene,ivory,0,0,0,.3,.041))
    let turn=0,progress=0
    return {title:'Носки на мачте',act:'Точнее',alt:'Замок',
      pack:()=>[turn,progress],
      unpack(row){[turn,progress]=row},
      hint:'Каждый вращает свой маяк стрелками влево и вправо. Можно прицелиться точнее, зажав «Точнее», и закрепить луч кнопкой «Замок». Пусть оба луча встретятся на зелёной лодке одновременно.',
      get cue(){return ['across',turn+'/5','across']},
      get goal(){return '← → Оба луча на лодку · '+turn+'/5'},
      step(dt){
        const [x,z]=route[turn],a=point(x+.25*sin(t)*turn/4,z+.14*cos(t*.8))
        blink(ship,a,0)
        blink(goal.obj,a,-.18)
        let n=0
        for(const p of players){
          const i=p.i,h=held(i,'act'),sgn=i?-1:1
          const steer=Number(held(i,'right')||held(i,'up'))-Number(held(i,'left')||held(i,'down'))
          if(fired[i].alt){p.locked=!p.locked;fx('gate',i)}
          if(steer)p.locked=false
          const target=atan2(abs(a.x-p.x),p.z-a.z)
          if(!p.locked){
            const old=p.theta
            p.theta=clamp(p.theta+sgn*steer*dt*(h?.24:.71),0,1.48)
            if(steer&&dt>0)teeth[i]+=abs(p.theta-old)
            if(teeth[i]>.226){teeth[i]=0;fx('ratchet',i,'brass',h?.27:.44)}
          }
          const hit=abs(p.theta-target)<.121
          if(p.locked&&hit)p.theta=target
          const range=hit?distance(a,p):min(5.78/max(.001,cos(p.theta)),7.46/max(.001,sin(p.theta)))
          const dx=sgn*sin(p.theta),dz=-cos(p.theta)
          const tip=point(p.x+range*dx,p.z+range*dz)
          beam[i](p,tip,.62)
          ticks[i].material=mats.get(hit?mint:ivory)
          place(ticks[i],tip,.62)
          p.raft.position.set(p.x+sgn*.97,.07,p.z+.09)
          p.angle=sgn*.79
          p.action=hit?.9:.18
          poles[i].rotation.y=p.theta
          if(hit)n++
        }
        goal.on(n===2)
        progress=clamp(progress+(n===2?1.79:-1)*dt,0,1)
        if(progress===1){
          for(const p of players)p.locked=false
          if(++turn===route.length)win(a)
          else pop(a,'mirror')
          progress=0
        }
      }
    }
  }
  function ferry(){
    const seal=foe('seal'),child=foe('urchin')
    scene.add(seal,child);seal.scale.setScalar(1.44)
    const safe=mark(mint),lost=mark(gold),rope=line(ivory)
    const beach=[[-3.1,-1.72],[2.82,1.59],[1.5,-1.89],[-2.16,1.66]]
    const route=[[2.74,-.66],[-2.12,-1.54],[-2.8,.57],[2.47,-.27]]
    let turn=0,team=false,carrying=false
    const wave=group()
    const crest=new T.Shape()
    crest.moveTo(-.22,-.13)
    crest.bezierCurveTo(-.18,.15,-.04,.25,.19,.13)
    crest.bezierCurveTo(.06,.17,.047,-.05,.22,-.13)
    crest.closePath()
    // A side-lit curled crest, built in the vertical cross-section of the
    // surge, with a second broken fringe on its retreating edge.
    const spray=[]
    for(let j=-10;j<=10;j++){
      const c=model(wave,'crest',()=>new T.ExtrudeGeometry(crest,{depth:.448,bevelSegments:2,bevelThickness:.01,bevelSize:.015,curveSegments:6}),0x68c7bc,j*.449-.224,-.161,.04*sin(j))
      c.rotation.y=PI/2
      const b=bead(wave,ivory,j*.449,-.04,-.067,.265,.082,.117)
      const s=bead(wave,ivory,j*.449+.118,-.144,.245,.121,.043,.067)
      spray.push({j,c,b,s})
    }
    return {...base,title:'Последний паром',
      pack:()=>[turn,Number(carrying)],
      unpack(row){turn=row[0];carrying=!!row[1]},
      hint:'Один держит паром возле Палыча. Второй подбирает ежонка и везёт к Палычу. На белом гребне течение сносит к берегу. На следующем рейсе поменяйтесь ролями.',
      get goal(){const i=turn%2;return (!team?names[i]+', к Палычу':!carrying?names[1-i]+', забери ежонка':names[1-i]+', вези к Палычу')+' · '+turn+'/4'},
      step(dt){
        steer(dt)
        const i=turn%2,p=players[i],q=players[1-i]
        const a=point(...beach[turn]),b=point(...route[turn])
        wave.position.z=3.3-(t*1.91)%6.67
        for(const {j,c,b,s} of spray){
          const y=.074*sin(1.16*j+motion*4.51)
          c.position.y=-.167+y;b.position.y=-.04+y;s.position.y=-.156-y
        }
        for(const rider of players)if(abs(rider.z-wave.position.z)<.27&&!held(rider.i,'alt')){
          rider.vz-=dt*16; rider.hit=.34
        }
        b.z+=.51*sin(t*1.45)
        for(const rider of players){
          const d=distance(a,rider)
          if(d<.965){
            const angle=atan2(rider.z-a.z,rider.x-a.x)
            rider.x=a.x+.965*cos(angle)
            rider.z=a.z+.965*sin(angle)
            bound(rider)
          }
        }
        separate()
        team=distance(a,p)<1.27
        if(team&&!carrying&&distance(q,b)<.84){
          carrying=true;pop(q,'take',q.i);q.action=1
        }
        if(team&&carrying&&distance(p,q)<1.68){
          if(++turn===route.length)win(a)
          else{pop(a,'rescue',i);carrying=false}
        }
        if(!team&&carrying){q.vx*=exp(-dt*22);q.vz*=exp(-dt*22)}
        place(seal,a,-.139);seal.userData.pose({time:motion,action:team?.77:.04})
        place(child,carrying?q:b,carrying?.902:-.084)
        child.userData.pose({time:motion,action:carrying?.89:.11})
        blink(safe.obj,a,-.17);safe.on(team);safe.obj.scale.setScalar(1.56)
        lost.obj.visible=!carrying;blink(lost.obj,b,-.194)
        rope(a,p,.097)
      }
    }
  }
  function capstan(){
    let nextClick=0
    const wheel=group()
    pot(wheel,'winch',[[-.38,.92],[-.12,1.04],[.012,.93],[.05,.66],[.49,.65],[.51,.82],[.65,.89],[.73,.73],[.73,.33],[.79,.28],[.82,0]],ink,0,0,0)
    ring(wheel,copper,0,.071,0,.904,.076)
    ring(wheel,gold,0,.713,0,.76,.064)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      bead(wheel,gold,.548*sin(a),.741,.548*cos(a),.073,.062,.073)
    }
    const arms=players.map(p=>line(colors[p.i],.086))
    const hands=players.map(p=>mark(colors[p.i],p.i))
    const rings=players.map((p,i)=>ring(scene,i?ivory:gold,0,-.164,0,2.18+.18*i,.027))
    const arrows=players.map(()=>{
      const g=group()
      guide(g,gold)
      block(g,gold,0,.08,-.163,.09,.077,.37)
      return g
    })
    const steps=[1,-1,1,1,-1,1,-1,-1,1,1,-1,1]
    let part=0,angle=0,drive=0
    function axis(i){
      const s=(i?1:-1)*steps[part]
      return point(-s*sin(angle),s*cos(angle))
    }
    function arrow(i){
      const a=axis(i)
      return abs(a.x)>abs(a.z)?(a.x<0?'←':'→'):(a.z<0?'↑':'↓')
    }
    return {title:'Снять натяжение',act:'Держать',alt:'Подхват',
      pack:()=>[part,angle,drive],
      unpack(row){
        [part,angle,drive]=row
        for(let n=1;n<=part;n++)rings[n%2].material=mats.get(n%3?ivory:gold)
      },
      hint:'Поворачивайте барабан вместе, каждый по своей стрелке. Когда направление сменится, отпустите прежнюю кнопку. «Держать» сохраняет ваш вклад в поворот. Когда партнёр тянет по стрелке, вы можете нажать «Подхват» вместо своей.',
      get cue(){return [arrow(0),part+'/12',arrow(1)]},
      get goal(){return 'Луша '+arrow(0)+'   Тюк '+arrow(1)+' · '+part+'/12'},
      step(dt){
        let count=0
        const pulling=players.map(({i})=>{
          const a=axis(i)
          const x=Number(held(i,'right'))-Number(held(i,'left'))
          const z=Number(held(i,'down'))-Number(held(i,'up'))
          return a.x*x+a.z*z>.5
        })
        for(const p of players){
          const i=p.i
          if(pulling[i])p.charged=.56
          else if(fired[i].alt&&pulling[1-i])p.charged=1.4
          else if(!held(i,'act'))p.charged=max(0,(p.charged||0)-dt)
          if(p.charged>0)count++
          p.action=p.charged>0?.94:.14
        }
        const prior=drive
        drive=clamp(drive+dt*(count===2?1.25:-.15),0,1)
        if(prior<.5&&drive>=.5&&t>=nextClick){
          fx('ratchet',part%2,'brass',.65);nextClick=t+.58
        }
        const spin=angle+steps[part]*drive*PI/2
        wheel.rotation.y=-spin
        for(const p of players){
          const i=p.i,s=i?1:-1
          p.x=2.23*s*cos(spin);p.z=2.23*s*sin(spin);p.angle=-1.12*s*cos(spin)
          arms[i](point(0,0),p,.376)
          place(hands[i].obj,p,-.134);hands[i].on(p.charged>0)
          const g=arrows[i],a=axis(i)
          place(g,point(p.x*1.41,p.z*1.41),.177)
          g.rotation.y=atan2(a.x,a.z);g.scale.setScalar(1.51)
        }
        if(drive>=1){
          drive=0;angle=spin
          for(const p of players)p.charged=0
          if(++part===steps.length){win(point(0,0));return}
          fx('gate')
          rings[part%2].material=mats.get(part%3?ivory:gold)
        }
      }
    }
  }

  const game=[dredge,courier,shutter,ice,echo,lantern,ferry,capstan][chapter]()
  if(!mats.has(mint))mats.set(mint,new T.MeshPhongMaterial({color:mint,shininess:44}))
  const adorn=coveDetails(scene,chapter,players)
  function physics(dt){
    t+=dt
    if(!reduced)motion=t
    if(!finished)game.step(dt)
    else closing+=dt
    for(const p of players){
      const i=p.i
      if(chapter!==7&&chapter!==5){
        const facing=abs(p.vx)>.24?Math.sign(p.vx)*1.02:i?-.64:.64
        p.angle+=angleDiff(facing,p.angle)*(1-exp(-9*dt))
      }
      if(chapter!==5)p.action=max(0,p.action-dt*2.79)
      p.hit=max(0,p.hit-dt*1.64)
      for(const cmd in edge[i])edge[i][cmd]-=dt
      fired[i]={}
    }
  }
  let prevRatio=0,acc=0,frame=null
  // In portrait the cove goes above the pads. In landscape it fits
  // between them. Reserve the highest lamp and the lowest handwheel
  // arrow as well as the full travel of both boats. Measure only on
  // resize, including changes to the size of the touch controls.
  const hud=globalThis.document?.getElementById('hud')
  const task=hud?.querySelector('#task'),pads=hud?.querySelectorAll('.pad')
  const observe=task&&pads.length===2&&globalThis.ResizeObserver?
    new ResizeObserver(()=>{prevRatio=0}):null
  if(observe)for(const el of [hud,task,...pads])observe.observe(el)
  function frameCove(ratio){
    prevRatio=ratio
    let h=max(4.32,5.11/ratio,ratio>1?5.01*min(1.36,1.63/ratio):0)
    let offset=ratio<1?-min(1.6,h*.17):.18
    if(observe&&hud.clientHeight&&task.offsetHeight){
      const {width,height,left,top}=hud.getBoundingClientRect()
      const [a,b]=[...pads].map(el=>el.getBoundingClientRect())
      const high=task.getBoundingClientRect().bottom-top+6
      const floor=min(a.top,b.top)-top-6
      const gap=2*min(left+width/2-a.right,b.left-left-width/2)-10
      const above=min((floor-high)/7.41,(width-10)/9.7)
      const between=min((height-high-6)/7.41,gap/9.7)
      const scale=max(above,between)
      if(scale>0){
        h=max(h,height/(2*scale))
        const upper=3.87+2*h*high/height-h
        const lower=-3.54+2*h*(above>between?floor:height-6)/height-h
        offset=clamp(offset,upper,lower)
      }
    }
    Object.assign(camera,{left:-h*ratio,right:h*ratio,top:h+offset,bottom:-h+offset,near:.1,far:90})
    camera.position.set(0,12,8.18);camera.lookAt(0,.16,0);camera.updateProjectionMatrix()
  }
  // Save the state immediately before one frame plus its input edges.
  // Replaying that frame reconstructs both collisions and their displayed
  // result, even in the middle of a transfer. Space and load time are fixed.
  const commands=['left','right','up','down','act','alt']
  function packBoat(p){
    const i=p.i, mask=source=>commands.reduce((bits,c,k)=>source[i][c]?bits|1<<k:bits,0)
    return [p.x,p.z,p.vx,p.vz,p.angle,p.action,p.hit,p.theta??0,+!!p.locked,p.charged??0,
      mask(keys),mask(fired),...commands.map(c=>max(0,edge[i][c]||0))]
  }
  function remember(){
    return {t,motion,reduced,boats:players.map(packBoat),part:game.pack(),steps:0}
  }
  function save(){
    const state=frame||remember()
    return {version:1,chapter,acc,...state,boats:state.boats.map(b=>b.slice()),part:state.part.slice()}
  }
  function valid(s){
    const row=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&abs(x)<1e8)
    const index=(n,len)=>Number.isInteger(n)&&n>=0&&n<len
    if(!s||s.version!==1||s.chapter!==chapter||!index(s.steps,98)||typeof s.reduced!=='boolean'||
      !row([s.acc,s.t,s.motion],3)||s.acc<0||s.acc>=1/120||s.t<0||s.motion<0||
      !Array.isArray(s.boats)||s.boats.length!==2||
      !row(s.part,game.pack().length)||!index(s.part[0],[6,4,4,3,12,5,4,12][chapter]))return false
    if(chapter===1&&!index(s.part[1],3)||chapter===3&&!index(s.part[1],4)||
      chapter===4&&!index(s.part[2],4)||chapter===6&&!index(s.part[1],2))return false
    return s.boats.every(b=>row(b,18)&&abs(b[0])<=limits.x&&abs(b[1])<=limits.z&&
      index(b[10],64)&&index(b[11],64)&&b.slice(12).every(v=>v>=0&&v<=.084))
  }
  function restore(s){
    restoring=true
    t=s.t;motion=s.motion;reduced=s.reduced;acc=s.acc
    game.unpack(s.part)
    players.forEach((p,i)=>{
      const b=s.boats[i]
      ;[p.x,p.z,p.vx,p.vz,p.angle,p.action,p.hit]=b
      if(chapter===5){p.theta=b[7];p.locked=!!b[8]}
      if(chapter===3||chapter===7)p.charged=b[9]
      commands.forEach((c,k)=>{
        keys[i][c]=!!(b[10]&(1<<k))
        if(b[11]&(1<<k))fired[i][c]=true
        edge[i][c]=b[12+k]
      })
    })
    frame=remember()
    for(let n=0;n<s.steps;n++){physics(1/120);frame.steps++}
    // Never leave a physical button held across reload or reconnection.
    keys[0]={};keys[1]={}
    restoring=false
  }
  function tick(dt,ratio,quiet){
    if(stopped)return
    reduced=!!quiet
    acc+=clamp(dt,0,.12)
    if(!finished&&acc>=1/120)frame=remember()
    while(acc>=1/120){physics(1/120);acc-=1/120;frame.steps++}
    if(ratio>0&&ratio!==prevRatio)frameCove(ratio)
    water.material.uniforms.time.value=motion
    for(const p of players){
      const i=p.i,speed=min(1,hypot(p.vx,p.vz)/3.25)
      if(chapter!==5)place(p.raft,p)
      const d=p.raft.position
      d.y=(chapter===5?.019:0)+(reduced?0:.66*swell(d.x,d.z,motion)+.012*sin(3.6*motion+i*PI))+(finished&&!reduced?.139*abs(sin(9*closing)):0)
      p.raft.rotation.z=reduced?0:clamp(-p.vx*.038,-.17,.17)+.022*cos(motion*3.54+i)
      p.raft.rotation.x=reduced?0:clamp(p.vz*.03,-.116,.116)
      p.actor.rotation.y=p.angle
      const balance=riders[i](d,p.angle,dt,reduced)
      balance.reach=p.action*.75
      balance.lookY=finished?.9:balance.forward*1.6
      p.actor.userData.pose({time:motion,action:finished?1:p.action,speed:0,hit:p.hit,house:i,motion:balance})
      p.wake.position.set(d.x-p.vx*.061,-.245,d.z-p.vz*.061)
      p.wake.scale.setScalar(.61+.061*speed+.024*cos(motion*6+i))
    }
    foam.tick(players,dt,motion,reduced)
    adorn.draw(dt,motion,reduced)
    for(const b of streak){
      const elapsed=t-b.born
      b.beadlet.visible=!reduced&&elapsed<.58
      if(b.beadlet.visible)b.beadlet.position.set(b.x+elapsed*cos(b.angle)*1.66,.17+elapsed*b.speed-5*elapsed**2,b.z+elapsed*sin(b.angle)*1.66)
    }
    if(closing>.67){stopped=true;done()}
  }
  function dispose(){
    stopped=true
    adorn.dispose()
    foam.dispose()
    observe?.disconnect()
    for(const g of geos.values())g.dispose()
    for(const m of mats.values())m.dispose()
    for(const obj of [town,water])obj.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    // The cast uses shared molds. Only the two deforming smiles are unique.
    scene.traverse(m=>{if(m.name==='Smile'&&m.isMesh)m.geometry.dispose()})
    key.shadow.dispose()
    scene.clear()
  }
  game.step(0)
  if(valid(checkpoint)&&checkpoint.steps>0)restore(checkpoint)
  tick(0,1.7,reduced)
  // Read-only telemetry for QA. No movement, position or time override.
  function snapshot(){
    const objects={}
    for(const g of scene.children)if(g.name&&g.visible)objects[g.name]=point(g.position.x,g.position.z)
    const boats=players.map(p=>({x:p.x,z:p.z,vx:p.vx,vz:p.vz,theta:p.theta}))
    return {chapter,time:t,goal:game.goal,objects,boats,finished}
  }
  return {scene,camera,press,tick,dispose,snapshot,save,title:game.title,act:game.act,alt:game.alt,dash:!!game.dash,hint:game.hint,get cue(){return !finished&&game.cue},get goal(){return finished?'Переправа пройдена!':game.goal}}
}
