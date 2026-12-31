import * as T from './three.js'
import {V,PI,Kit,sign,halo} from './materials.js'
import {roadX} from './terrain.js'
import {roadY} from './street.js'
import {damp,clamp} from './physics.js'

// Local aircraft frame. +Z runs towards the cockpit, zero is the ramp hinge.
const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const mix=(a,b,t)=>a+(b-a)*t
const black=0x222829, grey=0x869294, webbing=0x3f4a3b, gold=0xd9a042
function child(host,x=0,y=0,z=0){
 const root=new T.Group()
 root.position.set(x,y,z);host.add(root);return root
}
function cargo(scene,m,low) {
 const hull=child(scene), k=new Kit(hull,m), ramp=child(hull), r=new Kit(ramp,m)
 const profile=[[1.61,0],[1.91,.59],[1.99,1.88],[1.8,2.48],[1.31,2.98],[.77,3.15],[0,3.18]]
 const lamps=[],jacks=[],props=[]
 k.box(0,-.074,5.4,3.38,.145,10.8,'metal',0x8e948f)
 k.box(0,1.48,10.82,3.4,3.2,.15,'metal',0x829193)
 k.box(0,1.06,10.68,1,2.2,.12,'brass',0x39423e)
 k.box(0,1.57,10.59,.66,.36,.15,'lit',0x685131)
 k.box(0,2.98,.02,2.43,.37,.18,'plain',black)
 k.box(0,2.91,.21,1.36,.13,.12,'lit',0xe2bd87)
 k.box(0,2.53,.018,.49,.133,.12,'brass',black)
 k.box(0,2.64,.006,.28,.16,.088,'brass',0x505450)
 // A quilted fuselage with closely spaced load frames, yellow hand rails,
 // net-backed fold-down seats and bundles of exposed communication cable.
 for(const s of [-1,1]){
  for(let i=1;i<profile.length;i++){
   const [a,b]=profile[i-1],[c,d]=profile[i],len=Math.hypot(c-a,d-b)
   for(let j=-1;j<=11;j++){
    const panel=j<0, shade=panel?0x757f7d:j%3===0?0xb6bcbb:0x566664
    k.box(s*(a+c)*.5,(b+d)*.5,panel?5.4:j*.95+.1,len+.045,panel?.081:.19,panel?10.8:.086,
      panel?'stone':'brass',shade,0,0,Math.atan2(d-b,s*(c-a)))
   }
  }
  for(const [x,y,d,tone] of [[1.44,2.59,.037,gold],[1.72,2.32,.028,black],[1.74,2.22,.022,black],[.53,3,.035,grey]]){
   k.rod(V(s*x,y,.1),V(s*x,y,10.68),d,'brass',tone)
  }
  for(let j=0;j<10;j++){
   const z=j*.95+.56
   k.box(s*1.74,1.25,z,.135,1.53,.82,'metal',0x697978)
   k.box(s*1.56,.5,z,.45,.114,.87,'stone',0xb54528)
   k.rod(V(s*1.32,.49,z-.44),V(s*1.32,.49,z+.44),.022,'brass',grey)
   k.rod(V(s*1.43,.47,z-.33),V(s*1.6,.03,z-.33),.024,'brass',grey)
   for(let i=0;i<4;i++){
    k.box(s*1.611,1.16,z+(i-1.5)*.22,.038,1.23,.066,'plain',0x853b2c)
    k.box(s*1.596,.72+i*.308,z,.03,.071,.88,'plain',0xa54d32)
   }
   k.box(s*1.575,1.37,z,.034,1.34,.065,'plain',webbing,0,s*.18)
   k.box(s*1.558,1.27,z,.044,.062,.089,'brass',grey)
   if(j%2===0){
    k.rod(V(s*1.805,2.016,z),V(s*1.74,2.016,z),.188,'brass',black,.188,16)
    k.rod(V(s*1.74,2.016,z),V(s*1.726,2.016,z),.142,'lit',0xcdcbc1,.142,16)
    k.box(s*.82,2.97,z,.14,.041,.61,'lit',0xffdec1)
   }
  }
  k.box(s*1.214,.002,5.31,.052,.012,10.6,'plain',gold)
  k.box(s*.66,.009,5.31,.115,.015,10.6,'plain',black)
  for(let j=0;j<(low?20:36);j++){
   const z=j*.218+.08
   k.rod(V(s*.611,.029,z),V(s*.709,.029,z),.027,'brass',grey)
   k.box(s*1.33,1.41+j*.032,.164,.014,.014,.046,'brass',black)
  }
  k.box(s*1.42,1.42,.096,.34,2.84,.24,'metal',0xa3a4a0)
  k.box(s*1.69,1.35,.035,.25,2.02,.19,'metal',0x8f9994)
  k.box(s*1.82,1.33,.032,.17,1.38,.18,'brass',0x585c5a)
  k.box(s*1.414,2.51,.01,.64,.5,.22,'brass',0x49545b)
  k.rod(V(s*1.24,.64,.239),V(s*1.24,1.72,.239),.034,'brass',gold)
  k.box(s*1.36,2.38,.224,.265,.64,.16,'plain',black)
  for(let i=0;i<2;i++){
   const y=2.51-i*.26
   const housing=new T.Mesh(new T.SphereGeometry(.09,12,8),new T.MeshBasicMaterial())
   housing.position.set(s*1.36,y,.326);hull.add(housing)
   const shine=halo(hull,s*1.36,y,.38,1.44,i?0x36ed99:0xff2312)
   lamps.push({housing,shine,go:!!i})
  }
  // A second pair sits in the centre of the lintel, visible from the side
  // seats and when the instrument panel is viewed through a portrait frame.
  const x=s*.108
  const housing=new T.Mesh(new T.SphereGeometry(.052,10,8),new T.MeshBasicMaterial())
  housing.position.set(x,2.53,.079);hull.add(housing)
  const shine=halo(hull,x,2.53,.14,.83,s===1?0x36ed99:0xff2312)
  lamps.push({housing,shine,go:s===1})
  k.box(s*.54,2.76,.107,.151,.19,.115,'brass',grey)
  const jack=child(hull,s*1.51,2.33,.052),cyl=new Kit(jack,m)
  cyl.rod(V(),V(0,-.58,0),.052,'brass',grey)
  cyl.rod(V(0,-.558,0),V(0,-.586,0),.055,'brass',black)
  cyl.rod(V(0,-.58,0),V(0,-1,0),.031,'brass',0xbabeb3)
  cyl.finish();jacks.push(jack)
  // Keep the transport readable when the player looks over a shoulder.
  // Its wings, nacelles and tail move away on the same trajectory as the deck.
  k.box(6.35*s,2.71,6.2,10.2,.42,2.92,'metal',0x86897f,s*.064,0,s*.041)
  k.box(s*11.38,2.92,5.89,.16,.39,2.56,'metal',black)
  k.box(s*11.48,2.94,5.19,.064,.083,.15,'lit',s<0?0x82ffbf:0xff4f28)
  k.rod(V(s*4.82,2.32,4.12),V(s*4.82,2.32,8.19),.32,'metal',0xafafa8,.72,14)
  k.rod(V(s*4.82,2.32,8.19),V(s*4.82,2.32,8.57),.69,'brass',black,.14,12)
  const rotor=child(hull,s*4.82,2.32,8.61),prop=new Kit(rotor,m)
  for(const a of [0,PI/2])prop.box(0,0,0,.134,3.72,.048,'plain',black,0,0,a)
  prop.finish();props.push(rotor)
  k.box(1.28*s,3.41,-1.94,.148,.91,4.51,'metal',grey,0,.25)
  k.box(2.1*s,4.46,-4.3,4.34,.26,1.31,'metal',grey)
  k.box(1.29*s,5.1,-4.78,.142,2.35,1.41,'metal',grey,0,-.3)
 }
 k.rod(V(0,1.41,10.77),V(0,1.56,12.95),1.726,'metal',grey,.61,16)
 k.box(0,3.49,-1.95,2.6,.23,4.43,'metal',grey,0,.248)
 r.box(0,-.094,-1.409,3,.177,2.83,'metal',0xb4bcbd)
 for(let j=0;j<10;j++)r.box(0,.005,-j*.259-.17,2.81,.019,.035,'brass',0x797c79)
 for(const s of [-1,1]){
  r.box(s*1.35,.011,-1.406,.088,.027,2.78,'plain',gold)
  r.box(s*1.20,.014,-1.406,.131,.025,2.78,'plain',black)
  for(let j=0;j<15;j++)r.box(s*1.2,.031,-j*.179-.155,.136,.008,.079,'plain',gold,s*.4)
  r.box(s*.66,.018,-1.396,.118,.026,2.78,'brass',grey)
  r.box(s*.161,.027,-1.32,.11,.013,.512,'plain',0xdac590,s*.71)
 }
 r.box(0,.028,-.948,.109,.013,1.14,'plain',0xdac590)
 r.box(0,.008,-2.706,2.93,.029,.092,'plain',gold)
 sign(hull,'07',-1.43,1.97,.236,.28,.26,0,'#253337','#ffda87')
 sign(hull,'ВИХІД',0,2.77,.132,.79,.19,0,'#283737','#f9e3c2')
 sign(hull,'ДЕСАНТ',1.43,1.91,.241,.29,.103,0,'#3e3e38','#decdae')
 k.finish();r.finish()
 hull.traverse(n=>{n.layers.enable(1);n.castShadow=false})
 return {hull,ramp,lamps,jacks,props}
}


// An inflated, ribbed ram-air wing with an elliptical nose. Each cell is
// curved in both axes. Lower skin, upper skin and suspension points share
// the same surface function so the lines terminate at the seams.
function chute(rig,m) {
 const wing=child(rig,0,0,0), k=new Kit(wing,m), pos=[],cols=[]
 const cloth=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.92})
 function fabric(u,v,top) {
  const p=(u-4.5)/4.5, arch=6.08-1.1*p*p
  const q=.67+.33*Math.cos((v-.4)*PI)
  return V(p*3.6,arch+q*(top?.45+.095*Math.abs(Math.sin(u*PI)):-.09*Math.abs(Math.sin(u*PI)))-v*.23,(v-.5)*(3.5-p*p*.6)+p*p*.22)
 }
 function face(a,b,c,d,tint) {
  const col=new T.Color(tint)
  for(const v of [a,b,c,c,d,a]){pos.push(v.x,v.y,v.z);cols.push(col.r,col.g,col.b)}
 }
 for(let i=0;i<9;i++){
  const tint=i===1||i===7?0x945531:i%2?0x625e46:0x737761
  for(let j=0;j<4;j++)for(let v=0;v<7;v++){
   const u=i+j/4,t=v/7,w=t+1/7
   for(const top of [true,false])face(fabric(u,t,top),fabric(u+.25,t,top),fabric(u+.25,w,top),fabric(u,w,top),tint)
   if(v===6)face(fabric(u,w,true),fabric(u+.25,w,true),fabric(u+.25,w,false),fabric(u,w,false),0x4d503b)
   if(j===0||i===8&&j===3){
    const l=j===0?i:9
    face(fabric(l,t,true),fabric(l,t,false),fabric(l,w,false),fabric(l,w,true),0x454537)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals()
 wing.add(new T.Mesh(geo,cloth))
 for(const s of [-1,1])for(const v of [.12,.82]){
  const tie=V(.41*s,.66,v*.23-.28)
  for(let i=0;i<=4;i++)k.rod(tie,fabric(s<0?i:9-i,v,false),.005,'plain',0xcbbfa8,.005,4)
  k.rod(tie,V(.26*s,-.33,-.09),.021,'plain',webbing)
 }
 k.finish()
 return wing
}


// Continuous cross-sections for folded cloth, gloves and kneepads. The long
// profile axis follows the limb while the orthogonal coordinates billow.
function suit(root) {
 const positions=[],colors=[],indices=[],uv=[]
 function ring(color,rows,n=16,fold=0) {
  const start=positions.length/3,c=new T.Color(color)
  for(let row=0;row<rows.length;row++){
   const [x,y,z,w,d,tone=1]=rows[row]
   for(let i=0;i<n;i++){
    const a=2*PI*i/n,k=1+fold*(Math.sin(a*4+row*.64)+Math.cos(6*a-row))
    const u=x+Math.sin(a)*w*k,v=y+.18*d*fold*Math.cos(a*4+row),p=z+Math.cos(a)*d*k
    positions.push(u,v,p);uv.push((u+v*.3)*4.1,(p+v)*4.1)
    const shade=tone*(1-.035*(1+Math.sin(i*3+row*4)))
    colors.push(c.r*shade,c.g*shade,c.b*shade)
    const p1=start+row*n+i,p2=start+row*n+(i+1)%n
    if(row)indices.push(p1-n,p2-n,p2,p1-n,p2,p1)
   }
  }
 }
 function pad(color,x,y,z,w,h,d) {
  const rows=[]
  for(let i=-4;i<=4;i++){
   const a=i*PI/8
   rows.push([x,y+Math.sin(a)*h,z,w*Math.cos(a),d*Math.cos(a),.91+.02*i])
  }
  ring(color,rows,14)
 }
 function bake() {
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geom.setIndex(indices);geom.computeVertexNormals()
  const mesh=new T.Mesh(geom,fabric)
  root.add(mesh)
 }
 return {ring,pad,bake}
}
let fabric
function flightCloth() {
 if(fabric)return
 const b=new Uint8Array(128*128*4)
 for(let i=0;i<b.length;i+=4){
  const x=i/4%128,y=Math.floor(i/512)
  const n=201+Math.sin(x*y*15.542)*21+Math.sin((x-y)*1.571)*28
  b.set([n,n,n,255],i)
 }
 const t=new T.DataTexture(b,128,128)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
 fabric=new T.MeshStandardMaterial({vertexColors:true,map:t,bumpMap:t,bumpScale:.00063,side:T.DoubleSide,roughness:.81})
}
function gauge(arm) {
 const holder=child(arm,.048,-.119,.091)
 holder.rotation.set(-.53,.445,.18,'YXZ')
 const c=document.createElement('canvas');c.width=c.height=256
 const g=c.getContext('2d')
 g.translate(128,128)
 for(const [radius,color] of [[128,'#35362f'],[118,'#797a69'],[113,'#171915'],[103,'#ddd3ad']]){
  g.fillStyle=color;g.beginPath();g.arc(0,0,radius,0,2*PI);g.fill()
 }
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#2b302a';g.font='bold 26px Arial'
 g.fillText('м',0,-27)
 for(let i=0;i<=24;i++){
  const a=-2.54+i*5.08/24
  g.save();g.rotate(a);g.fillStyle=i<3?'#8a2b1c':'#282f25';g.fillRect(-2,-102,4,i%4?10:17);g.restore()
  if(i%4===0)g.fillText(i*5,64*Math.sin(a),-64*Math.cos(a))
 }
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace
 const dial=new T.Mesh(new T.CircleGeometry(.044,40),new T.MeshBasicMaterial({map:texture}))
 const caseBack=new T.Mesh(new T.CylinderGeometry(.046,.044,.026,36),new T.MeshStandardMaterial({color:0x5d5a49,metalness:.4,roughness:.65}))
 caseBack.rotation.x=PI/2;caseBack.position.z=-.014;holder.add(caseBack)
 const needle=child(holder,0,0,.0008)
 const pointer=new T.Mesh(new T.BoxGeometry(.0023,.037,.00045),new T.MeshBasicMaterial({color:0x8f2b16}))
 pointer.position.y=.011;needle.add(pointer)
 holder.add(dial)
 return needle
}
function gear(scene,m) {
 flightCloth()
 const rig=child(scene),wing=chute(rig,m),pack=child(rig,0,0,.046),vest=suit(pack),straps=new Kit(pack,m)
 vest.ring(0x66664e,[[0,-.86,.03,.19,.151],[0,-.72,.025,.238,.16],[0,-.55,.046,.23,.169],[0,-.395,.05,.221,.13],[0,-.256,.07,.214,.11],[0,-.145,.10,.196,.062]],18,.028)
 vest.ring(0x434734,[[0,-.661,.022,.228,.158],[0,-.63,.024,.25,.162],[0,-.54,.025,.253,.172],[0,-.53,.033,.235,.157]],20,.015)
 straps.box(0,-.565,-.149,.117,.088,.021,'brass',0x7b7962)
 straps.box(0,-.566,-.17,.082,.047,.021,'plain',black)
 for(const s of [-1,1]){
  straps.box(.092*s,-.427,-.076,.045,.309,.018,'plain',webbing,0,.33,s*.102)
  const x=.153*s
  vest.ring(0x6f6748,[[x,-.532,-.119,.036,.026],[x,-.516,-.119,.058,.052],[x,-.421,-.119,.056,.05],[x,-.406,-.119,.047,.046]],14,.04)
  vest.ring(0x4d4c35,[[x,-.443,-.126,.061,.051],[x,-.412,-.123,.061,.054],[x,-.394,-.124,.051,.046],[x,-.386,-.12,.036,.032],[x,-.387,-.12,.001,.001]],14,.02)
  straps.box(x,-.422,-.177,.027,.06,.009,'plain',0x655e48)
  straps.rod(V(x,-.436,-.177),V(x,-.436,-.185),.009,'brass',0x4a4e46)
 }
 vest.bake();straps.finish()
 const hands=[],boots=[],shoulders=[],toggles=[]
 let needle
 for(const s of [-1,1]){
  const arm=child(rig),leg=child(rig),a=new Kit(arm,m),b=new Kit(leg,m)
  const sleeve=suit(arm),lower=suit(leg)
  sleeve.ring(0x777761,[[.014*s,-.317,.26,.002,.002],[.014*s,-.301,.23,.071,.076],[.014*s,-.272,.198,.082,.091],[.017*s,-.258,.162,.077,.079,.71],[.017*s,-.249,.118,.09,.083],[.015*s,-.237,.089,.086,.075],[.015*s,-.217,.078,.068,.071,.63],[.011*s,-.191,.065,.086,.072],[.011*s,-.178,.06,.077,.065],[.003*s,-.147,.051,.064,.059],[.005*s,-.137,.041,.071,.056],[0,-.121,.037,.063,.056],[0,-.114,.037,.047,.044]],19,.062)
  sleeve.ring(0x534d3f,[[0,-.127,.034,.04,.041],[0,-.093,.033,.047,.047],[.011*s,-.062,.026,.041,.052],[.015*s,-.038,.013,.042,.054],[.021*s,.018,-.003,.034,.05],[.024*s,.039,-.004,.029,.042],[.021*s,.045,-.004,.018,.03],[.02*s,.047,-.005,0,0]],18,.028)
  sleeve.ring(0x33362c,[[0,-.128,.034,.064,.053],[0,-.081,.026,.057,.054],[0,-.071,.023,.043,.048]],18,.016)
  for(let j=0;j<4;j++){
   const y=.03-j*.021,shade=[0x685d4b,0x615845,0x685e4b,0x5d5141][j]
   sleeve.pad(shade,.009*s,y,-.041,.033,.012,.016)
   sleeve.pad(0x373831,.028*s,y,-.038,.015,.011,.018)
   sleeve.pad(shade,-.018*s,y,-.035,.017,.012,.014)
   sleeve.pad(shade,-.022*s,y,-.011,.013,.011,.029)
   sleeve.pad(0x423d33,-.022*s,y,.007,.012,.011,.018)
   a.rod(V(-.032*s,y,-.019),V(-.032*s,y,.004),.001,'plain',0x8a7959,.001,5)
  }
  sleeve.pad(0x5a5140,-.003*s,-.018,.041,.025,.032,.024)
  sleeve.pad(0x756754,-.019*s,.008,.039,.022,.032,.019)
  sleeve.pad(0x615947,-.036*s,.029,.027,.017,.017,.027)
  sleeve.pad(0x39352d,-.038*s,.029,.011,.016,.014,.019)
  sleeve.bake()
  a.box(0,.047,-.011,.028,.128,.007,'stone',0xd29b36)
  for(const i of [-1,1]){
   const x=i*.016
   a.rod(V(x,.083,-.011),V(x,.124,-.011),.003,'brass',grey)
   a.rod(V(x,.085,-.011),V(x,.022,-.011),.0011,'plain',gold)
   a.rod(V(x,.124,-.011),V(0,.135,-.011),.003,'brass',grey)
   a.rod(V(x,.088,-.011),V(-x,.088,-.011),.003,'brass',0xafafa7)
  }
  for(let j=0;j<5;j++)a.rod(V(-.011,.05+.007*j,-.007),V(.012,.05+.007*j,-.007),.00072,'plain',0x7c4712)
  a.finish()
  const upper=child(rig),fabric=suit(upper)
  fabric.ring(0x6b6a53,[[0,-.32,0,.074,.069],[0,-.295,0,.091,.094],[0,-.202,.006,.092,.098],[.006,-.178,0,.084,.092],[0,-.144,0,.092,.099],[0,-.05,0,.097,.1],[0,0,0,.079,.08],[0,.05,0,.044,.06],[0,.066,0,0,0]],16,.042)
  fabric.bake();shoulders.push(upper)
  const line=new T.Mesh(new T.CylinderGeometry(.0027,.0027,1,6),new T.MeshStandardMaterial({color:0xb2ad86}))
  rig.add(line);toggles.push(line)
  if(s<0)needle=gauge(arm)
  lower.ring(0x6a6f5b,[[.017*s,-.553,-.568,.071,.068],[.013*s,-.45,-.52,.084,.086],[.02*s,-.333,-.459,.101,.119],[.015*s,-.24,-.412,.106,.11],[.014*s,-.179,-.356,.104,.116],[.011*s,-.143,-.327,.094,.142],[0,-.091,-.22,.112,.19],[0,-.045,-.162,.107,.186],[0,.006,-.068,.123,.151],[0,.075,-.024,.09,.086]],18,.035)
  lower.pad(0x505344,.016*s,-.159,-.395,.112,.093,.11)
  lower.pad(0x30352e,.013*s,-.135,-.427,.098,.082,.085)
  lower.pad(0x34352f,.01*s,-.576,-.575,.079,.117,.092)
  lower.pad(0x3f3932,.012*s,-.602,-.708,.078,.076,.175)
  lower.pad(0x2b2924,.012*s,-.605,-.809,.083,.071,.089)
  lower.bake()
  b.box(0,-.682,-.712,.14,.031,.308,'plain',black,0,.111)
  for(let i=0;i<5;i++)b.rod(V(-.05,-.46-i*.019,-.599-i*.014),V(.05,-.474-i*.019,-.596-i*.013),.0042,'plain',0x695d48)
  b.finish()
  hands.push(arm);boots.push(leg)
 }
 rig.traverse(n=>{n.castShadow=false;n.receiveShadow=false})
 return {rig,hands,boots,wing,needle,shoulders,toggles}
}

const briefing=[
 [.18,2.16,'Семёрка, я Берег.'],[2.25,3.34,'Приказ штаба.'],
 [3.34,5.67,'Высадка в зоне биологической аварии.'],[5.67,7.4,'Зелёный. Пошёл!']
]
const reply=[
 [.1,2.65,'Лёша? Ты меня слышишь?'],[2.65,6.08,'Тебе соврали. Ты в эпицентре вспышки.'],
 [6.08,9.48,'Мёртвые встают. Они идут на звук.'],[9.48,12.55,'Найди дом с деревянными воротами.'],
 [12.55,14.22,'Там моя кассета.']
]
function words(script,t){return script.find(([a,b])=>a<=t&&t<b)?.[2]||''}


// The game already owns the landing point. The insertion never advances
// survival, mutates the save, or teleports the ground player into a building.
export class Descent {
 constructor(game,audio) {
  this.game=game;this.audio=audio
  const p=game.s.p
  this.mark={x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch}
  this.active=true;this.phase='cabin';this.label=this.caption=''
  this.t=0;this.age=0;this.jump=0;this.altitude=108;this.down=0
  this.roll=0;this.side=0;this.trim=0;this.drift=0;this.along=0;this.flare=0
  this.msgTime=0;this.pilotX=0;this.pilotZ=0
  p.yaw=p.pitch=0
 }
 mount(scene,cam,m,low,sun,sky,flash) {
  this.scene=scene;this.cam=cam;this.flash=flash
  this.vehicle=cargo(scene,m,low);this.harness=gear(scene,m)
  cam.traverse(n=>n.layers.enable(1))
  this.flashColor=flash.color.clone();this.flashPosition=flash.position.clone()
  sun.layers.enable(1);sky.layers.enable(1);flash.layers.enable(1)
 }
 voice(key,t) {
  // Browser throttling may stretch simulation time. Keep captions anchored
  // to the sounding phrase while audio is available.
  if(this[key]==null)this[key]=this.audio.sortie(key,.77,t)
  return this[key]==null?t:this.audio.ctx.currentTime-this[key]
 }
 act() {
  if(!this.active||!this.label)return
  this.label=''
  if(this.phase==='cabin'){
   this.jump=this.t
   this.audio.play('metal',undefined,undefined,.48)
  }else if(this.phase==='fall'){
   this.deploy()
  }else if(this.phase==='glide'){
   this.flare=1.85
   this.audio.play('page',undefined,undefined,.76)
  }
 }
 deploy() {
  this.phase='glide';this.age=0;this.label=''
  this.canopyHeight=this.altitude
  this.audio.sortie('lines',.86)
 }
 tick(dt,{x=0,z=0}={}) {
  if(!this.active||dt<=0)return
  const p=this.game.s.p
  this.t+=dt;this.age+=dt
  this.side=damp(this.side,clamp(x,-1,1),3.1,dt)
  this.trim=damp(this.trim,clamp(z,-1,1),3.4,dt)
  const t=this.t
  if(this.phase==='cabin'){
   const voice=this.voice('command',t)
   this.caption=words(briefing,voice)
   this.audio.sortie('hull',.38)
   this.audio.sortie('air',.24*smooth(1.9,5,t))
   if(t-dt<1.97&&t>=1.97)this.audio.play('door',undefined,undefined,.67)
   if(t-dt<5.93&&t>=5.93)this.audio.play('click',undefined,undefined,.91)
   if(!this.jump&&t>6.12){
    this.label='Прыгнуть'
    if(t>7.95)this.act()
   }
   if(this.jump){
    const r=t-this.jump
    if((r-dt<.16&&r>=.16)||(r-dt<.53&&r>=.53))this.audio.play('metal',undefined,undefined,.62)
    if(r>=.92){
     this.phase='fall';this.age=0;this.caption=''
     this.z0=this.aircraftZ-2.84;this.pilotZ=this.z0
     this.pilotX=-6.6
     this.audio.play('breath',undefined,undefined,1.4)
    }
   }
   return
  }
  if(this.phase==='impact'){
   if(this.age>.88)this.finish()
   return
  }
  const airborne=t-this.jump-.92,glide=this.phase==='glide'
  this.audio.sortie('hull',.31*(1-smooth(0,1.95,airborne)))
  this.audio.sortie('air',glide?.52-.34*smooth(.19,1.09,this.age):.53+.17*smooth(.12,1.41,airborne))
  if(!glide){
   this.down=Math.min(49,this.down+9.81*dt)
   if(this.age>.63)this.label='Раскрыть купол'
   // Automatic reserve protects a first run on a small screen.
   if(this.altitude<66)this.deploy()
  }else{
   this.flare=Math.max(0,this.flare-dt)
   const drag=smooth(.06,.8,this.age)
   this.down+=dt*9.81*(1-drag)
   this.down=damp(this.down,(this.flare>0?3.2:6.38)+this.trim*.96,drag*3.3,dt)
   this.label=this.altitude<11&&!this.braked?'Подтянуть стропы':''
   if(this.flare>0){this.label='';this.braked=true}
   this.drift=clamp(this.drift+this.side*dt*3.72,-9,9)
   this.along=clamp(this.along-this.trim*dt*3.1,-9,9)
  }
  this.altitude=Math.max(0,this.altitude-this.down*dt)
  // Relative wind sheds the aircraft's forward motion. Follow the street
  // centreline on approach. Steering biases the actual touchdown point.
  const h=this.altitude, approach=smooth(4,26,h), guide=smooth(0,this.canopyHeight||108,h)
  const offset=this.z0+32*(1-Math.exp(-airborne*.83))
  const zBias=this.along*mix(.31,1,approach)
  this.pilotZ=mix(this.mark.z,offset,glide?guide:1)+zBias
  this.pilotX=mix(roadX(this.pilotZ),-6.6,glide?guide:1)+this.drift*mix(.116,1,approach)
  if(h===0){
   this.phase='impact';this.age=0;this.label=''
   this.audio.sortie('air',0);this.audio.sortie('hull',0)
   this.audio.sortie('gear',.77);this.audio.play('hit',undefined,undefined,this.braked?.5:1.01)
   this.audio.play('stepRoad',undefined,undefined,1.75)
   p.x=this.pilotX;p.z=this.pilotZ
  }
 }
 get aircraftZ(){return (this.t-7.38)*25.1}
 skip(){
  if(!this.active)return
  this.audio.sortie('command',0);this.audio.sortie('lines',0)
  this.finish()
 }
 finish() {
  const p=this.game.s.p
  p.yaw=this.mark.yaw;p.pitch=this.mark.pitch
  this.active=false;this.phase='ground';this.label=this.caption='';this.altitude=0
  this.audio.sortie('air',0);this.audio.sortie('hull',0)
  this.audio.play('radio',undefined,undefined,.29)
  this.game.noise?.(p,this.braked?8:15)
  if(!this.scene)return
  this.flash.color.copy(this.flashColor);this.flash.position.copy(this.flashPosition);this.flash.intensity=0
  this.cam.layers.set(0)
  for(const root of [this.vehicle.hull,this.harness.rig]){
   this.scene.remove(root)
   root.traverse(n=>{if(n.isMesh)n.geometry.dispose()})
  }
  this.vehicle=this.harness=null
 }
 after(dt) {
  if(this.active||this.msgTime>15)return
  this.msgTime+=dt
  if(this.msgTime<.31)return
  const t=this.voice('marta',this.msgTime-.31)
  this.caption=words(reply,t)
  if(t>=14.24||this.game.s.tape){
   this.msgTime=16;this.caption=''
   this.audio.sortie('marta',0)
  }
 }

 draw(still,uniforms,sun,sky) {
  if(!this.active)return
  const {cam,phase,age,t,altitude:h,side,mark,flash}=this,p=this.game.s.p
  const {hull,ramp,lamps,jacks,props}=this.vehicle,{rig,hands,boots,wing,needle,shoulders,toggles}=this.harness
  const cabin=phase==='cabin',fall=phase==='fall',impact=phase==='impact'
  const release=!!this.jump,run=release?clamp((t-this.jump)/.92):0
  const air=cabin?0:Math.max(0,t-this.jump-.92)
  const bob=still?0:1,shake=cabin?.002*bob:0
  const turn=smooth(28,1,h),deploy=fall||cabin?0:impact?1:smooth(.02,.77,age)
  const retract=impact?smooth(.02,.84,age):0,flare=clamp(this.flare*1.4)
  const lean=bob*(.009*Math.sin(t*2.74)+.004*Math.sin(t*6.8))
  const exitZ=3.42-1.02*smooth(.54,6.12,t)-5.24*run**1.29
  const rise=cabin?Math.sin(t*64)*shake+.019*Math.sin(t*7.9)*bob-.29*run:0
  const drop=impact?(.53-(this.braked?.24:0))*Math.sin(Math.min(1,age/.63)*PI)**1.3:0
  const along=cabin?this.aircraftZ+exitZ:this.pilotZ
  const lateral=cabin?-6.6+.21*(1-run)*Math.sin(t*.76):this.pilotX
  const eye=p.eye+h-drop+rise-.289*(1-smooth(0,.28,air))*(cabin?0:1)
  cam.layers.set(cabin&&run<.6?1:0)
  const base=roadY(roadX(mark.z),mark.z)
  cam.position.set(lateral,eye+mix(base,roadY(p.x,p.z),turn),along)
  const yaw=mark.yaw*turn
  const free=smooth(0,.63,air)
  const impulse=phase==='glide'?Math.sin(age*6.2)*Math.exp(-1.79*age)*bob:0
  const dive=mix(-.139,-.965,free)+.41*deploy-.36*run*(1-free)+.22*impulse
  const pitch=mix(dive,mark.pitch,turn)-drop*.37
  const roll=lean*.82-.143*side*deploy*(1-turn)+.05*impulse
  cam.rotation.set(clamp(pitch+p.pitch*(1-retract)+shake*Math.sin(t*69),-1.512,1.46),
   yaw+p.yaw*(1-retract)+lean+.063*side*deploy*(1-turn),roll,'YXZ')
  cam.fov=(cam.aspect<.85?76:66)+((cabin?5:5+8*free-8*deploy)+impulse*3)*(1-turn)
  cam.updateProjectionMatrix()
  uniforms.time.value=t
  const flight=smooth(3,66,h)
  uniforms.aerial.value=flight
  // Twilight outside, blue spill from the opening and an offset dispatch lamp.
  sky.intensity*=1-(cabin?.39:0)
  sun.intensity*=cabin?.22:1
  flash.position.set(.17,.21,-.58)
  flash.color.setRGB(...(t<5.93?[1,.16,.05]:[.22,1,.55]))
  flash.intensity=cabin?5.71*(1-run):0
  hull.visible=air<6.9
  hull.position.set(-6.6,base+108,this.aircraftZ)
  for(const prop of props)prop.rotation.z=t*14.45
  ramp.rotation.x=mix(PI/2,-.105,smooth(1.46,5.25,t))
  for(const jack of jacks){
   const depth=2.23*Math.cos(ramp.rotation.x)+.052
   const length=2.33-2.23*Math.sin(ramp.rotation.x)
   jack.rotation.x=Math.atan2(depth,length)
   jack.scale.y=Math.hypot(length,depth)
  }
  for(const {housing,shine,go} of lamps){
   const active=go===(t>=5.93)
   housing.material.color.set(active?go?0x45ff8b:0xff421c:0x241e19)
   shine.material.opacity=active?.65:0
  }
  rig.visible=!cabin
  rig.position.copy(cam.position)
  rig.position.y-=retract*.67
  rig.rotation.set(lean,yaw,roll*.67,'YXZ')
  wing.visible=deploy>.026&&retract<.22
  wing.scale.set(.09+deploy*.91,.15+.85*deploy,deploy)
  wing.rotation.z=.045*side+.012*Math.sin(t*2.4)*bob
  const spread=Math.min(1,cam.aspect/1.03)
  needle.rotation.z=(60-h)*5.08/120
  for(let j=0;j<2;j++){
   const s=j?1:-1,hand=hands[j],boot=boots[j],pull=Math.max(0,s*side)
   hand.visible=deploy>.05
   hand.position.set(.369*spread*s,-.281-.38*(1-deploy)-.106*pull-.08*flare+lean*s,-.449)
   hand.rotation.z=s*.09
   const upper=shoulders[j],line=toggles[j]
   line.visible=upper.visible=hand.visible
   if(hand.visible){
    const cuff=V(.012*s,-.251,.197).applyQuaternion(hand.quaternion).add(hand.position)
    upper.position.set(.192*s,-.222,.019)
    const reach=cuff.clone().sub(upper.position)
    upper.scale.y=reach.length()/.314
    upper.quaternion.setFromUnitVectors(V(0,-1,0),reach.normalize())
    const toggle=V(0,.135,-.011).applyQuaternion(hand.quaternion).add(hand.position)
    const anchor=V(.41*s,.66,-.252).multiply(wing.scale).applyQuaternion(wing.quaternion)
    line.position.lerpVectors(toggle,anchor,.5)
    line.scale.y=anchor.distanceTo(toggle)
    line.quaternion.setFromUnitVectors(V(0,1,0),anchor.sub(toggle).normalize())
   }
   boot.position.set(.119*s,-.72,.047)
   boot.rotation.set(mix(-.34,.13,deploy)+.08*impulse+.021*Math.sin(2.1*t)*s*bob,s*-.116,s*.057)
  }
 }
}
