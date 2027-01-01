// Closed-loop two-stick playtester. Works on read-only browser snapshots;
// only the returned movements and button edges drive the game.
export function guideFreedom(sim,target){
  const {abs,hypot,max,min,sqrt}=Math
  const bound=(v,span)=>max(-span,min(v,span))
  const inputs=[{},{}]
  const completed=[false,false]
  for(let i=0;i<2;i++){
    const p=sim.players[i],q=sim.players[1-i],a=inputs[i]
    let mark=target[i]
    if(mark==null){completed[i]=true;continue}
    if(typeof mark==='number')mark={land:mark}
    const deck=sim.land[mark.land],current=sim.land[p.ground],item=sim.things[mark.thing]
    if(p.fallen||p.reel)continue
    const same=p.grounded&&p.ground===mark.land
    if(same&&mark.work!=null){
      const nodes=sim.bay.nodes,n=nodes[mark.work]
      const dx=p.x-n.x,dz=p.z-n.z,d=hypot(dx,dz)
      if(n.done){completed[i]=true;continue}
      if(n.kind==='wheel'){
        const theta=Math.atan2(dz,dx)
        const advance=d>1.32&&d<2.92?n.sign*.55:0
        a.x=bound((2.12*Math.cos(theta+advance)-dx)*.83,1)
        a.z=bound((2.12*Math.sin(theta+advance)-dz)*.83,1)
      }else{
        a.x=bound(-dx*.72,1);a.z=bound(-dz*.72,1)
        const aligned=n.kind==='dial'&&n.dir===nodes[n.clue].dir
        if(aligned&&d<.63){completed[i]=true;continue}
        if(d<1.17&&!p.held.act&&!p.swing&&(n.kind==='dial'||n.on))a.act=true
      }
      continue
    }
    if(sim.bay&&!same&&current?.motor!=null&&current.phase<.995)continue
    // Follow the coloured runners with ordinary analogue motion.
    if(same&&mark.fair!=null){
      const j=deck.beat,goal=deck.course[j]
      if(j>=mark.fair||!goal){completed[i]=true;continue}
      let dx=0,dz=0
      if(deck.table){
        const axis=i^(deck.reverse?1:0),ball=deck.ball
        const v=axis?ball.vz:ball.vx,at=axis?ball.z:ball.x
        const push=bound((goal[axis]-at)*.83-v*.28,1.28)
        dx=(i?4.55:-4.55)+(axis?0:push);dz=axis?push:0
      }else if(deck.volley){
        const future=deck.course.slice(j).find(o=>o[2]===i)
        dx=future?.[0]??(i?3:-3);dz=future?.[1]??0
        if(goal[2]===i&&deck.flight>.52&&deck.flight<.78&&!p.held.jump&&hypot(p.x-deck.x-dx,p.z-deck.z-dz)<.98)a.jump=true
      }else{
        const back=deck.rudder===i
        dx=back?bound((goal[0]-deck.x)*.8-deck.drift*.23,1.83):goal[1]
        dz=back?1.64:-1.64
      }
      const rate=deck.kind==='ice'?3.3:6
      a.x=bound((deck.x+dx-p.x)*rate/6.5,1)
      a.z=bound((deck.z+dz-p.z)*rate/6.5,1)
      continue
    }
    const tx=deck.x+(mark.x??deck.ox)-deck.ox,tz=item?.spot??(deck.z+(mark.z??deck.oz)-deck.oz)
    const delta=hypot(tx-p.x,tz-p.z)
    if(same) {
      if(mark.turn!=null){
        completed[i]=sim.land[mark.turn].crank>.985
      } else if(mark.boost) {
        completed[i]=p.boost>.45
        if(q.boost<=.45&&hypot(q.x-p.x,q.z-p.z)<=2.01&&!p.held.act&&!p.swing)a.act=true
      } else if(mark.exchange!=null) {
        completed[i]=p.cargo?.link===mark.exchange
        if(!completed[i]&&i===0&&hypot(q.x-p.x,q.z-p.z)<=2.01&&!p.held.act&&!p.swing&&!p.trade)a.act=true
      } else if(mark.pass) {
        completed[i]=!p.cargo
        if(!completed[i]&&hypot(q.x-p.x,q.z-p.z)<=2.01&&!p.held.act&&!p.swing&&!p.trade)a.act=true
      } else if(item) {
        completed[i]=!!item.done||item.notes>=(mark.stage??mark.beat??Infinity)
        if(item.duet==='light'&&!item.done){
          if(item.signal==='jump'){
            const teammate=sim.things.find(t=>t.link===item.link&&t.who!==i)
            if(item.active&&!p.held.jump&&(teammate.active||teammate.window))a.jump=true
          }else if(item.boat){
            if(item.next&&item.active&&!item.hit&&!p.held.act)a.act=true
          }else if(!item.signal||item.next)a.act=true
        }
        if(!item.done&&!p.held.act&&!p.swing) {
          const radius=hypot(item.x-p.x,item.z-p.z)
          if(item.kind==='enemy'&&!['gull','urchin','eel'].includes(item.enemy)&&radius<=2.37&&item.marked!==i)a.act=true
          if(['cargo','lever','socket'].includes(item.kind)&&radius<=1.4&&(item.duet==='echo'?item.next:!item.active&&!(item.twin!=null&&item.window)))a.act=true
        }
      } else completed[i]=(mark.ring==null||sim.bay.rings[mark.ring].done)&&delta<.26&&hypot(p.vx+(deck.kind==='wind'?deck.dx:0),p.vz+(deck.kind==='wind'?deck.dz:0))<1.72
    }
    if(!p.grounded&&p.vy<0&&p.y<deck.y-.25)continue
    if(!same&&!deck.active)continue
    if(!same&&current?.duet&&current.phase<.999)continue
    let x=tx,z=tz
    if(item?.kind==='enemy'&&!item.done&&['gull','urchin','eel'].includes(item.enemy)){
      const anchor=item.marked<0?0:item.marked
      const claw=()=>{if(!p.held.act&&!p.swing&&hypot(item.x-p.x,item.z-p.z)<=2.36)a.act=true}
      x=deck.x+(i?1.47:-1.47);z=deck.z
      if(item.enemy==='gull'){
        if(item.bait===i&&!item.dodged&&item.charge>(sim.index>=36?.39:.2)&&same&&!p.dashCD&&!p.held.dash){
          a.x=i?-1:1;a.dash=true
          continue
        }
        if(item.bait===i&&item.dodged)x=deck.x+(i?-1.6:1.6)
        if(item.window&&i!==anchor){
          x=item.x;z=item.z
          if(same)claw()
        }else if(!item.window&&!(item.bait>=0)&&!i&&same&&!p.dashCD&&hypot(p.x-x,p.z-z)<.24)claw()
      }else if(i===anchor){
        if(item.enemy==='urchin'&&sim.index>=36&&item.window)x=deck.x+(i?2.53:-2.53)
        if(same&&item.window)a.act=true
        else if(same&&hypot(p.x-x,p.z-z)<.24)claw()
      }else if(item.window){
        if(item.enemy==='urchin'){
          if(same&&hypot(p.x-x,p.z-z)<.24&&(sim.index<36||hypot(q.x-item.x,q.z-item.z)>2.12))claw()
        }else{
          x=item.x;z=item.z
          if(same&&!p.held.jump&&hypot(p.x-x,p.z-z)<1.84)a.jump=true
        }
      }
    }else if(same&&item?.kind==='enemy'&&!item.done&&hypot(item.x-p.x,item.z-p.z)>2.08) {
      x=item.x;z=item.z
    }
    if(!same&&p.grounded){
      // Approach the nearest safe section of the next shore before
      // committing to a jump; a long diagonal can otherwise clip a corner.
      const cx=deck.x+bound(p.x-deck.x,max(.05,deck.w/2-.71))
      const cz=deck.z+bound(p.z-deck.z,max(.05,deck.d/2-.71))
      x=cx*.82+tx*.18;z=cz*.82+tz*.18
      const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz)
      const u=(current.w/2-Math.sign(dx)*(p.x-current.x))*d/max(.0001,abs(dx))
      const v=(current.d/2-Math.sign(dz)*(p.z-current.z))*d/max(.0001,abs(dz))
      const near=min(u,v)<.26
      if((near||d<1.32)&&!p.held.jump)a.jump=true
    }
    const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz)
    const wide=!same&&p.grounded
    const brake=p.grounded?(current.kind==='ice'?11:43):25
    const speed=wide?6.5:min(6.5,sqrt(1.46*brake*d),d*11)
    const wind=p.grounded&&current.kind==='wind'
    a.x=(dx*speed/max(.0001,d)-(wind?current.dx||0:0))/6.5
    a.z=(dz*speed/max(.0001,d)-(wind?current.dz||0:0))/6.5
    if(mark.sail&&!same){
      // Approach on foot. Hold through the entire joint flight, including
      // the far lip. No air dash or alternate route to the garden.
      if(!p.grounded||p.ground===1&&p.z< -7)a.jump=true
    }else if(!p.grounded&&p.airDash&&!p.dashCD&&!p.held.dash){
      const t=(p.vy+sqrt(max(0,p.vy*p.vy+50*(p.y-deck.y))))/25
      const gap=hypot(max(0,abs(p.x-deck.x)-deck.w*.5),max(0,abs(p.z-deck.z)-deck.d*.5))
      if(t>.13&&t<.5&&gap>t*6.5-.13&&gap>.65)a.dash=true
    }
  }
  return {inputs,arrived:completed.every(Boolean)}
}
