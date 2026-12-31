const commands=[
  {KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',KeyE:'act',KeyQ:'alt'},
  {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'act',NumpadEnter:'act',ShiftRight:'alt',ShiftLeft:'alt'}
]
const $=id=>document.getElementById(id)
export function controllers({press,mode,paused,changed,disconnected,slow}){
  const held=new Map(),pads=new Map(),direction=['left','right','up','down']
  const views=[]
  function start(key,i,cmd){
    if(held.has(key))return
    const el=views[i]?.[cmd]
    held.set(key,{i,cmd,el,wait:.34})
    el?.classList.add('held')
    press(i,cmd,true)
  }
  function end(key){
    const item=held.get(key)
    if(!item)return
    held.delete(key);item.el?.classList.remove('held')
    press(item.i,item.cmd,false)
  }
  function release(){for(const k of held.keys())end(k)}
  for(let i=0;i<2;i++){
    const root=document.createElement('section')
    root.className='pad '+(i?'blue':'red')
    root.innerHTML='<strong></strong><div class="cross"></div>'
    const view={label:root.firstChild}
    for(const cmd of [...direction,'act','alt']){
      const b=document.createElement('button')
      view[cmd]=b
      b.className=cmd
      if(direction.includes(cmd)){
        b.textContent=['‹','›','↑','↓'][direction.indexOf(cmd)]
        b.setAttribute('aria-label',(i?'Тюк ':'Луша ')+['влево','вправо','вверх','вниз'][direction.indexOf(cmd)])
        root.lastChild.append(b)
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
    const parent=paused()?'paper':'home'
    const list=Array.from($(parent).querySelectorAll('button:not([disabled]),a')).filter(e=>e.offsetWidth&&e.offsetHeight)
    if(!list.length)return
    let n=list.indexOf(document.activeElement)
    if(cmd==='act'){
      if(n<0)n=0
      list[n].click()
    }else{
      const d=cmd==='up'||cmd==='left'?-1:1
      list[n<0?0:(n+d+list.length)%list.length].focus()
    }
  }
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
    const code=e.code
    if(code==='Escape'||code==='KeyF'){
      e.preventDefault();press(0,code==='KeyF'?'full':'pause',true);return
    }
    if(lobby()){
      if(code.startsWith('Arrow')){e.preventDefault();navigate(commands[1][code])}
      else if(code==='Enter'&&!document.activeElement?.matches('a,button')){e.preventDefault();navigate('act')}
      return
    }
    const i=commands[1][code]?1:0,cmd=commands[i][code]||({Space:'next',KeyZ:'undo',KeyH:'help',KeyP:'pause'})[code]
    if(cmd){e.preventDefault();start(code,i,cmd)}
  })
  window.addEventListener('keyup',e=>end(e.code))
  window.addEventListener('blur',release)
  const padBy=i=>Array.from(pads.values()).find(o=>o.i===i)
  function poll(dt){
    let seen=[]
    try{seen=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false)}catch{}
    for(const [idx,p] of pads)if(!seen.some(v=>v.index===idx)){
      pads.delete(idx);release();disconnected();changed()
    }
    for(const pad of seen){
      if(!pads.has(pad.index)){
        if(pads.size===2)continue
        pads.set(pad.index,{i:padBy(0)?1:0,was:{}})
        changed()
      }
      const {i,was}=pads.get(pad.index),x=pad.axes[0]||0,y=pad.axes[1]||0
      const hit=j=>pad.buttons[j]?.pressed
      const now={up:hit(12)||y<-.52,down:hit(13)||y>.52,left:hit(14)||x<-.52,right:hit(15)||x>.52,act:hit(0),alt:hit(2),back:hit(1),undo:hit(3),help:hit(4),pause:hit(9)}
      for(const [cmd,value] of Object.entries(now)){
        const key='g'+i+cmd
        if(value&&!was[cmd]){
          if(lobby())navigate(cmd)
          else start(key,i,cmd)
        }else if(!value&&was[cmd])end(key)
        was[cmd]=value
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
    const label=name+' <kbd>'+(pad?'P'+(i+1):i?'← ↑ ↓ →':'W A S D')+'</kbd>'
    if(view.label.innerHTML!==label)view.label.innerHTML=label
    for(const k of ['act','alt']){
      const el=view[k],code=k==='act'?(pad?'A':i?'Enter':'E'):(pad?'X':i?'Shift':'Q')
      el.hidden=!action[k]
      const text='<kbd>'+code+'</kbd>'+(action[k]||'')
      if(el.innerHTML!==text)el.innerHTML=text
    }
  }
  function rumble(i,strong){
    const id=Array.from(pads).find(([,p])=>p.i===i)?.[0]
    if(id!=null)try{navigator.getGamepads()[id]?.vibrationActuator?.playEffect('dual-rumble',{duration:strong?147:39,weakMagnitude:.25,strongMagnitude:strong?.46:.095})?.catch(()=>{})}catch{}
  }
  return {poll,release,labels,rumble,count:()=>pads.size}
}
