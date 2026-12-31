// Voices can travel on separate levels of a cross. A three-way fitting
// instead splits a voice between its two exits. The four bits of a rotor
// are its mouths, clockwise starting at the back of the instrument.
import {chimeworks} from './chimeworks.js'

const {PI,atan2,hypot,min,max,exp,sin,cos}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const copy=o=>JSON.parse(JSON.stringify(o))
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const title='Позывной парома'
const hint='Поворачивайте трубы со своим ободком. Зубчатые колёса сцеплены. На перекрёстке звуки идут каждый своей дорогой, а тройник раздваивает звон. Когда загорятся все колокола, вернитесь на свои барабаны. На третий удар подпрыгивает тот, чей знак светится.'
const pitch=2.68
const drums=[{x:-pitch,z:4.89},{x:pitch,z:4.89}]
const score=[
  // A red or blue rim is a clutch. A plain brass coupling is bolted down.
  {tubes:['- 5 - 5 -','6 cr - 9b c','3 6r - 3b 9'],bells:[-1,0,-1,1,-1],links:[],calls:[3]},
  {tubes:['- ar 9b 3b -','- 6b f 6r -','- 9r 3b ar -'],bells:[-1,1,-1,0,-1],links:[],calls:[1,2]},
  {tubes:['ar 6b 5r bb 5','9b dr a f 6r','- ab - 5 -'],bells:[0,1,-1,1,0],links:[[5,6],[2,3]],calls:[2,3]},
  {tubes:['6b f 6r ab ar','3r f f f 3b','3 7b cr 7r -'],bells:[1,0,-1,1,0],links:[[0,5],[3,4],[11,12]],calls:[3,1,2,3]}
]
const next=(id,d)=>d===0?id-5:d===2?id+5:d===1?id%5===4?-1:id+1:id%5===0?-1:id-1
const turn=m=>((m<<1)&15)|(m>>3)
const back=m=>(m>>1)|((m&1)<<3)
function layout(stage){
  const {tubes,links}=score[stage]
  return tubes.join(' ').split(' ').map((token,id)=>{
    const pair=links.find(v=>v.includes(id))
    return {id,x:((id%5)-2)*pitch,z:(Math.floor(id/5)-1)*pitch,
      owner:token[1]==='r'?0:token[1]==='b'?1:-1,
      link:pair?pair.find(j=>j!==id):-1,mask:parseInt(token[0],16)||0}
  })
}

// Follow the two actual wave fronts, stopping on a closed flange. A
// dangling fork, a feedback loop or a mixed signal cannot ring the bells.
function trace(tiles,bells){
  const lamps=[0,0,0,0,0]
  const paths=[],ends=[],leaks=[0,0]
  for(let i=0;i<2;i++){
    const seen=new Set(),voice=1<<i,home=i?13:11
    paths.push({id:home,from:2,to:-1,i})
    function enter(id,d){
      const m=tiles[id]?.mask
      if(!(m&(1<<d))||seen.has(id*4+d)){leaks[i]++;return}
      seen.add(id*4+d)
      for(let to=0;to<4;to++){
        if(to===d||!(m&(1<<to))||(m===15&&to!==(d+2)%4))continue
        const k=next(id,to),input=(to+2)%4
        paths.push({id,from:d,to,i})
        if(to===0&&id<5&&bells[id]!==-1){
          lamps[id]|=voice
        }else if(!(tiles[k]?.mask&(1<<input))){
          ends.push({id,to,i});leaks[i]++
        }else enter(k,input)
      }
    }
    if(!(tiles[home].mask&4))ends.push({id:home,to:2,i,source:true})
    enter(home,2)
  }
  const ok=bells.map((n,id)=>n>=0&&lamps[id]===(1<<n))
  const settled=[0,1].map(i=>!leaks[i]&&bells.every((n,id)=>n!==i||ok[id]))
  return {lamps,ok,leaks,paths,ends,settled,connected:settled.every(Boolean)}
}

function create(index){
  return {version:1,index,kind:'chimes',stage:0,time:0,elapsed:0,call:0,beat:-1,clock:0,reply:0,
    flash:0,phrase:0,closing:0,finished:false,locked:false,turns:0,misses:0,masks:layout(0).map(v=>v.mask),
    players:drums.map(d=>({...d,y:0,vx:0,vy:0,vz:0,facing:PI,grounded:true,
      jump:0,action:0,hit:0,land:0,rotor:-1,turning:0,step:0,distance:0}))}
}
function valid(s,index){
  if(s?.kind!=='chimes'||s.version!==1||s.index!==index||
    !Number.isInteger(s.stage)||!score[s.stage])return false
  const count=(v,n=1e8)=>Number.isInteger(v)&&v>=0&&v<=n
  const range=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi
  const tiles=layout(s.stage)
  if(!Array.isArray(s.masks)||s.masks.length!==tiles.length)return false
  for(const t of tiles){
    const a=s.masks[t.id],b=s.masks[t.link]
    if(t.owner<0){if(a!==t.mask)return false;continue}
    let spin=t.mask,gear=tiles[t.link]?.mask
    for(let j=0;j<4&&(spin!==a||gear!==b);j++){spin=turn(spin);if(t.link>=0)gear=back(gear)}
    if(spin!==a||gear!==b)return false
  }
  if(!Array.isArray(s.players)||s.players.length!==2||!s.players.every(p=>p&&
    range(p.x,-6.85,6.85)&&range(p.z,-4.14,5.86)&&range(p.y,0,4)&&
    range(p.facing,-PI,PI)&&typeof p.grounded==='boolean'&&
    ['vx','vy','vz'].every(k=>range(p[k],-18,18))&&['action','jump','land','step','hit','turning'].every(k=>range(p[k],0,1.31))&&
    range(p.distance,0,1e8)&&count(p.rotor+1,15)))return false
  const calls=score[s.stage].calls
  const solved=trace(tiles.map(t=>({...t,mask:s.masks[t.id]})),score[s.stage].bells).connected
  return count(s.turns)&&count(s.misses)&&count(s.beat+1,3)&&count(s.reply,3)&&
    count(s.call,calls.length)&&range(s.time,0,1e7)&&range(s.elapsed,0,s.time)&&
    ['flash','phrase','closing','clock'].every(k=>range(s[k],0,1))&&
    typeof s.finished==='boolean'&&typeof s.locked==='boolean'&&
    (!s.locked||solved)&&(s.locked||s.beat===-1&&s.call===0&&s.reply===0)&&
    (s.call===calls.length)===(s.finished||s.phrase>0)&&(!s.finished||s.stage===3)
}

const keyList=['left','right','up','down','act','alt']
const beatLength=[.73,.68,.63,.57],margin=[.37,.34,.31,.28]
function nearest(tiles,p,i){
  let best=1.56,index=-1
  for(const t of tiles){
    if(t.owner!==i)continue
    const gap=dist(p,t)
    if(gap<best){best=gap;index=t.id}
  }
  return index
}

export function chimes(index,fx,done,checkpoint){
  const s=valid(checkpoint,index)?copy(checkpoint):create(index)
  const keys=[new Set(),new Set()],world=chimeworks()
  let stopped=false,tiles,network,stage
  function read(){
    stage=score[s.stage]
    tiles=layout(s.stage)
    for(const t of tiles)t.mask=s.masks[t.id]
    network=trace(tiles,stage.bells)
    world.tune(tiles,stage,network)
  }
  read()
  function change(i){
    if(s.locked)return
    const p=s.players[i],j=nearest(tiles,p,i)
    if(p.turning>.03||!p.grounded)return
    if(j===-1){p.hit=.34;fx('no',i);return}
    const t=tiles[j]
    p.action=1;p.turning=.154;p.rotor=j
    if(dist(t,p)>.11)p.facing=atan2(t.x-p.x,t.z-p.z)
    s.masks[j]=t.mask=turn(t.mask)
    if(t.link!==-1)s.masks[t.link]=tiles[t.link].mask=back(tiles[t.link].mask)
    s.turns++
    fx('ratchet',i)
    const old=network
    network=trace(tiles,stage.bells)
    for(const n of [0,1])if(network.ok.some((v,k)=>v&&!old.ok[k]&&stage.bells[k]===n))fx('chime',n)
    world.turn(t,network)
  }
  function press(i,key,down){
    if(stopped||s.finished||!keys[i]||!keyList.includes(key))return
    const held=keys[i]
    if(!down){held.delete(key);return}
    if(held.has(key))return
    held.add(key)
    if(s.phrase)return
    if(key==='act')s.players[i].jump=.16
    if(key==='alt')change(i)
  }
  function stepPlayer(p,i,dt){
    const held=keys[i]
    const x=+held.has('right')-held.has('left'),z=+held.has('down')-held.has('up'),len=hypot(x,z)
    const speed=s.phrase?0:6.56/max(1,len)
    const a=1-exp(-dt*(p.grounded?(len?17:21):9))
    p.vx+=(x*speed-p.vx)*a;p.vz+=(z*speed-p.vz)*a
    p.action=max(0,p.action-dt*3.7);p.hit=max(0,p.hit-dt*2.9)
    p.land=max(0,p.land-dt*5.7);p.turning=max(0,p.turning-dt)
    if(len&&!p.turning){
      const delta=atan2(x,z)-p.facing
      p.facing+=atan2(sin(delta),cos(delta))*(1-exp(-dt*19))
      p.facing=atan2(sin(p.facing),cos(p.facing))
    }
    const ox=p.x,oz=p.z
    p.x=clamp(p.x+p.vx*dt,-6.83,6.83);p.z=clamp(p.z+p.vz*dt,-4.11,5.79)
    if(p.grounded){
      const span=hypot(p.x-ox,p.z-oz)
      p.step+=span;p.distance+=span
      if(p.step>1.26){p.step-=1.26;fx('foot',i,'wood',.84)}
      if(p.jump>0){
        p.jump=0;p.grounded=false;p.vy=8.25;p.action=.6;fx('jump',i)
        if(s.locked&&s.beat>=0&&dist(p,drums[i])<1.31){
          const dtFromThird=s.clock+(s.beat-2)*beatLength[s.stage]
          if(Math.abs(dtFromThird)<=margin[s.stage]){
            s.reply|=1<<i
            fx(stage.calls[s.call]&(1<<i)?'chime':'no',i)
          }else if(!s.phrase)p.hit=.45
        }
      }
    }
    p.jump=max(0,p.jump-dt)
    if(!p.grounded){
      p.y+=(p.vy-12.2*dt)*dt;p.vy-=dt*24.4
      if(p.y<=0){p.y=0;p.vy=0;p.grounded=true;p.land=1;fx('land',i,'wood',.76)}
    }
  }
  function response(dt){
    if(!s.players.every((p,i)=>dist(p,drums[i])<1.31)){
      s.beat=-1;s.clock=s.reply=0;return
    }
    if(s.beat===-1){s.beat=0;s.clock=0;fx('toll',0)}
    s.clock+=dt
    if(s.beat<2&&s.clock>=beatLength[s.stage]){
      s.clock-=beatLength[s.stage]
      fx('toll',++s.beat)
    }
    if(s.beat!==2)return
    if(s.reply===stage.calls[s.call]&&s.clock>.06){
      s.flash=1
      s.beat=-1;s.clock=s.reply=0
      if(++s.call===stage.calls.length){
        if(s.stage===score.length-1){s.finished=true;fx('win',0)}
        else{s.phrase=.86;fx('gate',s.stage%2)}
      }
    }else if(s.clock>margin[s.stage]){
      s.misses++
      s.players.forEach((p,i)=>{if((s.reply^stage.calls[s.call])&(1<<i))p.hit=.85})
      fx('no',0)
      s.beat=-1;s.clock=s.reply=0
    }
  }
  function step(dt){
    s.time+=dt
    if(s.finished){s.closing+=dt;return}
    s.elapsed+=dt;s.flash=max(0,s.flash-dt*2.5)
    s.players.forEach((p,i)=>stepPlayer(p,i,dt))
    if(s.phrase){
      s.phrase=max(0,s.phrase-dt)
      if(!s.phrase){
        s.stage++;s.elapsed=s.call=0;s.locked=false
        s.masks=layout(s.stage).map(t=>t.mask)
        read()
      }
      return
    }
    if(!s.locked&&network.connected){s.locked=true;fx('gate',1)}
    if(s.locked)response(dt)
  }
  function tick(dt,ratio,reduced){
    if(stopped)return
    for(let t=clamp(dt,0,.12);t>1e-9;t-=1/120)step(min(t,1/120))
    world.draw(s,tiles,network,stage,drums,beatLength[s.stage],ratio||1.7,!!reduced,dt)
    if(s.closing>.65){stopped=true;done()}
  }
  const save=()=>copy(s)
  function snapshot(){
    return copy({...s,tiles,bells:stage.bells,drums,lit:network.ok,leaks:network.leaks,
      answer:stage.calls[s.call]||0,period:beatLength[s.stage],margin:margin[s.stage]})
  }
  function dispose(){stopped=true;world.dispose()}
  const cue=i=>{
    if(s.finished||s.phrase)return 'ok'
    if(!s.locked)return nearest(tiles,s.players[i],i)<0?'spiral':'alt'
    if(dist(s.players[i],drums[i])>1.31)return 'down'
    if(s.reply&(1<<i))return 'ok'
    if(s.beat<0)return 'ring'
    return stage.calls[s.call]&(1<<i)?'act':'brake'
  }
  tick(0,1.7,false)
  return {scene:world.scene,camera:world.camera,press,tick,save,snapshot,dispose,title,hint,
    act:'Прыжок',alt:'Поворот',
    get cue(){return [cue(0),s.locked&&s.beat>=0?'●'.repeat(s.beat+1)+'○'.repeat(2-s.beat):(s.stage+1)+'/4',cue(1)]},
    get goal(){
      const n=(s.stage+1)+'/4 · '
      if(s.finished)return 'Паром ответил!'
      if(s.phrase)return n+'Слышу!'
      if(!s.locked){
        const ready=(cue(0)==='alt'?1:0)+(cue(1)==='alt'?2:0)
        const line=['Подойдите к своим трубам','Луша у рукоятки','Тюк у рукоятки','Вращайте трубы'][ready]
        return n+line+' · звон '+network.ok.filter(Boolean).length+'/'+stage.bells.filter(v=>v>=0).length
      }
      if(s.beat===-1)return n+(cue(0)==='down'?(cue(1)==='down'?'Каждый на свой барабан':'Луша, на барабан'):'Тюк, на барабан')
      const beats='●'.repeat(s.beat+1)+'○'.repeat(2-s.beat)
      return n+['','Луша','Тюк','Оба'][stage.calls[s.call]]+' · прыжок на третьем ударе · '+beats
    }}
}
