// A voyage is drawn from shore to shore, in metres. The two approaches
// can have different lengths and elevations. Paths are written alongside
// the terrain so a playtest can follow them with the normal movement code.
import {chart,ports} from './charts.js'
import {shortcuts} from './shortcuts.js'
import {locations} from './levels.js'
const round=x=>Math.round(x*100)/100
const start=()=>({x:0,y:0,z:0,w:9,d:6,kind:'start'})
// Each crossing is tied to the obstacle in the world. The departure,
// the trigger and the receiving shore all have stable map IDs.
function crossings(index,land,route){
  const result=[]
  const boosts=new Set(route.flat().filter(p=>p?.boost).map(p=>p.land))
  for(const [from,a] of land.entries()){
    const kind=index===0&&from===1?'sail':boosts.has(from)?'boost':
      a.pressure!=null?'sluice':a.kind==='bounce'||a.duet||a.kind==='bridge'?a.kind:null
    if(!kind)continue
    const to=kind==='bridge'?from:from+(kind==='sluice'?2:1)
    const dest=land[to],edge=round(dest.z+dest.d/2-(kind==='bridge'?.92:0))
    const peers=kind==='bridge'||kind==='sluice'?[dest]:land.filter(l=>Math.abs(l.z+l.d/2-edge)<.56)
    result.push({kind,from,to,edge,left:Math.min(...peers.map(l=>l.x-l.w/2)),
      right:Math.max(...peers.map(l=>l.x+l.w/2))})
  }
  return result
}

export function voyage(index,checkpoint){
  const chapter=Math.floor(index/12),land=[start()],things=[],route=[]
  if(ports.includes(index)&&(checkpoint?.version!==1||checkpoint.edition===3))return chart(index,chapter)
  let now=[0,0],front=3,link=0,hint=''
  const area=n=>land[now[n]]
  const add=(kind,x,y,z,w,d,extra)=>land.push({kind,x,y,z:round(z),w,d,...extra})-1
  const waypoint=(l,dx=0,dz=0)=>({land:l,x:round(land[l].x+dx),z:round(land[l].z+dz)})
  function join(l){
    const s=Math.min(1.12,land[l].w*.235)
    now=[l,l]
    route.push([waypoint(l,-s),waypoint(l,s)])
  }
  // A stretch of continuous quay or a single leap.
  function quay(kind,x,y,w=7,d=6,gap=1.95,extra){
    join(add(kind,x,y,-(front+gap+d/2),w,d,extra))
    front=round(front+gap+d)
  }
  // Independent approaches. A short longitudinal offset puts one
  // landing further out to sea without squeezing the nearer one.
  function fork(left,right,gap=1.95,reverse=false){
    const ids=[left,right].map(([kind,x,y,w=4.4,d=6,stagger=0,extra])=>
      add(kind,x,y,-(front+gap+stagger+d/2),w,d,extra))
    front=round(Math.max(...ids.map(l=>-land[l].z+land[l].d/2)))
    now=reverse?ids.reverse():ids
    route.push(now.map(l=>waypoint(l)))
  }
  const wood=(...v)=>quay('wood',...v), rock=(...v)=>quay('rock',...v)
  const garden=(...v)=>quay('garden',...v),sand=(...v)=>quay('sand',...v)
  const ice=(...v)=>quay('ice',...v),ruin=(...v)=>quay('ruin',...v)
  const raft=(...v)=>quay('float',...v),spring=(...v)=>quay('bounce',...v)
  const sink=(...v)=>quay('sink',...v)
  const bridge=(x,y,w=4.3,d=9,gap=1.15)=>quay('bridge',x,y,w,d,gap,{link})
  const gust=(x,y,dx,dz,d=8,w=7)=>quay('wind',x,y,w,d,1.9,{dx,dz})
  const lift=(x,y,dy=3.6,duet=true)=>quay('lift',x,y,6.4,5.7,1.7,{dy,dx:0,dz:0,period:5,duet})
  function ferry(x,y,run,dx=0,duet=true){
    quay('ferry',x,y,6.6,5.6,1.6,{dy:0,dx,dz:-run,period:6.5,duet})
    front+=run
  }
  function put(kind,target,who=-1,id,extra){
    const {land:l,x,z}=target
    const n=things.push({kind,x,z,y:land[l].y,who,...(id?{link:id}:{}),...extra})-1
    target.thing=n
  }
  function both(kind,duet=false){
    const goals=now.map((l,i)=>waypoint(l,now[0]===now[1]?(i?1:-1)*Math.min(2.4,land[l].w*.26):0))
    link++
    goals.forEach((g,i)=>put(kind,g,i,link,duet?{duet}:{}))
    route.push(goals)
  }
  const pads=()=>both('pad'), pearls=()=>both('pearl')
  const levers=()=>both('lever'),chord=()=>both('lever',true)
  function one(kind,i,dx=0,dz=0,id=++link,extra){
    const target=waypoint(now[i],dx,dz)
    put(kind,target,i,id,extra)
    route.push(i?[null,target]:[target,null])
  }
  let parcel
  const cargo=i=>{parcel=++link;one('cargo',i,now[0]===now[1]?(i?1:-1)*1.37:0,0,parcel)}
  const socket=i=>one('socket',i,now[0]===now[1]?(i?1:-1)*1.37:0,0,parcel)
  function hand(i){
    const meet=[waypoint(now[0],-.75),waypoint(now[1],.75)]
    route.push(meet)
    const wait=[null,null]
    wait[i]={...meet[i],pass:true}
    route.push(wait)
  }
  function enemy(name){
    const contact=waypoint(now[0])
    put('enemy',contact,-1,++link,{enemy:name})
    route[route.length-1]=[0,1].map(i=>({...waypoint(now[i],i?1.16:-1,.38),thing:contact.thing}))
  }
  function post(){
    // Leave the middle of a fight clear for charges and circling.
    const fight=things.at(-1)?.kind==='enemy'&&things.at(-1).z===area(0).z
    const p=waypoint(now[0],fight?-1.22:0,fight?2.65:Math.min(1.2,area(0).d*.22))
    put('post',p)
  }
  // A side excursion. Its return route matters, especially on ice.
  function cove(i,kind='garden',rise=.8){
    const a=area(i),s=i?1:-1
    const id=add(kind,round(a.x+s*(a.w/2+3.88)),round(a.y+rise),a.z,4.1,4.5)
    const p=waypoint(id)
    put('star',p)
    const back=waypoint(now[i],now[0]===now[1]?s*1.16:0)
    route.push(i?[null,p]:[p,null],i?[null,back]:[back,null])
  }
  // Shelf alongside a difficult surface. Accessible from each bank.
  function shelf(side,kind,y,w=3.6){
    const a=area(0)
    add(kind,round(a.x+side*(a.w/2+.78+w/2)),y,a.z,w,a.d+.4)
  }
  // A turn parallel to the quay. Move sideways at the same depth:
  // the player can see the destination long before reaching the bend.
  function along(dir,kind,y,w=6,d=6,gap=1.92){
    const a=area(0),x=round(a.x+dir*(a.w/2+gap+w/2))
    join(add(kind,x,y,a.z,w,d))
    front=round(Math.max(front,-a.z+d/2))
  }
  // One operator must leave the main route for the answering station.
  // Keep a clear landing for the returning operator.
  function wing(i,kind,duet,dy=1,signal){
    const a=area(0),s=i?1:-1
    const l=add('ruin',round(a.x+s*(a.w/2+4.4)),round(a.y+dy),a.z,4.9,5.2)
    const goals=[waypoint(now[0],-1.6),waypoint(now[1],1.6)]
    goals[i]=waypoint(l)
    link++
    goals.forEach((g,j)=>put(kind,g,j,link,signal?{duet,signal}:duet?{duet}:{}))
    route.push(goals)
    const back=waypoint(now[i],s*1.44)
    route.push(i?[null,back]:[back,null])
  }
  function tune(){both('lever','echo')}
  function light(signal){
    both('pad','light')
    if(signal)for(const t of things.slice(-2))t.signal=signal
  }
  function boost(){
    route.push([-.74,.74].map(x=>({...waypoint(now[0],x),boost:true})))
  }
  // New courtyards start at the former finishing quay. Returning players
  // keep the exact same platforms, positions, landmarks and parcel IDs.
  // Each stop in route describes a real input goal, never a cutscene.
  function sluice(driver,hard=false,winch=false){
    const rider=1-driver,from=now[0],edge=land[from]
    const lane=i=>(i?1:-1)*2.96
    const control=waypoint(from,lane(driver),-edge.d*.5+1.45)
    const boarding=waypoint(from,lane(rider),-edge.d*.5+1.47)
    const source=things.length
    put('pad',control,driver,++link,{lock:'sluice',step:0})
    const spans=[0,1].map(i=>add('bridge',lane(i),round(edge.y+(i===driver?.24:.32)),
      -(front+3.82),hard?2.68:3.75,5.36,{link,pressure:source+(i===driver?1:0)}))
    if(winch){
      const deck=land[spans[rider]]
      Object.assign(deck,{crank:0,armed:false,hoist:2.83})
    }
    front=round(front+7.64)
    const banks=[0,1].map(i=>add(hard&&i===driver?'ice':i?'wood':'garden',
      lane(i),round(edge.y+(i===driver?.55:winch?4.12:.83)),-(front+2.73),4.55,5.46))
    front=round(front+5.46)
    const latch=waypoint(banks[rider],0,1.12),catcher=waypoint(banks[driver],0,.7)
    put('pad',latch,rider,link,{lock:'sluice',step:1})
    put('pad',catcher,driver,link,{lock:'sluice',step:2})
    things[source].span=spans[rider]
    things[source+1].span=spans[driver]
    const pair=(a,b)=>driver?[b,a]:[a,b]
    route.push(pair({...control,thing:null},boarding),
      pair(null,waypoint(spans[rider])))
    if(winch){
      const drum=waypoint(from,lane(rider),-edge.d*.5+1.45)
      route.push(pair({...drum,turn:spans[rider]},null))
    }
    route.push(pair(null,{...latch,stage:1}),
      pair(waypoint(spans[driver]),null),
      pair(catcher,latch))
    now=banks
    wood(0,round(edge.y+.35),9.5,6,1.43)
  }

  // A single exchange must cross both letters before the receiving
  // chutes can be sealed. The second delivery can take a different line.
  function exchange(style){
    fork(['wood',-3.47,.68,4.64],['rock',3.31,.27,4.71],1.47)
    const orders=[++link,++link]
    const parcels=now.map((l,i)=>waypoint(l))
    parcels.forEach((p,i)=>put('cargo',p,i,orders[i],{twin:orders[1-i]}))
    route.push(parcels)
    if(style===1)fork(['ice',-4.33,1.17,4.81,7.2],['garden',3.73,1.36,4.95,7.2])
    if(style===2)fork(['rock',-3.12,1.73,4.95],['wood',4.18,1.22,4.18])
    wood(0,1.18,9.75,6.8,1.47)
    const meet=[waypoint(now[0],-.77),waypoint(now[1],.77)]
    route.push(meet,[{...meet[0],exchange:orders[1]},{...meet[1],exchange:orders[0]}])
    if(style===0)fork(['wood',-3.71,1.86,4.64,6.54],['garden',2.89,.53,4.83,6.54])
    if(style===1){
      fork(['wood',-3.33,1.32,4.6],['ice',3.76,1.93,5.43,7])
      fork(['garden',-4.02,.55,4.78],['wood',4.16,1.29,5.56],1.43)
    }
    if(style===2){
      ferry(.26,.17,7.73,-.35)
      fork(['ice',-3.76,.34,4.96,7],['wood',3.64,.87,4.57,7],1.48)
      fork(['wood',-4.24,.48,4.33],['ruin',4.01,1.64,4.91])
    }
    const chutes=now.map(l=>waypoint(l)),first=things.length
    chutes.forEach((p,i)=>put('socket',p,i,orders[1-i],{twin:first+1-i}))
    route.push(chutes)
    quay('bridge',0,.76,7.72,8.3,1.24,{link:orders[0]})
    sand(0,.24,9.12,6,1.41)
  }

  // Two print beds. Each impression combines the shapes stamped by the
  // two couriers. A late reply spoils only the current pair of impressions.
  function plates(sequence,layout=0){
    const vertical=i=>layout===2||layout===1&&i===1
    const beds=now=[0,1].map(i=>add(i?'wood':'garden',i?3.47:-3.47,
      i?.77:.62,-(front+5.65),6.28,8.18))
    front=round(front+9.74)
    const spots=beds.map((l,i)=>[0,1].map(note=>waypoint(l,
      vertical(i)?0:note?1.57:-1.57,vertical(i)?note?-1.6:1.6:0)))
    link++
    for(let i=0;i<2;i++)for(let note=0;note<2;note++)
      put('pad',spots[i][note],i,link,{lock:'press',sequence,layout,note})
    for(const [beat,stamp] of [...sequence].entries()){
      route.push(spots.map((pair,i)=>({...pair[(Number(stamp)>>i)&1],beat:beat+1})))
    }
    bridge(0,.43,7.12,7.4,1.44)
  }
  function finish(gap=1.95){
    const extended=[10,19,32,46,49,58,75,79,87,91,93].includes(index)
    let annex
    if(extended){
      annex={first:land.length,things:things.length}
      wood(0,0,9,6,gap)
      switch(index){
        case 10:sluice(0);break
        case 19:exchange(0);break
        case 32:sluice(1,false,true);post();exchange(0);break
        case 46:exchange(1);break
        case 49:plates('031');break
        case 58:plates('1302',1);break
        case 75:plates('20132',2);wood(0,.1,9.31,6,1.5);sluice(1,true);break
        case 79:sluice(0,true);post();sluice(1,true,true);break
        case 87:exchange(2);post();sluice(1,true);break
        case 91:plates('213021',1);wood(0,.1,9.23,6,1.52);sluice(0,true);break
        case 93:sluice(1,true,true);post();exchange(1);plates('3012031',2);break
      }
      if([10,32,75,79,87,91,93].includes(index))hint+=' На шлюзе не сходите с круга, пока напарник не займёт следующий.'
      if([32,79,93].includes(index))hint+=' Когда напарник встанет на мост перед высокой стеной, пробеги вдоль троса к колесу.'
      if([19,32,46,87,93].includes(index))hint+=' На сортировке обменяйтесь двумя письмами и опустите их в ящики одновременно.'
      if([49,58,75,91,93].includes(index))hint+=' На печатном дворе вставайте на фигуры с табличек своего цвета. Следите за сменой сторон.'
    }
    quay('finish',0,0,9,6,extended?1.63:gap)
    return {index,chapter,title:locations[index].title,hint,length:-area(0).z,land,things,route,crossings:crossings(index,land,route),...(annex?{annex}:{})}
  }
  // Each device is an actual playable part of the deck. The bridge
  // downstream uses the same latch as pressure switches and deliveries.
  function fair(kind,course,variant=0){
    const props={link:++link,course,beat:0,flash:0,swap:variant===2}
    if(kind==='boat'){
      Object.assign(props,{rudder:variant===1?1:0,drift:0,travel:0,dx:0,dy:0,dz:-course.length*6.8})
      quay('ferry',0,.1,8.7,7.6,1.3,props)
      front=round(front-props.dz)
    }else if(kind==='table'){
      quay(variant===1?'ice':'wood',0,.32,14.6,8.4,1.44,{...props,table:true,reverse:false})
    }else{
      quay(variant?'ice':'sand',0,.28,12.5,9,1.48,{...props,volley:true,flight:0,retry:false})
    }
    for(let step=1;step<=course.length;step++)
      route.push(now.map(l=>({...waypoint(l),fair:step})))
    bridge(0,.27,7.6,5.7,1.05)
  }
  const refreshed=checkpoint?.version!==1||checkpoint.edition===2
  if(refreshed){
    const idea=shortcuts(index,{pearls,shelf,wood,garden,rock,ice,sand,ruin,raft,along,post,cove,boost,enemy,gust,
      chord,wing,bridge,fork,hand,cargo,socket,light,lift,ferry,spring,sink,sluice,plates,tune,fair})
    if(idea){
      hint=idea
      return {...finish(1.4),edition:2}
    }
  }
  // A 1.4 save finishes its current street on the original geometry.
  // The next street automatically takes the new route.
  switch(index){
    // I. A street tips away from the front door. Wide landings teach
    // movement before opening the harbour into separate routes.
    case 0:
      hint='Бегите за бумажными птицами. Оба зажмите прыжок и держите до сада. Дальше встаньте на круги своего цвета вместе.'
      wood(-.6,.18,8.5,7,.03)
      garden(-1.6,.88,7.5,7,10.6)
      for(const mark of route.at(-1))mark.sail=true
      sand(.5,.2,9.4,6.7,1.5)
      fork(['wood',-2.85,.68,4.8,6],['rock',2.85,.13,4.6,6.2],1.27)
      pads()
      bridge(0,.22,7,8,.6)
      // The planks slide into sockets on both banks, including the lower blue side.
      area(0).d=9.2
      return finish(.52)
    case 1:
      hint='Луша ищет красную жемчужину слева внизу, Тюк поднимается к синей. Встретьтесь за садом.'
      garden(-2,.66,7,8,1.55)
      fork(['wood',-5,.14,4.7,6.7],['rock',1.4,1.49,5,6.1,.5],1.55)
      fork(['sand',-6,-.44,5.3,6.5],['garden',2.9,2.28,4.6,7],1.44)
      pearls()
      fork(['rock',-4,.65,5.1],['wood',3.7,1.51,5.1],1.5)
      wood(1,1,9.6,7.4,1.53)
      raft(2,.3,6,5,1.6)
      return finish(1.45)
    case 2:
      hint='На узких крышах держитесь середины. У рычагов нажмите действие. Дальше можно пойти по разным бортам.'
      rock(1,.61,7,6)
      fork(['wood',-2.3,1,3.7,8],['wood',3.5,.18,3.5,8],1.44)
      fork(['garden',-3.4,1.7,4.6,6.2],['sand',2.8,.62,4.8,6.2],1.54)
      levers()
      bridge(-.4,1,6,9,1.3)
      fork(['ruin',-2.59,.2,3.5,6.4],['garden',3,.87,4.4,6.4],1.53)
      return finish(1.73)
    case 3:
      hint='Луша, возьми груз действием. Встретьтесь наверху. Подойди к Тюку и нажми действие ещё раз. Тюк, отнеси груз в синее гнездо и нажми действие.'
      wood(-1,.55,8,6)
      cargo(0)
      fork(['garden',-4,1.5,5],['rock',2.6,1,4.6],1.62)
      ruin(0,2.08,8.3,6.5,1.49)
      hand(0)
      fork(['wood',-3,1.14,4.7],['garden',4,2.84,5],1.55)
      socket(1)
      bridge(1,1.57,7,8)
      sand(2,.4,7,6,1.4)
      return finish()
    case 4:
      hint='Поднимитесь на общий подъёмник. Пока второй не встал рядом, платформа останется внизу. С крыши видны обе плиты.'
      sand(1,-.42,7,5.2)
      lift(2,.08)
      rock(.1,3.8,9,7,1.62)
      fork(['wood',-3.5,2.76,5.5,7],['garden',3.48,4.46,5.4,7],1.65)
      pads()
      bridge(.1,2.98,6.7,7.6)
      garden(-2.6,2.03,7,6.1)
      wood(-.4,.65,6.8,5.5)
      return finish()
    case 5:
      hint='Пока не погрузитесь вдвоём, паром не отчалит. На другой стороне прыгайте с разбега. За жемчугом поверните к широкой пристани.'
      wood(-1,.12,6,7)
      ferry(-2,-.43,8,4)
      sand(3,.2,8,6.5,1.55)
      fork(['rock',-.52,.95,5.1],['wood',5.7,-.2,4.56],1.7)
      pearls()
      bridge(2,.3,6,8.7)
      raft(0,-.37,6.8,5.6,1.6)
      ferry(-1,-.52,11,2)
      return finish(1.55)
    case 6:
      hint='У правого сада видна звезда. Она для любопытных. Жемчужины откроют ворота, а две площадки поднимут мост к рынку.'
      raft(1,-.38,6.3,5.7)
      garden(2,.57,7.2,7)
      cove(1)
      fork(['wood',-1.6,.8,4.8],['rock',5.1,1.48,4.9])
      pearls()
      rock(1.5,1.97,9.3,7)
      post()
      fork(['garden',-2.5,2.71,4.9,6.8],['ruin',5,.82,5.1,6.2,.5])
      pads()
      bridge(.7,1.4,6.4,10)
      wood(-1,.48)
      return finish()
    case 7:
      hint='Тюк берёт груз у склада. Переправьтесь вместе и передайте его Луше на большой пристани, до развилки.'
      fork(['sand',-3,-.38],['wood',3,.7])
      cargo(1)
      wood(.4,.07,9.1,7.6)
      ferry(.5,-.52,9,-3)
      rock(-3,.16,8)
      hand(1)
      fork(['garden',-6,1.07,5.2],['sand',.5,-.46,5.4])
      socket(0)
      wood(-2.5,.6,8)
      raft(1,-.32,6,5)
      return finish()
    case 8:
      hint='По пути за жемчугом найдите два затвора. Сначала нажмите на плиты, затем переведите рычаги на островках.'
      rock(-2,.53,8,5)
      fork(['wood',-5.5,.85],['garden',1.3,1.48])
      pads()
      bridge(-2,1.1,6,7)
      wood(.2,.27,9.4,7)
      post()
      fork(['ruin',-3.2,1.19,5.1,7.4],['rock',4.2,.1,5.4,7,.3])
      levers()
      bridge(1,.57,6.5,9)
      fork(['garden',-2.7,1.24],['sand',4.46,-.43],1.59)
      pearls()
      return finish()
    case 9:
      hint='Ключ у Луши. Передайте его на смотровой площадке. Впереди Тюк увидит гнездо справа, а Луша может свернуть за звездой.'
      garden(-1.5,.54,8,6.1)
      cargo(0)
      lift(-3,.52)
      rock(-3,4.4,8,7)
      hand(0)
      wood(-.8,3.4,7.7,6.2)
      cove(0,'ruin')
      fork(['rock',-3.7,2.43,5.4],['garden',2.7,3])
      socket(1)
      ruin(-.48,1.7,9.3)
      pads()
      bridge(0,.46,5.6,8.1)
      return finish()
    case 10:
      hint='У высокой арки два яруса. На крыше не сходите с плиты раньше времени. Партнёру нужно добраться до второй плиты.'
      wood(.4,.28,7)
      fork(['garden',-3.1,1.13],['wood',3.25,.14])
      fork(['rock',-4.7,2.12],['ruin',3.14,-.62])
      fork(['ruin',-4.7,3.28,5.3,7],['sand',4.12,.04,5.6,7])
      pads()
      bridge(-.2,1.23,8,9,1)
      garden(1,.4,8)
      levers()
      bridge(.5,.04,3.4,7.4)
      return finish(1.57)
    case 11:
      hint='Тюк, забери опись. На причале за паромом передай её Луше. В саду две рукоятки. Чтобы открыть ворота, нажмите их почти одновременно.'
      rock(1,.83,7,8)
      pearls()
      wood(3,.2,6)
      cargo(1)
      ferry(3,-.39,12,-5)
      garden(-2,.4,8,8)
      hand(1)
      post()
      fork(['wood',-4.9,1.2],['rock',1.5,1.04])
      socket(0)
      garden(-.76,1.87,7)
      cove(1,'wood')
      fork(['garden',-3.7,.95,5],['ruin',2.3,1.09,5])
      chord()
      bridge(0,.2,5,10)
      return finish(1.27)

    // II. Market awnings, sloping baskets and the tide channel.
    // The bank alongside each of the first two currents is dry.
    case 12:
      hint='Поток несёт к правому краю. Поправляйте курс влево или обойдите струю по доскам. За прилавками сразу две жемчужины.'
      wood(-.52,.6,9.5,6.8)
      gust(.3,.4,1.46,-.5,10,6.4)
      shelf(-1,'wood',.3)
      rock(1,.7,10.3)
      fork(['sand',-2.56,.03,5],['garden',4.13,1.5,5])
      pearls()
      wood(-.12,.71,9.6)
      gust(-1,.22,-1.68,0,8.3)
      shelf(1,'sand',-.24)
      return finish()
    case 13:
      hint='Луша берёт плату на берегу. Поднимите её на прилавок, отдайте Тюку, найдите гнездо. Белые плоты помогут пересечь поток.'
      sand(-1,-.42,8)
      cargo(0)
      gust(-2,-.35,1.2,-.6,9)
      wood(-.34,.68,7.8,5.8)
      lift(.8,.69)
      wood(1,4.5,10.6,6.6)
      hand(0)
      garden(3.2,3.18,7,6.2)
      socket(1)
      gust(3.3,2.2,-2,0,10,7)
      shelf(-1,'float',1.9)
      wood(.5,1,8.5,7)
      return finish()
    case 14:
      hint='Тюк, подбери адрес. Отдашь Луше после второго поворота. Осторожнее с трамплином, прыгайте с него на высокую крышу.'
      wood(.74,.37,7)
      cargo(1)
      gust(1,.3,2,0,7.3)
      gust(3,.7,-1.6,0,7.3)
      rock(1,1,8,7.8)
      hand(1)
      spring(.24,1.15,6.6,6)
      garden(-1,4.1,8.7,7,2.2)
      socket(0)
      post()
      wood(-2.8,3.2,6.6)
      cove(0)
      rock(-3,1.85)
      gust(-1.4,.85,1.8,-.2)
      return finish()
    case 15:
      hint='Поднимитесь на правое и левое ведро. Соберите две монетки. На третьем ведре подниметесь вместе. Там по одной плите на каждом берегу.'
      sand(1,-.37,8.6)
      fork(['wood',-2.2,.42,4.73],['wood',4,.34,4.7])
      pearls()
      lift(1,.27,3.6)
      rock(-.3,3.79,9)
      fork(['garden',-4,4.36,5.1],['wood',3,3.04,4.7])
      pads()
      bridge(0,2.68,7,8.2)
      gust(-1,1.73,0,-1.48,10,7.7)
      wood(-2,.6)
      return finish()
    case 16:
      hint='Вода сносит в сторону. Для тяжёлой посылки есть путь по скалам слева. После поворота вручите посылку Тюку и включите оба рычага.'
      rock(-1,.4,8)
      cargo(0)
      gust(.18,.42,2.4,0,11,6)
      shelf(-1,'rock',1.37,4.3)
      wood(0,.97,10,7)
      hand(0)
      gust(-2,1.11,-1.55,.52)
      garden(-3.5,1.98,7.6,7.5)
      socket(1)
      cove(0,'wood')
      fork(['ruin',-6.2,1.03,4.9],['wood',.8,1.4,5])
      levers()
      bridge(-1.9,.6,7,8.4)
      return finish()
    case 17:
      hint='У нижней развилки за потоком есть сквозной путь. Выходите на две плиты и прыгайте с трамплина на верхние прилавки.'
      gust(-.84,-.18,-1.85,-.55)
      fork(['sand',-4.5,-.74],['wood',2.5,.7])
      pads()
      bridge(-1,.32,6.6,8)
      spring(-.65,.22,7.2,6)
      garden(.4,3.3,8,6.6,2.2)
      pearls()
      gust(2.7,2.3,2.2,.18)
      shelf(-1,'wood',2.7)
      rock(2.8,1.18,8)
      raft(.2,.15)
      return finish()
    case 18:
      hint='У бака нажмите оба рычага и спуститесь к парому. По другую сторону течения Тюк найдёт груз для Луши.'
      lift(-1,.4)
      rock(-1,4.2,8.3,7)
      cove(1,'wood')
      fork(['wood',-4.7,3.22],['ruin',2.6,2.91])
      levers()
      bridge(-1,1.9,6.9,7.5)
      wood(-2,.49)
      post()
      ferry(-3,-.52,10,5)
      sand(3,.13)
      cargo(1)
      gust(2,.08,-2,-.7,8.8)
      wood(-.5,.6)
      hand(1)
      garden(-2,1.47)
      socket(0)
      return finish()
    case 19:
      hint='Два балкона идут уступами. Дайте сигнал друг другу у затворов и нажмите вместе. Так вы поднимете мост над каналом.'
      wood(.8,.57)
      fork(['garden',-2,1.58],['ruin',4,.33])
      fork(['wood',-2.6,2.48],['garden',5.5,.2])
      chord()
      bridge(1.1,1,7.8,10)
      gust(-.5,.83,-2.2,-.3,9.7)
      sand(-3,-.13)
      cargo(1)
      ferry(-3,-.4,12,3.7)
      wood(.8,.32,8)
      hand(1)
      rock(1.25,1.3)
      socket(0)
      return finish()
    case 20:
      hint='Ветер гонит вбок. Держитесь левых мостков или прыгайте по ветру на крышу справа. С высокой площадки видно обе монеты.'
      gust(.1,.25,2.32,0,10,7.1)
      shelf(-1,'wood',.75,4)
      rock(.9,.9,10.4)
      spring(2.86,.97)
      wood(3.5,4.2,8,7,2.27)
      cove(1,'garden',-.87)
      fork(['garden',0,3.26],['ruin',6.74,3.21])
      pearls()
      gust(2.1,2.1,-2.3,0,10.7,8.8)
      rock(-1,1)
      raft(-2.3,-.28)
      return finish()
    case 21:
      hint='В каждой кассе нужен свой кассир. Сначала прижмите плиты, а затем поверните ручки на противоположном конце зала в один счёт.'
      fork(['wood',-3,.35],['wood',3.3,.87])
      pads()
      bridge(.2,.13,5,10)
      sand(-2,-.64,8)
      fork(['rock',-5.34,.43],['garden',1.17,.32])
      fork(['wood',-6.7,1.39],['rock',2.25,1.22])
      chord()
      bridge(-1.95,1.1,7.4,7.7)
      gust(.22,.6,1.86,-.8)
      wood(2.5,.5)
      pearls()
      return finish()
    case 22:
      hint='Два берега сходятся у трамплина. Луша берёт адрес с внешнего берега, Тюк передаёт его в кассу на правой стороне залива.'
      fork(['sand',-3.3,-.44,5],['wood',3,.28,4.8])
      cargo(0)
      fork(['rock',-4,.34,5],['garden',4.43,1,5])
      spring(0,.4,8,6.4)
      wood(.2,3.6,8,7,2.14)
      hand(0)
      post()
      rock(2.5,2.55)
      cove(1,'sand',-.75)
      fork(['wood',-.77,1.42],['garden',5.6,2.02])
      socket(1)
      gust(2,.84,-1.5,.6)
      sand(-.18,.06,9)
      pads()
      bridge(0,.35)
      return finish()
    case 23:
      hint='По пути к таможне зажгите все таблички. Наверху рычаги поворачивают вместе. Паром отходит, когда вы оба на борту.'
      wood(1,.57)
      gust(2.5,.2,1.7,-.7)
      shelf(-1,'sand',.13)
      fork(['wood',-.7,.68],['garden',5.78,1])
      pearls()
      rock(2.1,.7,9)
      cove(0,'ruin')
      lift(0,.82)
      ruin(-1.2,4.6,9.2,8)
      post()
      fork(['wood',-4.5,3.66],['garden',2.3,4.1])
      chord()
      bridge(-1.44,2.68,7.5,8.4)
      gust(-2.8,1.5,1.85,-.3,9)
      wood(-1,.45,7)
      ferry(-2,-.42,13,5)
      sand(2.2,-.3)
      pads()
      bridge(0,.25,5.2,9)
      return finish(1.53)
    // III. Customs. The security lanes squeeze and release the view.
    // An enemy is itself the lock on the next drawbridge.
    case 24:
      hint='Ударьте ежа действием с близкого расстояния. Пока один отвлекает, второй может зайти сбоку. За решёткой осталась ещё пара монет.'
      sand(-1,-.26,8)
      ruin(-2,.57,10,9.3)
      enemy('urchin')
      bridge(-1,.5,4.9,8)
      fork(['garden',-4,1.07,5],['wood',2.4,.74,5])
      pearls()
      rock(1,1.4,10,8.5)
      enemy('urchin')
      wood(3,.39,6)
      return finish()
    case 25:
      hint='Разойдитесь по настилам. Если один сорвётся, подойдите к краю и вытащите его действием. Тропа над сетью ведёт к двум плитам.'
      wood(1,.24,7,7)
      fork(['ruin',-2.4,.92,4.3,7],['wood',3.8,.6,3.6,7])
      fork(['wood',-4.7,1.45,3.6,8],['ruin',3.08,1.36,4.7,8])
      pads()
      bridge(-.7,1.7,6.8,8)
      ruin(-2.6,2.36,9,8.4)
      enemy('urchin')
      wood(-3,1.22,4.84,9)
      shelf(1,'garden',1.7)
      garden(-.1,.63,8)
      levers()
      return finish()
    case 26:
      hint='Угорь даёт разряд. После вспышки подбегайте и бейте. От рычагов пройдите налево. Там можно подняться к звезде.'
      wood(1,.55)
      ruin(2,1.18,10.4,9.8)
      enemy('eel')
      bridge(3,.7)
      rock(2,.49,8)
      levers()
      gust(.1,.39,-1.85,.4)
      garden(-2,1.36)
      cove(0,'rock')
      post()
      spring(-3,1.33)
      ruin(-2,4.5,10.2,8,2.2)
      enemy('eel')
      wood(.53,2.58)
      rock(1.77,1.26)
      return finish()
    case 27:
      hint='Сначала пробейтесь к декларации. Луша берёт её на досмотре и отдаёт Тюку у входа в таможню. После сдачи пройдите по воде.'
      ruin(-.44,.84,9.6,8)
      enemy('eel')
      fork(['wood',-3.8,1.37],['ruin',2.67,.58])
      cargo(0)
      gust(-.7,.55,1.1,-.9)
      wood(1,.18,8)
      hand(0)
      fork(['ruin',-2.5,.95],['garden',4,1.1])
      socket(1)
      bridge(.9,.62,6,10)
      sand(2.5,-.4,9,8)
      pads()
      ferry(2,-.63,9,-4)
      return finish()
    case 28:
      hint='Следите за тенью чайки. Когда она спустится, ударьте. На смотровой вышке поверните оба рычага по счёту.'
      rock(-1,.65,8)
      garden(-3,.91,10,9)
      enemy('gull')
      fork(['wood',-5.78,1.6],['ruin',.22,1.86])
      pearls()
      lift(-2,1.57)
      ruin(-1,5.36,8.5,7)
      post()
      fork(['rock',-4.37,4.21],['wood',2.28,4.9])
      chord()
      bridge(-1,3.61,6.9,7)
      rock(.5,2.29,10.1,8.7)
      enemy('gull')
      wood(2,1.02,6.5)
      return finish()
    case 29:
      hint='Книга на верхней полке. Луша, передай её Тюку на нижнем ярусе. По пути к шлюзу придётся иметь дело с ежом и чайкой.'
      ruin(1,.81,9.2,8.2)
      enemy('urchin')
      spring(2.3,.95,6.2,6)
      wood(3,4.08,8,7.2,2.4)
      cargo(0)
      garden(1,3.2)
      cove(1,'wood')
      rock(-1.64,1.92)
      hand(0)
      wood(-3,.9,8)
      socket(1)
      bridge(-2,.3,5.3,9)
      ruin(-.7,.9,10,9.2)
      enemy('gull')
      gust(1.61,.48,1.42,-.83)
      return finish()
    case 30:
      hint='Служебные мостки расходятся по высоте. Луша выходит к левому рычагу сверху, Тюк к правому снизу. За поворотом ждёт разряд.'
      fork(['rock',-3,.74],['wood',3,.06])
      fork(['wood',-4.6,1.69,3.8,7],['sand',3.1,-.73,5,7])
      fork(['ruin',-4.72,2.6,5.1],['garden',4,.08,4.84])
      levers()
      bridge(-.17,1.15,8,8.1,1)
      ruin(1.4,1.43,10,8.8)
      enemy('eel')
      post()
      lift(3,1)
      ruin(3,4.43,9.65,8)
      enemy('urchin')
      wood(.6,2.91)
      garden(-.98,1.48)
      return finish()
    case 31:
      hint='Дайте бой по очереди. После двух караулов прижмите плиты, переправьтесь вдвоём и найдите жемчуг в зале выдачи.'
      sand(-1,-.45,9,8)
      enemy('urchin')
      gust(-2,-.22,-1.46,.8)
      shelf(1,'wood',.4)
      rock(-2.4,.63,10.3,8.5)
      enemy('eel')
      fork(['garden',-5.27,1.52],['ruin',1,.8])
      pads()
      bridge(-1.77,.57,7,8.3)
      wood(-2,.17)
      post()
      ferry(-2,-.58,11,6)
      ruin(3.56,.34,7.77,7)
      pearls()
      raft(1,.02)
      return finish()
    case 32:
      hint='Тюк, возьми жалобу. Передай Луше, как подниметесь. Сразу за гнездом два рычага, их надо повернуть одновременно.'
      garden(1,.7,10,8)
      enemy('gull')
      wood(3,1)
      cargo(1)
      lift(2,1.1)
      ruin(1,4.98,8.6,7.4)
      hand(1)
      wood(-1.55,3.85)
      socket(0)
      cove(0,'ruin',-.48)
      fork(['ruin',-4.76,2.72],['garden',1.93,3.1])
      chord()
      bridge(-1,2,7,9)
      rock(.87,1.2,10,8)
      enemy('eel')
      sand(1.5,.21)
      return finish()
    case 33:
      hint='Палыч откроет таможню, если оба сумеете достучаться. Один подбегает и бьёт, второй отвечает в течение четырёх секунд.'
      wood(.73,.26,9,7)
      fork(['rock',-2.7,1.18],['ruin',4.06,.87])
      pearls()
      ruin(.7,1.57,10,7.5)
      post()
      ruin(0,1.78,11,10.84,1.45)
      enemy('seal')
      bridge(-1,1.2,5,10.8)
      wood(-2.5,.49)
      return finish()
    case 34:
      hint='Уйдите от струи на левый берег или прыгните с неё прямо в зал. Зажмите Палыча с двух сторон и чередуйте удары.'
      rock(-1,.8,9,8)
      enemy('urchin')
      gust(0,.42,2.26,-.88,11)
      shelf(-1,'wood',.73,4.2)
      garden(.7,1.25,10.7,7.74)
      cove(1)
      fork(['ruin',-2.55,1.82],['wood',4.53,.37])
      pads()
      bridge(.96,.65,7,9)
      ruin(.22,.42,11,11)
      enemy('seal')
      ferry(-.54,-.38,10,-2.5)
      sand(-2,-.17)
      return finish()
    case 35:
      hint='Выключите сигнализацию на двух крышах. Пройдите досмотр вдвоём. Печать снимут, когда оба встанут на круглые плиты за Палычем.'
      wood(1,.54)
      spring(2,.52)
      ruin(2.7,3.86,10,9,2.2)
      enemy('gull')
      fork(['wood',-.74,4.56],['garden',5.8,3.64])
      chord()
      bridge(2.4,3.33,7.6,8.3)
      rock(.1,2.06,9,7)
      post()
      ruin(-1,.92,11,11)
      enemy('seal')
      bridge(-2,.56,4.8,8.3)
      fork(['sand',-5,-.31],['ruin',1.43,1.02])
      pads()
      bridge(-1.36,.55,6.8,8.1)
      ice(1,.15,9,7)
      return finish(1.34)
    // IV. Narrow frozen wards, followed by a full loop over the lake.
    case 36:
      hint='На льду отпустите направление заранее. По пути соберите две печати. С пружинной льдины прыгайте к верхнему пирсу.'
      ice(.68,.1,9.8,10.5,1.44)
      shelf(-1,'wood',.28)
      rock(1.6,.7,9,7)
      fork(['ice',-1.58,1,5,7.6],['ice',4.92,.4,5,7.6],1.61)
      pearls()
      spring(1.6,.85,7,6.8,1.6)
      ice(1.48,3.93,9.1,10,2.4)
      garden(-1,2.71,8)
      wood(-3,1.32)
      ice(-1.38,.19,8.8,8)
      return finish(1.57)
    case 37:
      hint='За катком поверните налево к палате. Одна пара варежек на тумбочках, вторая за мостом. Не разгоняйтесь перед остановкой.'
      ice(1.58,.3,9,10)
      wood(3.2,.7,7,7)
      along(-1,'ice',.75,7,7)
      rock(-4.3,1.3,8,6)
      pearls()
      lift(-3,1.23)
      ruin(-2.6,4.92,8,8)
      pads()
      bridge(-2,3.62,5.6,8)
      ice(.74,2.38,8.65,8)
      fork(['garden',-2.78,1.34],['ruin',4.35,1.25])
      pearls()
      wood(.72,.51,8)
      return finish()
    case 38:
      hint='Звезда у дальней кромки. На середине озера можно идти по льду или по крышам вдоль него. Поворот к рычагам за старым причалом.'
      wood(-1,.3,8)
      ice(-2,.16,10,11)
      shelf(1,'ruin',.82,4.2)
      rock(-4,.94,7)
      cove(0,'ice')
      along(1,'ice',.5,7,6)
      ice(5,.07,8.2,9.6)
      ruin(4.8,.74,7,7.3)
      post()
      along(-1,'wood',1.46)
      fork(['ice',-6.87,1.4,5,8.6],['rock',-.23,2.4,5,8.6])
      levers()
      bridge(-3.2,1.12,7.4,8)
      ice(-.71,.35,9,8)
      return finish()
    case 39:
      hint='Сначала оба к жемчугу. Тюк, неси посылку через застеклённый зал. Луша, прими её на площадке у лестницы и доставь к левому причалу.'
      fork(['wood',-3,.62],['rock',3.5,.27])
      pearls()
      ruin(-.46,.99,8)
      cargo(1)
      ice(-2.6,.9,8.6,10)
      shelf(1,'wood',1.4)
      ice(-1.1,1.32,9,8.5)
      garden(.28,1.9,8)
      hand(1)
      fork(['ice',-3.25,2.1,5.3,9],['ruin',4,2.85,4.8,9])
      fork(['wood',-4.2,1.15],['garden',4.26,1.78])
      socket(0)
      bridge(.02,.62,8,10)
      return finish()
    case 40:
      hint='По ледяной спирали поднимайтесь до звонка. От угла к углу держитесь рядом. После верхней пары рычагов ищите каток внизу справа.'
      ice(-2,.3,8.4,7)
      rock(-4.52,1.12,6.2,7.3)
      along(1,'ice',1.53,7.4,7.3)
      ice(5.1,2.1,7,7.5)
      along(-1,'rock',2.91,7,7.5)
      pearls()
      post()
      ice(-5,3.37,8,7.7)
      along(1,'ice',4.2,7.4,7.2)
      ruin(4,4.6,7,8)
      chord()
      bridge(1.86,3.87,5.7,8)
      rock(-.2,2.84)
      ice(2.87,1.35,8.4,10)
      wood(1,.26)
      return finish()
    case 41:
      hint='Доставьте посылку с пристани на баржу. За высоким льдом нужен ещё один пассажир. Найдите его на правой площадке и заберите слева.'
      sand(-1,-.44)
      cargo(0)
      ferry(-2,-.62,12,6)
      wood(4,.23,7)
      hand(0)
      ice(2.7,.61,8.42,9)
      rock(1,1.27)
      socket(1)
      post()
      cove(1,'garden')
      spring(.8,1.23)
      ice(.2,4.5,9,8.5,2.26)
      wood(2,3.1)
      cargo(1)
      rock(-.3,2)
      hand(1)
      wood(-2.5,.94)
      socket(0)
      return finish()
    case 42:
      hint='С катка к банкам с компотом. Отбейте обе атаки ежей. У развилки найдите каждую монету. За ними караулит чайка.'
      ice(.83,.14,8,9.4)
      wood(2,.78,9,8.3)
      enemy('urchin')
      along(-1,'ice',.53,7.6,7)
      rock(-5.9,1.21,9.3,8)
      enemy('urchin')
      ice(-3,.56,8.5,8.5)
      fork(['garden',-6.36,1.34],['ruin',.55,.88])
      pearls()
      rock(-2,.76,9.5,8)
      enemy('gull')
      sand(.8,-.22,8.7)
      return finish()
    case 43:
      hint='За сетью есть сырая доска. Соберитесь на пароме. Поверните оба выключателя, прежде чем снова выходить на лёд.'
      garden(1,.75,8)
      ice(2.6,.24,8.8,8.4)
      rock(3,.5,9.28,9)
      enemy('eel')
      wood(1,.06,5.5,10)
      ferry(-1,-.52,9,-4)
      sand(-5,.15)
      post()
      along(1,'ice',.63,7.3,6.6)
      fork(['wood',.17,.78],['garden',6.52,1.2])
      chord()
      bridge(3,.6,6.5,8)
      ice(1.5,.05,8,10)
      return finish()
    case 44:
      hint='У водоспуска сверните вправо. Сначала прижмите круглые плиты. На развилке за мостом жёлоб скользкий, вдоль него можно пройти пешком.'
      ice(-3,.2,8.2,8)
      sand(-6.46,-.74,7)
      along(1,'rock',.25,5.78,6,1.75)
      cove(1,'ruin')
      gust(3,.38,-2,-.6,9.55)
      fork(['wood',.5,.5],['garden',7.2,1.41])
      pads()
      bridge(3.5,.77,6.6,8)
      ice(1.88,.57,7,10.7)
      shelf(-1,'rock',.84,4.1)
      wood(-.8,.8,10)
      pearls()
      sand(-2,-.36)
      return finish()
    case 45:
      hint='Две очереди у окна выдачи. Если проскользнёте мимо жемчуга, вернитесь. После боя на острове дайте сигнал с двух берегов.'
      fork(['ice',-3.58,.3,5.7,10],['ice',3.59,.4,5.7,10])
      fork(['wood',-4.8,1,5],['rock',3.66,.75,5])
      pearls()
      ruin(.2,1.47,10.7,9)
      enemy('urchin')
      lift(.36,1.4)
      ice(-.72,5.21,9.7,10)
      wood(-2.8,4.02,7)
      post()
      fork(['ruin',-6.17,3.28],['garden',.68,3])
      chord()
      bridge(-1.93,2.38,7.1,8)
      ice(.63,1,8.24,9)
      return finish()
    case 46:
      hint='Берите посылку у воды. После подъёмника Тюк примет её у Луши. Из верхнего зала прыгайте влево, спуститесь к гнезду. Следите за чайкой.'
      wood(1,.53)
      cargo(0)
      ferry(2,-.39,10,-4)
      wood(-1.68,.39,7.6)
      lift(.64,.45)
      ruin(2,4.2,7,7)
      hand(0)
      cove(1,'ice')
      along(-1,'ice',3.42,7.5,7)
      ice(-5.74,2.85,8.9,8)
      shelf(1,'wood',2.52)
      rock(-4.5,1.71,8)
      socket(1)
      post()
      garden(-1.55,1,10.4,8.4)
      enemy('gull')
      ice(.75,.38,8.5,9)
      return finish()
    case 47:
      hint='Отбейте нос ледокола у ежа и угря. По уцелевшим настилам бегите к двум рычагам. Последний пролив пройдите вместе на льдине.'
      rock(-.5,.9,9,8.5)
      enemy('urchin')
      ice(-1,1.22,8.5,10.8)
      gust(.63,1.15,1.88,-.9,8.78)
      ruin(2.48,1.95,10.2,8.35)
      enemy('eel')
      bridge(1,1.48,5.74,8.86)
      garden(-1,.6,9,7.12)
      post()
      fork(['ice',-4.52,.25,5.3,9],['wood',2.4,1.26,4.6,9])
      fork(['wood',-4,.74],['rock',3,1.85])
      levers()
      bridge(.2,.59,7.6,10)
      sand(2,-.4,8)
      ferry(2,-.56,11,-4)
      return finish()
    // V. The undelivered voices. The boats on opposite sides of the
    // sorting room form the two ends of a call-and-response.
    case 48:
      hint='На почте вместо звонка эхо. Встаньте у своих рычагов. Луша нажимает, Тюк отвечает, Луша повторяет. На каждый ответ две секунды.'
      wood(-1,.27,8,6.45)
      ruin(-2.3,1.04,9.41,7.76)
      tune()
      bridge(-2,.63,4.87,8)
      raft(-.46,-.24,6.4,5.78)
      rock(1.3,.64,10,8.3)
      enemy('gull')
      fork(['wood',-2.5,1.39,5.1],['garden',4.4,1.54,5.14])
      pearls()
      ruin(.7,.6,8.5)
      return finish()
    case 49:
      hint='Тюк приносит марку с катка. Луша вкладывает её в левое гнездо. Для обратной квитанции сыграйте три удара с разных берегов.'
      ice(1.2,.43,8.5,9.4)
      wood(2.9,.66)
      cargo(1)
      along(-1,'ice',.74,7.4,6)
      ruin(-4.12,1.45,8,7)
      hand(1)
      fork(['wood',-7.08,1.79],['rock',-.61,2])
      socket(0)
      bridge(-3.2,1.34,7.7,8.2)
      sand(-.43,-.13,8)
      wing(1,'lever','echo')
      raft(1.5,-.39)
      return finish()
    case 50:
      hint='Откройте оба отделения по очереди. Для второй пары рычагов Луша поднимается наверх, а Тюк остаётся внизу. Ищите жемчуг на крыше.'
      garden(1,.75,9)
      wing(0,'lever','echo')
      bridge(1.9,.38,4.67,7.81)
      ice(.2,.28,8,9)
      ruin(-1,1.1,10.1,8.53)
      enemy('urchin')
      fork(['wood',-4.4,2.16],['ruin',2.5,.74])
      fork(['garden',-5.28,3.1],['rock',1.78,.39])
      tune()
      bridge(-2,1.64,7.86,8)
      spring(.28,1.35)
      ruin(.7,4.3,8.36,7.1,2.55)
      pearls()
      wood(2.7,2.88)
      rock(.8,1.33)
      return finish()
    case 51:
      hint='Сначала доставьте посылку в правое гнездо. Чтобы взять высокую стену за ним, сблизьтесь, нажмите действие вместе и сразу прыгайте.'
      ruin(-1.6,.8,10,8)
      enemy('eel')
      wood(-3.3,1.04)
      cargo(0)
      ferry(-3,.17,11,6)
      sand(3.03,.11)
      hand(0)
      wood(2,.8)
      socket(1)
      rock(1,.64,7.56,5)
      boost()
      ruin(.74,3.15,9,7,1.46)
      wing(1,'lever','echo',.53)
      bridge(1.6,2.35,5,9)
      wood(2.5,1.27)
      return finish()
    case 52:
      hint='Летите по струе к трамплину. Чайку отгоните у верхней почты. Справа есть звезда, а эхо придётся подать с двух крыш.'
      gust(-1.48,.32,-1.84,-1,11)
      spring(-2.3,.4)
      ruin(-1.46,3.32,10,8.5,2.5)
      enemy('gull')
      along(1,'garden',4.13,7.4,7)
      cove(1,'wood',-.71)
      gust(6.7,3.32,-2.3,0)
      fork(['wood',1.75,2.86],['ruin',8.2,2.18])
      tune()
      bridge(4.9,1.55,7.38,9)
      garden(2.7,1.32,7.8)
      pearls()
      gust(.34,.39,-1.28,-.76)
      return finish()
    case 53:
      hint='Донесите оба уведомления. Первый груз берёт Луша и передаёт Тюку у причала. Второй идёт в обратном порядке. Дайте маме ответ у двух окон.'
      fork(['garden',-3.3,.88],['wood',3.2,.45])
      cargo(0)
      rock(-.35,.46,8)
      hand(0)
      ferry(1,-.15,8,3)
      wood(3,.44)
      socket(1)
      garden(3,1.15,8)
      post()
      cargo(1)
      along(-1,'wood',.57,6.8,6.3)
      hand(1)
      ferry(-4.8,-.3,12,3)
      ruin(-1.54,.61)
      socket(0)
      fork(['garden',-4.87,1.46],['rock',1.77,.65])
      tune()
      bridge(-.68,.55,6.47,9)
      return finish()
    case 54:
      hint='У старой почты первая запись за угрём. По обломкам доберитесь до второй. Если догнать ответ трудно, сначала встаньте у обоих окон.'
      ruin(1,.75,10,8)
      enemy('eel')
      ice(3,.75,8,8.4)
      rock(3.6,1.45)
      wing(1,'lever','echo')
      bridge(2.1,1.12,5.3,8.2)
      raft(.3,.34)
      wood(-1.8,.92,8)
      cove(0,'garden')
      post()
      rock(-3.1,1.82,9.88,8.87)
      enemy('urchin')
      fork(['wood',-6.2,2.64],['ruin',.2,1.34])
      tune()
      bridge(-2.66,1.28,6.7,8.5)
      sand(-.6,-.08)
      return finish()
    case 55:
      hint='Возьмите запись с собой. Ориентируйтесь на свободные края катков. За первым поворотом отдайте груз Луше, за вторым вложите его в гнездо.'
      garden(-1,.86,9,8)
      enemy('gull')
      wood(-3,1.21)
      cargo(1)
      ice(-4,1.17,8,9.68)
      along(1,'ruin',2.08,7,7)
      hand(1)
      ice(4.82,2.24,7,10.5)
      shelf(1,'garden',2.8)
      along(-1,'wood',1.6,7.25,7)
      socket(0)
      raft(-4,.26)
      gust(-2,.01,1.9,0)
      ruin(.63,.7,9)
      wing(0,'lever','echo')
      bridge(1,.15)
      return finish()
    case 56:
      hint='Спуститесь под колокольню. Первая дверь за двумя печатями. До второй плывите на пароме и передайте три удара с края воды.'
      lift(.8,.45)
      ruin(-1,4.36,9.5,8.34)
      enemy('eel')
      ice(-2.6,3.09,8.26,9)
      fork(['ruin',-6,1.81],['wood',.65,2.13])
      pearls()
      rock(-2.7,1.13)
      cove(0,'ice',-.64)
      post()
      sand(-1,-.21)
      ferry(-1,-.6,14,4)
      rock(3,.34,10,8.7)
      enemy('urchin')
      wood(1,.2,7.64)
      wing(0,'lever','echo',-.72)
      bridge(.2,.13,5.14,9.56)
      return finish()
    case 57:
      hint='Дождитесь ответа обоих рычагов. Донне Динь надо ответить по очереди клешнями. Сблизьтесь сразу после её удара.'
      ice(1,.53,8.7,9.22)
      fork(['ruin',-2.37,1.54],['rock',4.51,.84])
      tune()
      bridge(1,1.08,7.5,8)
      garden(-1.72,1.81,10.4,8.4)
      enemy('gull')
      wood(-3,1.27)
      post()
      ruin(-.64,.77,11,11)
      enemy('bell')
      bridge(0,.32,6,11)
      return finish()
    case 58:
      hint='Левый край прилёг ко льду. Справа есть дорога по дереву. Встретьтесь снова за плитами, на верхнем причале позовите Донну.'
      rock(-1,.8,9,8)
      enemy('urchin')
      fork(['ice',-4,1.25,5,9],['wood',2.25,1.43,5,9])
      fork(['ruin',-5.1,1.89],['garden',2.94,2.26])
      pads()
      bridge(-1.13,1.34,7,10)
      ruin(-1,1.37,7.1,5.3)
      boost()
      wood(-.84,3.82,7,6,1.53)
      post()
      wing(1,'lever','echo',-.8)
      bridge(.3,2.91,5.4,7)
      ruin(1,1.61,11,11)
      enemy('bell')
      ferry(1,.3,8,-3)
      return finish()
    case 59:
      hint='Передайте голос матери из рук в руки. После боя с Донной ищите крайние рукоятки. Последний удар даёт Луша.'
      wood(1,.28)
      cargo(1)
      gust(1.4,.13,2,-.77,10)
      rock(3.34,.81)
      hand(1)
      ferry(3,-.04,13,-6)
      wood(-3,.54,8)
      socket(0)
      ruin(-2.51,1.04,10.2,9)
      enemy('eel')
      bridge(-2,1.06)
      garden(-1.08,1.87,9)
      post()
      lift(.78,1.6)
      ruin(2.33,5.23,11,11)
      enemy('bell')
      rock(.28,3.7)
      fork(['ruin',-3.27,2.34],['garden',3.66,3.32])
      tune()
      bridge(0,1.42,7.2,8.8)
      wood(0,.48)
      return finish()
    // VI. Semaphore stations. Read from the first lens to the last:
    // the receivers get further apart in plan and then in elevation.
    case 60:
      hint='Займите круги и держите свет вдвоём. У второго маяка Тюк уходит на остров справа. С обоих кругов прыгните вверх.'
      wood(1,.32,8.42)
      garden(2.3,1.1,9,7)
      light()
      bridge(1.21,1,5.42,8.16)
      rock(-.76,1.74,7)
      wing(1,'pad','light',1,'jump')
      bridge(-1.65,1,4.75,9.37)
      ice(-.3,.28,8.6,9.36)
      sand(1.16,-.38,8.27)
      pearls()
      return finish()
    case 61:
      hint='Вспыхните прыжком вдвоём. За подъёмником разойдитесь по высоте и шагайте вперёд или назад, чтобы провести луч сквозь оба кольца.'
      sand(-1,-.44)
      fork(['rock',-4,.64],['wood',2,.32])
      light('jump')
      bridge(-1.25,.34,6.7,10)
      ice(-3.17,.52,8.2,8)
      along(1,'garden',1.47,7,7)
      lift(4.14,1.27)
      ruin(3,5.12,7.32)
      post()
      fork(['rock',-.71,5.6],['wood',6.1,3.7])
      fork(['garden',-1.24,5.95],['ruin',6.85,2.8])
      light('ray')
      bridge(2.76,3.58,7.61,8.77)
      wood(.3,2.37)
      ice(-2.5,1.12,7.34,8)
      return finish()
    case 62:
      hint='Запустите огонёк с яркой линзы. Напарник ловит его на светящейся мишени. За паромом поменяйтесь ролями.'
      rock(-1,.83,9.27)
      wing(0,'pad','light',-.71,'relay')
      bridge(-2,.32,5,8.23)
      ferry(-2,-.33,12,6)
      wood(4,.24,7.8,7)
      along(-1,'ice',.36,7.2,7)
      sand(-4.81,-.78,8)
      wing(1,'pad','light',-.44,'relay')
      bridge(-2.4,-.25,5.5,9)
      fork(['ruin',-5,.67],['wood',1.26,.84])
      pearls()
      garden(-.3,1.08,8)
      return finish()
    case 63:
      hint='Сведите луч в кольцах, двигаясь вдоль крыш. На второй паре башен поймайте луч ещё раз после поворота зеркал.'
      wood(1,.6,8)
      fork(['garden',-2.7,1.7],['wood',4,.16])
      fork(['rock',-3.4,2.85],['ice',5.55,-.36])
      fork(['ruin',-3.8,3.91,5],['sand',5.83,-.53,5])
      light('ray')
      bridge(.88,.72,7.72,8)
      rock(-.4,1.28,8)
      post()
      fork(['ice',-3.87,.61],['garden',3.05,2.28])
      fork(['wood',-4.56,-.1],['rock',3.81,3.39])
      fork(['sand',-5.16,-.6,5],['ruin',4.72,4.45,5])
      light('sweep')
      bridge(.02,.54,8,9.23)
      return finish()
    case 64:
      hint='Перебросьте свет с крайнего фонаря. За чайкой огонёк нужно вернуть. Поймав его, бегите к центру и бросайте обратно.'
      wood(-.64,.5)
      gust(-2,.17,-2.16,0)
      shelf(1,'wood',.79)
      ruin(-2.4,.92,10,8.75)
      enemy('eel')
      spring(-1.76,.87)
      rock(-.96,4,8,7,2.61)
      post()
      wing(0,'pad','light',.83,'relay')
      bridge(1.28,3.12,5.15,9)
      garden(2.72,2.27,9.54,9.18)
      enemy('gull')
      ice(1,1,8.28,9)
      fork(['wood',-2.53,.3],['sand',4.6,-.3])
      light('return')
      bridge(.76,.07,6.6,8.1)
      return finish()
    case 65:
      hint='За подъёмником направьте луч сквозь оба кольца. Звезда у левой стены. За катком зеркала меняют угол.'
      ice(-.9,.17,9,10.5)
      lift(-2,.13)
      rock(-2.4,4.07,7.4,7)
      wing(1,'pad','light',.94,'ray')
      bridge(-1,3.6,5,9)
      wood(-.35,2.8)
      cove(0,'ice',.65)
      post()
      ice(2.23,2.05,7.4,10)
      shelf(-1,'rock',1.5)
      ruin(2.1,1.58,9)
      pearls()
      along(-1,'ice',.48,7.7,8)
      wood(-5.36,.32,7)
      wing(1,'pad','light',1,'sweep')
      bridge(-2.7,.47,4.85,7.74)
      return finish()
    case 66:
      hint='Зажгите башни прыжком с обоих кругов. Подсадите друг друга с края. На причале Тюк передаст Луше линзу. В саду перебросьте огонёк.'
      fork(['wood',-3.35,.47],['rock',3.61,.94])
      light('jump')
      bridge(.45,.2,7.35,8)
      rock(1,.81,7.64,5.21)
      boost()
      ruin(1.37,3.32,9.38,8,1.38)
      enemy('gull')
      wood(3.12,2.33)
      cargo(1)
      ice(2.64,1.34,9.1,8.78)
      wood(.65,.66,8.11)
      hand(1)
      ferry(-1,-.2,10,-4)
      ruin(-4.56,.73)
      socket(0)
      along(1,'garden',1.3,7,6)
      light('relay')
      bridge(2,.57)
      return finish()
    case 67:
      hint='На льду Луша сворачивает налево, Тюк поднимается по правой стене. Проведите луч через оба ряда колец. Наверху зажмите свет вместе.'
      ice(1.32,.21,10,10)
      fork(['ice',-2.44,.51,4.8,9.31],['rock',4.66,1.3,5,9.31])
      fork(['wood',-4,.37],['garden',5.7,2.5])
      light('sweep')
      bridge(.77,1.42,8.06,8.73)
      ice(.6,1.5,8.2,9.4)
      wood(-1.41,2.23)
      cove(1,'rock')
      post()
      lift(-2.54,2.08)
      ruin(-2,5.81,8,7)
      wing(0,'pad','light')
      bridge(-.47,4.3,5.4,8.7)
      rock(2.37,2.81)
      ice(2.3,1.42,8.2,9.1)
      wood(.47,.47)
      return finish()
    case 68:
      hint='На лодках шаг с круга к носу или корме меняет цель броска. Встречайте свет в кольце и бросайте обратно. Промахнулись? Повторите бросок.'
      wood(.46,.45)
      gust(1.74,.07,1.85,.37)
      // Keep the two original berths for saves made on the former shore.
      fork(['ferry',-1.97,1.11,4.4,6,0,{dx:-2.32,dy:-.32,dz:-.5,period:4.5,formerShore:'garden'}],
        ['ferry',4.87,.66,4.4,6,0,{dx:2.32,dy:.26,dz:.5,period:4.5,formerShore:'ruin'}])
      light('return')
      bridge(1,.3,6.54,9.46)
      ferry(1,-.54,13,-6)
      sand(-4.57,.18,10,8.76)
      enemy('urchin')
      post()
      spring(-2.38,.36)
      gust(-2,3.5,2.46,0,10,7.3)
      rock(.2,2.51,7.86,6)
      wing(1,'pad','light',-.64,'jump')
      bridge(1,1.47)
      return finish()
    case 69:
      hint='За верхним дозором перебросьте свет. Ниже обойдите лёд по краю или скользите напрямую. Последние линзы сводятся по высоте.'
      spring(-1,.1)
      garden(-2.4,3.18,9.67,8.5,2.72)
      enemy('gull')
      ruin(-3.09,4.05,7)
      wing(1,'pad','light',1.13,'relay')
      bridge(-1.26,3.4,4.93,9.3)
      rock(.65,2.28,10,8)
      post()
      ice(-.64,1.85,6.67,10.1)
      shelf(1,'wood',1.44,4.17)
      ruin(1.47,.91,10.31,9)
      enemy('eel')
      fork(['rock',-2.26,1.52],['sand',4.96,-.17])
      light('ray')
      bridge(1.4,.37,7,8)
      return finish()
    case 70:
      hint='Сложите из огней карту, прицеливаясь вперёд и назад. Наверху обменяйтесь огнями. Внизу передайте конверт напарнику.'
      sand(-.77,-.67,8)
      wing(0,'pad','light',1,'sweep')
      bridge(-1.7,.27,5.72,8.3)
      lift(-2.13,.24)
      ruin(-1.6,4.13,8)
      wing(1,'pad','light',-.64,'return')
      bridge(0,3.04,5.1,7.4)
      garden(2.47,2.55)
      cove(1,'ruin')
      post()
      wood(2,1.36)
      cargo(0)
      gust(.44,.61,-2.36,0,9.27)
      rock(-2,.71)
      hand(0)
      fork(['sand',-5.1,-.16],['garden',1.2,1.16])
      socket(1)
      bridge(-.9,.15,6.77,9.75)
      return finish()
    case 71:
      hint='Дайте сигнал с башни и дождитесь ответа. За паромом взлетите с кругов вместе. За огнями ответьте тремя ударами по очереди.'
      garden(1,.78,9.37,8.79)
      enemy('gull')
      lift(2.56,.6)
      ruin(2.2,4.46)
      wing(0,'pad','light',1.16,'return')
      bridge(1,3.26,5.43,9.4)
      ice(.63,2.58,8.64,10.35)
      rock(-1,1.27,10,9)
      enemy('eel')
      wood(-3,.47)
      post()
      ferry(-3,-.58,14,6)
      fork(['sand',-.3,-.27,5],['wood',6.25,.43,5])
      light('jump')
      bridge(2.64,.56,7.34,9.2)
      garden(.38,1.43,8.43,7)
      tune()
      bridge(0,.44,5.4,10)
      return finish()
    // VII. The seam opens. Each crumbling tooth has a safe takeoff,
    // then the route fractures into independent, offset chains.
    case 72:
      hint='С треснувшей плитки уходите сразу. На большом берегу прижмите круги. За следующим разломом каждый найдёт свой зуб.'
      wood(-1,.3,8)
      sink(-2,.14,7,5.57,1.6)
      rock(-1.3,.91,8.3,7.2,1.54)
      pads()
      bridge(.5,.37,5.38,8.55)
      fork(['sink',-3,.18,5,5.8],['sink',3.7,.54,5,5.8],1.58)
      fork(['garden',-3.65,1.14],['wood',4.74,.3],1.6)
      pearls()
      wood(1,.56,8.7)
      sink(-.54,.1,6.65,5.35)
      return finish(1.47)
    case 73:
      hint='На старом пирсе помогите друг другу взять высокую стену. Сорвётесь, нажимайте действие с берега. Разойдитесь на два края раскола.'
      wood(1,.45,7.7,5.7)
      boost()
      rock(1.1,2.92,8.16,7,1.52)
      sink(-.45,2.5,6.7,5)
      ruin(-2.4,1.73,7.87,7)
      wing(0,'pad',false,-.5)
      bridge(-.7,1.18,4.2,9.7)
      wood(.46,.66)
      post()
      fork(['sink',-2.67,.28,5.1],['ice',3.8,1.43,5.1],1.68)
      fork(['sand',-3.44,-.38],['garden',4.36,1.64],1.58)
      chord()
      bridge(.28,.32,7.15,8)
      return finish()
    case 74:
      hint='Разберите первый заслон. В следующем ряду слева осталась полка, справа лёд, а в середине всё проваливается. Последний ёж охраняет кассу.'
      rock(-1,.75,9.55,8.31)
      enemy('urchin')
      wood(-2,1,9.82)
      sink(-2,.68,5.2,7)
      shelf(-1,'wood',1.49)
      shelf(1,'ice',.23)
      garden(-1,1.38,10.1,7.27)
      cove(1,'wood')
      post()
      fork(['sink',-4.1,1],['rock',2.78,2.25])
      ruin(-.3,1.41,10.1,9)
      enemy('urchin')
      bridge(2,.64)
      wood(1.75,.52)
      wing(0,'lever',true)
      return finish()
    case 75:
      hint='Удар спрятан в земле. Откройте три рокочущих затвора по порядку. Между ними две щели, а выше по берегу дежурит Фая.'
      ice(1,.32,8.74,9.8)
      wood(2.66,.7)
      tune()
      bridge(1.04,.53)
      sink(-1,.13)
      garden(-2.35,.74,9.8,8.63)
      enemy('gull')
      post()
      lift(-1.84,.83)
      ruin(-.47,4.63)
      wing(1,'lever','echo')
      bridge(.28,3.61)
      sink(1.5,2.51)
      fork(['rock',-2,1.46],['wood',4.44,2.1])
      tune()
      bridge(.36,.76,6.62,8)
      return finish()
    case 76:
      hint='Списки сразу в два окна. Передайте первую сумку на балконе, а вторую перед самым потоком. Два круга у воды помогут уйти с моста.'
      wood(1,.37)
      cargo(1)
      gust(2,.15,-2.34,-.5)
      garden(-.45,.95)
      hand(1)
      fork(['wood',-3.84,1.44],['garden',3.05,.83])
      socket(0)
      bridge(-1,.43,7,9)
      rock(.34,.89,8)
      post()
      cargo(0)
      along(1,'wood',.56)
      hand(0)
      gust(6.5,.26,-2.46,-.77,10)
      ruin(4,1.13)
      socket(1)
      sink(2,.6)
      sand(.12,-.56,8)
      pads()
      bridge(-.74,.21)
      return finish()
    case 77:
      hint='Очередь на правом склоне длиннее. Обойдите скользкий участок слева. Ключ от дома принимайте на высокой площадке.'
      ice(-.57,.2,8.74,10)
      shelf(-1,'wood',.9)
      ruin(-2.26,1.11,9.68,8.43)
      enemy('eel')
      spring(-1.44,1.07)
      wood(.38,4.23,7.8,6.7,2.41)
      cargo(0)
      garden(2,3.43)
      hand(0)
      post()
      fork(['ice',-1.5,2.44,5,7.46],['sink',5.24,2.51,5,7.46])
      fork(['rock',-1.12,1.84],['wood',5.28,1.52])
      socket(1)
      bridge(1,.85,7.14,8)
      return finish()
    case 78:
      hint='У дальнего разлома помогите друг другу забраться на обрыв. Разойдитесь надвое. Мост появится, когда займёте оба круга.'
      raft(.75,-.25)
      ferry(1,-.5,10,-5)
      sand(-3.5,-.14)
      sink(-1.67,.13,7,5.2,1.72)
      rock(.42,.67,7,5.4)
      boost()
      garden(.4,3.16,9.84,8.44,1.46)
      enemy('gull')
      wood(2.44,2.36)
      post()
      fork(['sink',-1.07,1.34],['sink',5.8,1.92])
      fork(['sand',-2,.15],['rock',6.4,1.53])
      pads()
      bridge(2,.67,7.4,8)
      return finish()
    case 79:
      hint='Идите по обе стороны шва. Первая пара заклёпок поддаётся сразу. Вторую тяните вместе. На третьей удерживайте свет, пока шов не разойдётся.'
      fork(['rock',-3.36,.97],['wood',3.67,.31])
      levers()
      bridge(.27,.62,7,8)
      sink(-1,.28)
      garden(-2,.94)
      cove(0,'ice')
      post()
      fork(['wood',-5.27,1.36],['rock',1.56,.58])
      chord()
      bridge(-1.47,.38,7.12,9)
      fork(['sink',-4.91,.17],['ice',2.03,.74])
      fork(['sand',-4.45,-.3],['garden',3,1.39])
      light()
      bridge(.16,.34,7.6,9)
      return finish()
    case 80:
      hint='Держите луч через трещину. После этого Луша берёт чайник. Тюк, забери его на островке перед паромом и продолжай по краю маяка.'
      garden(.82,.73,8.4)
      wing(1,'pad','light')
      bridge(1.35,.62,5.44,9)
      rock(-1,.85)
      cargo(0)
      sink(-2.55,.3)
      wood(-3,.4,7.4)
      hand(0)
      ferry(-3,-.44,14,6)
      sand(3,.19)
      socket(1)
      ruin(1,1.07,10,8.4)
      enemy('gull')
      fork(['garden',-2.24,1.47],['wood',4.24,.73])
      pearls()
      return finish()
    case 81:
      hint='Розовая плитка тонкая. Перебегайте каждый по своей полосе и дожидайтесь друг друга на целых льдинах. Нужны обе печати.'
      wood(-.5,.34,9)
      fork(['sink',-4,.06,4.9],['ice',3,.44,4.9])
      fork(['rock',-4.76,.79],['garden',2.28,1.11])
      pearls()
      bridge(-1,.39,6.7,8)
      raft(.5,-.55)
      sand(1,-.37)
      post()
      fork(['ice',-2.51,.3],['sink',4.31,.06])
      fork(['wood',-1.7,.66],['rock',5.5,.7])
      pads()
      bridge(1,.29,6.72,9.44)
      gust(-.7,.04,-2.33,0)
      return finish()
    case 82:
      hint='Доставьте оба дома. Один перевезите через шов на пароме. Второй поднимите с собой на лифте и передайте Тюку у верхней дверцы.'
      wood(1,.31)
      cargo(1)
      ferry(3,-.36,13,-6)
      sand(-3,-.16)
      hand(1)
      sink(-1.44,.22)
      rock(.27,.88)
      socket(0)
      wood(2.2,.17)
      cove(1,'ruin')
      post()
      cargo(0)
      lift(3,.23)
      ruin(2,4.14)
      hand(0)
      ice(-.2,3,8,9.66)
      wood(-2.42,1.83)
      socket(1)
      bridge(-1,.63,5.2,10.7)
      return finish()
    case 83:
      hint='Разомкните цепь лучом над трещинами. За подъёмником есть верхняя линза. Луша, подай сигнал с неё. Тюк, ответь снизу.'
      ruin(-.6,.82,9.5,8.8)
      enemy('urchin')
      sink(-2.53,.45)
      rock(-3.03,1.24)
      wing(1,'pad','light')
      bridge(-1.86,.4)
      ice(.62,.27,8.3,9.7)
      garden(2,.93,10.14,9)
      enemy('gull')
      post()
      lift(1,.78)
      wood(-.61,4.63)
      fork(['rock',-4.16,5.6],['sink',3,3.29])
      fork(['ruin',-5.15,6.37,5],['wood',3.92,2,5])
      light()
      bridge(-1.25,2.88,7.4,9)
      ice(.44,1.58,8.24,9)
      raft(1,.14)
      return finish()
    // VIII. The chain. Look out to sea from the copper roof, descend to
    // the engine room, climb back past the cabinets to the locked drum.
    case 84:
      hint='К медной крыше поднимайтесь вместе. Сборщик держит цепь крестом. После замаха ударьте его с двух сторон и уходите по узкому настилу.'
      ice(.84,.3,8.43,9.7)
      wood(2.2,.87,9.8,8.55)
      enemy('urchin')
      sink(1.47,.23)
      rock(-.48,.8)
      lift(-1,.85)
      ruin(-1.64,4.68,8.3,7)
      post()
      along(1,'wood',5.49,6.8,7)
      garden(6,5.23,8)
      pearls()
      ruin(3.13,4.73,11,11)
      enemy('collector')
      bridge(.67,3.35,4.28,10.86)
      wood(-2.42,1.86)
      raft(-1,.34)
      return finish()
    case 85:
      hint='Тюк, подбери мяч за угрём. Отдай его Луше на площадке под окном. Нажмите действие вдвоём и прыгайте на подоконник за гнездом.'
      ruin(-1,.78,10.12,9.46)
      enemy('eel')
      wood(1.14,.5)
      cargo(1)
      ice(2.26,.34,7.4,10)
      shelf(-1,'garden',.63)
      rock(.62,1.11)
      hand(1)
      fork(['wood',-2.64,.63],['garden',4.32,1.68])
      socket(0)
      bridge(.71,1,7,9)
      rock(.86,1.11,7.68,5.2)
      boost()
      garden(.7,3.58,9.47,7.4,1.4)
      post()
      along(-1,'wood',2.65)
      rock(-5.69,1.93,9.65,8.2)
      enemy('gull')
      sink(-2.41,.63)
      return finish()
    case 86:
      hint='Открывайте люки с двух площадок. Внизу посветите в трюм. Наверх прыгайте с трамплина. На верхней палубе дежурит чайка.'
      rock(-1,.88,10.1,8.7)
      enemy('urchin')
      fork(['ice',-4.21,.42,5,8.2],['wood',2.63,1.31,5,8.2])
      chord()
      bridge(-.66,.07,7.12,8.72)
      sand(-1.37,-1.18)
      cove(0,'ruin')
      raft(-2.15,-1)
      ferry(-2,-1.13,11,5)
      sand(3.28,-1.05)
      wing(1,'pad','light',-.52)
      bridge(1.7,-.46,5.6,9)
      rock(1,.1)
      post()
      spring(-.56,.21)
      wood(-2.74,3.27,9.4,8.47,2.76)
      enemy('gull')
      sink(-1,2.2)
      garden(.67,.89)
      return finish()
    case 87:
      hint='Письма застряли на противоположных берегах. За первым идите обеими дорогами до парома. Второе передавайте из рук в руки над водой.'
      fork(['garden',-3.2,.9],['rock',3.54,.64])
      pearls()
      ruin(-.31,1.2,10,8.64)
      enemy('eel')
      wood(-2.31,.42)
      cargo(1)
      ferry(-3,-.43,10,6)
      sand(3,.24)
      hand(1)
      wood(1.2,.73)
      socket(0)
      post()
      rock(-1.43,1.55)
      cargo(0)
      sink(-3,.92)
      rock(-3.8,1.29)
      hand(0)
      along(1,'ice',.5,7.7,7)
      garden(3.74,1.12)
      socket(1)
      bridge(1.37,.53)
      return finish()
    case 88:
      hint='Почтовый шкаф выше трёх домов. Оттолкнитесь от пружины, потом поднимитесь на лифте. На верхней полке самый старый конверт.'
      wood(.63,.33,8)
      wing(1,'pad','light')
      bridge(1.28,.83)
      rock(2.31,1.14,9.84,8.5)
      enemy('urchin')
      spring(1,.51)
      ruin(-1,3.48,8.3,7.4,2.4)
      lift(-2.6,3.02)
      wood(-2.67,6.83,8,7)
      cove(0,'garden',.74)
      post()
      along(1,'ruin',7.46,7.2,7)
      cargo(1)
      ice(5,6.06,8,9)
      wood(2.57,4.47)
      hand(1)
      garden(.34,3.04)
      socket(0)
      ruin(-2,1.57,10.36,9.47)
      enemy('gull')
      sand(-1,-.13)
      return finish()
    case 89:
      hint='Отзовитесь на свист тремя сигналами. У замёрзшего ящика разделитесь. На дальних плитах удержите цепи и отнесите письмо в красное гнездо.'
      wood(.34,.46,9)
      tune()
      bridge(-.45,.62,5.45,9)
      ice(1.34,.07,7.7,9.6)
      ruin(2.4,.78,10.18,9.1)
      enemy('eel')
      fork(['wood',-1.13,1.51],['rock',5.83,.32])
      pads()
      bridge(2.43,.86,6.82,9.74)
      garden(.13,1.19)
      post()
      cargo(1)
      sink(-2.31,.23)
      wood(-2.7,.75)
      hand(1)
      gust(-1.28,.46,1.95,0,9.7)
      rock(.61,1.21)
      socket(0)
      return finish()
    case 90:
      hint='Переставьте дома по одному. Кухню передайте с деревянной крыши, почту с ледяной. Когда пристыкуете вторую, переходите на общий паром.'
      sand(-1,-.57)
      cargo(0)
      raft(-2.63,-.62)
      wood(-4,.27)
      hand(0)
      along(1,'wood',.96)
      socket(1)
      bridge(3,.37,5.89,9)
      wood(1.26,.66)
      post()
      cargo(1)
      sink(-.1,.19)
      ice(-1.5,.61,7.81,8.16)
      hand(1)
      along(1,'garden',1.38,6.55,7.3)
      socket(0)
      wood(5.3,.43)
      ferry(3.3,-.48,14,-6)
      sand(-2,-.26)
      return finish()
    case 91:
      hint='Чтобы встретиться с баржей, зажгите два маяка. У каждого один светит с крыши, другой с воды. На обратной дороге держитесь за внешнюю дорожку.'
      fork(['wood',-3.22,.98],['sand',3.41,-.54])
      fork(['ruin',-4.72,2],['rock',4.25,-1])
      light()
      bridge(.33,.24,8.12,9.38)
      garden(-2,.97,9.24,8.7)
      enemy('gull')
      sink(-2.8,.36)
      wood(-1,.26)
      post()
      ferry(-1,-.36,11,3)
      fork(['sand',-1.42,-.65],['rock',5.12,.56])
      fork(['ruin',-2.25,-.88],['wood',6.2,1.67])
      light()
      bridge(1.73,.32,8.33,8.37)
      ice(-.52,.43,7.3,10)
      shelf(1,'garden',.78)
      return finish()
    case 92:
      hint='Обойдите барабан справа. Спуститесь по треснувшей крыше и поверните стопоры вместе. Когда Семён покажется с другой стороны, снимите нагрузку двумя ударами.'
      ruin(-1.5,.88,9.76,8.42)
      enemy('urchin')
      wood(-3.05,1.34)
      lift(-3.3,1.18)
      rock(-2.78,5.08,7.26,7.4)
      along(1,'wood',5.65,7.6,7)
      garden(5.27,4.77,10.2,9.4)
      enemy('gull')
      sink(3.5,3.4)
      fork(['ruin',.12,2.89],['wood',6.71,2.23])
      chord()
      bridge(2.4,1.75,7.56,9)
      rock(1,1.26)
      post()
      ruin(-.66,.6,11,11)
      enemy('collector')
      bridge(-2,.32,4.4,9.16)
      return finish()
    case 93:
      hint='Посветите под цепь и освободите путь. На верхнем ярусе второй фонарь левее главного. Сразу после вспышки спускайтесь к Семёну.'
      ice(.45,.28,9,9.7)
      wood(2.34,.38)
      wing(1,'pad','light',-.84)
      bridge(1,.38,5,9.56)
      rock(-1.42,.86,9.6,8.59)
      enemy('urchin')
      spring(-1.86,.78)
      wood(-1.66,3.93,8,7.33,2.56)
      cove(1,'ruin')
      post()
      sink(.74,3.38)
      rock(3,3.42)
      wing(0,'pad','light',.88)
      bridge(1.78,2.17,6.64,9.64)
      ruin(.44,.93,11,11)
      enemy('collector')
      ferry(-1,-.23,12,-2)
      sand(-2,-.12)
      return finish()
    case 94:
      hint='К финальному удару надо подойти с двух сторон. Переведите затворы. Вызволите Семёна. Луша начинает, Тюк отвечает, и снова Луша. Вручите письмо Улье.'
      garden(-.82,.78,10,8.86)
      enemy('gull')
      fork(['rock',-4.24,1.77],['wood',2.49,.26])
      chord()
      bridge(-.63,1.12,7.33,8.84)
      sink(1,.3)
      rock(2,.16,7.56,5.31)
      boost()
      ruin(2.2,2.65,11,11,1.47)
      enemy('collector')
      bridge(.71,1.63,5.67,10)
      garden(-1.18,.72,8,7)
      post()
      fork(['wood',-4.62,1.39],['sand',2.39,-.55])
      tune()
      bridge(-1,.44,7.8,10)
      wood(.28,.64)
      cargo(1)
      raft(1.72,-.51)
      sand(2.38,-.62)
      hand(1)
      ruin(1.27,-1.13,9.6,7)
      socket(0)
      return finish(1.42)
    case 95:
      hint='В последний раз берите разгон вместе. За паромом соберите жемчуг и встаньте на две крыши. Мосты сойдутся посередине.'
      sand(-.1,-.43,9.25,7)
      ferry(.21,-.5,14,4)
      wood(4.24,.13,8.73,7)
      pearls()
      along(-1,'garden',.88,8.12,7)
      lift(-4,.72)
      wood(-3,4.56,8.1,7.35)
      garden(-1.62,3.23,10.38,8.86)
      post()
      fork(['wood',-4.87,2.14,5.52,7.21],['ruin',2.3,1.87,5.6,7.21])
      fork(['garden',-4.7,.85,6.24,8.1],['wood',3.23,.67,6.17,8.1])
      pads()
      bridge(.1,.13,8.42,11)
      return finish(.44)
  }
  throw new RangeError(index)
}
