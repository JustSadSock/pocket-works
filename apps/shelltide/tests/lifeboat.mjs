// Aim with both players in parallel using only their normal inputs.
export function playLifeboat(){
  const held=new Set()
  const press=(code,down)=>{
    if(held.has(code)===down)return
    if(down)held.add(code)
    else held.delete(code)
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{bubbles:true,code}))
  }
  const keys=[['KeyA','KeyD','KeyW','KeyS','KeyE'],['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter']]
  try{
    for(let t=0;t<4000;t++){
      const view=window.__AI_TEST_STATE__,s=view.crossing
      if(!s||view.index!==8)return {index:8,seconds:t/15}
      const {x,z,wind}=s.target
      const center=Math.max(-3.35,Math.min(3.35,x-wind))
      const r=(2.7-z)/2.48
      const side=(x-wind-center)/2.48
      const fire=Math.hypot(x-s.aim.tx,z-s.aim.tz)<.54
      for(const [i,p] of s.pair.entries()){
        const k=i?1:-1
        const dx=center+k*r-p.x-p.vx*.075,dz=2.7+side*k-p.z-p.vz*.075
        const commands=[dx<-.128,dx>.128,dz<-.128,dz>.128,fire]
        keys[i].forEach((code,j)=>press(code,commands[j]&&!s.shot))
      }
      window.advanceTime(66)
      if(s.stage===5&&s.rescue>.94)return {index:8,seconds:t/15}
    }
    throw Error('Rescue stalled '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
  }finally{for(const code of held)press(code,false)}
}
