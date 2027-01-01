import {stamp,actionMark,keysFor,keyCap} from './stamps.js'
const commands=[
  {KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',KeyE:'act',KeyQ:'alt'},
  {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'act',NumpadEnter:'act',ShiftRight:'alt',ShiftLeft:'alt'}
]
const running=[
  {KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Space:'jump',KeyE:'act',KeyQ:'dash',ShiftLeft:'dash'},
  {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'jump',NumpadEnter:'jump',ShiftRight:'act',Numpad0:'act',Slash:'dash',NumpadDecimal:'dash',ControlRight:'dash'}
]
const $=id=>document.getElementById(id)
export function controllers({press,mode,paused,changed,disconnected,slow,rowing}){
  const held=new Map(),pads=new Map(),direction=['left','right','up','down']
  const views=[],sticks=[{x:0,z:0},{x:0,z:0}],analog=[{x:0,z:0},{x:0,z:0}],taps=[{},{}]
  const roam=()=>mode()==='roam'
  function start(key,i,cmd){
    if(held.has(key))return
    const duplicate=Array.from(held.values()).some(b=>b.i===i&&b.cmd===cmd)
    const el=views[i]?.[cmd]
    held.set(key,{i,cmd,el,wait:.34})
    if(duplicate)return
    if(roam()&&!paused()&&!direction.includes(cmd))taps[i][cmd]=true
    el?.classList.add('held')
    press(i,cmd,true)
  }
  function end(key){
    const item=held.get(key)
    if(!item)return
    held.delete(key)
    if(Array.from(held.values()).some(b=>b.i===item.i&&b.cmd===item.cmd))return
    item.el?.classList.remove('held')
    press(item.i,item.cmd,false)
  }
  function release(){
    for(const k of held.keys())end(k)
    for(let j=0;j<2;j++){
      sticks[j].x=sticks[j].z=analog[j].x=analog[j].z=0;taps[j]={}
      if(views[j])views[j].stick.firstElementChild.style.transform=''
    }
  }
  function read(i){
    const a=analog[i],s=sticks[i],m={x:a.x+s.x,z:a.z+s.z,...taps[i]}
    taps[i]={}
    for(const [key,v] of held)if(v.i===i){
      if(!direction.includes(v.cmd)){m[v.cmd]=true;continue}
      if(key.startsWith('g'))continue
      if(v.cmd==='left')m.x--
      if(v.cmd==='right')m.x++
      if(v.cmd==='up')m.z--
      if(v.cmd==='down')m.z++
    }
    const len=Math.max(1,Math.hypot(m.x,m.z))
    m.x/=len;m.z/=len
    return m
  }
  for(let i=0;i<2;i++){
    const root=document.createElement('section')
    root.className='pad '+(i?'blue':'red')
    root.innerHTML='<strong></strong><div class="cross"></div>'
    const stick=document.createElement('div')
    stick.className='stick';stick.innerHTML='<i></i>'
    root.append(stick)
    const view={label:root.firstChild,stick,root}
    let pointer=null
    const drag=e=>{
      if(e.pointerId!==pointer)return
      const r=stick.getBoundingClientRect(),rad=r.width*.39
      const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,k=Math.max(rad,Math.hypot(x,y))
      sticks[i].x=x/k;sticks[i].z=y/k
      stick.firstElementChild.style.transform='translate('+rad*x/k+'px,'+rad*y/k+'px)'
    }
    stick.onpointerdown=e=>{pointer=e.pointerId;stick.setPointerCapture(pointer);drag(e)}
    stick.onpointermove=drag
    stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{
      if(e.pointerId!==pointer)return
      pointer=null;sticks[i].x=sticks[i].z=0;stick.firstElementChild.style.transform=''
    }
    for(const cmd of [...direction,'act','alt','jump','dash']){
      const b=document.createElement('button')
      view[cmd]=b
      b.className=cmd
      if(direction.includes(cmd)){
        b.innerHTML=stamp('up')
        b.setAttribute('aria-label',(i?'Тюк ':'Луша ')+['влево','вправо','вверх','вниз'][direction.indexOf(cmd)])
        root.querySelector('.cross').append(b)
      }else root.append(b)
      b.addEventListener('pointerdown',e=>{
        e.preventDefault();b.setPointerCapture(e.pointerId)
        start('p'+e.pointerId,i,cmd)
      })
      for(const ev of ['pointercancel','pointerup','lostpointercapture'])b.addEventListener(ev,e=>end('p'+e.pointerId))
      b.onclick=e=>{if(e.detail===0){press(i,cmd,true);press(i,cmd,false)}}
    }
    $('controls').append(root);views.push(view)
  }
  const lobby=()=>paused()||mode()==='home'
  function navigate(cmd){
    if(cmd==='pause'||cmd==='back'){press(0,'pause',true);return}
    if(cmd!=='act'&&!direction.includes(cmd))return
    const parent=paused()?'paper':'home'
    const list=Array.from($(parent).querySelectorAll('button:not([disabled]),a')).filter(e=>e.offsetWidth&&e.offsetHeight)
    if(!list.length)return
    let n=list.indexOf(document.activeElement)
    if(parent==='home'&&(n<0||list[n].closest('.menu'))){
      const indicated=list.findIndex(el=>el.classList.contains('pointed'))
      n=indicated>=0?indicated:Math.max(n,0)
    }
    if(cmd==='act'){
      if(n<0)n=0
      list[n].click()
    }else{
      const d=cmd==='up'||cmd==='left'?-1:1
      list[n<0?0:(n+d+list.length)%list.length].focus()
    }
  }
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||$('game').inert)return
    const code=e.code
    if(code==='Escape'||code==='KeyF'){
      e.preventDefault();press(0,code==='KeyF'?'full':'pause',true);return
    }
    if(lobby()){
      if(code.startsWith('Arrow')){e.preventDefault();navigate(commands[1][code])}
      else if(code==='Enter'&&!document.activeElement?.matches('a,button')){e.preventDefault();navigate('act')}
      return
    }
    const mapping=roam()?running:commands
    const i=mapping[1][code]?1:0,cmd=mapping[i][code]||({Space:'next',KeyZ:'undo',KeyH:'help',KeyP:'pause'})[code]
    if(cmd){e.preventDefault();start(code,i,cmd)}
  })
  window.addEventListener('keyup',e=>end(e.code))
  window.addEventListener('blur',release)
  const padBy=i=>Array.from(pads.values()).find(o=>o.i===i)
  // Sample edges on physical controls, before translating them to actions.
  // The same button can mean confirm, jump or skip in adjacent frames.
  const padStyle=id=>/054c|dual[ -]?(sense|shock)|playstation|\bps[345]\b/i.test(id)?'ps':'standard'
  const menuButtons={south:'act',east:'back'}
  const walkButtons={south:'jump',west:'act',east:'dash',shoulder:'dash'}
  const rowingButtons={east:'act',shoulder:'act',west:'alt'}
  const gameButtons={south:'act',west:'alt',north:'undo'}
  const cinemaButtons={south:'act',east:'back'}
  const channel=()=>lobby()?'menu':mode()
  function poll(dt){
    const scene=channel()
    const inMenu=scene==='menu',walking=scene==='roam'
    const episode=scene==='cross'||scene==='special'||scene==='duet'
    let seen=[]
    try{seen=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false)}catch{}
    for(const [idx,p] of pads)if(!seen.some(v=>v.index===idx)){
      pads.delete(idx);release();disconnected();changed()
    }
    for(const pad of seen){
      if(!pads.has(pad.index)){
        if(pads.size===2)continue
        pads.set(pad.index,{i:padBy(0)?1:0,style:padStyle(pad.id),was:{}})
        changed()
      }
      const seat=pads.get(pad.index),{i,was}=seat,x=pad.axes[0]||0,y=pad.axes[1]||0
      const entering=inMenu&&!seat.inMenu&&mode()!=='home'
      seat.inMenu=inMenu
      const hit=j=>pad.buttons[j]?.pressed
      const len=Math.hypot(x,y),gain=len>.18?Math.min(1,(len-.18)/.76)/len:0
      analog[i].x=walking?((hit(15)?1:0)-(hit(14)?1:0)||x*gain):0
      analog[i].z=walking?((hit(13)?1:0)-(hit(12)?1:0)||y*gain):0
      // A light diagonal deflection must still steer a boat. Use radial
      // dead zones in the episodes and hysteresis at sector boundaries.
      const steering=len>(seat.steering ? .21 : .29)
      seat.steering=steering
      function tilt(key,value,button){
        if(walking)return false
        if(hit(button))return true
        if(episode)return steering&&value>len*(was[key] ? .31 : .41)
        return value>(was[key] ? .38 : .52)
      }
      const bindings=inMenu?menuButtons:walking?walkButtons:
        scene==='cross'&&rowing()?rowingButtons:scene==='cut'||scene==='end'?cinemaButtons:gameButtons
      const now={pause:hit(9),help:hit(4),
        up:tilt('up',-y,12),down:tilt('down',y,13),left:tilt('left',-x,14),right:tilt('right',x,15),
        south:hit(0),east:hit(1),west:hit(2),north:hit(3),shoulder:hit(5)}
      for(const [button,value] of Object.entries(now)){
        const key='g'+i+button
        if(value&&!was[button]&&!entering&&scene===channel()&&!$('game').inert){
          const cmd=bindings[button]||(button==='pause'||button==='help'||direction.includes(button)?button:null)
          if(cmd){
            if(inMenu)navigate(cmd)
            else start(key,i,cmd)
          }
        }else if(!value&&was[button])end(key)
        was[button]=value
      }
    }
    if(!lobby()&&mode()==='play')for(const v of held.values()){
      if(!direction.includes(v.cmd))continue
      v.wait-=dt
      if(v.wait<=0){v.wait=slow()?.42:.188;press(v.i,v.cmd,true,true)}
    }
  }
  function labels(i,name,action){
    const view=views[i],pad=padBy(i)
    view.root.classList.toggle('free',roam())
    view.jump.hidden=view.dash.hidden=!roam()
    const keys=keysFor(i,pad?.style,roam(),mode()==='cross'&&rowing()),symbolic=mode()!=='play'&&mode()!=='win'
    view.alt.hidden=roam()||!action.alt
    const label=(symbolic?stamp(i?'envelope':'spiral'):name)+' <kbd>'+(pad?'P'+(i+1):i?'← ↑ ↓ →':'W A S D')+'</kbd>'
    if(view.last!==label){view.label.innerHTML=label;view.last=label}
    view.label.setAttribute('aria-label',name)
    for(const [k,id] of (roam()?['jump','act','dash']:['act','alt']).entries()){
      const el=view[id]
      el.hidden=!action[id]
      if(el.hidden)continue
      const title=name+' · '+action[id]+' · '+keys[k]
      const content=keyCap(keys[k])+(symbolic?stamp(actionMark(action[id])):action[id])
      if(el.dataset.label!==title||el.dataset.symbolic!==String(symbolic)){
        el.dataset.label=title;el.dataset.symbolic=String(symbolic)
        el.setAttribute('aria-label',title);el.title=title;el.innerHTML=content
      }
    }
  }
  function rumble(i,strong,intensity=.68){
    const k=.33+Math.min(1,intensity)
    const id=Array.from(pads).find(([,p])=>p.i===i)?.[0]
    if(id!=null)try{navigator.getGamepads()[id]?.vibrationActuator?.playEffect('dual-rumble',{duration:strong?147:Math.round(46*k),weakMagnitude:.25*k,strongMagnitude:strong?.46:.12*k})?.catch(()=>{})}catch{}
  }
  return {poll,read,release,labels,rumble,pad:i=>padBy(i)?.style,count:()=>pads.size}
}
