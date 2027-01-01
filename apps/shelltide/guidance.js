import {Vector3} from './three.js'
import {opening,behindShell,pinTime,beakTime,tracking,taut,unfurl} from './brine.js'
import {stamp,keysFor,keyCap} from './stamps.js'

const {max,min,abs,hypot,round}=Math
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const tint=i=>i===0?'red':i===1?'blue':'both'
const clamp=(v,a,b)=>min(b,max(a,v))
const commands={jump:0,act:1,dash:2}
function shape(t){
  if(t.signal==='jump')return 'jump'
  if(t.signal==='ray'||t.signal==='sweep')return 'height'
  if(t.duet==='light')return 'sun'
  if(t.duet==='echo')return 'note'
  return {lever:'lever',pad:'foot',enemy:'claw',pearl:'pearl',socket:'socket',cargo:'box'}[t.kind]
}

// One short-lived marker at the actual point of interaction. Projections
// use the same camera as the last rendered frame, including its safety zoom.
export function guidance(hud,input,settings){
  const root=document.createElement('div'),pool=[],v=new Vector3()
  root.id='beacons'
  root.setAttribute('aria-hidden','true')
  hud.prepend(root)
  let total=0,camera,width,height,previous=-1,still=0
  const place=(pos,lift,i,name,command,progress=0,offscreen=false)=>{
    v.set(pos.x,pos.y+lift,pos.z).project(camera)
    let x=(v.x+1)*width/2,y=(1-v.y)*height/2
    let beyond=x<19||x>width-19||y>height-24||v.z>1||v.z< -1
    if(beyond&&!offscreen)return
    if(beyond){
      if(v.z>1){x=width-x;y=height}
      name=y>height-24?'down':x<19?'left':'right'
      command=null
      y=min(y,height*.74)
    }
    x=clamp(x,32,width-32)
    y=clamp(y,height<520?45:68,height-46)
    const label=command==='hold'?'Держите':command&&!settings.touch?keysFor(i,input.pad(i),true)[commands[command]]:''
    const size=height<520?32:40
    for(let j=0;j<total;j++){
      const other=pool[j]
      if(abs(other.x-x)<size+(label?23:5)&&abs(other.y-y)<size+6){
        if(!label&&!other.label&&other.name===name&&other.color===tint(i))return
        y=other.y-size-8
        if(y<size) return
      }
    }
    if(!pool[total]){
      const el=document.createElement('div')
      el.className='signal';root.append(el)
      pool.push({el})
    }
    const slot=pool[total++],el=slot.el,key=name+i+label
    if(slot.key!==key){
      const arrow=name==='left'||name==='right'
      el.className='signal '+tint(i)+(arrow&&name==='left'?' flip':'')+(name==='ok'?' latched':name==='jump'?' leap':'')
      el.innerHTML=stamp(arrow?'next':name)+(label?keyCap(label):'')
      slot.key=key
    }
    slot.x=x;slot.y=y;slot.label=label;slot.name=name;slot.color=tint(i)
    el.hidden=false
    el.style.transform='translate3d('+round(x)+'px,'+round(y)+'px,0) translate(-50%,-100%)'
    if(slot.p!==progress){
      el.style.setProperty('--load',round(progress*360)+'deg')
      slot.p=progress
    }
  }
  function tick(walk,dt){
    const s=walk.sim,players=s.players
    total=0;camera=walk.camera
    width=hud.clientWidth;height=hud.clientHeight
    if(previous!==s.index){previous=s.index;still=0}
    still=players.every(p=>p.grounded&&p.speed<.08)?still+dt:0
    const initial=s.index===0&&s.time<5.2
    hud.classList.toggle('travel',!initial&&still<7)
    const inlet=s.crossings?.[0]
    const gliding=inlet?.kind==='sail'&&!inlet.open
    const recovering=players.some(p=>p.fallen||p.reel)
    const choices=players.map((p,i)=>s.target(i))
    const used=new Set()
    const closest=point=>dist(players[0],point)<dist(players[1],point)?0:1
    const middle={x:(players[0].x+players[1].x)/2,y:max(players[0].y,players[1].y),z:(players[0].z+players[1].z)/2}
    for(const [i,p] of players.entries()){
      const pick=choices[i],partner=players[1-i]
      if(gliding&&p.ground===1&&p.z< -4.1&&!p.recover&&!recovering){
        place(p,1.95,i,'jump','jump')
        continue
      }
      if(pick?.kind==='dial'||pick?.kind==='bell'){
        if(pick.kind==='dial'||pick.on)place(p,2.1,i,'claw','act')
        else place(pick,2.5,i,'foot')
        continue
      }
      if(pick==='rescue'){
        place({...partner,y:max(.66,partner.safe.y+1.1)},.72,i,'buoy','act',partner.fallen/1.24,true)
        continue
      }
      if(pick==='pull'||pick==='pass'){
        const delivered=pick==='pass'&&s.things.some(t=>t.kind==='socket'&&t.link===p.cargo?.link&&t.who===i)
        if(!delivered)place(p,1.96,i,pick==='pass'?'send':'pull','act')
        continue
      }
      if(p.recover){place(p,1.95,i,'brake');continue}
      if(p.boost>0&&p.grounded){place(p,1.95,i,'boost','jump',p.boost/2.15);continue}
      const deck=s.land[p.ground]
      if(!deck)continue
      const ahead=s.land.find(l=>l.z<deck.z&&l.z+l.d*.5>=deck.z-deck.d*.5-3&&abs(l.x-p.x)<l.w*.5+1.6&&l.y-deck.y>2.16&&l.y-deck.y<3.14)
      if(pick==='boost'&&ahead&&!partner.boost&&p.z<deck.z+.2){
        place(p,1.9,i,'boost','act')
        continue
      }
      if(!recovering&&p.fromFlags&&p.z< -2.26)place(p,1.95,i,'jump','jump')
      if(still>5&&p.ground===s.land.length-1&&partner.ground!==p.ground)place(p,1.87,1-i,'flag')
    }
    if(s.bay&&!recovering){
      for(const n of s.bay.nodes)if(n.kind==='wheel'&&!n.done&&n.car>=0){
        const car=s.land[n.car]
        const driver=players.findIndex(p=>p.ground===n.land)
        const passenger=players.findIndex(p=>p.ground===car.id)
        if(driver>=0&&passenger<0)place(car,.86,1-driver,'height',null,0,true)
        else if(passenger>=0&&driver<0)place(n,1.82,1-passenger,'spiral',null,0,true)
      }
    }
    if(!s.bay&&!recovering&&dist(...players)>13.3)place(middle,.62,-1,'pair')
    if(gliding&&!recovering&&!s.sailing&&players.some(p=>p.z< -4.1&&p.y>=0)){
      place(middle,3.08,-1,'sail','hold',min(1,min(...players.map(p=>p.jumpHeld))/.42))
    }
    if(!recovering){
      for(const l of s.land){
        if(l.volley&&l.beat<l.course.length&&abs(l.z-middle.z)<8){
          const [x,z,i]=l.course[l.beat]
          const bounce={x:l.x+x,z:l.z+z,y:l.y}
          if(l.flight>=.44&&l.flight<.92&&players[i].ground===l.id){
            place(bounce,2.15,i,'jump','jump',min(1,(l.flight-.44)*2.2),true)
          }else if(!l.flight&&players.some(p=>p.ground!==l.id)){
            const waiting=players.findIndex(p=>p.ground!==l.id)
            place(l,.63,waiting,'pair',null,0,true)
          }
        }
        if(!l.duet||l.phase>.04&&!l.unloaded||l.returnTrip||dist(l,players[closest(l)])>8.2)continue
        const waiting=players.findIndex(p=>p.ground===l.id)
        if(l.riding!==2)place(l,waiting===-1?.8:2,waiting===-1?-1:1-waiting,'pair')
      }
      for(const t of s.things){
        if(t.done||!t.link||t.kind==='post'||t.kind==='star')continue
        if(t.lock)continue
        if(t.kind==='enemy'&&['gull','urchin','eel'].includes(t.enemy)){
          if(t.bait>=0){
            if(tracking(s,t))place(players[t.bait],1.95,t.bait,'aim')
            else if(!t.dodged)place(players[t.bait],1.95,t.bait,'dash','dash',1-t.charge)
            else place(t.lure?{...t.lure,y:t.oy}:t,.68,1-t.bait,'aim',null,t.charge)
            continue
          }
          if(t.window){
            const other=1-t.marked
            const left=t.window/(t.enemy==='gull'?beakTime:pinTime)
            if(t.enemy==='eel'){
              const anchor=players[t.marked]
              place(anchor,2,t.marked,'claw',anchor.held.act?'hold':'act')
              if(players[other].grounded)place(t,1.91,other,'jump','jump',left)
            }else if(t.enemy==='urchin'&&t.window>pinTime-unfurl){
              place(t,1.91,other,'claw',null,(pinTime-t.window)/unfurl)
            }else if(t.enemy==='urchin'&&!taut(s,t)){
              place(players[t.marked],1.95,t.marked,'pull')
            }else if(t.enemy==='urchin'&&!behindShell(s,t)){
              const a=opening(s,t)
              place({x:t.x+1.7*Math.sin(a),y:t.y,z:t.z+1.7*Math.cos(a)},.42,other,'foot',null,left)
            }else place(t,1.94,other,'claw',choices[other]===t?'act':null,left)
            continue
          }
          const i=closest(t)
          if(dist(players[i],t)<3.8)place(t,1.94,i,'claw',choices[i]===t?'act':null)
          else if(t.z>middle.z+3)place(t,1.94,i,'claw',null,0,true)
          continue
        }
        const owner=t.who>=0?t.who:t.marked>=0?1-t.marked:closest(t)
        const p=players[owner]
        const gap=dist(t,p),behind=t.z>middle.z+3
        const wing=t.duet==='light'&&abs(t.x-middle.x)>6&&abs(t.z-middle.z)<12
        if(gap>12.5&&!behind&&!wing)continue
        if(used.has(owner)||t.kind==='socket'&&!players.some(q=>q.cargo?.link===t.link))continue
        let name=shape(t),cmd=null,progress=0
        if(!name)continue
        let bright=choices[owner]===t
        if(t.duet==='light'){
          if(t.signal==='ray'||t.signal==='sweep'){
            if(t.active&&t.charge>.15)continue
          }else if(t.signal==='jump'){
            if(t.active)cmd='jump'
          }else if(t.signal){
            if(!t.next)continue
            if(t.active)cmd='act'
          }else if(t.active)cmd='act'
          progress=t.charge
        }else if(t.kind==='pad'){
          if(!t.active&&t.who>=0)name=t.who===0?'spiral':'envelope'
          if(t.active)name='ok'
          else if(!behind&&gap>9)continue
        }else if(t.kind==='enemy'){
          if(!t.window&&gap>3.5)continue
          if(t.window>0)progress=t.window/4.5
          if(t.enemy==='bell'&&t.window>4.22)name='ring'
          else if(bright)cmd='act'
        }else if(t.kind==='lever'){
          if(t.duet==='echo'){
            if(!t.next)continue
            progress=t.window/2
          }else if(t.active){name='ok';progress=t.window/2.5;bright=false}
          if(bright)cmd='act'
        }else if(t.kind==='pearl'){
          if(!behind&&gap>8.5)continue
        }else if(bright)cmd='act'
        if(t.kind==='socket'&&p.cargo?.link!==t.link&&players[1-owner].cargo?.link===t.link){
          if(choices[1-owner]!=='pass')place(players[1-owner],1.95,1-owner,'send')
          continue
        }
        const where=cmd?p:t
        const lift=cmd?1.91:t.kind==='enemy'?2.73:t.active?1.87:t.kind==='pad'?.72:1.74
        place(where,lift,owner,name,cmd,progress,behind||wing)
        used.add(owner)
      }
    }
    for(const color of ['red','blue']){
      const cue=settings.touch&&pool.some((slot,j)=>j<total&&slot.name==='jump'&&slot.color===color)
      hud.classList.toggle('first-'+color,cue)
    }
    for(let j=total;j<pool.length;j++)pool[j].el.hidden=true
  }
  return tick
}
