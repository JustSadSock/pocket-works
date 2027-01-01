// Ordinary creatures open the drawbridge when their defence is answered.
// Every pending strike, direction and wind-up lives on the creature so a
// save can land between a bait and a dive, or halfway through a jump.
const {abs,atan2,hypot,min,max,sin,cos,PI}=Math
const dist=(p,t)=>hypot(p.x-t.x,p.z-t.z)
const unit=x=>max(0,min(1,x))
const ease=x=>x*x*(3-2*x)
const onPier=(p,t)=>p.grounded&&!p.reel&&!p.fallen&&p.ground===t.base
const carriers=['Луша','Тюк']
export const lureTime=1.38
export const pinTime=4.2
export const beakTime=3.3
export const reach=2.42
export const unfurl=.235
export const flankAngle=1.23
export const tautAt=2.13
export const focusTime=.32
export const tracking=(s,t)=>s.index>=36&&t.bait>=0&&t.charge<focusTime
export const taut=(s,t)=>s.index<36||dist(s.players[t.marked],t)>=tautAt

export function opening(s,t){
  const pin=s.players[t.marked]
  return atan2(t.x-pin.x,t.z-pin.z)
}
export function behindShell(s,t){
  const p=s.players[1-t.marked]
  const a=atan2(p.x-t.x,p.z-t.z)
  return t.window<=pinTime-unfurl&&taut(s,t)&&dist(p,t)>.45&&dist(s.players[t.marked],t)>.45&&cos(a-opening(s,t))>=cos(flankAngle)
}
function release(t){
  t.window=0;t.marked=-1;t.action=0;t.wave=0;t.insulated=false
}
function win(t,i,emit){
  t.done=true;t.active=false;t.hit=1;t.action=0
  emit('fight',i,t.enemy,{targetId:t.id})
}
function knock(p,t,i,emit){
  if(p.guard||p.reel||p.fallen||abs(t.y-p.y)>.72)return
  const a=atan2(p.x-t.x,p.z-t.z)
  p.vx=sin(a)*6.4;p.vz=cos(a)*6.4
  p.hit=1;p.guard=1.1
  emit('hit',i,t.enemy,{targetId:t.id})
}

export function pinch(s,t,i,emit){
  const p=s.players[i]
  if(!onPier(p,t)||t.bait>=0)return
  if(t.marked===1-i){
    if(t.enemy==='gull'||(t.enemy==='urchin'&&behindShell(s,t)))return win(t,i,emit)
  }else if(t.marked<0){
    if(t.enemy==='gull'){
      // A feint calls down an attack. Running away or dashing before
      // the challenge won't bury the beak in the wood.
      t.bait=i;t.dodged=false;t.charge=0
      t.lure={x:p.x,z:p.z,fromX:t.x,fromZ:t.z}
      t.facing=atan2(p.x-t.x,p.z-t.z)
    }else{
      t.window=pinTime;t.marked=i;t.pin=0;t.insulated=false;t.wave=0
    }
    t.hit=1;t.action=0
  }
  emit('attack',i,t.enemy,{targetId:t.id})
}

function dive(s,t,emit,dt){
  const i=t.bait,p=s.players[i],to=t.lure
  t.charge=min(1,t.charge+dt/lureTime)
  // Late in the voyage the bird tracks the bait before committing.
  if(tracking(s,t)&&onPier(p,t)){
    to.x=p.x;to.z=p.z
    t.facing=atan2(p.x-to.fromX,p.z-to.fromZ)
  }
  const d=ease(unit((t.charge-.52)/.46))
  t.x=to.fromX+(to.x-to.fromX)*d
  t.z=to.fromZ+(to.z-to.fromZ)*d
  t.y+=(.38+1.76*ease(unit(t.charge/.47)))*(1-d)
  t.action=d
  if(!tracking(s,t)&&p.pressed.dash&&p.dash&&onPier(p,t)&&dist(p,to)<1.19)t.dodged=true
  if(t.charge<1)return
  t.bait=-1;t.charge=t.action=0
  if(t.dodged&&onPier(p,t)&&dist(p,to)>1.29){
    t.marked=i;t.window=beakTime;t.hit=1
    emit('attack',i,t.enemy,{targetId:t.id})
  }else{
    for(const [j,q] of s.players.entries())if(dist(t,q)<1.3)knock(q,t,j,emit)
    delete t.lure
  }
}

export function skirmish(s,t,emit,dt){
  if(t.bait>=0)return dive(s,t,emit,dt)
  const bird=t.enemy==='gull',eel=t.enemy==='eel'
  if(t.window>0){
    const i=t.marked,p=s.players[i],q=s.players[1-i]
    t.window=max(0,t.window-dt)
    if(bird){
      t.x=t.lure.x;t.z=t.lure.z;t.hit=max(.58,t.hit)
      if(!t.window){release(t);delete t.lure}
      return
    }
    // Pulling away frees the shell. The eel needs a live ground wire,
    // but the urchin can turn with the crab as it circles the pier.
    if(eel)t.pin=p.held.act?0:t.pin+dt
    if(!t.window||!onPier(p,t)||dist(p,t)>(!eel&&s.index>=36?3.74:2.66)||t.pin>.42){
      release(t);return
    }
    t.hit=max(t.hit,.38);p.action=max(p.action,.56)
    t.facing=atan2(p.x-t.x,p.z-t.z)
    if(!p.dash)p.facing=atan2(t.x-p.x,t.z-p.z)
    if(!eel){
      const counter=q.dash?dist(q,t)<1.53:q.held.act&&dist(q,t)<=reach
      if(counter&&onPier(q,t)&&behindShell(s,t))win(t,1-i,emit)
    }else{
      // The second crab must clear the live crest on the way in. A
      // failed interception gets another pulse while the line is held.
      if(s.index>=36){
        const phase=(pinTime-t.window)%1.56
        t.wave=phase>.36&&phase<1.03?(phase-.36)*5.9:0
        if(!t.wave)t.insulated=false
        if(t.wave&&abs(t.wave-dist(q,t))<.26&&!q.fallen&&!q.reel){
          if(!q.grounded&&q.y-t.y>.58)t.insulated=true
          else if(!t.insulated)knock(q,t,1-i,emit)
        }
        if(!t.insulated)return
      }
      if(p.held.act&&!q.fallen&&!q.reel&&q.vy<-.3&&q.y-t.y>.3&&q.y-t.y<1.04&&dist(q,t)<=1.05){
        q.vy=6.5;q.action=1
        emit('bounce',1-i)
        win(t,1-i,emit)
      }
    }
    return
  }

  const clock=s.time+t.id*.17
  const beat=(clock/(eel?2.83:bird?3.1:3.24))%1
  t.action=unit((beat-.42)*4)*unit((1-beat)*5)
  t.charge=unit((beat-.42)/.39)
  if(bird){
    t.x+=sin(clock*2.17)*1.18;t.z+=cos(clock*2.17)*.62
    t.y+=.23+.24*(1-sin(beat*2*PI))
  }
  // The shock is a moving annulus with a safe centre. Shell spines
  // strike the full disc, but only after a warning on the ground.
  t.wave=eel?unit((beat-.64)/.36)*3.93:0
  for(let i=0;i<2;i++){
    const p=s.players[i],r=dist(p,t)
    if(p.dash||p.guard||t.hit||p.swing)continue
    const pulse=eel?t.wave>0&&abs(t.wave-r)<.27:
      bird?r<.95&&beat>.62&&beat<.86:r<1.96&&beat>.81&&beat<.93
    if(pulse)knock(p,t,i,emit)
  }
}

export function brineGoal(s,t){
  if(tracking(s,t))return 'Дождись, пока цель замрёт'
  if(t.bait>=0)return t.dodged?'Готовьтесь поймать чайку':carriers[t.bait]+', рывком из круга!'
  if(!t.window)return t.enemy==='gull'?'Поманите чайку клешнёй':
    t.enemy==='eel'?'Удерживайте угря клешнёй':'Зажмите ежа с двух сторон'
  const mate=carriers[1-t.marked]
  if(t.enemy==='urchin'&&t.window>pinTime-unfurl)return 'Держите клешню до раскрытия игл'
  if(t.enemy==='urchin'&&!taut(s,t))return carriers[t.marked]+', тяни трос за круг'
  if(t.enemy==='eel'&&s.index>=36&&!t.insulated)return mate+', через разряд на угря!'
  if(t.enemy==='eel')return carriers[t.marked]+', держи! '+mate+', прыгай на угря'
  if(t.enemy==='gull')return mate+', поймай чайку за крыло'
  return mate+(behindShell(s,t)?', бей клешнёй или рывком':', обойди ежа со спины')
}
