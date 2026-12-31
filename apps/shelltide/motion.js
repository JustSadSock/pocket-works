// A visual state machine. Sample actual velocities once per view; gameplay
// and saves never depend on a rendered frame or on the animation clock.
import * as T from './three.js'
const {min,max,exp,sin,cos,atan2,hypot,abs,PI}=Math
const clip=x=>max(-1,min(1,x))
const approach=(x,y,dt,w)=>y+(x-y)*exp(-dt*w)
const duration={
  attack:.29,fight:.36,hit:.31,brush:.24,bump:.2,boost:.43,catch:.44,
  rescue:.5,pull:.49,pass:.32,receive:.36,grab:.32,socket:.32,lever:.37,
  sail:.36,star:.71,pearl:.42,win:.96,jump:.29,land:.21,dash:.21,bounce:.38,fall:.61
}
const alias={secret:'star',swap:'pass',pickup:'pearl'}
const direction=(a,b)=>atan2(b.x-a.x,b.z-a.z)

export function movement(){
  let focus,remaining=0,previousSpeed,ground,deckX,deckZ
  let heading=PI
  const m={turn:0,accel:0,brake:0,air:0,dash:0,carry:0,sail:0,land:0,lookX:0,lookY:0,reach:0,swim:0}
  function gesture(name,target,strength=1){
    if(name==='land')m.land=strength
    if(!duration[name])return
    if((name==='land'||name==='jump')&&remaining>.12&&duration[m.event]>.3)return
    m.event=name;remaining=duration[name];focus=target
  }
  function event(e,i,s){
    const self=e.i===i,mate=s.players[1-i]
    if(e.type==='win'||e.type==='brush'||e.type==='sail')gesture(e.type,mate)
    else if(!self){
      if(e.type==='rescue')gesture('catch',mate)
      if(e.type==='swap')gesture(s.players[i].cargo?'receive':'pass',mate)
      if(e.gesture==='boost')gesture('catch',mate)
    }else{
      const name=e.gesture||alias[e.type]||e.type
      const target=s.things[e.targetId]||(['pass','rescue','pull','boost'].includes(name)?mate:null)
      gesture(name,target,e.intensity)
    }
  }
  function pose(obj,s,i,dt,t,reduced,speaker){
    const p=s.players[i],mate=s.players[1-i],deck=s.land[p.ground],water=p.fallen>0
    const speed=min(1,hypot(p.vx,p.vz)/6.5)
    const delta=(speed-(previousSpeed??speed))/max(.012,dt)
    previousSpeed=speed
    const blend=(key,value,w=15)=>m[key]=approach(m[key],value,dt,w)
    const busy=remaining>0&&focus
    // During a running handoff the legs can sidestep. The eyes and
    // claws follow the throw until the wrapping reaches the receiver.
    const trading=busy&&(m.event==='pass'||m.event==='receive')
    const aim=busy&&(trading||speed<.5)&&!water?direction(p,focus):p.facing
    const turn=atan2(sin(aim-heading),cos(aim-heading))
    heading=approach(heading,heading+turn,dt,busy?25:19)
    const c=cos(heading),u=sin(heading)
    const glance=busy?focus:speed>.25?null:s.target(i)
    const look=typeof glance==='object'&&glance?glance:mate
    const gaze=atan2(look.x-p.x,look.z-p.z)-heading
    blend('lookX',clip(sin(gaze)*(busy||speed<.25||mate.fallen?1.08:.18)+turn*.33),13)
    const arc=trading?sin(PI*min(1,(duration[m.event]-remaining)/.29)):0
    blend('lookY',clip((look.y-p.y)*.42+p.vy*.043+arc*.86),trading?29:11)
    blend('reach',trading?.87+.13*arc:busy?.84:look!==mate?.16:0,19)
    blend('air',p.grounded||water?0:1,22)
    blend('swim',water?1:0)
    blend('turn',clip(turn*1.55),14)
    blend('brake',p.grounded?max(0,clip(-delta*.15)):0,21)
    blend('accel',clip(delta*.14),16)
    blend('dash',p.dash?1:0,31)
    blend('sail',s.sailing?1:0,14)
    blend('carry',p.cargo?1:0,12)
    m.side=clip((c*p.vx-u*p.vz)/6.5);m.forward=clip((u*p.vx+c*p.vz)/6.5)
    m.rise=p.reel?clip(5*(p.reel-.21)):clip(p.vy*.093)
    m.dt=dt;m.stride=p.odometer;m.slip=p.slip;m.reduced=reduced
    m.floorDX=deck&&deck===ground?deck.x-deckX:0
    m.floorDZ=deck&&deck===ground?deck.z-deckZ:0
    ground=deck;deckX=deck?.x;deckZ=deck?.z
    m.phase=remaining?1-remaining/duration[m.event]:1
    const reaction=reduced?0:sin(m.phase*PI)
    const jolt=m.event==='bump'||m.event==='brush'?reaction:0
    const squat=reduced?0:m.land*.104,shrink=water?.89:1
    const roll=deck?.roll||0,pitch=deck?.pitch||0
    const bob=reduced?0:water?.12*sin(t*8+i):s.won?.085*(1-cos(13*t)):0
    obj.position.set(p.x,p.y+.025+bob,p.z)
    obj.rotation.set(
      c*pitch-u*roll+(reduced?0:-m.air*m.rise*.142-.17*jolt),
      heading,c*roll+u*pitch+(reduced?0:water?.18*sin(9*t):jolt*(i?.17:-.17)-m.turn*.063),'YXZ')
    obj.scale.set((1+squat*.51)*shrink,(1-squat)*shrink,(1+squat*.51)*shrink)
    const startled=water||p.hit||p.reel||jolt>.2||mate.fallen
    obj.userData.pose({time:t,speed,house:i,action:max(p.action,m.air*.47),hit:p.hit,
      talk:String(i)===speaker?1:0,mood:startled?'shock':s.won?'happy':'calm',motion:m})
    remaining=max(0,remaining-dt)
    if(!remaining){m.event=null;focus=null}
    m.land*=exp(-dt*12)
  }
  return {pose,event,reset(){previousSpeed=undefined;remaining=0;m.event=focus=ground=null;m.land=0}}
}


// Keep an in-flight parcel independent of the rider's turn, then bind it
// back to the receiving claw. Endpoints remain live on moving supports.
export function handoffs(scene,actors){
  const to=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3()
  const grips=actors.map(a=>a.obj.userData.grip)
  const boxes=actors.map(({box})=>{
    scene.add(box)
    return {box,from:new T.Vector3(),rot:new T.Quaternion(),age:1}
  })
  const sections=22,sides=6,count=(sections+1)*sides
  const geo=new T.BufferGeometry(),index=[],colors=[],gold=new T.Color(0xfac169),red=new T.Color(0xad422a)
  const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  for(let j=0;j<=sections;j++)for(let k=0;k<sides;k++){
    const a=j*sides+k,b=j*sides+(k+1)%sides
    if(j<sections)index.push(a,b,a+sides,a+sides,b,b+sides)
    const color=(k+j)%6<2?red:gold
    colors.push(color.r,color.g,color.b)
  }
  geo.setIndex(index)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('position',pos)
  const rope=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  rope.frustumCulled=false;rope.visible=false;scene.add(rope)
  const axis=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),vertical=new T.Vector3(0,1,0)
  function line(s){
    const i=s.players.findIndex(p=>p.reel>0)
    rope.visible=i>=0
    if(!rope.visible)return
    grips[1-i].getWorldPosition(start);grips[i].getWorldPosition(end)
    const progress=1-s.players[i].reel/.42,span=start.distanceTo(end)
    axis.subVectors(end,start).normalize()
    if(abs(axis.y)>.998)side.set(1,0,0)
    else side.crossVectors(axis,vertical).normalize()
    up.crossVectors(side,axis)
    const sag=min(.69,span*.25)*(.04+(1-progress)**9+progress**6)
    for(let j=0;j<=sections;j++){
      const u=j/sections
      to.lerpVectors(start,end,u);to.y-=sag*4*u*(1-u)
      for(let k=0;k<sides;k++){
        const a=.033*sin(PI*k/3),b=.033*cos(PI*k/3)
        pos.setXYZ(j*sides+k,to.x+a*side.x+b*up.x,to.y+a*side.y+b*up.y,to.z+a*side.z+b*up.z)
      }
    }
    pos.needsUpdate=true
  }
  function event(e,s){
    const i=e.i,thing=s.things[e.targetId]
    function arc(n,source,target){
      const b=boxes[n]
      if(source?.isObject3D)source.getWorldPosition(b.from)
      else if(source)b.from.set(source.x,source.y+.16,source.z)
      else b.from.copy(b.box.position)
      b.rot.copy(b.box.quaternion);b.age=0;b.target=target;b.pass=!!source?.isObject3D
    }
    if(e.type==='swap'){
      for(let n=0;n<2;n++)if(s.players[n].cargo)arc(n,grips[1-n])
    }else if(e.gesture==='grab')arc(i,thing)
    else if(e.gesture==='socket')arc(i,null,thing)
  }
  function update(s,dt,reduced){
    line(s)
    for(const b of boxes)b.age=min(1,b.age+dt/(b.target?.25:.29))
    const passing=boxes.some(b=>b.pass&&b.age<.84)
    for(let i=0;i<2;i++){
      const b=boxes[i],{from,target}=b
      // Both renderers exchange wrapping upon contact with the recipient.
      const box=boxes[passing?1-i:i].box
      box.visible=!!s.players[i].cargo||!!target&&b.age<1
      if(!box.visible)continue
      const u=b.age
      if(target)to.set(target.x,target.y+.18,target.z)
      else grips[i].getWorldPosition(to)
      grips[i].getWorldQuaternion(box.quaternion)
      box.position.lerpVectors(from,to,u)
      box.scale.setScalar(target?1-u**4:1)
      if(u===1)continue
      box.quaternion.slerp(b.rot,1-u)
      box.position.y+=4*u*(1-u)*(reduced?.08:target?.24:b.pass?.91:.42)
      if(!reduced)box.rotateZ((i?1:-1)*sin(u*PI)*.46)
    }
  }
  function reset(){for(const b of boxes){b.age=1;b.target=null}}
  return {event,update,reset,dispose(){geo.dispose();rope.material.dispose()}}
}
