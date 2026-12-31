// Each side of the letter has a pilot. A wave of 20 roofs arrives for
// every pair of wax seals, including the two halves of the final key.
import {lastHarbour} from './streamers.js'

const {abs,hypot,cos,sin,min,max,exp}=Math
const clamp=(n,a,b)=>max(a,min(b,n))
const sides=[-1,1]
const addresses=[
  [3.64,.98,3.64,.98],[1.77,-1.39,4.47,1.36],[4.96,1.38,2.15,-1.43],
  [3.52,1.23,2.35,.9],[1.65,-.21,4.72,-1.44],[4.32,-1.82,3.71,1.37],[2.09,.97,1.96,-1.46],
  [4.74,-.86,3.47,1.14],[2.49,1.41,4.85,-1.44],[4.7,1.17,2.38,-.52],
  [3.73,-1.62,2.02,1.33],[2.34,-1.35,4.61,.73],[4.4,.32,2.26,-1.27],
  [3.14,1.38,4.63,1.05],[4.58,-1.48,2.18,-1.34],[2.55,.38,4.42,-.15],
  [1.26,-.22,1.26,-.22]
]
const total=addresses.length,embrace=1.62
const phase=n=>n<3?0:n<7?1:n<13?2:n<16?3:4
const parts=['С двух берегов','Перекличка крыш','В тёплом потоке','Линия прибоя','Домой']
const pilot=i=>({x:sides[i]*2.52,y:-.86,vx:0,vy:0,latched:false})
const copy=s=>({...s,pair:s.pair.map(p=>({...p}))})
function sights(s){
  const n=min(total-1,s.stage),wave=phase(n),a=addresses[n]
  return sides.map((side,i)=>{
    const t=s.time*(wave===3?1.32:1.16)+n+i*2.3
    // During the swell the seals pull back as you close the seam.
    // Keep steering with the other pilot until the two threads meet.
    const pull=wave===3?s.stitched:0
    const x=side*(a[2*i]+((wave===2||wave===3) ? .66*cos(t) : 0)+pull*(3.4-a[2*i])*1.45)
    const y=a[2*i+1]*(1-pull*1.7)+(wave===2 ? .57*sin(t*1.33) : wave===3 ? .79*sin(t) : 0)
    const p=s.pair[i],near=hypot(x-p.x,y-p.y)<(wave===3 ? .89 : .75)
    const active=wave!==1||i===n%2||s.pair[1-i].latched
    return {x,y,near,active}
  })
}
function create(index,o){
  const s={index,time:0,stage:0,pair:[pilot(0),pilot(1)],stitched:0,rise:0,finished:false,closing:0}
  if(!o||o.index!==index||!(o.time>=0&&o.time<1e6)||!Number.isFinite(o.time)||
    !Number.isInteger(o.stage)||o.stage<0||o.stage>total||o.finished!==(o.stage===total)||
    !['rise','stitched','closing'].every(k=>Number.isFinite(o[k])&&o[k]>=0&&o[k]<=(k==='closing'?embrace:1))||
    !Array.isArray(o.pair)||o.pair.length!==2||
    !o.pair.every((p,i)=>p&&['x','y','vx','vy'].every(k=>Number.isFinite(p[k]))&&
      p.x*sides[i]>=.94&&abs(p.x)<=5.73&&abs(p.y)<=2.37&&hypot(p.vx,p.vy)<=8&&typeof p.latched==='boolean'))return s
  for(const k of Object.keys(s))if(k!=='pair')s[k]=o[k]
  s.pair=s.pair.map((p,i)=>Object.fromEntries(Object.keys(p).map(k=>[k,o.pair[i][k]])))
  return s
}

export function postflight(index,fx,done,checkpoint){
  const state=create(index,checkpoint)
  const view=lastHarbour()
  const pressed=[new Set(),new Set()],taps=[0,0]
  const key=(i,k)=>Number(pressed[i].has(k))
  let stop=false
  const pull=[.56,.14],rest=[0,0]
  let windIn=0
  function press(i,k,down){
    if(!pressed[i]||stop)return
    if(down){
      if(k==='act'&&!pressed[i].has(k))taps[i]=.23
      pressed[i].add(k)
    }else pressed[i].delete(k)
  }
  function step(dt){
    const s=state
    s.time+=dt
    s.rise=max(0,s.rise-dt/1.18)
    if(s.finished){
      s.closing+=dt
      return
    }
    const wave=phase(s.stage),g=sights(s)
    let held=true
    for(const [i,p] of s.pair.entries()){
      const sign=sides[i],target=g[i]
      const dx=key(i,'right')-key(i,'left')
      const dy=key(i,'up')-key(i,'down')
      // A reply belongs to the current call. An already held button
      // must not answer all four alternating calls for the second pilot.
      if(wave===1&&!target.active)taps[i]=0
      const hit=taps[i]>0||wave!==1&&!!key(i,'act')
      taps[i]=max(0,taps[i]-dt)
      if(wave!==3&&target.active&&target.near&&hit&&!p.latched){
        p.latched=true
        fx('switch',i)
      }
      if(p.latched){
        // The thread holds the first pilot in place. A slower partner
        // never has to catch a moving return window.
        p.x+=(target.x-p.x)*(1-exp(-dt*15))
        p.y+=(target.y-p.y)*(1-exp(-dt*15))
        p.vx=p.vy=0
        continue
      }
      const startX=p.x,startY=p.y
      const speed=5.82/max(1,hypot(dx,dy))
      const follow=target.near&&!dx&&!dy
      const steer=1-exp(-dt*14)
      p.vx+=((follow?7*(target.x-p.x):dx*speed)-p.vx)*steer
      p.vy+=((follow?7*(target.y-p.y):dy*speed)-p.vy)*steer
      p.x=sign*clamp(sign*(p.x+dt*p.vx),.96,5.7)
      p.y=clamp(p.y+dt*p.vy,-2.34,2.34)
      rest[i]=max(0,rest[i]-dt)
      // The seals can drag a hooked wing. Only the pilots' own
      // manoeuvres should rustle the sheet.
      if(dx||dy){
        const span=hypot(p.x-startX,p.y-startY)
        pull[i]+=span
        if(span>dt*1.3&&pull[i]>1.31&&!rest[i]){
          fx('flap',i,'paper',min(.85,span/(dt*7)))
          pull[i]=0;rest[i]=.63
        }
      }
      if(!target.near||!hit)held=false
    }
    if(wave===3){
      if(held&&s.stitched<.15&&s.time>=windIn){
        fx('wind',s.stage%2,'paper',.66)
        windIn=s.time+1.32
      }
      s.stitched=clamp(s.stitched+dt*(held ? .74 : -.28),0,1)
      if(s.stitched<1)return
    }else if(!s.pair.every(p=>p.latched))return
    s.stage++
    s.stitched=0
    s.rise=1
    for(const p of s.pair)p.latched=false
    taps.fill(0)
    s.finished=s.stage===total
    fx(s.finished?'win':s.stage%4?'pearl':'sail',s.stage%2)
  }
  function tick(dt,aspect,reduced){
    if(stop)return
    for(let remaining=clamp(dt,0,.12);remaining>0;remaining-=1/120)step(min(remaining,1/120))
    view.draw(state,sights(state),max(.28,aspect||1.7),reduced)
    if(state.closing>=embrace){stop=true;done()}
  }
  tick(0,1.7,false)
  return {scene:view.scene,camera:view.camera,press,tick,
    dispose(){stop=true;view.dispose()},
    save:()=>copy(state),
    snapshot:()=>({...copy(state),targets:sights(state),phase:phase(state.stage)}),
    get title(){return parts[phase(state.stage)]},
    get cue(){
      if(state.finished||phase(state.stage)===3)return null
      const icon=p=>p.latched?'ok':'note'
      return [icon(state.pair[0]),state.stage+'/'+total,icon(state.pair[1])]
    },
    get goal(){
      const s=state
      if(s.finished)return '♡  340 домов'
      return s.stage+' / '+total+' · '+(phase(s.stage)===3?'Держите вместе':s.pair.some(p=>p.latched)?'Ответный стук':'◉   ◉')
    },
    hint:'Ведите свой край письма к печати того же цвета. Нажмите «Стук» у печати. Сначала отвечает светлая сторона. В прибое ведите сразу две печати, удерживая «Стук».',
    act:'Стук',alt:''}
}
