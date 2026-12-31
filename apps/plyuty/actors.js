import * as T from './three.js'
import {tau,clamp,smooth,mix,V,dark,silver,brass,leather,cloth,trim,cuff,Skin,pleats,trousers,gait} from './rig.js'
const { sin, cos, abs, PI, max, min } = Math

import {cudgel,hatchet,pistol} from './weapons.js'
import {scattergun} from './scattergun.js'
export {createInfected} from './infected.js'

// The neutral pose points down -Z. Mirror the rig to keep the thumb inside.
function glove(left=false) {
  const m=new Skin(),palm=m.bone('Palm',null,0,0,0)
  const shell=0x77644e,pad=0x453a2e,edge=0x9a865e,seam=0xcbb086
  m.loft(shell,[
    [-.069,.004,.015,.021,.034,.58],[-.059,.025,.031,.023,.031],
    [-.045,.031,.039,.024,.019],[-.021,.031,.051,.026,.015],
    [.009,.029,.05,.027,.012],[.031,.025,.043,.031,.008],
    [.042,.021,.035,.029,.007],[.047,.004,.009,.029,.008]
  ],24,(p,a,j)=>{p.f*=.89+.14*cos(a*5+j); if(p.x<.02)p.col=pad})
  const bones=[]
  for(let i=0;i<4;i++){
    const y=.029-i*.0205, z=-.035+.0032*(i-1)**2, k=[1,1.06,.96,.81][i]
    const r=i===3?.0093:.0107
    m.bind(palm)
    m.oval(pad,.05,y,z+.014,.012,.011,.019,14,8)
    m.oval(0x655a46,.053,y,z+.013,.01,.009,.016,12,6)
    m.cord(trim,[.056,y-.01,z+.017],[.054,y-.012,.022],.00096)
    for(let j=0;j<6;j++)m.cord(edge,[.058,y-.008,z+.017+j*.006],[.058,y-.008,z+.020+j*.006],.00043,.00045,4)
    let parent=palm, base=z, joints=[]
    for(let j=0;j<3;j++){
      const length=[.035,.023,.018][j]*k,radius=r*(1-.073*j)
      const joint=m.bone('Finger'+i+'-'+j,parent,.035,y,base)
      m.bind(joint,parent,.42)
      m.oval(pad,.035,y,base,radius*1.1,radius,radius*1.1,10,6)
      m.bind(joint)
      m.cord(shell,[.035,y,base],[.035,y,base-length],radius,radius*.94,12)
      m.cord(pad,[.035-radius*.62,y,base-.002],[.035-radius*.6,y,base-length*.93],radius*.59,radius*.52,8)
      for(const shift of [.19,.29])m.cord(shift===.19?trim:edge,[.035,y,base-length*shift],[.035,y,base-length*shift-.00095],radius*1.03,radius*1.03,12)
      m.oval(j===2?pad:shell,.035,y,base-length,radius*.93,radius*.94,radius*.9,10,5)
      m.cord(seam,[.037,y+radius,base-.003],[.037,y+radius*.94,base-length+.003],.00043,.00046,5)
      joints.push(joint);parent=joint;base-=length
    }
    bones.push(joints)
  }
  m.bind(palm)
  m.oval(shell,.006,.003,.041,.035,.026,.024,16,9,.26)
  const thumb=m.bone('Thumb',palm,0,.017,.046)
  m.cord(shell,[.002,.01,.046],[-.026,.033,.02],.02,.0145,14)
  m.oval(pad,-.023,.032,.022,.016,.014,.017,14,8)
  m.cord(shell,[-.024,.033,.026],[-.031,.02,-.009],.014,.012,12)
  m.oval(pad,-.031,.02,-.008,.012,.013,.015,12,8)
  m.cord(edge,[-.036,.036,.02],[-.042,.023,-.007],.0007)
  m.bind(palm)
  m.cord(pad,[.022,-.021,.042],[.022,-.038,.074],.035,.039,24)
  m.cord(trim,[.022,-.024,.05],[.022,-.032,.065],.038,.040,24)
  m.cord(0x887556,[.05,-.009,.07],[.017,.002,.084],.008,.009,10)
  for(let i=0;i<6;i++)m.cord(seam,[.05-.005*i,-.004+.0017*i,.077+.002*i],[.047-.005*i,-.003+.0017*i,.078+.002*i],.00059,.00055,5)
  const mesh=m.finish('cloth')
  if(left)mesh.scale.x=-1
  function pose(flex,trigger=0,free=0){
    thumb.rotation.set(-.18*(1-flex),.61*(1-flex),-.49*free)
    for(let i=0;i<4;i++){
      const [a,b,c]=bones[i],f=clamp(flex+.052*i*(1-flex)),press=i===0?trigger:0
      a.rotation.set((1.25-i)*.089*(1-f),mix(.045,1.13,f)-press*.53,0)
      b.rotation.y=.94*f-.19*press
      c.rotation.y=1.07*f-.12*press
    }
  }
  pose(left?0:1)
  return {mesh,pose}
}

function sleeve() {
  const m=new Skin();
  const rows=[
    [-.017,.033,.031,0,0,.44],[.004,.038,.033],[.024,.04,.035],
    [.026,.043,.037,0,0,.62],[.048,.043,.038],[.052,.054,.056],
    [.068,.06,.062],[.081,.061,.064,0,0,.6],[.09,.065,.071],
    [.116,.067,.068],[.138,.062,.064,0,0,.64],[.167,.067,.069],
    [.221,.076,.073],[.249,.07,.074,0,0,.76],[.266,.072,.08],
    [.302,.083,.081],[.346,.086,.09],[.39,.087,.094]
  ];
  m.loft(cloth,rows,28,(p,a,j)=>{
    if(j<3) p.col=leather;
    if(j===3||j===4) p.col=trim;
    if(j===6) p.col=cuff;
    if(j>4){pleats(p,a,j,1,.65);p.f*=.93+.11*sin(a*5+.74*j)+.071*cos(a*7-j)}
    if(j>5&&abs(sin(a-.21))<.08) p.f*=.5;
  });
  for(let i=0;i<26;i++) {
    const a=tau*i/26;
    m.cord(cuff,[.043*sin(a),.04,.038*cos(a)],[.043*sin(a+.12),.04,.038*cos(a+.12)],.00056,.00056,4);
  }
  return m.finish('cloth');
}


// Rubber-sealed field watch. The LCD and a pencil ammunition tally share one
// texture updated only while inspecting the wrist, never once per frame.
function watch() {
  const root=new T.Group();
  const m=new Skin();
  const band=(color,w,h,z,bevel=.008) => {
    const a=[[-w+bevel,h],[w-bevel,h],[w,h-bevel],[w,-h+bevel],
      [w-bevel,-h],[-w+bevel,-h],[-w,-h+bevel],[-w,h-bevel]];
    m.patch(color,a.map(([x,y])=>[x,y,z]));
    for(let i=0;i<8;i++){
      const [x,y]=a[i], [x1,y1]=a[(i+1)%8];
      m.patch(color,[[x,y,z],[x1,y1,z],[x1,y1,z-.024],[x,y,z-.024]],.65);
    }
  };
  band(dark,.023,.052,-.008);
  band(0x292a26,.043,.034,.011);
  band(0x626463,.041,.032,.013);
  band(0x191c19,.039,.03,.015);
  for(const s of [-1,1]) for(const t of [-1,1]){
    m.oval(0x909086,.033*s,.024*t,.015,.002,.002,.001,10,5);
    m.cord(dark,[.033*s-.0012,.024*t-.0012,.016],[.033*s+.0012,.024*t+.0012,.016],.00041);
    m.cord(silver,[.043*s,.015*t,.003],[.045*s,.015*t,.003],.003,.003,10);
  }
  const canvas=document.createElement('canvas');
  canvas.width=320; canvas.height=192;
  const ctx=canvas.getContext('2d'), tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(.064,.0384),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  face.position.z=.0152;
  root.add(m.finish('steel'),face);
  let old='';
  function paint(minutes,rounds,reserve) {
    const t=Math.floor(minutes);
    const signature=[t,rounds,reserve].join('/');
    if(signature===old) return;
    old=signature;
    const digits=n=>String(n).padStart(2,'0');
    ctx.fillStyle='#c9d4ad'; ctx.fillRect(0,0,320,192);
    ctx.fillStyle='#172421'; ctx.textAlign='center';
    ctx.font='bold 94px monospace';
    ctx.fillText(digits(Math.floor(t/60)%24)+':'+digits(t%60),160,91);
    ctx.fillRect(14,107,292,4);
    ctx.font='bold 56px monospace';
    ctx.fillText(digits(rounds)+' / '+digits(reserve),178,170);
    ctx.fillRect(20,141,18,27); ctx.fillRect(18,171,22,5);
    ctx.beginPath(); ctx.arc(29,137,8,PI,2*PI); ctx.fill();
  }
  return {root,paint(...args){const last=old;paint(...args);if(last!==old)tex.needsUpdate=true;}};
}

function lowerBody() {
  const m=new Skin(), hips=m.bone('Pelvis',null,0,.89,0);
  const legs=[-1,1].map(s=>{
    const leg=trousers(m,hips,1,s,true),x=s*.102
    // A floating knee cup bisects the hinge, keeping the shell rigid
    // while the trouser folds and the two straps follow separate bones.
    leg.pad=m.bone('Kneepad'+s,leg.thigh,x,.485,.015)
    m.loft(trim,[
      [.386,.006,.01,x,.067],[.407,.057,.036,x,.062],
      [.454,.078,.052,x,.061],[.514,.08,.052,x,.061],
      [.563,.06,.037,x,.059],[.579,.008,.01,x,.057]
    ],18)
    m.loft(0x585646,[
      [.407,.01,.01,x,.087],[.427,.051,.026,x,.092],
      [.457,.062,.031,x,.094],[.51,.065,.032,x,.094],
      [.544,.05,.025,x,.088],[.55,.01,.008,x,.081]
    ],14)
    for(const y of [.457,.481,.505]){
      m.cord(trim,[x-.041,y,.115],[x+.041,y,.115],.006)
      m.cord(cuff,[x-.036,y+.004,.119],[x+.036,y+.004,.119],.002)
    }
    for(const dir of [-1,1]){
      m.oval(0x877957,x+dir*.063,.487,.093,.005,.005,.004,8,5)
      m.bind(dir<0?leg.knee:leg.thigh)
      const y=dir<0?.34:.608
      m.loft(trim,[[y,.091,.102,x,.006],[y+.026,.091,.102,x,.006]],16)
    }
    return leg
  });
  m.bind(hips);
  m.loft(cloth,[[.852,.196,.157],[.876,.213,.158],[.923,.193,.144],
    [1.047,.185,.146,0,-.01],[1.132,.169,.135,0,-.03],[1.184,.183,.14,.002,-.057,.77],[1.255,.188,.147,0,-.095],[1.26,0,0,0,-.095]],20,
    (p,a,j)=>pleats(p,a,j,0));
  m.loft(trim,[[.946,.201,.156],[.952,.204,.159],[1,.204,.157],[1.004,.191,.152]],20);
  m.patch(brass,[[-.031,.995,.162],[.031,.995,.162],[.031,.951,.162],[-.031,.951,.162]]);
  // Centre zip, fastening tabs and a pair of faded webbing straps.
  m.profile(trim,[[.138,1.01],[.157,1.01],[.11,1.18],[.094,1.18]],.016)
  for(let i=0;i<18;i++){
    const y=1.024+i*.0084,z=.155-.00234*i
    m.cord(0x816949,[-.006,y,z],[.006,y,z],.0018)
  }
  for(const s of [-1,1]){
    const x=s*.102
    m.profile(0x71674e,[[.097,1.022],[.142,1.022],[.091,1.196],[.079,1.216],[.063,1.197]],.029,x)
    for(const y of [1.077,1.09]){
      const z=.145-(y-1.022)*.293
      m.cord(trim,[x-.031,y,z],[x+.031,y,z],.0045)
    }
  }
  // Twin webbing pouches on the belt, with thick flaps and a pull tab.
  for(const s of [-1,1]){
    const x=s*.124
    m.loft(0x454331,[[.835,.047,.034,x,.139],[.845,.059,.043,x,.139],[.979,.056,.041,x,.139],[.99,.05,.04,x,.139]],14)
    m.loft(0x696247,[[.922,.059,.048,x,.14],[.929,.061,.049,x,.14],[.99,.059,.044,x,.14],[1.006,.05,.038,x,.135],[1.008,0,0,x,.135]],14)
    m.cord(trim,[x,.889,.183],[x,.995,.184],.012,.011)
    m.oval(brass,x,.931,.197,.0065,.0065,.003)
  }
  const mesh=m.finish('cloth');
  mesh.rotation.y=PI;
  return {mesh,legs,hips};
}

const right=V(1,0,0),up=V(0,1,0),wrist=V(),elbow=V()
// Dressing geometry shares the moving sleeve frame.
function supplies(left,coat) {
  const water=new Skin(),tin=new Skin(),gauze=new Skin()
  function tube(m,c,y,top,r,r2=r){m.cord(c,[0,y,0],[0,top,0],r,r2,20)}
  tube(water,0x395962,-.105,.066,.034)
  tube(water,0x7a9f9f,.066,.091,.034,.014)
  tube(water,0xbdd1c9,.091,.118,.013)
  tube(water,0x406a76,.105,.11,.015)
  tube(water,0x163440,.118,.1185,.012,.001)
  tube(water,0x6697a1,-.055,.019,.035)
  tube(water,0xceceb4,-.046,-.034,.0355)
  tube(water,0x293738,-.105,-.106,.034,0)
  for(let i=0;i<6;i++) {
    const y=i<3?-.098+.012*i:.027+.012*(i-3)
    tube(water,0x678583,y,y+.004,.035)
  }
  tube(tin,0x90502e,-.076,.037,.04)
  tube(tin,0xdfc58c,.011,.033,.041)
  tube(tin,0x9f957c,-.076,-.071,.042)
  tube(tin,0xafb5ac,.037,.043,.042)
  tube(tin,0x412619,.039,.0392,.04,.002)
  tube(tin,0xafb5ac,-.077,-.076,.001,.041)
  for(let i=0;i<9;i++)tube(tin,0x6b392a,-.067+.008*i,-.065+.008*i,.041)
  for(let i=0;i<8;i++){
    const y=.061+.008*i,r=.062+.0015*i
    tube(gauze,i%3?0xd7c8ab:0xbfb69d,y,y+.012,r,r+.0025)
    tube(gauze,0xeae1c9,y+.01,y+.012,r+.003)
    gauze.oval(0x863427,.035,y+.004,r*.84,.012+.004*sin(i),.006,.005,9,5)
  }
  const bottle=water.finish('steel'),can=tin.finish('steel'),wrap=gauze.finish('cloth')
  left.add(bottle,can);coat.add(wrap)
  return (kind,t,bandaged)=>{
    bottle.visible=kind==='drink'&&t>.02
    can.visible=kind==='eat'&&t>.02
    wrap.visible=bandaged&&(kind!=='heal'||t>.35)
    if(wrap.visible)wrap.scale.y=kind==='heal'?mix(.5,1,ramp(t,.35,.8)):1
  }
}

// Curves share one normalised clock with gameplay, so a slow render frame
// cannot skip a magazine exchange or double a strike.
const ramp=(t,a,b)=>smooth((t-a)/(b-a))
const windowed=(t,a,b,c,d)=>ramp(t,a,b)-ramp(t,c,d)
export function sightWeight(h,weapon) {
  if(weapon!=='gun'&&weapon!=='shotgun')return 0
  const gesture=h.contact?.kind==='switch'?0:windowed(h.interact||0,0,.36,.54,1)
  const push=windowed(h.shove||0,0,.235,.54,1)
  return (h.aim||0)*(1-windowed(h.reload||0,0,.21,.79,1))*(1-(h.inspect||0))*(1-gesture)*(1-push)*(1-clamp(h.grab||0))
}
const rot=new T.Euler(), localPt=V(), delta=V()
const q=new T.Quaternion(), basis=new T.Quaternion()
// Both arm and leg chains use the same two-link solver. The pole points
// out of the bend (kneecap or elbow). Never extend past a straight joint.
const axis=V(),pole=V(),boneDir=V()
function bendJoint(joint,root,end,a,b,x,y,z) {
  axis.subVectors(end,root)
  const d=T.MathUtils.clamp(axis.length(),abs(a-b)+.0001,a+b-.0001)
  axis.normalize()
  const along=(a*a+d*d-b*b)/(2*d)
  pole.set(x,y,z)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  joint.copy(root).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(max(0,a*a-along*along)))
}

function upperSleeve(side){
  const m=new Skin()
  m.loft(cloth,[
    [-.071,.015,.016],[-.054,.058,.067],[-.021,.085,.089],[.028,.09,.095],
    [.052,.082,.08,0,0,.67],[.064,.091,.088],[.101,.087,.087],[.156,.097,.1],
    [.207,.093,.096],[.219,.099,.1,0,0,.67],[.285,.097,.1],[.336,.08,.086],
    [.379,.05,.05],[.392,.001,.001]
  ],20,(p,a,j)=>pleats(p,a,j,side,.8))
  const mesh=m.finish('cloth')
  mesh.name=side>0?'Right upper sleeve':'Left upper sleeve'
  return mesh
}

const shoulder=V()
function fitSleeve(sleeve,upper,hand,side,lean,reach,watch=0) {
  wrist.set(.022*side,-.031,.059).applyQuaternion(hand.quaternion).add(hand.position)
  // Roll the shoulder after the grip when a long reach calls for it.
  shoulder.set(.207*side+lean,-.19+.043*reach,.09-.086*reach)
  const over=shoulder.distanceTo(wrist)-.69
  if(over>0)shoulder.addScaledVector(boneDir.subVectors(wrist,shoulder).normalize(),over)
  bendJoint(elbow,wrist,shoulder,.36,.341,side*(.56+watch),-1+.75*watch,.24-.81*watch)
  sleeve.position.copy(wrist)
  sleeve.scale.y=.36/.37
  sleeve.quaternion.setFromUnitVectors(up,boneDir.subVectors(elbow,wrist).normalize())
  upper.position.copy(elbow)
  upper.quaternion.setFromUnitVectors(up,boneDir.subVectors(shoulder,elbow).normalize())
}

// The pelvis faces +Z in model space, the view looks down -Z. Plant each
// sole in world space so pitching the camera never lifts the player's feet.
// Two overlapping swing phases share a clock. At walking pace one leg always
// bears the load. A sprint shortens contact, not the whole stride. This gives
// the unloaded boot time to tuck under the hip instead of skating backwards.
function footwork({mesh,hips,legs},camera){
  const feet=legs.map(({thigh,knee,ankle},i)=>({
    thigh,knee,ankle,side:i?1:-1,at:V(),stance:V(),target:V(),lift:0,
    upper:knee.position.clone().normalize(),lower:ankle.position.clone().normalize(),
    a:knee.position.length(),b:ankle.position.length()
  }))
  const origin=V(),hip=V(),cap=V(),normal=V(),inverse=new T.Quaternion()
  const frame=new T.Quaternion(),unturn=new T.Quaternion()
  let ready=false,phase=0,lean=0,drop=0,lastX=0,lastZ=0,lastYaw=0
  let dx=0,dz=0,angular=0,rest=1,strain=0
  const bounded=(n,r)=>T.MathUtils.clamp(n,-r,r)
  const turn=d=>Math.atan2(sin(d),cos(d))
  return (dt,ground,x,z,baseY,yaw,eye,grip,peek)=>{
    const c=cos(yaw),s=sin(yaw),crouch=clamp((1.59-eye)/.49)
    const depth=.219+.044*crouch
    origin.set(x+depth*s,baseY,z+depth*c)
    frame.setFromAxisAngle(up,PI+yaw)
    unturn.copy(frame).invert()
    inverse.copy(camera.quaternion).invert()
    mesh.quaternion.multiplyQuaternions(inverse,frame)
    mesh.position.copy(origin).sub(camera.position).applyQuaternion(inverse)
    mesh.scale.y=1
    // Use real displacement after the collision solver. Pushing against a
    // wall must not keep the legs running while the character is stationary.
    const reset=!ready||dt>.19||Math.hypot(x-lastX,z-lastZ)>.96
    if(reset){
      dx=dz=angular=phase=lean=drop=strain=0
      rest=1
    }else if(dt>0){
      const weight=1-Math.exp(-dt*35)
      dx=mix(dx,bounded((x-lastX)/dt,6),weight)
      dz=mix(dz,bounded((z-lastZ)/dt,6),weight)
      angular=mix(angular,bounded(turn(yaw-lastYaw)/dt,6),weight)
    }
    lastX=x;lastZ=z;lastYaw=yaw;ready=true
    const speed=Math.hypot(dx,dz),stride=clamp(speed/3)
    const sideSpeed=dx*c-dz*s
    const sideRate=abs(sideSpeed)
    const flying=smooth((speed-3.15)/1.9)
    const pace=max(speed,abs(angular)*.26)
    const walkTime=min(.269-.021*stride,.55/max(.01,pace),(.318+.06*flying)/max(.01,sideRate),
      .704/max(.01,abs(angular)))
    const duration=mix(walkTime,.225-.044*clamp(sideRate/4.6),flying)
    const contact=walkTime/duration
    const width=.122+.037*crouch+.042*grip+.45*sideRate*walkTime
    const activity=pace>.045||!reset&&abs((feet[1].stance.x-feet[0].stance.x)*c-(feet[1].stance.z-feet[0].stance.z)*s+width*2)>.045
    const airborne=feet[0].air||feet[1].air
    if(activity||rest<.392||airborne){
      if(rest>=.392&&!airborne)phase=sideSpeed>=0?1:0
      rest=activity?0:rest+dt
      phase=(phase+dt/duration)%2
    }
    const liftScale=.072+.032*stride+.075*flying
    let support=0
    for(const f of feet){
      const spread=f.side*width,lead=.077*(1-.82*stride)+f.side*(.048*(1-.81*stride)+.094*grip)
      f.stance.set(origin.x-spread*c-lead*s,0,origin.z+spread*s-lead*c)
      if(reset){
        f.at.copy(f.stance);f.previous=0
        f.heading=yaw+f.side*(.087+.088*crouch);f.air=false;f.lift=0
      }
      // A planted sole keeps its own heading through a turn. In swing,
      // interpolate relative to the hip with zero ground speed on landing.
      const u=(phase+(f.side>0?1:0))%2
      const wrapped=u<(f.previous??0)
      // Changes in cadence can expand the contact window behind a moving
      // boot. Finish its arc at the next crossing instead of snapping back.
      const air=!reset&&(f.air?!wrapped:u>=contact&&rest<.392)
      f.previous=u
      const footVX=dx+angular*(f.stance.z-z)
      const footVZ=dz-angular*(f.stance.x-x)
      const targetYaw=yaw+angular*walkTime*.5-bounded(sideSpeed*.076,.39)+f.side*(.087+.088*crouch)
      if(air&&!f.air){
        f.fromX=f.at.x-f.stance.x+footVX*dt;f.fromZ=f.at.z-f.stance.z+footVZ*dt
        f.fromYaw=f.heading
        f.vx=footVX;f.vz=footVZ
        f.swing=max(.07,2-u+dt/duration)
      }
      if(air||f.air){
        const q=air?clamp(1-(2-u)/f.swing):1
        const blend=smooth(q),span=duration*f.swing
        const up=span*q*(1-q)*(1-q),down=span*q*q*(1-q)
        const end=.5*walkTime*blend+down-(air?0:u*duration)
        const tx=f.stance.x+f.fromX*(1-blend)-f.vx*up+footVX*end
        const tz=f.stance.z+f.fromZ*(1-blend)-f.vz*up+footVZ*end
        const move=min(1,dt*11.4/max(.0001,Math.hypot(tx-f.at.x,tz-f.at.z)))
        f.at.x+=move*(tx-f.at.x);f.at.z+=move*(tz-f.at.z)
        f.heading=f.fromYaw+turn(targetYaw-f.fromYaw)*blend
        f.lift=sin(q*PI)
        f.pitch=f.lift*(.34-.49*q+.37*flying*(1-q))
      }else{
        f.lift=f.pitch=0
        support+=f.side*sin(PI*u/contact)
      }
      f.air=air
      const p=f.target.copy(f.at).sub(origin)
      p.y=0;p.applyQuaternion(unturn)
      // Restrict the swing envelope before solving the knee. Only a forced
      // turn, wall slide or abrupt reversal may exhaust a bearing leg's reach.
      const spreadX=p.x-f.side*.102
      const span=Math.hypot(spreadX,p.z),limit=.467-.098*f.lift
      if(span>limit){
        p.x=f.side*.102+spreadX*limit/span;p.z*=limit/span
      }
    }
    // Avoid crossed shins by steering the free leg. Projecting both boots
    // onto their side of the midline used to drag the supporting foot.
    const left=feet[1],right=feet[0]
    const crossed=.145-left.target.x+right.target.x
    if(crossed>0){
      const share=left.air===right.air?left.lift/(left.lift+right.lift||1):left.air?1:0
      left.target.x+=crossed*share
      right.target.x-=crossed*(1-share)
    }
    lean=mix(lean,support*.043-bounded(sideSpeed*.009,.035)-.071*peek,1-Math.exp(-dt*17))
    strain=mix(strain,clamp((speed-1.1)/2.5),1-Math.exp(-dt*8))
    let ceiling=.874-.348*crouch-.082*grip-.027*strain
    for(const f of feet){
      const p=f.target
      f.at.copy(p).applyQuaternion(frame).add(origin)
      f.at.y=0
      f.surface=ground(f.at.x,f.at.z)??baseY
      p.y=bounded(f.surface-baseY,.26)+.098+f.lift*liftScale
      const span=(p.x-lean-f.thigh.position.x)**2+p.z*p.z
      ceiling=min(ceiling,p.y+Math.sqrt(max(.18,(f.a+f.b-.008)**2-span)))
    }
    drop=min(ceiling,mix(drop||ceiling,ceiling,1-Math.exp(-dt*12)))
    hips.position.set(lean,drop,0)
    for(const f of feet){
      const {thigh,knee,ankle,target:p,side}=f
      hip.addVectors(hips.position,thigh.position)
      bendJoint(cap,hip,p,f.a,f.b,side*(.16+.28*crouch)-.053*sideSpeed,0,1)
      thigh.quaternion.setFromUnitVectors(f.upper,boneDir.subVectors(cap,hip).normalize())
      inverse.copy(thigh.quaternion).invert()
      knee.quaternion.setFromUnitVectors(f.lower,boneDir.subVectors(p,cap).normalize().applyQuaternion(inverse))
      const {x,z}=f.at,h=f.surface
      const dx=((ground(x-.11*c,z+.11*s)??h)-h)/.11
      const dz=((ground(x-.16*s,z-.16*c)??h)-h)/.16
      normal.set(bounded(-dx,.32),1,bounded(-dz,.38)).normalize()
      ankle.quaternion.setFromUnitVectors(up,normal)
      ankle.rotateY(turn(f.heading-yaw))
      if(f.air)ankle.rotateX(f.pitch)
      ankle.quaternion.premultiply(inverse).premultiply(inverse.copy(knee.quaternion).invert())
    }
    return lean
  }
}


export function createBody(camera) {
  const body=new T.Group(),hand=new T.Group(),left=new T.Group()
  const axe=hatchet(),club=cudgel(),gun=pistol(),shotgun=scattergun()
  const rightCoat=sleeve(),leftCoat=sleeve()
  const rightArm=upperSleeve(1),leftArm=upperSleeve(-1)
  const dial=watch(),lower=lowerBody(),offhand=glove(true),gripHand=glove()
  const provisions=supplies(left,rightCoat)
  const viewModel=new T.Group()
  hand.add(axe,club,gun.root,shotgun.root,gripHand.mesh)
  left.add(offhand.mesh)
  viewModel.scale.setScalar(.43)
  viewModel.add(hand,left,rightCoat,leftCoat,dial.root,rightArm,leftArm)
  const plantFeet=footwork(lower,camera)
  body.add(viewModel,lower.mesh)
  camera.add(body)

  let tuck=0,beforeYaw,beforePitch,swayX=0,swayY=0,cycle=0,walk=0,run=0
  let fore=1,lateral=0,drift=0
  let caught=0,effort=0,gripYaw=0,escape=0
  let shown,stowing=0,drawing=0,heldGuard=0,previousFlex=.34
  const lowerTime=.139,drawTime=.181
  let recoilPulse=0,bracePulse=0,travel=0
  const oldPosition=V(),oldAngle=new T.Quaternion()
  const offPosition=V(),offAngle=new T.Quaternion()
  // Move both arms together until the carried prop clears the bottom of
  // the frame. Keep a partially drawn pose when the player changes again.
  function sling(t) {
    // Keep moving across the hidden exchange, easing at shoulder height.
    const depth=t*t*(2-t)
    viewModel.position.set(.036*depth,-.298*depth,.042*depth)
    viewModel.rotation.set(-.43*depth,-.15*depth,-.15*depth,'YXZ')
  }
  function exchange(weapon,dt,urgent,empty){
    if(empty||shown===undefined){
      shown=empty?undefined:weapon
      stowing=drawing=travel=0
    }else if(shown!==weapon){
      if(!stowing)stowing=lowerTime*(1-travel)
      stowing-=dt
      if(stowing>0){
        travel=1-stowing/lowerTime
        sling(travel)
        return true
      }
      shown=weapon
      drawing=drawTime+stowing+dt
      heldGuard=recoilPulse=bracePulse=stowing=0
    }else if(stowing){
      drawing=drawTime*travel
      stowing=0
    }
    const accelerated=urgent?2.4:1
    drawing=max(0,drawing-dt*accelerated)
    travel=drawing/drawTime
    sling(travel)
    return false
  }
  function update({
    dt=.016,time=0,speed=0,attack=0,reload=0,aim=0,weapon='axe',
    interact=0,pitch=0,yaw=0,eye=1.63,recoil=0,inspect=0,minutes=0,
    guard=0,heavy=false,counter=false,shove=0,riposte=0,stock=false,wrap=false,
    ground,x:px=0,z:pz=0,baseY=0,grab:gripped=0,gripSide=0,lean:peek=0,struggle=0,wrenched=0,
    contact,obstruction=0,impact=0,bandaged=false,health=1,stamina=1,vx=0,vz=0,rounds=0,reserve=0,hidden=false,empty=false
  }) {
    body.visible=!hidden
    hand.visible=rightArm.visible=rightCoat.visible=!empty
    if(hidden)return
    const gunOut=weapon==='gun',short=weapon==='club',scatter=weapon==='shotgun'
    const ranged=gunOut||scatter
    const step=1-Math.exp(-dt*10)
    walk=mix(walk,clamp(speed/1.8),step)
    run=mix(run,clamp((speed-2.5)/2.65),step)
    cycle+=dt*speed*PI/1.38
    // Preserve the planted leg when reversing or strafing. Project the
    // swing into travel direction instead of reflecting the gait clock.
    const forward=-(vx*sin(yaw)+vz*cos(yaw)),side=vx*cos(yaw)-vz*sin(yaw)
    const magnitude=Math.hypot(forward,side)
    if(magnitude>.035){
      fore=mix(fore,forward/magnitude,step)
      lateral=mix(lateral,side/magnitude,step)
    }
    drift=mix(drift,T.MathUtils.clamp(side,-4,4),step)
    lower.mesh.visible=pitch<-.33
    caught=mix(caught,clamp(gripped),1-Math.exp(-dt*(gripped>caught?15:14)))
    gripYaw=mix(gripYaw,gripSide,step)
    effort=mix(effort,struggle,1-Math.exp(-dt*(struggle>effort?35:17)))
    escape=mix(escape,wrenched,1-Math.exp(-dt*19))
    const pinned=smooth(caught)
    let lean=0
    if(lower.mesh.visible&&ground){
      lean=plantFeet(dt,ground,px,pz,baseY,yaw,eye,pinned,peek)
    }else if(lower.mesh.visible){
      lower.hips.position.set(0,.89,0)
      lower.mesh.rotation.set(-pitch,PI+drift*.092,0,'XYZ')
      lower.mesh.position.set(0,-eye,.295).applyAxisAngle(right,-pitch)
      const bend=clamp((1.59-eye)/.52)
      lower.mesh.scale.y=1-.22*bend
      lower.legs.forEach((leg,i)=>{
        const phase=cycle+PI*i,stride=.93+.27*run
        const sweep=sin(phase)*stride*walk
        gait(leg,phase,walk,stride,bend*1.16)
        const correction=(1-fore)*.48*sweep
        leg.thigh.rotation.x+=correction
        leg.ankle.rotation.x-=correction*.86
        leg.thigh.rotation.z=-lateral*.09*sweep
        leg.ankle.rotation.z=-leg.thigh.rotation.z
      })
    }
    for(const leg of lower.legs)leg.pad.quaternion.identity().slerp(leg.knee.quaternion,.5)
    const same=shown===weapon&&!empty&&!travel
    if(exchange(weapon,dt,!!(shove||attack||reload||recoil),empty))return
    const carry=same&&dt<.125
    const following=carry&&left.visible
    if(carry){
      oldPosition.copy(hand.position)
      oldAngle.copy(hand.quaternion)
      offPosition.copy(left.position)
      offAngle.copy(left.quaternion)
    }
    const dy=yaw-(beforeYaw??yaw),dp=pitch-(beforePitch??pitch)
    swayX=mix(swayX,T.MathUtils.clamp(Math.atan2(sin(dy),cos(dy))/max(dt,.002),-4,4)*.007,step)
    swayY=mix(swayY,T.MathUtils.clamp(dp/max(dt,.002),-4,4)*.006,step)
    beforeYaw=yaw;beforePitch=pitch
    const kind=contact?.kind
    const heal=kind==='heal',pry=kind==='pry',grasp=kind==='door'||kind==='pickup'||pry
    const touch=kind==='switch'?0:windowed(interact,0,.36,.54,1)
    const rack=windowed(reload,0,.21,.79,1),out=windowed(reload,.17,.39,.55,.765)
    const hold=inspect*(1-rack)*(1-touch)
    const ready=sightWeight({aim,reload,inspect,interact,contact,shove,grab:caught},weapon)
    tuck=mix(tuck,obstruction*(1-ready)*(1-rack)*(1-touch)*(1-hold)*(1-windowed(attack,0,.16,.7,1)),step)
    const drink=kind==='drink'||kind==='eat'
    const dressing=heal?windowed(interact,.155,.39,.62,.845):0
    const stowed=heal?windowed(interact,0,.20,.80,1):0
    provisions(kind,interact,bandaged)
    const breath=sin(time*(2.15+run+1-stamina))*(.0026+.004*(1-stamina)+.003*(1-health))
    const bounce=sin(cycle)*walk
    const strafe=(swayX+.014*bounce-.004*drift)*(1-.95*ready)
    const bob=(breath-.012*abs(bounce)-swayY)*(1-.95*ready)
    const footprint=min(1,camera.aspect/.89), narrow=1-footprint
    const distance=.432+max(0,.87-camera.aspect)*.18
    // A parry moves the haft across the chest. The counter winds further
    // back but reaches full extension at the same contact time as a chop.
    if((!attack&&!shove)||ranged)heldGuard=guard
    const cock=ranged?0:windowed(attack,0,.235,.237,.46)*(1-.4*heldGuard)
    const cut=ranged?0:windowed(attack,counter?.143:.19,.46,.53,.99)
    const follow=ranged?0:windowed(attack,.49,.67,.68,1)*(1-impact)
    // Gameplay releases guard as soon as the counter is accepted. Carry the
    // last braced pose through the wind-up instead of snapping to idle.
    const release=ramp(attack||shove,0,counter?.304:.247)
    const brace=ranged?0:max(guard,heldGuard*(1-release))*(1-touch)*(1-hold)
    // Soften an impulse over its short loading stroke, keeping the
    // chamber, muzzle flash and strike contact on the simulation beat.
    bracePulse=mix(bracePulse,impact,1-Math.exp(-dt*(impact>bracePulse?33:23)))
    impact=bracePulse
    recoilPulse=mix(recoilPulse,recoil,1-Math.exp(-dt*(recoil>recoilPulse?47:27)))
    const deflect=brace*(impact*.71-.38*windowed(1.18-riposte,.045,.14,.16,.32))
    const muzzleKick=recoilPulse*(stock?.65:1)
    const push=windowed(shove,.027,.34,.395,1),palm=windowed(shove,0,.272,.53,1)
    const lowerBy=.53*hold+touch*(heal?.01:.155)+.59*stowed
    const x=gunOut?.148:.267
    hand.position.set(
      mix(x*footprint,0,ready)+strafe+footprint*(cock*(.002-.36*narrow)-cut*(short?.23:.159)-.092*follow-rack*.093),
      mix(gunOut?-.175:-.321-.083*narrow,-.083,ready)+bob-lowerBy-.049*run+.08*cock+.167*cut-.035*follow+.113*rack+.018*muzzleKick,
      -distance+.057*run+.04*cock-.18*cut+.028*rack+.062*muzzleKick+.06*impact
    )
    hand.rotation.set(
      (gunOut?.045*(1-ready):-.25)+.027*walk*cos(cycle)+.285*muzzleKick-.44*run+.23*rack+.39*cock-.94*cut-.24*follow+.19*impact,
      (gunOut?.148*(1-ready):.75)+strafe*1.7+.59*rack-(short?1.12:.64)*cut+.46*follow,
      (gunOut?-.065*(1-ready):-.13)+.048*bounce-.29*run+.79*rack-.32*cock+.39*cut-.21*impact,'YXZ'
    )
    if(scatter){
      // A short stock absorbed into the shoulder, followed by the heavier
      // barrel lift and a small downward correction as it settles.
      const kick=ramp(recoilPulse,.54,.89),settle=windowed(recoil,0,.145,.21,.49)
      const rise=attack?.32+.68*ramp(attack,0,.074):1
      const lift=(smooth(recoilPulse)*.73+kick*.27)*rise
      hand.position.set(
        .179*footprint*(1-ready)+strafe*.73-(.11-.09*narrow)*rack+.012*lift,
        mix(-.201,-.083,ready)+bob-lowerBy-.054*run+.046*rack+.038*lift-.008*settle,
        -distance+.02+.044*run+.028*rack+.097*lift+.025*kick
      )
      hand.rotation.set(
        .114*(1-ready)+.022*walk*cos(cycle)*(1-ready)+.324*lift-.052*settle-.47*run+.087*rack,
        .207*(1-ready)+strafe*1.28+(.52-.17*narrow)*rack+.067*lift*(rounds?-1:1),
        -.101*(1-ready)+.032*bounce-.31*run-.39*rack-.091*lift,'YXZ'
      )
    }else if(counter){
      // An immediate riposte cuts diagonally out of the parried position.
      // The edge returns along the left side instead of retracing the swing.
      hand.position.x+=footprint*(.039*cock-.076*cut-.082*follow)
      hand.position.y+=.076*cock+.046*cut-.083*follow
      hand.position.z+=.044*cock-.083*cut
      hand.rotation.x+=.15*cock-.12*cut-.155*follow
      hand.rotation.y+=.27*cock-.21*cut+.176*follow
      hand.rotation.z+=.72*cock+.275*cut-.23*follow
    }else if(heavy&&!ranged){
      hand.position.x+=footprint*(.086*cock-.053*cut-.053*follow)
      hand.position.y+=.108*cock+.047*cut-.057*follow
      hand.position.z+=.088*cock-.065*cut
      hand.rotation.x+=.36*cock-.14*cut-.3*follow
      hand.rotation.y+=.51*cock-.19*cut
      hand.rotation.z+=-.44*cock+.39*cut+.34*follow
    }
    if(attack&&!ranged){
      // A hard stop bends the wrist before the shoulder begins recovery.
      const recover=windowed(attack,.46,.545,.56,.78)*impact
      hand.rotation.z-=.26*recover
      hand.position.y+=.039*recover
      // Aim the cutting edge, not the wrist. The action clock leads the
      // filtered grip by one frame. An impact arrests the follow-through.
      const wide=short||heavy||counter
      const arc=windowed(attack,counter?.165:.221,.30,.612,.735)
      const phase=attack-.444
      const stop=1-impact*ramp(attack,.46,.56)
      localPt.set(0,short?.477:.285,short?0:-.12).applyQuaternion(hand.quaternion).add(hand.position)
      const heading=Math.atan2(localPt.x,-localPt.z)
      const target=-phase*(wide?2.71:1.62)*(1-.72*phase)*stop
      basis.setFromAxisAngle(up,(heading-target)*arc)
      hand.position.applyQuaternion(basis)
      hand.quaternion.premultiply(basis)
      if(!short)hand.position.y+=.097*windowed(attack,.348,.446,.49,.63)
    }
    if(brace){
      hand.position.lerp(localPt.set(.151-.044*narrow+strafe,-.189+bob+.038*deflect,-distance+.064-.14*narrow+.066*deflect),brace)
      hand.quaternion.slerp(q.setFromEuler(rot.set(.067+.23*deflect-.79*narrow,.16,.97+.13*deflect-.65*narrow,'YXZ')),brace)
    }
    if(push){
      hand.position.x+=.128*push*footprint
      hand.position.y-=.119*push
      hand.position.z+=.067*push
      hand.rotation.y-=.35*push
      hand.rotation.z-=.57*push
    }
    hand.position.z+=.068*tuck
    hand.rotation.x+=tuck*(ranged?.59:.15)
    hand.rotation.y+=tuck*(ranged?.42:.27)
    if(dressing){
      hand.position.lerp(localPt.set(-.106*footprint,-.093,-.358),dressing)
      hand.quaternion.slerp(q.setFromEuler(rot.set(.16,1.26,-.33)),dressing)
    }
    // The strong hand keeps the weapon close while the free arm checks
    // the attacker. A resisted grip pushes both shoulders out of phase.
    const strain=sin(time*23+sin(time*11))*(.003+.006*effort)*pinned
    if(pinned){
      localPt.set((.196+.039*gripYaw-.046*effort)*footprint,
        -.183+.051*effort-.061*escape+strain,-.394+.038*effort-.064*escape-.13*narrow)
      hand.position.lerp(localPt,pinned)
      q.setFromEuler(rot.set((ranged?.63:-.055)+.27*effort,
        .28-.29*gripYaw-.18*effort,-.31-.16*escape+.21*effort+strain*2+.61*narrow,'YXZ'))
      hand.quaternion.slerp(q,pinned)
    }
    // Give sharp contact reversals a little give at the wrist. The
    // secondary hand still follows the filtered right grip rigidly.
    if(carry){
      const k=Math.exp(-dt*(attack||recoil||reload?58:33))
      hand.position.lerp(oldPosition,k)
      hand.quaternion.slerp(oldAngle,k)
    }
    axe.visible=weapon==='axe'&&stowed<.96
    club.visible=short&&stowed<.96
    gun.root.visible=gunOut&&stowed<.96
    shotgun.root.visible=scatter&&stowed<.96
    axe.binding.visible=club.binding.visible=!!wrap
    gripHand.pose(1,ranged?1-.39*windowed(attack,0,.06,.21,.76):0)
    if(gunOut){
      // Pull clear of the well, lower the old magazine, bring the replacement
      // up from the pouch and drive it home with the heel of the left palm.
      const clear=windowed(reload,.26,.46,.5,.66)
      gun.slide.position.z=.043*max(recoil*recoil,!rounds?1-ramp(reload,.82,.862):0)
      gun.mag.position.set(-.34*clear,-.142*out-.41*clear,.028*out+.071*clear)
      gun.mag.rotation.set(.23*clear,0,-.38*clear)
      gun.update({dt,time,reload,recoil,rounds,reserve,stock})
    }else if(scatter)shotgun.update({dt,reload,recoil,rounds,reserve})
    fitSleeve(rightCoat,rightArm,hand,1,lean,max(cut,ready))
    const support=empty?0:ranged?1:brace
    // Keep a released support hand visible until it drops below frame,
    // even when an interaction is cancelled mid-reach.
    const retreat=following&&offPosition.y>-.47
    left.visible=leftArm.visible=leftCoat.visible=retreat||max(hold,touch,support,rack,palm,pinned)>.005
    dial.root.visible=hold>.005
    if(left.visible){
      const grab=windowed(reload,.045,.15,.77,.935)
      // Start in the frame of the pistol, including its roll and recoil.
      localPt.set(-.033,-.019-.067*grab,-.021+.043*grab)
      if(gunOut)localPt.addScaledVector(gun.mag.position,grab)
      else if(scatter)shotgun.support(localPt,reload,rounds)
      else localPt.set(0,short?.203:.159,0)
      localPt.applyQuaternion(hand.quaternion).add(hand.position)
      const attached=support*(1-touch)*(1-hold)
      left.position.set(-.164*footprint,-.49,-.34).lerp(localPt,attached)
      left.rotation.set(-.12,-.12,-.14)
      q.setFromEuler(left.rotation)
      left.rotation.set(-.19-.11*grab,-.23+.07*grab,.32-.25*grab)
      const exchange=windowed(reload,.22,.34,.65,.814)
      if(scatter){
        left.rotation.set(-.08,-.12,1.21,'YXZ')
        left.quaternion.premultiply(shotgun.hinge.quaternion)
      }else if(!ranged)left.rotation.set(.06,.17,.12)
      left.quaternion.premultiply(hand.quaternion).slerp(q,1-attached)
      let flex=mix(.34,.91,support)-.17*grab
      if(scatter){
        // Fold the wrist beneath the rims so that the two chambers remain
        // in view even at the top of the reloading stroke.
        flex=.84-.35*exchange
        left.position.x-=.093*exchange
        left.position.y-=.054*exchange
        left.position.z-=.028*exchange
        left.quaternion.slerp(q.setFromEuler(rot.set(.51,-.97,-.21,'YXZ')),exchange)
      }
      if(palm){
        // Lead with the heel of the palm. Fingers open before contact and
        // curl around the fore-end again only at the end of the withdrawal.
        localPt.set(-.17*footprint+.128*push,-.22+.207*push,-.31-.435*push)
        left.position.lerp(localPt,palm)
        q.setFromEuler(rot.set(.12+.29*push,-.44-1.07*push,-.12-.19*push,'YXZ'))
        left.quaternion.slerp(q,palm)
        flex=mix(flex,.078+.12*(1-push),palm)
      }
      if(touch){
        // Project the target into the local sight plane and limit extension.
        const reach=heal?.35:.563
        let x=-.034,y=-.046
        if(Number.isFinite(contact?.x)){
          delta.set(contact.x,contact.y,contact.z).sub(camera.position)
            .applyQuaternion(basis.copy(camera.quaternion).invert())
          const scale=reach/max(.35,-delta.z)
          x=T.MathUtils.clamp(delta.x*scale,-.24*footprint,.225*footprint)
          y=T.MathUtils.clamp(delta.y*scale,-.205,.147)
        }
        const close=windowed(interact,.27,.47,.74,.97)
        if(heal){
          x=.066*footprint+.048*sin(interact*tau*1.6)
          y=-.092+.061*cos(interact*tau*1.6)
        }
        if(drink){x=.021;y=-.10}
        localPt.set(x-.029-.033*close,y-.018-.026*close,-reach+.069*close)
        if(kind==='door'||pry){
          localPt.x+=.048+.027*close
          localPt.y+=contact.locked?-.019:.049
        }
        if(drink)localPt.set(-.032,-.076,-.218-.10*(1-close))
        left.position.lerp(localPt,touch)
        q.setFromEuler(rot.set(.09+.13*close,-.24-.23*close,
          heal?-1.19:kind==='door'||pry?.71*close-.16:-.23-.37*close,'YXZ'))
        if(drink)q.setFromEuler(rot.set(.18+(kind==='eat'?.66:1.14)*close,-.21,-.15))
        left.quaternion.slerp(q,touch)
        flex=mix(flex,drink?.84:heal?.5:.035+close*(grasp?.91:.48),touch)
      }
      if(hold>0){
        localPt.set(.096*footprint,-.028,-.272-narrow*.033)
        left.position.lerp(localPt,hold)
        q.setFromEuler(rot.set(.10,-1.35,-.28))
        left.quaternion.slerp(q,hold)
        flex=mix(flex,.59,hold)
      }
      if(pinned){
        const extend=.34*escape+.66*effort
        localPt.set((-.139+.113*gripYaw+.072*extend)*footprint,
          -.087+.078*extend+strain*1.5,-.421-.302*extend+strain)
        left.position.lerp(localPt,pinned)
        q.setFromEuler(rot.set(.06+.17*extend,1.33+.13*extend-.17*gripYaw,
          -1.92-.16*effort+.11*escape+strain*3,'ZYX'))
        left.quaternion.slerp(q,pinned)
        flex=mix(flex,.19-.133*extend+.036*sin(time*12),pinned)
      }
      if(following){
        // When the left hand rejoins a stock after reaching for something,
        // let it finish the return path before constraining it to the grip.
        const gap=left.position.distanceTo(offPosition)
        const couple=attached*(1-palm)*(1-pinned)*(1-smooth((gap-.055)/.085))
        const spring=Math.exp(-dt*(push||reload?48:29))*(1-.94*couple)
        left.position.lerp(offPosition,spring)
        left.quaternion.slerp(offAngle,spring)
        flex=mix(flex,previousFlex,Math.exp(-dt*36))
      }
      previousFlex=flex
      offhand.pose(flex,0,1-flex)
      fitSleeve(leftCoat,leftArm,left,-1,lean,max(push,effort,touch,ready),hold)
      if(dial.root.visible){
        dial.root.position.copy(left.position)
        dial.root.position.x-=.094*footprint
        dial.root.position.y-=.014
        dial.root.position.z+=.083
        dial.root.rotation.set(-.23,.04,.22)
        dial.paint(minutes,rounds,reserve)
      }
    }
  }
  update({empty:true})
  return {update}
}
