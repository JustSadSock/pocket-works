import * as T from './three.js'
import {V,smooth,mix,dark,silver,brass,Skin} from './rig.js'
import {finish,flashMesh,plumeMap} from './weapons.js'
const {sin,cos,max,PI}=Math
const bore=.061,half=.016,breech=-.108,muzzle=-.584,blue=0x45494d,wear=0xa49376,walnut=0x9f5732
const ease=(t,a,b)=>smooth((t-a)/(b-a))

// Both walnut pieces have continuous grain running parallel to the bores.
function furniture(rows){
  const wood=new Skin()
  wood.loft(walnut,rows,32,(p,a,j)=>{
    const z=-p.y
    p.y=p.z;p.z=z
    p.f*=.95+.16*sin(a*7+j*.55)+.14*cos(a*19-j*.42)
  })
  for(let i=0,j=0;i<wood.p.length;i+=3,j+=2){
    wood.uv[j]=(wood.p[i]+wood.p[i+1]*.8)*4
    wood.uv[j+1]=wood.p[i+2]*4
  }
  return finish(wood,'ash')
}

function frame(){
  const m=new Skin()
  m.profile(blue,[[.016,.046,.016],[-.007,.061,.019],[-.083,.076],[-.105,.074],
    [-.107,.024],[-.08,.015],[-.023,.022,.018]],.032)
  m.profile(0x494439,[[-.095,.042],[-.095,.017],[-.182,.017],[-.195,.025],[-.195,.04]],.0275)
  m.profile(0x393e42,[[-.03,.061],[-.035,.066],[-.101,.077],[-.107,.077],[-.106,.058]],.014)
  // Break the rear plate into two shoulders. Flush screw heads, paired
  // ribs and a burnished rim remain legible below the sights.
  for(const side of [-1,1]){
    const x=.017*side
    m.cord(wear,[x,.044,.016],[x,.061,-.006],.0012,.00075,6)
    m.cord(silver,[x,.061,-.006],[.028*side,.075,-.083],.00089,.00057,6)
    m.oval(0x211f1c,.0105*side,.053,.0067,.0051,.0039,.003,12,6)
    m.oval(0xa4977c,.0105*side,.054,.007,.0038,.0033,.0029,10,5)
    m.cord(dark,[.013*side,.054,.0091],[.008*side,.054,.0097],.00056)
    for(let j=0;j<6;j++){
      const z=-.015-j*.0076,y=.064+j*.00145
      m.cord(0x736f66,[.009*side,y,z],[.015*side,y+.001,z-.005],.00064,.00094,5)
    }
  }
  m.cord(0x4b4842,[-.014,.046,.016],[.014,.046,.016],.00166)
  m.cord(0x88795f,[-.014,.047,.015],[.014,.047,.015],.00047)
  // Two triggers, guard bow and tang.
  for(const z of [-.041,-.067]){
    m.profile(wear,[[z,.027],[z-.006,.012],[z-.002,.002],[z-.007,.005],[z-.011,.015],[z-.008,.026]],.004)
  }
  m.profile(blue,[[-.017,.01],[-.03,-.011],[-.079,-.01],[-.091,.013],[-.08,.001],[-.033,-.004]],.008)
  m.cord(dark,[0,.036,-.19],[0,.034,-.084],.008)
  for(const s of [-1,1]){
    const x=.032*s
    m.oval(0x8e826c,x,.04,-.086,.002,.019,.017)
    m.oval(0xa38e67,.027*s,.029,-.142,.003,.011,.052,20,6)
    for(const [z,y] of [[-.084,.041],[-.184,.03],[-.114,.031]]){
      m.cord(blue,[s*.026,y,z],[x,y,z],.0075,.0075,16)
      m.cord(silver,[x,y,z],[s*.034,y,z],.0075,0,16)
      m.cord(dark,[s*.034,y-.004,z-.003],[s*.034,y+.004,z+.003],.0008)
    }
    // Inlaid reeds and a pair of orange flecks flanking the sight groove.
    for(let j=0;j<6;j++){
      const y=.027+j*.001,z=-.174+j*.007
      m.cord(brass,[s*.0301,y,z],[s*.0301,y+.004,z+.009],.00078,.0001,4)
    }
    m.profile(0x303033,[[-.081,.074],[-.085,.084],[-.09,.084],[-.095,.074]],.0038,s*.009)
    m.oval(0xfcc376,.008*s,.081,-.083,.0015,.0015,.0007,10,4)
    m.cord(wear,[s*.011,.065,-.034],[s*.011,.076,-.102],.0008)
    m.cord(dark,[s*.027,.06,-.087],[s*.027,.052,-.045],.002)
  }
  return finish(m,'iron')
}

function barrels(){
  const m=new Skin()
  for(const s of [-1,1]){
    const x=half*s
    const ring=(col,z,w,z2,w2=w)=>m.cord(col,[x,bore,z],[x,bore,z2],w,w2,28)
    ring(wear,breech,.0129,breech-.001,.016)
    ring(0x141518,breech,.0129,breech-.08,.0105)
    ring(0x131319,breech-.08,.0105,breech-.081,0)
    ring(blue,breech-.001,.016,-.241,.0158)
    ring(0x373b40,-.24,.0158,muzzle,.0124)
    ring(wear,muzzle,.0124,muzzle-.0006,.0105)
    ring(dark,muzzle-.0006,.0105,muzzle-.0004,0)
    for(const [z,w] of [[-.115,.017],[-.122,.0167],[-.229,.0165],[-.556,.013],[-.578,.013]]){
      ring(z===-.115?brass:blue,z,w,z-.003)
      ring(silver,z,w,z+.0008,w-.0007)
    }
    m.cord(0x7e7970,[x+s*.011,.072,breech-.003],[x+s*.009,.070,muzzle],.00059,.0003,5)
    m.cord(0x898881,[s*.005,.079,breech],[s*.004,.079,muzzle],.00065,.00043,5)
  }
  // Ventilated rib. Keep the bead at exactly the line of the rear notch.
  m.profile(blue,[[breech,.079],[breech,.075],[muzzle,.075],[muzzle,.079]],.0052)
  for(let i=0;i<20;i++){
    const z=breech-.023*i
    m.profile(blue,[[z,.077],[z,.065],[z-.008,.065],[z-.006,.077]],.004)
    m.cord(dark,[-.004,.079,z],[.004,.079,z],.0006)
  }
  m.oval(0x663f24,0,.080,-.562,.004,.0025,.008)
  const sight=m.c.length
  m.oval(0xffab26,0,.083,-.562,.0034,.0034,.0056)
  m.oval(0xffed90,0,.0836,-.556,.0016,.0016,.0007)
  // Light-catching bead, too small to rely on the sky reflection alone.
  for(let i=sight;i<m.c.length;i++)m.c[i]*=3.2
  for(const s of [-1,1]){
    m.cord(wear,[s*.019,.048,-.209],[s*.023,.05,-.388],.0013)
    for(let i=0;i<17;i++){
      const z=-.251-i*.0071
      for(const a of [-1,1])m.cord(0x512a14,[s*.028,.038,z],[s*.027,.024,z+.012*a],.00081,.00057,4)
    }
  }
  return finish(m,'blued')
}

// A brass rim, primer, rolled edge and hollow mouth on an ejected hull.
function shell(spent){
  const m=new Skin()
  const ring=(color,z,r,end,r2=r)=>m.cord(color,[0,0,z],[0,0,end],r,r2,20)
  ring(0xe8b54c,.001,0,0,.0126)
  ring(0x9e6330,.0011,.0049,.0012,0)
  ring(spent?dark:silver,.0013,.0032,.0014,0)
  ring(0xe3c278,0,.0126,-.002)
  ring(0xb97827,-.002,.0117,-.017)
  ring(0xffc059,-.0155,.0119,-.017)
  ring(spent?0x923727:0xd63e25,-.017,.0115,-.067)
  ring(0x54130d,-.067,.0115,-.0672,spent?.009:0)
  if(spent)ring(dark,-.0672,.009,-.03,.008)
  for(let i=0;i<12;i++){
    const a=i*PI/6,x=sin(a)*.0114,y=cos(a)*.0114
    m.cord(0xef7452,[x,y,-.019],[x,y,-.063],.0003,.00024,4)
  }
  const mesh=finish(m,'iron')
  mesh.visible=false
  return mesh
}

function hammer(s){
  const m=new Skin()
  m.profile(blue,[[-.01,-.004],[-.012,.01],[-.008,.025],[.007,.026],[.018,.035],
    [.025,.032],[.003,.012],[.003,-.005]],.0055)
  m.oval(0x80705c,.003*s,.002,-.001,.005,.007,.007)
  m.cord(wear,[.005*s,.011,.004],[.005*s,.032,.024],.00086,.0015)
  for(let i=0;i<6;i++)m.cord(i===0?brass:wear,[-.006,.035-.0018*i,.021-.0026*i],
    [.006,.035-.0018*i,.021-.0026*i],.00085)
  const mesh=finish(m,'blued')
  mesh.position.set(.033*s,.053,-.074)
  return mesh
}

function lever(){
  const m=new Skin()
  m.oval(0x635648,0,0,0,.011,.004,.009)
  m.oval(brass,0,.003,0,.006,.002,.005)
  m.profile(blue,[[0,0,.004],[0,.005,.004],[.049,.001],[.054,-.002],[.051,-.008],[.025,-.008,.004]],.009)
  for(let i=0;i<8;i++){
    const z=.028+i*.0033
    m.cord(i%2?wear:0x565854,[-.006,.003-i*.0003,z],[.006,.003-i*.0003,z],.00088)
  }
  m.cord(brass,[-.007,0,.051],[.007,0,.051],.0012)
  const mesh=finish(m,'iron')
  mesh.position.set(0,.072,-.068)
  return mesh
}

// Three reserve shells can be read directly from the leather stock sleeve.
// The ammunition is a single mesh. Hide the unused end via its draw range.
function sleeve(root){
  const belt=new Skin(),ammo=new Skin(),indices=[0]
  for(let j=0;j<3;j++){
    const z=.098+j*.036,x=-.037-j*.001,y=.009-j*.012
    const band=(h,rx,rz,k)=>[y+h,rx,rz,x,z,k]
    belt.loft(0x543521,[band(-.059,.011,.014,.53),band(-.058,.015,.016),
      band(-.027,.015,.016),band(-.026,.013,.015)],16)
    for(const h of [-.056,-.029])
      belt.loft(0xb78d58,[band(h,.0154,.0165),band(h+.001,.0154,.0165)],16)
    belt.cord(0x52341f,[x,y-.042,z],[0,y-.042,z],.017,.019,12)
    ammo.loft(0xbc3925,[band(-.074,0,0),band(-.073,.012,.012),band(-.017,.012,.012)],16)
    ammo.loft(0xd4a456,[band(-.02,.012,.012),band(-.019,.013,.013),
      band(-.004,.013,.013),band(-.003,.014,.014),band(0,.014,.014),band(0,0,0)],16)
    for(let i=0;i<12;i++){
      const a=i*PI/6
      ammo.cord(i%3?0x8a592c:0xf6d588,[x+.009*sin(a),y+.0001,z+.009*cos(a)],
        [x+.011*sin(a),y+.0001,z+.011*cos(a)],.00054,.00061,4)
    }
    ammo.loft(0x935927,[band(-.006,.0131,.0131),band(-.005,.0131,.0131)],16)
    ammo.oval(0x755432,x,y+.0004,z,.005,.0006,.005,10,4)
    ammo.oval(silver,x,y+.0009,z,.0036,.0008,.0036,10,4)
    indices.push(ammo.indices.length)
  }
  const loaded=finish(ammo,'iron')
  root.add(belt.finish('cloth'),loaded)
  return count=>{
    loaded.visible=count>0
    if(count>0)loaded.geometry.setDrawRange(0,indices[Math.min(3,Math.floor(count))])
  }
}

export function scattergun(){
  const root=new T.Group(),hinge=new T.Group(),bundle=new T.Group()
  root.name='Side by side';hinge.name='Break action'
  hinge.position.set(0,.03,-.186)
  bundle.position.copy(hinge.position).negate()
  root.add(hinge);hinge.add(bundle)
  root.add(frame(),furniture([
    [-.225,0,0,0,-.092],[-.224,.027,.057,0,-.092,.4],[-.214,.026,.057,0,-.091],
    [-.141,.026,.049,0,-.064],[-.087,.021,.034,0,-.035],[-.053,.017,.025,0,-.019],
    [-.023,.018,.027,0,-.002],[.006,.018,.035,0,.012],[.029,.02,.026,0,.025],[.043,0,0,0,.035]
  ]))
  bundle.add(barrels(),furniture([
    [.199,0,0,0,.031],[.205,.024,.019,0,.035,.37],[.215,.026,.021,0,.034],
    [.26,.028,.022,0,.033],[.349,.029,.022,0,.032],[.386,.025,.018,0,.034],
    [.397,.022,.014,0,.037],[.414,0,0,0,.041]
  ]))
  const latch=lever(),reserveSleeve=sleeve(root)
  root.add(latch)
  const chambers=[-1,1].map(s=>{
    const cock=hammer(s),live=shell(false),spent=shell(true)
    root.add(cock)
    bundle.add(live,spent)
    return {s,cock,live,spent,origin:V(),velocity:V()}
  })
  const flash=flashMesh(),smoke=new T.Sprite(new T.SpriteMaterial({
    map:plumeMap(),color:0xdbd2bb,transparent:true,depthWrite:false
  }))
  smoke.visible=false
  root.add(flash,smoke)
  const emission=V(),drift=V(),attitude=new T.Quaternion()
  let prev=0,age=1,shot=0,lastReload=0,scale=.43,spentMask=0,previousRounds=0

  function pulse(dt,recoil,rounds){
    if(recoil>prev+.04){
      age=0
      shot=(shot+1)%64
      flash.position.set(rounds?half:-half,bore,muzzle)
      flash.rotation.z=shot*2.4
      root.localToWorld(emission.copy(flash.position))
      root.getWorldQuaternion(attitude)
      scale=root.getWorldScale(drift).x
      drift.set(-.095,.23,-.38).applyQuaternion(attitude).multiplyScalar(scale)
    }else age+=dt
    prev=recoil
    flash.visible=age<.057
    if(flash.visible){
      flash.scale.setScalar((1.54+.13*cos(shot*1.7))*(1-.5*smooth(age/.058)))
      flash.material.opacity=1-smooth(age/.058)
    }
    smoke.visible=age<.67
    if(smoke.visible){
      smoke.position.copy(emission).addScaledVector(drift,age)
      smoke.position.y+=age*age*scale*.27
      root.worldToLocal(smoke.position)
      smoke.scale.setScalar(.125+age*.68)
      smoke.material.rotation=shot*.8-age*1.4
      smoke.material.opacity=.37*smooth(age/.084)*(1-smooth(age/.67))
    }
  }

  // Keep the forehand and cartridges in the same local frame as the hinged
  // barrels. A partial reload never removes a live round.
  function support(out,reload,rounds){
    const reach=ease(reload,.22,.33)-ease(reload,.68,.813)
    const lift=ease(reload,.347,.538)
    const insert=ease(reload,.535,.67)
    out.set(0,.028,-.316)
    out.x=mix(out.x,mix(-.31,rounds===1?half-.008:-.007,lift),reach)
    out.y=mix(out.y,mix(-.18,bore-.008,lift),reach)
    out.z=mix(out.z,mix(breech-.18,breech+.126-.086*insert,lift),reach)
    out.sub(hinge.position).applyQuaternion(hinge.quaternion).add(hinge.position)
    return out
  }

  function update({dt=.016,recoil=0,reload=0,rounds=0,reserve=0}){
    // Remember only fired chambers. A freshly assembled empty gun or one
    // loaded with a single shell has no second hull to eject.
    if(recoil>prev+.04)spentMask|=1<<rounds
    for(let i=rounds;i<previousRounds;i++)spentMask|=1<<i
    if(reload>=.49)spentMask=0
    spentMask&=~((1<<rounds)-1)
    previousRounds=rounds
    pulse(dt,recoil,rounds)
    const open=ease(reload,.09,.24)-ease(reload,.78,.90)
    hinge.rotation.x=-.963*open
    latch.rotation.y=.53*(ease(reload,.035,.113)-ease(reload,.869,.926))
    reserveSleeve(reload<.347?reserve:reserve-(2-rounds))
    const lift=ease(reload,.347,.538),insert=ease(reload,.535,.67)
    for(let i=0;i<2;i++){
      const {s,cock,live,spent,origin,velocity}=chambers[i]
      const loaded=i<rounds,adding=!loaded&&i<rounds+reserve
      const fired=recoil>0&&i===rounds
      const cocked=loaded?1:fired?ease(recoil,.85,1):adding?ease(reload,.15,.28):0
      cock.rotation.x=.43*cocked
      live.visible=open>0&&(loaded||(adding&&reload>.347))
      if(live.visible){
        live.position.set(half*s,bore,breech)
        if(adding){
          live.position.x-=.303*(1-lift)
          live.position.y-=.233*(1-lift)
          live.position.z+=.086*(1-insert)-.31*(1-lift)
        }
      }
      spent.visible=!!(spentMask&(1<<i))&&reload>.115&&reload<.49
      if(!spent.visible)continue
      spent.position.set(half*s,bore,breech)
      spent.rotation.set(0,0,0)
      if(reload<.245)continue
      // Release in world space, independent of the player's camera rotation.
      if(lastReload<.245||lastReload>reload){
        bundle.localToWorld(origin.copy(spent.position))
        bundle.getWorldQuaternion(attitude)
        scale=bundle.getWorldScale(velocity).x
        velocity.set(.39*s,.10,.93+s*.09).applyQuaternion(attitude).multiplyScalar(scale)
      }
      const t=(reload-.245)*2.15
      spent.position.copy(origin).addScaledVector(velocity,t)
      spent.position.y-=4.905*scale*t*t
      bundle.worldToLocal(spent.position)
      const spin=max(0,t-.047)
      spent.rotation.set(spin*17,spin*s*21,spin*12)
    }
    lastReload=reload
  }
  return {root,hinge,chambers,flash,support,update}
}
