import {collect} from './props.js'
import * as T from './three.js'
import {Kit,V,rng} from './materials.js'
import {dist} from './physics.js'
import {height} from './terrain.js'

function prop(type,m){
 const root=new T.Group(),k=new Kit(root,m)
 const box=k.box.bind(k),rod=k.rod.bind(k)
 const upright=(x,y,z,r,h,c,r2=r,mat='plain')=>rod(V(x,y,z),V(x,y+h,z),r,mat,c,r2,12)
 const steel=0x766e60,rust=0x924628,sand=0xc7a66c,dark=0x211e18
 if(type==='key'){
  // A scarlet fabric tag remains legible against both fresh and old timber.
  box(-.07,.017,0,.165,.024,.077,'plain',0xc8391f)
  for(const s of [-1,1])box(-.078,.03,s*.028,.13,.003,.003,'lit',0xdec9a2)
  upright(-.118,.03,0,.011,.004,0xd7c49b)
  for(let j=0;j<14;j++){
   const pt=i=>V(.044+.043*Math.cos(i*Math.PI/7),.03,.04*Math.sin(i*Math.PI/7))
   rod(pt(j),pt(j+1),.005,'brass',0xe1d6af)
  }
  box(.149,.03,0,.133,.012,.014,'brass',0xe2b768)
  for(let j=0;j<3;j++)box(.17+j*.017,.028,.012,.009,.011,j===1?.022:.036,'brass',sand)
  box(.015,.032,0,.02,.002,.037,'lit',0xf3dd83)
 }else if(type==='components'){
  // Enamel field case. A brass latch and two red cartridges distinguish it
  // from ration crates when the lid is only partly visible over the grass.
  box(0,.102,0,.54,.198,.303,'metal',0x465c52)
  box(0,.205,0,.563,.033,.32,'metal',0x90a083)
  box(0,.238,0,.539,.046,.299,'metal',0x627b6e)
  for(const side of [-1,1]){
   box(.193*side,.133,0,.031,.266,.323,'plain',0x2d332c)
   box(.079*side,.29,0,.013,.063,.025,'brass',steel)
   for(const z of [-.163,.163]){
    box(.19*side,.193,z,.055,.082,.014,'brass',sand)
    box(.19*side,.176,z,.034,.027,.018,'plain',dark)
   }
   box(0,.143,.153*side,.185,.026,.005,'plain',0xedd293)
   box(-.058,.101,.153*side,.07,.013,.005,'plain',0xedd293)
   box(.04,.101,.153*side,.092,.013,.005,'plain',0xedd293)
  }
  box(0,.324,0,.18,.025,.034,'plain',0x593421)
  for(const x of [.075,.112]){
   rod(V(x,.278,.025),V(x,.278,.096),.015,'plain',0xb32818)
   rod(V(x,.278,.096),V(x,.278,.109),.016,'brass',0xeab465)
  }
 }else if(type==='timber'){
  for(let i=0;i<4;i++)box(0,.031+.058*i,0,1.17+.043*i,.055,.195,'wood',i%2?sand:0xf1d198,1.61+i*.034)
  for(const z of [-.36,.31])box(0,.117,z,.282,.236,.031,'metal',0x60503a)
 }else if(type==='scrap'){
  upright(0,0,0,.108,.16,0xa09c8f,.122,'metal')
  upright(0,.159,0,.127,.012,steel)
  upright(0,.171,0,.119,.005,dark)
  upright(0,.055,0,.118,.068,rust)
  for(let i=0;i<9;i++){
   const x=.071*Math.cos(i*1.8),z=.077*Math.sin(i*1.8)
   rod(V(0,.07,0),V(x,.235+.048*Math.cos(i),z),.008,'brass',0xc4b79a)
  }
 }else if(type==='axe'){
  box(0,.032,0,.061,.056,.63,'wood',sand,.21)
  for(let i=0;i<10;i++){
   const z=-.248+i*.021
   box(.213*z,.033,z,.069,.064,.021,'plain',i===1||i===8?0xf7d699:i>1&&i<8?0xf86216:dark,.21)
  }
  box(.025,.032,.119,.066,.061,.061,'plain',0xed6d25,.21)
  box(.069,.047,.243,.215,.072,.11,'brass',steel,0)
  box(.195,.047,.245,.063,.04,.147,'plain',rust)
  box(.229,.055,.245,.027,.019,.148,'plain',0xe5e5df)
 }else if(type==='bag'){
  for(let i=0;i<4;i++)box(0,.072*i+.051,0,.395-.012*i,.107,.276-.023*i,'plain',i===3?0x81764b:0x605a3d)
  for(const s of [-1,1]){
   box(s*.11,.168,0,.035,.307,.286,'plain',0x353528)
   for(const side of [-1,1])box(s*.11,.147,side*.145,.049,.051,.018,'brass',steel)
   box(s*.192,.11,0,.073,.158,.2,'plain',0x686143)
   box(s*.066,.336,0,.02,.053,.044,'plain',dark)
  }
  box(0,.362,0,.157,.018,.042,'plain',dark)
  for(const side of [-1,1])box(0,.22,side*.141,.115,.062,.008,'plain',0xceb276)
 }else{
  for(let i=0;i<3;i++)for(const s of [-1,1]){
   box(0,.044+i*.08,s*.187,.57,.065,.025,'wood',sand)
   box(s*.271,.044+i*.08,0,.025,.065,.35,'wood',sand)
   box(s*.23,.122,s*.15,.04,.24,.04,'oak',0xe5dfc8)
  }
  if(type==='crate'){
   box(0,.227,0,.512,.064,.349,'metal',0x9b8056)
   for(const x of [-.19,.19])box(x,.239,0,.035,.065,.378,'plain',steel)
   box(0,.273,0,.197,.008,.054,'plain',0xe6d1a7)
  }else for(let j=0;j<3;j++)for(const s of [-1,1]){
   const x=(j-1)*.148,z=s*.078
   if(type==='water'){
    upright(x,.01,z,.066,.266,0x6b9192)
    upright(x,.18,z,.069,.081,0xe3d3b1)
    upright(x,.276,z,.066,.085,0x6799a4,.022)
    upright(x,.361,z,.026,.033,0x224b9a)
   }else{
    upright(x,.01,z,.064,.28,j%2?0xbe5429:0xa58147)
    upright(x,.29,z,.068,.013,0xaca499,.068,'brass')
   }
  }
 }
 return k.finish()
}

function structure(m,floor,loose=false){
 const root=new T.Group(),frame=new Kit(root,m),rand=rng(456)
 const n=floor?11:13,step=2.2/n
 for(let j=0;j<n;j++){
  const k=loose?new Kit(new T.Group(),m):frame
  const x=-1.1+(j+.5)*step,shade=[0xdab187,0xd0a881,0xefcea4,0x947857][j%4]
  if(floor)k.box(x,.116,0,step-.005,.048,2.2,'wood',shade)
  else {
   const h=2.12-rand()*.044
   k.box(x,h/2,0,step-.008,h,.071,'wood',shade,0,0,(rand()-.5)*.004)
  }
  for(const s of [-1,1]){
   if(floor)k.box(x,.141,s*.913,.013,.004,.013,'plain',0x382d23)
   else k.box(x,1.06+s*.767,.037,.013,.013,.005,'plain',0x25231d)
  }
  if(loose)root.add(k.finish())
 }
 const k=frame
 for(const i of [-1,0,1]){
  if(floor)k.box(0,.022,i*.917,2.2,.14,.09,'oak',0xa48259)
  else k.box(0,1.06+i*.767,-.062,2.196,.125,.054,'oak',0xb08051)
 }
 if(!floor)for(const s of [-1,1])k.box(0,1.06+s*.39,-.104,2.27,.092,.044,'wood',0xad8d65,0,0,.338*s)
 return k.finish()
}

export function fieldGear(scene,m,game){
 if(game.s.walk)return ()=>{}
 const prefabs={},loot=game.loot.map(a=>{
  const mesh=(prefabs[a.type]??=prop(a.type,m)).clone()
  mesh.position.set(a.x,Math.max(a.y,height(a.x,a.z)+.027),a.z)
  mesh.rotation.y=Math.sin(a.z*.61)*.26
  scene.add(mesh)
  const lift=collect(a.id,mesh,({axe:.33,key:.025,timber:.53,bag:.315,scrap:.19})[a.type]??.31)
  return {lift,range:a.type==='key'?14:36}
 })
 // Use the same geometry for the placement guide and the actual shelter.
 // Only the currently assembled section needs separately movable planks.
 const structures={},built=new Map(),ghosts={},loose={}
 const model=kind=>structures[kind]??=structure(m,kind==='floor')
 const guide=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.24})
 const edge=new T.LineBasicMaterial({transparent:true,depthWrite:false,opacity:.6})
 function outline(kind){
  const ghost=new T.Group()
  for(const q of model(kind).children){
   const panel=new T.Mesh(q.geometry,guide)
   if(q.material===m.wood||q.material===m.oak)panel.add(new T.LineSegments(new T.EdgesGeometry(q.geometry),edge))
   ghost.add(panel)
  }
  scene.add(ghost);return ghost
 }
 const mark=new T.Mesh(new T.DodecahedronGeometry(.084,0),new T.MeshBasicMaterial({color:0x422e1e}))
 return (state,hand=game.hand)=>{
  const {p}=state
  for(const {lift,range} of loot)lift(state,hand,range)
  const preview=game.preview()
  for(const ghost of Object.values(ghosts))ghost.visible=false
  for(const group of Object.values(loose))group.visible=false
  if(preview){
   const {x,y,z,kind,yaw,valid}=preview
   const ghost=ghosts[kind]??=outline(kind)
   ghost.visible=true;ghost.position.set(x,y,z);ghost.rotation.y=yaw
   guide.color.set(valid?0xc4d1a3:0xab3926)
   edge.color.set(valid?0xe7dbb4:0xf16c4a)
  }
  for(const b of game.built){
   if(!built.has(b)){
    if(b.broken)continue
    const part=model(b.kind).clone()
    part.position.set(b.x,b.y,b.z);part.rotation.y=b.yaw
    scene.add(part);built.set(b,{part,hits:[]})
   }
   const {part,hits}=built.get(b)
   part.visible=!b.broken&&dist(p,b)<84
   if(!part.visible)continue
   if(hand?.contact?.kind==='brace'&&hand.contact.id===b.id&&hand.interact>0&&hand.interact<.83){
    const floor=b.kind==='floor',count=floor?11:13
    const assembly=loose[b.kind]??=structure(m,floor,true)
    if(!assembly.parent)scene.add(assembly)
    assembly.visible=true;part.visible=false
    assembly.position.copy(part.position);assembly.rotation.y=b.yaw
    for(let j=0;j<count;j++){
     const plank=assembly.children[j]
     const t=Math.min(1,Math.max(0,(hand.interact-.54*j/count)*3.7))
     const travel=1-t*t*(3-2*t)
     plank.position.y=travel*(floor?.39:.16)
     plank.position.z=travel*(floor?.12:.32)
     plank.rotation.x=travel*(floor?.12:-.095)
     plank.visible=t>0
    }
    continue
   }
   part.rotation.z=.035*(b.shake||0)+.022*(1-b.hp/b.max)
   const impact=b.hits||[]
   for(let i=0;i<Math.max(hits.length,impact.length);i++){
    if(!hits[i]){hits[i]=mark.clone();part.add(hits[i])}
    const chip=hits[i],at=impact[i]
    chip.visible=!!at
    if(!at)continue
    const wall=b.kind==='wall'
    chip.position.set(at.u,wall?at.y-b.y:b.h,wall?Math.sign(at.v)*.039:at.v)
    chip.scale.set(.71,wall?1.6:.12,wall?.15:1.3)
   }
  }
 }
}
