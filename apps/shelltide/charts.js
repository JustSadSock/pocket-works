// Survey charts. Coordinates are in harbour spans, heights in metres.
// 'route' is a test voyage. The simulation only sees the terrain and works.
import {survey,alleys} from './districts.js'
export const ports=[18,37,40,44,60,62,67,72]
export function chart(index,chapter){
  const land=[{x:0,y:0,z:0,w:9,d:6,kind:'start'}],things=[],nodes=[],route=[]
  const quay=(u,v,y=0,kind='wood',extra={})=>{
    const id=land.length
    land.push({kind,y,...survey(index,id,u,v),...extra})
    return id
  }
  function device(kind,l,color,props={}){
    const {x,y,z}=land[l],id=nodes.length
    nodes.push({kind,land:l,x,y,z,color,done:false,on:false,...props})
    return id
  }
  function compass(l,beacon,color,target,dir=0){
    const clue=device('clue',beacon,color,{dir:target})
    const id=device('dial',l,color,{dir,clue})
    return {clue,id}
  }
  const snare=(l,offset=0,x=0,z=0,radius=2.35)=>device('snare',l,0,
    {offset,radius,x:land[l].x+x,z:land[l].z+z,hot:false,warning:0})
  function weight(l,b,color){
    const pad=device('pad',l,color)
    return device('bell',b,color,{pad})
  }
  function wheel(l,sign,color,car){
    const id=device('wheel',l,color,{sign,progress:0,car:car??-1,driver:-1,angle:0})
    if(car!=null)land[car].motor=id
    return id
  }
  function secret(l){
    const {x,y,z}=land[l]
    things.push({x,y,z,kind:'star',who:-1})
  }
  const path=(l,x=0,z=0)=>({land:l,x:land[l].x+x,z:land[l].z+z})
  const use=id=>({...path(nodes[id].land),work:id})
  const step=(a,b)=>route.push([a,b].map(l=>typeof l==='number'?path(l):l??null))
  const both=l=>step(path(l,-1.24),path(l,1.24))
  const rings=[]
  function ray(a,b){
    const angle=Math.atan2(b.z-a.z,b.x-a.x)
    const ring=rings.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,angle,charge:0,done:false})-1
    step({...a,ring},{...b,ring})
  }
  let title,hint,exit
  const coast=()=>{
    if(index!==62)alleys(land)
    const lip=land[exit].z-land[exit].d*.5
    const l=land.push({kind:'bridge',x:0,z:lip-5.42,y:.16,w:7.6,d:8.28,link:1})-1
    const last=land.push({kind:'finish',x:0,z:lip-13.96,y:0,w:9,d:6})-1
    device('gate',l,2,{z:lip,y:land[exit].y})
    both(l);both(last)
  }
  switch(index){
    case 37:{
      title='Обсерватория двух ветров'
      hint='Навестите оба флюгера. Сверьте стрелки с компасами на противоположных крышах. Когда оба цвета совпадут, встаньте у своих компасов одновременно.'
      const square=quay(0,1,.2,'ice')
      const market=quay(-1,1,.8,'ruin'),mill=quay(1,1,1.12,'wood')
      const west=quay(-2,1,1.6,'garden'),east=quay(2,1,1.95,'ice')
      const arch=quay(-2,2,2.43,'wood'),bay=quay(2,2,2.72,'garden')
      const pool=quay(-1,2,1.58,'ice'),steppe=quay(1,2,1.62,'ruin')
      const kiln=quay(-1,3,2.51,'wood'),millTop=quay(1,3,2.64,'wood')
      const yard=quay(0,2,.65,'ruin')
      exit=quay(0,3,1.47,'ice')
      const sun=compass(kiln,east,2,3),jade=compass(millTop,west,3,1,3)
      snare(yard,.3)
      both(square);step(market,mill);step(west,east);step(arch,bay);step(pool,steppe)
      step(use(sun.id),use(jade.id));both(exit);coast(4)
      break
    }
    case 40:{
      title='Спиральная верфь'
      hint='Один займите подъёмник, другой обегите барабан по стрелкам. С верхней крыши видно, где находится плита для колокола. Если сорвались, пустая кабина вернётся.'
      const pier=quay(0,1,.22),ramp=quay(-1,1,.99,'ice'),stage=quay(-2,1,2,'wood')
      const car=quay(1,1,.32,'lift',{dy:4.5,dx:0,dz:0})
      const bellTower=quay(2,1,5.5,'ruin'),roof=quay(2,2,4.67,'ice')
      const winch=quay(-2,2,2.65),bend=quay(-1,2,1.89,'garden')
      const ice=quay(-1,3,1.04,'ice'),yard=quay(0,2,1.04,'wood')
      const chute=quay(1,2,1.2,'sink'),landing=quay(1,3,1.05,'rock')
      exit=quay(0,3,.37,'ruin')
      const rotor=wheel(winch,1,2,car),bell=weight(ice,bellTower,3)
      snare(yard,1.32);snare(landing,0,-2,-2,1.94)
      both(pier);step(ramp,car);step(stage,null);step(use(rotor),null)
      step(bend,bellTower);step(ice,use(bell));step(null,roof);step(null,chute)
      step(exit,landing);both(exit);coast(4)
      break
    }

    case 18:{
      title='Звон с рыбного рынка'
      hint='Найдите колокол над рынком. Когда напарник встанет на плиту с таким же якорем на другом берегу, ударьте клешнёй. На краю рынка есть обход.'
      const jetty=quay(0,1,.4,'sand')
      const barrels=quay(-1,1,.96),fish=quay(-2,1,1.99,'sand')
      const awning=quay(-1,2,1.55,'garden'),steps=quay(1,1,1.24,'rock')
      const dock=quay(1,2,2.35,'wood'),tower=quay(2,2,3.33,'ruin')
      const court=quay(0,2,.84,'garden'),stall=quay(-2,2,2.6,'rock')
      exit=quay(0,3,.48)
      const bell=weight(fish,tower,3)
      secret(stall);snare(court,0)
      both(jetty);step(barrels,steps);step(fish,dock);step(null,use(bell));step(stall,dock)
      step(awning,court);both(court);both(exit);coast(4)
      break
    }
    case 44:{
      title='Отлив в глухом канале'
      hint='С красной плиты дайте сигнал наверх. Когда затопленная дорога всплывёт, пересеките канал и ищите синий колокол позади себя. Красные зубья можно перепрыгнуть.'
      const bay=quay(0,1,.1,'ice'),stores=quay(-1,1,.74,'garden'),clock=quay(-2,1,1.59)
      const lift=quay(-2,2,2.6,'ice'),pad=quay(-2,3,3.51,'garden')
      const spire=quay(1,1,.88),hut=quay(2,1,1.91,'ruin'),reef=quay(2,2,2.79,'wood')
      const isle=quay(2,3,3.44,'ice'),point=quay(2,4,4.17,'wood')
      const a=weight(pad,reef,0)
      const west=quay(-1,3,2.72,'bridge',{link:2}),east=quay(1,3,2.8,'bridge',{link:2})
      const lock=quay(0,3,1.84,'ruin'),low=quay(0,2,.72,'sink')
      const key=quay(1,4,1.65,'garden')
      const b=weight(key,clock,1)
      nodes[b].after=a
      snare(low,.38);snare(stores,1.97,0,-2.9,1.39);snare(isle,.2,2.7,0,1.56)
      secret(point)
      exit=quay(0,4,.82,'ice')
      both(bay);step(stores,spire);step(clock,hut);step(lift,reef)
      step(pad,use(a));step(west,isle);step(lock,point);step(west,isle)
      step(pad,east);step(lift,key);step(use(b),null)
      step(stores,null);step(bay,null);step(low,null);step(lock,null)
      both(exit);coast(5)
      break
    }
    case 60:{
      title='Дом трёх северных окон'
      hint='В каждом цвете своя пара флюгера и компаса. Золотой поворачивает ещё и синий, синий цепляет красный. Разомкните цепь с золотого конца. Для замыкания встаньте у двух разных компасов.'
      const r=quay(0,1,.4,'ruin'),left=quay(-1,1,1),right=quay(1,1,.98,'rock')
      const high=quay(-1,2,1.97,'garden'),prism=quay(-2,2,3.05,'ruin')
      const east=quay(2,1,2.06,'garden'),middle=quay(1,2,1.93,'wood')
      const inner=quay(0,2,1.22,'sink'),pool=quay(2,2,2.9,'sand')
      const queen=quay(-1,3,2.81,'rock'),mirror=quay(1,3,2.07,'ruin')
      exit=quay(0,3,1.22,'wood')
      const red=compass(r,pool,0,2),blue=compass(queen,east,1,1),gold=compass(mirror,prism,2,3,1)
      nodes[gold.id].also=blue.id;nodes[blue.id].also=red.id
      snare(inner,1);snare(left,.9,2,2,1.4)
      both(r);step(left,right);step(high,east);step(prism,pool);step(high,middle)
      step(queen,use(gold.id));step(use(blue.id),middle);step(null,right);step(null,use(red.id))
      step(null,inner);both(exit);coast(4)
      break
    }
    case 62:{
      title='Небесная штопка'
      hint='Встаньте по разным сторонам лагуны. Бусина всегда висит посередине нити. Совместите её с кольцом, затем поверните нить вдоль двух золотых лучей. Вы можете двигаться в разные стороны.'
      // The long continuous terraces wrap an empty basin. The two
      // couriers can follow either rim and swap ends of the thread.
      const terrace=(x,z,w,d,y,kind)=>land.push({x,z,w,d,y,kind})-1
      const strand=terrace(0,-10,26,11,.62,'sand')
      const west=terrace(-18.5,-11,8,14,1.69,'ruin')
      const east=terrace(18.5,-11,8,14,1.34,'garden')
      const market=terrace(-17,-25.5,12,12,2.61,'wood')
      const ridge=terrace(17,-25.5,12,12,2.49,'ruin')
      const north=terrace(-18,-39,10,12,1.65,'garden')
      const south=terrace(18,-39,10,12,1.52,'rock')
      exit=terrace(0,-41,23,10,.5,'wood')
      nodes[snare(strand,1.5,0,-1,1.56)].sweep=1
      nodes[snare(exit,0,0,2,1.74)].sweep=-1
      snare(market,.52,-3,-3,1.88);snare(ridge,2.12,3,3,2.03)
      both(strand);step(west,east)
      ray(path(market,0,2),path(ridge,0,2))
      step(west,south)
      ray(path(strand,5),path(exit,5))
      step(west,south)
      ray(path(west),path(south))
      step(market,exit);step(north,null);both(exit);coast()
      break
    }
    case 67:{
      title='Два рукава мельницы'
      hint='Займите оба барабана. Обойдите один по часовой стрелке, другой против. Если вторая лебёдка остановится, первая не удержит весь вес. По поднятым мосткам пройдите к флюгерам.'
      const p=quay(0,1,.35,'ice'),left=quay(-1,1,1.04),right=quay(1,1,1,'sand')
      const l=quay(-2,1,1.94),r=quay(2,1,1.9)
      const a=wheel(l,-1,0),b=wheel(r,1,1)
      nodes[a].twin=b;nodes[b].twin=a
      const c=quay(-2,2,2.53,'bridge',{link:2}),d=quay(2,2,2.51,'bridge',{link:2})
      const h=quay(-2,3,3.55,'garden'),k=quay(2,3,3.46,'ruin')
      const i=quay(-1,3,2.55,'ice'),j=quay(1,3,2.52,'wood')
      const u=quay(-1,2,1.7,'rock'),v=quay(1,2,1.77,'sand')
      const f=quay(0,2,1.07,'ice'),o=quay(0,3,1.51,'wood')
      const star=quay(-2,4,4.4,'rock')
      const first=compass(u,k,2,2,1),last=compass(v,h,3,3)
      snare(f,.5);snare(o,1.74)
      secret(star)
      exit=quay(0,4,.67,'ruin')
      both(p);step(left,right);step(l,r);step(use(a),use(b));step(c,d);ray(path(h),path(k))
      step(star,null);step(h,null);step(i,j);step(use(first.id),use(last.id));step(i,j)
      both(o);both(exit);coast(5)
      break
    }
    case 72:{
      title='Крыши часового мастера'
      hint='У этой башни можно начинать с любой стороны. Сверху ударьте в колокол, пока товарищ держит плиту. Настроив компасы, спускайтесь через двор. Следите за движением зубьев.'
      const jetty=quay(0,1,.22),tower=quay(-1,1,.36,'lift',{dy:4.8,dx:0,dz:0})
      const top=quay(-2,1,5.99,'ruin'),awning=quay(-2,2,5.14,'wood')
      const roof=quay(-2,3,4.18,'garden'),eave=quay(-1,3,3.23)
      const rotor=quay(1,1,.79),yard=quay(2,1,1.64,'rock')
      const dock=quay(2,2,2.57),c=quay(2,3,3.49,'garden')
      const west=quay(-1,2,2.26,'sand'),east=quay(1,2,1.84,'wood')
      const park=quay(0,2,1.2,'garden'),s=quay(1,3,2.65,'ruin'),pathway=quay(0,3,1.63)
      const w=wheel(rotor,-1,3,tower),bell=weight(c,top,2)
      const gold=compass(eave,yard,0,3,2),jade=compass(s,roof,1,2)
      for(const [i,l] of [park,west,east,pathway].entries())nodes[snare(l,i*.74,0,0,1.87)].sweep=i%2?1:-1
      exit=quay(0,4,.46,'wood')
      both(jetty);step(tower,rotor);step(null,use(w));step(top,yard);step(null,dock);step(use(bell),c)
      step(awning,null);step(roof,null);step(use(gold.id),use(jade.id));ray(path(west),path(s));step(eave,null);both(pathway);both(exit);coast(5)
      break
    }
  }
  return {index,chapter,title,hint,bay:{nodes,title,rings},edition:3,land,route,things,
    length:-land.at(-1).z,crossings:[]}
}
