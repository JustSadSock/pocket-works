import {collect} from './props.js'
import * as T from './three.js'
import {Kit,sign,halo,V,PI} from './materials.js'
import {items,engine,front} from './layout.js'
import {height} from './terrain.js'

const ink=0x242629, ebony=0x131718, ivory=0xe8d7af, aged=0xb69467
const brass=0xb68c51,steel=0x92948d,red=0xa63822,teal=0x385a58
const books=[0x465e59,0x94482c,0x573e29,0x334557,0x916f37,0x58302e]

function plane(parent,w,h,x,y,z,yaw,tilt,draw,unlit=false) {
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=Math.max(64,Math.round(768*h/w))
 const ctx=canvas.getContext('2d')
 ctx.scale(.768,.768)
 draw(ctx,1000,canvas.height/.768)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const material=unlit?new T.MeshBasicMaterial({map,toneMapped:false}):new T.MeshStandardMaterial({map,roughness:.91})
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
 mesh.receiveShadow=!unlit;mesh.position.set(x,y,z);mesh.rotation.set(tilt,yaw,0,'YXZ')
 parent.add(mesh)
 return mesh
}

function shade(parent,k,x,z,scene) {
 // Milk glass over a brass stem and weighted foot.
 const post=(a,b,r,s,c,mat='brass')=>k.rod(V(x,a,z),V(x,b,z),r,mat,c,s,32)
 post(.83,.85,.142,.136,ink)
 post(.85,.864,.133,.126,brass)
 post(.864,.886,.126,.063,teal,'plain')
 post(.886,.897,.068,.064,brass)
 post(.897,.968,.048,.027,brass)
 post(.968,1.15,.023,.018,0x906f42)
 post(1.15,1.177,.027,.036,brass)
 post(1.177,1.258,.032,.029,ink)
 post(1.243,1.283,.047,.052,0xffedbf,'lit')
 post(1.283,1.319,.052,.023,0xffedbf,'lit')
 for(const [a,b,r,s,c,material] of [
  [1.292,1.308,.207,.207,0xd6ae63,'brass'],[1.308,1.315,.21,.205,0xffcf81,'lit'],
  [1.315,1.364,.205,.18,0xc4c788,'lit'],[1.364,1.423,.18,.131,0x8fbc85,'lit'],
  [1.423,1.449,.131,.08,0x5c9676,'lit'],[1.449,1.453,.08,.054,teal,'plain'],
  [1.453,1.462,.057,.055,brass,'brass'],[1.462,1.49,.023,.011,brass,'brass']
 ]) post(a,b,r,s,c,material)
 k.rod(V(x-.058,1.35,z+.11),V(x-.058,1.09,z+.11),.0025,'brass',aged)
 k.rod(V(x-.058,1.09,z+.11),V(x-.058,1.06,z+.11),.008,'brass',brass,.012)
 k.rod(V(x-.07,.839,z),V(x-.29,.839,z+.21),.005,'plain',ink)
 const glow=halo(parent,x+.055,1.258,z+.034,.85,0xffb053)
 glow.material.opacity=.26
 const light=new T.PointLight(0xffb965,3.7,4.2,1.72)
 light.position.set(x+.063,1.236,z+.004)
 scene.add(light)
}

function carpet(parent) {
 plane(parent,4.12,3.04,15.82,.119,.04,-.035,-PI/2,(c,w,h)=>{
  const tile=(x,y,r,col)=>{
   c.fillStyle=col
   c.beginPath()
   for(let i=0;i<8;i++){
    const a=i*PI/4,s=i%2?r*.51:r
    c.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s)
   }
   c.fill()
  }
  const indigo='#2b3635',oxblood='#713727',straw='#c9a36e',berry='#a35c3d'
  for(const [n,col] of [[0,indigo],[7,straw],[11,oxblood],[34,straw],[38,indigo],[62,berry],[66,oxblood]]) {
   c.fillStyle=col;c.fillRect(n,n,w-2*n,h-2*n)
  }
  for(let i=0;i<36;i++)for(const s of [22,h-22])tile(24+i*27.2,s,11,i%2?straw:indigo)
  for(let i=0;i<24;i++)for(const s of [22,w-22])tile(s,42+i*28,11,i%2?straw:indigo)
  for(let i=0;i<13;i++)for(let j=0;j<9;j++) {
   const x=100+i*66,y=103+j*66
   tile(x,y,30,berry);tile(x,y,20,indigo);tile(x,y,7,straw)
  }
  for(const x of [235,500,765]) {
   let r=x===500?254:154
   for(const color of [indigo,straw,indigo,berry,oxblood,straw,indigo]) {
    tile(x,h/2,r,color);r*=.77
   }
  }
  c.fillStyle='rgba(15,10,6,.21)'
  for(let i=0;i<h;i+=3)c.fillRect(0,i,w,1)
  for(let i=0;i<w;i+=2)c.fillRect(i,0,.36,h)
 })
}

function drapes(parent,k,start,end) {
 const a=start-.22,b=end+.22
 k.rod(V(front(a)+.286,2.711,a),V(front(b)+.286,2.711,b),.019,'brass',brass,.019,15)
 for(const s of [1,-1]) {
  const z0=s===1?a:b
  const g=new T.PlaneGeometry(1,1,44,22)
  const p=g.attributes.position,uv=g.attributes.uv,colors=[]
  for(let i=0;i<p.count;i++){
   const u=uv.getX(i),v=uv.getY(i)
   const pleat=Math.sin(10*PI*u+.83*Math.sin(v*5+u))
   const pull=Math.sin(v*PI)
   const z=z0+s*(u*(.66-.29*pull+.08*v)-.04*pull)
   const y=.46+2.237*v+.022*(1-v)*Math.sin(u*16)
   const x=front(z)+.28+.054*pleat+.034*pull
   const band=v<.09||v>.94||Math.abs(v-.135)<.016
   const f=(.64+.29*pleat+.09*Math.sin(18*u))*(1-.13*v)
   const color=new T.Color(band?0xb09262:s>0?0x818979:0x788478)
   colors.push(color.r*f,color.g*f,color.b*f)
   p.setXYZ(i,x,y,z)
  }
  g.computeVertexNormals()
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const drape=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:1}))
  drape.castShadow=drape.receiveShadow=true
  parent.add(drape)
  for(let i=0;i<7;i++){
   const z=z0+s*.109*i
   k.rod(V(front(z)+.28,2.657,z),V(front(z)+.28,2.732,z),.011,'brass',aged)
  }
 }
}

function desk(k,x,z,w,d,h,drawers=false) {
 const wood=0xb38f68
 k.box(x,h-.031,z,w,.062,d,'oak',0xeac9a0)
 k.box(x,h-.073,z,w-.04,.028,d-.04,'oak',wood)
 for(const i of [-1,1])for(const j of [-1,1]){
  const a=x+(w*.5-.093)*i,b=z+(d*.5-.093)*j
  k.box(a,h*.5,b,.088,h-.082,.088,'oak',wood)
  k.box(a,.172,b,.109,.1,.109,'oak',aged)
 }
 k.box(x,h-.147,z,w-.118,.138,d-.118,'oak',wood)
 if(!drawers)return
 k.box(x,h*.5+.05,z,w-.185,h-.23,d-.183,'oak',0x997353)
 const wide=w>d,count=Math.floor(Math.max(w,d)/.62)
 const side=wide?Math.sign(-z):Math.sign(15-x)
 const width=(Math.max(w,d)-.19)/count
 const depth=Math.min(w,d)*.5-.078
 for(let i=0;i<count;i++)for(let j=0;j<3;j++){
  const t=(i+.5-count*.5)*width,y=.235+j*.238
  const face=(f,ww,hh,dd,mat,col)=>k.box(x+(wide?t:side*f),y,z+(wide?side*f:t),wide?ww:dd,hh,wide?dd:ww,mat,col)
  face(depth,width-.014,.225,.044,'oak',0xdab893)
  face(depth+.027,width-.09,.146,.014,'oak',wood)
  face(depth+.049,.149,.032,.031,'brass',brass)
 }
}

function book(k,x,y,z,id,angle=0){
 const dye=books[id%books.length]
 for(const s of [0,.029])k.box(x,y+s+.002,z,.259,.004,.19,'plain',dye,angle)
 k.box(x,y+.017,z,.251,.026,.18,'plain',ivory,angle)
 k.box(x-.093*Math.sin(angle),y+.017,z-.093*Math.cos(angle),.258,.032,.012,'plain',dye,angle)
 k.box(x,y+.034,z,.13,.001,.013,'plain',aged,angle)
}

function letter(parent,x,y,z,yaw) {
 plane(parent,.229,.157,x,y,z,yaw,-PI/2,(c,w,h)=>{
  c.fillStyle='#e3ce9c';c.fillRect(0,0,w,h);c.fillStyle='#6b5740'
  c.fillRect(535,38,3,592)
  c.font='bold 36px Georgia';c.fillText('ПОШТОВА КАРТКА',62,88)
  c.fillStyle='#5c6b59';c.fillRect(785,49,151,175);c.fillStyle='#eadaba';c.font='bold 21px Georgia'
  c.fillText('УКРАЇНА',808,202)
  for(let i=0;i<4;i++)c.fillRect(848+i*4,74+i*10,14,71)
  c.fillStyle='#36536a';c.font='italic 36px Georgia'
  c.fillText('Коли повернешся,',50,256);c.fillText('увімкни світло.',91,314)
  c.lineWidth=7;c.strokeStyle='#475874';c.strokeRect(145,422,179,109)
  c.beginPath();c.moveTo(115,422);c.lineTo(245,354);c.lineTo(356,422);c.stroke()
  c.fillStyle='#2a201d';c.fillRect(195,452,55,53)
  c.fillText('Плюти',625,416)
  for(let i=0;i<4;i++)c.fillRect(572,361+i*77,380,2)
 })
}

function room(scene,m) {
 const shell=new T.Group()
 scene.add(shell)
 const k=new Kit(shell,m)
 desk(k,12.28,-2.23,.86,2.3,.83)
 desk(k,18.83,.3,.85,3.2,.94,true)
 upholstery(shell,k)
 runner(shell)
 desk(k,17.55,-4.45,2.85,.82,.9,true)
 desk(k,8.24,3.3,1.4,.58,.8)
 shade(shell,k,12.158,-2.25,scene)
 drapes(shell,k,-3.75,-1.48)
 drapes(shell,k,1.68,4.02)
 carpet(shell)
 const shadows=[
  [12.283,.113,-2.267,1.557,3.731],[16,.113,4.423,4.93,1.777],[18.76,.113,.221,1.529,4.884],
  [17.533,.113,-4.441,4.386,1.746],[12.381,.831,-3.14,.343,.409],
  [12.158,.831,-2.25,.391,.401],[12.561,.837,-2.293,.23,.23],
  [12.217,.831,-1.33,.25,.25],[12.117,.836,-2.759,.24,.25],
  [16.51,.903,-4.336,.462,.398],[17.04,.903,-4.47,.495,.43]
 ]
 for(const i of [-1,1])for(const j of [-1,1])shadows.push([12.28+.337*i,.113,-2.23+j*1.057,.335,.335])
 contact(shell,m,shadows)
 for(let i=0;i<5;i++)book(k,12.38,.831+.034*i,-3.14,i,1.3+.18*Math.sin(5*i))
 // Enamel teacups, left exactly where the conversation stopped.
 for(const [x,z] of [[12.561,-2.293],[12.217,-1.33]]) {
  k.rod(V(x,.831,z),V(x,.843,z),.084,'plain',ivory,.089,22)
  k.rod(V(x,.843,z),V(x,.932,z),.038,'plain',0xbac6aa,.051,26)
  k.rod(V(x,.932,z),V(x,.935,z),.052,'plain',teal,.052,26)
  k.rod(V(x,.935,z),V(x,.936,z),.047,'plain',0x41271d,.047,26)
  for(const y of [.861,.918])k.rod(V(x,y,z+.036),V(x,y,z+.077),.006,'plain',ivory)
  k.rod(V(x,.861,z+.077),V(x,.918,z+.077),.006,'plain',ivory)
 }
 for(let i=0;i<5;i++) k.box(12.444,.832+i*.001,-2.015,.206,.001,.279,'plain',ivory,1.78-.1*i)
 k.rod(V(12.542,.846,-1.897),V(12.557,.846,-2.076),.005,'plain',red,.005,6)
 k.box(12.39,.836,-2.921,.138,.003,.203,'plain',aged,.323)
 // Shelf, publishers' bindings, waxed cord, drying wildflowers.
 for(let i=0;i<2;i++){
  const y=1.47+i*.57
  k.box(17.339,y,-4.752,3.36,.045,.316,'oak',ivory)
  for(const x of [15.951,18.739])k.rod(V(x,y-.275,-4.865),V(x,y,-4.62),.025,'brass',ink)
  for(let j=0;j<42;j++) {
   const x=15.829+j*.071
   const h=.236+.127*Math.abs(Math.sin(j*13+i))
   if((j+i*2)%17>13)continue
   k.box(x,y+h*.5+.023,-4.735,.066,h,.196,'plain',books[(j+3*i)%6])
   for(const v of [.052,h-.029])k.box(x,y+v+.02,-4.635,.064,.007,.005,'brass',aged)
  }
 }
 for(let i=0;i<11;i++)book(k,16.51,.9+.034*i,-4.336,i,i*.18)
 for(let i=0;i<4;i++)book(k,17.051,.9+.034*i,-4.48,i,i*.34)
 // A suspended coat rail beside the entry.
 k.box(11.63,1.998,1.201,.07,.126,.691,'oak',aged,-.09)
 for(let i=0;i<4;i++){
  const z=.94+i*.164,x=front(z)
  k.rod(V(x+.157,1.99,z),V(x+.277,2.048,z),.014,'brass',brass)
 }
 for(const [x,z,y] of [[12.117,-2.759,.832],[18.115,-4.54,.902],[18.78,1.64,.941]]){
  k.rod(V(x,y,z),V(x,y+.155,z),.066,'plain',teal,.094,19)
  k.rod(V(x,y+.155,z),V(x,y+.201,z),.094,'plain',teal,.038,19)
  for(let i=0;i<13;i++){
   const a=i*2.4,p=V(x+.192*Math.sin(a),y+.52+.116*Math.sin(i),z+.132*Math.cos(a))
   k.rod(V(x,y+.182,z),p,.003,'plain',0x606034,.002,5)
   k.rod(p,V(p.x+.024*Math.sin(a),p.y+.069,p.z+.032*Math.cos(a)),.011,'plain',i%3?aged:0xa9663a,.005,7)
  }
 }
 // Framed marsh landscape above the low shelf.
 k.box(13.842,1.86,-4.874,2.139,1.159,.062,'oak',brass)
 k.box(13.842,1.86,-4.834,2.015,1.049,.019,'plain',ivory)
 plane(shell,1.86,.92,13.842,1.86,-4.819,0,0,(c,w,h)=>{
  c.fillStyle='#a3a99a';c.fillRect(0,0,w,h)
  c.fillStyle='#e0caa5';c.beginPath();c.arc(692,143,47,0,2*PI);c.fill()
  for(let i=0;i<7;i++){
   c.fillStyle=['#899484','#748679','#67796d','#566961','#486056','#3b4a40','#302f25'][i]
   for(let j=0;j<w;j+=2) {
    const y=151+i*36+61*Math.sin(i*2+j*.006)+9*Math.sin(i+j*.02)-i*3*Math.sin(j*1.4)
    c.fillRect(j,y,2,h-y)
   }
  }
 })
 for(let i=0;i<4;i++){
  const x=14.48+i*.166,z=3.408+i*.11,a=i*1.9
  k.box(x,.117+i*.001,z,.28,.004,.19,'plain',0xb6a37e,a)
  for(let j=-3;j<=3;j++){
   k.box(x+j*.019*Math.sin(a),.1197+i*.001,z+j*.019*Math.cos(a),.154+.04*Math.cos(j*4),.0003,.005,'plain',0x685c45,a)
  }
 }
 k.box(18.94,1.53,.47,.33,1.145,2.9,'oak',aged)
 for(let i=0;i<4;i++) {
  k.box(18.83,1.269+i*.271,.44,.5,.035,2.835,'oak',ivory)
  for(let j=0;j<10;j++){
   if((j+i)%4===3)continue
   const z=-.79+j*.25
   const y=1.289+i*.271,h=.121+.075*Math.abs(Math.cos(i+j))
   k.rod(V(18.69,y,z),V(18.69,y+h,z),.077,'plain',books[(i+j)%6],.078,12)
   k.rod(V(18.69,y+h,z),V(18.69,y+h+.019,z),.079,'brass',aged,.079,12)
  }
 }
 k.finish()
 return shell
}


function cassette(parent,k) {
 // A late analogue portable recorder, one speaker, mechanical cassette deck.
 const panel=0x454a48
 const b=(x,y,z,w,h,d,c=ebony)=>k.box(x,y,z,w,h,d,'plain',c)
 const dial=(x,y,z,r,d,c)=>k.rod(V(x,y,z),V(x,y,z+d),r,'brass',c,r,36)
 b(0,.157,0,.565,.283,.169,ebony)
 b(0,.157,.084,.548,.261,.012,panel)
 b(0,.156,.092,.518,.237,.009,ink)
 for(const side of [-1,1]){
  b(.267*side,.157,.091,.012,.262,.008,steel)
  b(.227*side,.011,0,.056,.023,.126)
  b(.239*side,.354,-.015,.022,.156,.026)
  b(.219*side,.353,-.015,.009,.138,.022,steel)
  k.rod(V(.28*side,.263,-.02),V(.295*side,.263,-.02),.026,'brass',steel,.023,18)
 }
 b(0,.424,-.015,.493,.026,.034)
 b(0,.435,-.015,.442,.006,.03,steel)
 k.rod(V(.18,.302,-.044),V(-.282,.584,-.105),.003,'brass',steel,.0018,10)
 dial(-.143,.154,.097,.106,.004,steel)
 dial(-.143,.154,.101,.1,.004,ebony)
 dial(-.143,.154,.105,.087,.002,0x30312d)
 dial(-.143,.154,.107,.037,.003,ink)
 for(let i=-15;i<=15;i++) b(-.143,.154+i*.0062,.111,.194*Math.sqrt(1-(i/16)**2),.0026,.004)
 b(.111,.219,.099,.256,.071,.015)
 plane(parent,.244,.061,.111,.219,.107,0,0,(c,w,h)=>{
  c.fillStyle='#18201c';c.fillRect(0,0,w,h)
  c.fillStyle='#e1bd7e';c.font='bold 43px monospace'
  c.fillText('FM  88  91  94  98  101  105  108',46,78,903)
  for(let i=0;i<82;i++)c.fillRect(52+i*11,116,3,i%5?26:61)
  c.fillRect(44,110,926,3);c.fillStyle='#f76734';c.fillRect(666,34,10,172)
 },true)
 b(.058,.106,.103,.151,.109,.019,0x565854)
 b(.058,.111,.115,.133,.078,.013,ebony)
 b(.058,.112,.123,.121,.067,.004,0xd1b983)
 b(.058,.111,.126,.094,.033,.004,ink)
 const wheels=[]
 for(const s of [-1,1]){
  dial(.058+s*.029,.112,.128,.015,.003,ebony)
  const wheel=new T.Group(),reel=new Kit(wheel,k.m)
  wheel.position.set(.058+s*.029,.112,.132)
  for(let i=0;i<6;i++){
   const a=PI*i/3
   reel.box(.009*Math.cos(a),.009*Math.sin(a),0,.009,.006,.004,'plain',ivory,0,0,a)
   reel.box(.012*Math.cos(a),.012*Math.sin(a),0,.003,.014,.003,'plain',ivory,0,0,a)
  }
  reel.finish();parent.add(wheel);wheels.push(wheel)
 }
 // The sound level indicator sits behind a raised lip on the tuning panel.
 b(.063,.27,.099,.143,.028,.007,ebony)
 for(let j=0;j<=12;j++)b(.006+j*.009,.269,.104,.005,.001+(j%3?.009:.016),.003,j<9?ivory:red)
 const meter=new T.Group(),needle=new Kit(meter,k.m)
 needle.box(0,.016,0,.003,.032,.003,'lit',0xff4713)
 meter.position.set(.064,.25,.107);needle.finish();parent.add(meter)
 for(const side of [-1,1]){
  for(const h of [.046,.26])dial(side*.248,h,.098,.004,.004,steel)
  for(let n=0;n<11;n++)b(.278*side,.105+n*.012,-.006,.012,.004,.079,steel)
 }
 b(.058,.136,.126,.121,.007,.002,red)
 b(.058,.084,.127,.065,.004,.003,red)
 const play=new T.Group(),button=new Kit(play,k.m)
 play.position.set(.046,.307,.046)
 button.box(0,0,.005,.023,.027,.058,'plain',0xd9ceb3)
 for(let i=0;i<6;i++)button.box(i*.002-.005,.014,.012,.002,.002,.014-i*.0022,'plain',ink)
 button.finish();parent.add(play)
 b(.059,.299,.045,.168,.009,.076,ebony)
 for(let j=0;j<6;j++){
  if(j===2)continue
  const x=.046+(j-2)*.026
  b(x,.306,.05,.022,.027,.055,j===5?red:steel)
  b(x,.32,.061,.01,.001,.01,j===5?ivory:ink)
 }
 for(let i=0;i<20;i++)b(-.22+i*.008,.299,.024,.003,.004,.081,panel)
 for(const x of [-.205,-.132]){
  k.rod(V(x,.304,-.034),V(x,.329,-.034),.022,'plain',ebony,.021,16)
  k.rod(V(x,.33,-.034),V(x,.331,-.034),.019,'brass',steel,.019,16)
  b(x,.332,-.023,.002,.001,.013,ink)
 }
 sign(parent,'СТОП    ПУСК    ПАУЗА',.054,.298,-.026,.164,.029,0,'#191818','#dbcea8',-PI/2)
 for(let j=0;j<2;j++){
  dial(.188,.088+.061*j,.098,.027,.019,ebony)
  dial(.188,.088+.061*j,.117,.021,.008,steel)
  b(.183,.099+.061*j,.126,.002,.011,.002)
 }
 sign(parent,'ВЕСНА',.161,.271,.098,.087,.022,0,'#252825','#e2d3ac')
 k.box(.225,.271,.098,.019,.008,.005,'lit',0xff6237)
 const pilot=halo(parent,.225,.271,.106,.111,0xff5626)
 pilot.material.opacity=.54
 let last=null,spin=0,played=false,previewEnd=0
 return (t,on,broadcast,touch,state)=>{
  const dt=Math.max(0,t-(last??t))
  if(state.tape&&!played&&touch)previewEnd=t+7
  if(on)previewEnd=0
  played=state.tape;last=t
  const active=broadcast||t<previewEnd
  const pressing=active?1:Math.sin(touch*PI)**4
  play.rotation.x=.19*pressing
  play.position.y=.307-.013*pressing
  if(active)spin+=dt*3.79
  wheels[0].rotation.z=spin;wheels[1].rotation.z=spin*.81
  meter.rotation.z=active?.18+.57*Math.sin(15*t)*Math.sin(t*5.3)+.24*Math.sin(7*t):1.27
  pilot.material.color.set(broadcast?0xff3815:on?0x82efad:0xff5626)
  pilot.material.opacity=broadcast?.82+.17*Math.sin(16*t):.35+.25*Math.cos(3*t)
 }
}

function generator(parent,k) {
 const casing=0xa94224
 const b=(x,y,z,w,h,d,c,kind='plain')=>k.box(x,y,z,w,h,d,kind,c)
 const tube=(a,b,r=.027,col=0x2c3031)=>k.rod(V(...a),V(...b),r,'brass',col,r,12)
 for(const s of [-1,1]){
  for(const t of [-1,1]) {
   b(s*.451,.053,t*.241,.125,.12,.1,ink)
   tube([s*.536,.099,t*.287],[s*.536,.814,t*.287])
   tube([s*.536,.111,t*.287],[s*.536,.111,-t*.287])
  }
  for(const y of [.111,.813])tube([-.543,y,s*.287],[.543,y,s*.287])
  tube([s*.535,.813,-.292],[s*.535,.813,.292])
 }
 b(0,.144,0,.967,.073,.5,steel,'metal')
 b(0,.692,0,.967,.217,.534,casing,'metal')
 b(0,.705,0,.977,.016,.55,casing,'plain')
 b(0,.575,0,.886,.036,.507,ink)
 k.rod(V(-.197,.794,.08),V(-.197,.836,.08),.077,'brass',steel,.077,22)
 k.rod(V(-.197,.836,.08),V(-.197,.843,.08),.061,'plain',ink,.061,22)
 for(let i=0;i<8;i++)b(-.369+i*.108,.803,-.133,.017,.017,.157,0x86391e)
 tube([-.424,.34,0],[.371,.34,0],.154,steel)
 b(.179,.388,0,.419,.344,.381,ink)
 for(let i=0;i<9;i++)b(.025+i*.034,.405,.02,.016,.317,.414,0x565653,'brass')
 for(const [r,z,c] of [[.179,.17,casing],[.144,.22,ink],[.096,.233,steel]])tube([.166,.361,z],[.166,.361,z+.062],r,c)
 const rotor=new T.Group(), blades=new Kit(rotor,k.m)
 rotor.position.set(.166,.361,.301)
 for(let i=0;i<8;i++) {
  const a=i*PI*.25
  blades.rod(V(.015*Math.cos(a),.015*Math.sin(a),0),V(.087*Math.cos(a),.087*Math.sin(a),0),.013,'plain',ink,.008,6)
 }
 blades.finish();parent.add(rotor)
 b(-.237,.38,.203,.397,.293,.155,ink)
 b(-.239,.381,.287,.371,.269,.025,0x555b57)
 for(const x of [-.359,-.24]) {
  tube([x,.35,.3],[x,.35,.317],.053,ebony)
  tube([x,.35,.317],[x,.35,.32],.034,steel)
  for(const s of [-1,1])tube([x+s*.014,.35,.32],[x+s*.014,.35,.324],.007,ebony)
 }
 b(-.119,.348,.306,.065,.112,.043,ebony)
 const toggle=new T.Group(),switchKit=new Kit(toggle,k.m)
 toggle.position.set(-.119,.348,.337)
 switchKit.box(0,0,0,.049,.086,.028,'plain',red)
 switchKit.box(0,.023,.016,.004,.015,.004,'plain',ivory)
 for(let i=0;i<8;i++){
  const a=i*PI/4
  switchKit.box(Math.cos(a)*.008,-.02+Math.sin(a)*.008,.016,.003,.008,.003,'plain',ivory,0,0,a)
 }
 switchKit.finish();parent.add(toggle)
 for(const x of [-.41,-.074])for(const y of [.257,.498])tube([x,y,.301],[x,y,.308],.008,steel)
 // The retaining ring is fixed to the motor housing over the fan.
 for(const radius of [.061,.107,.137]){
  const pt=i=>[.166+radius*Math.cos(i*PI/14),.361+radius*Math.sin(i*PI/14),.318]
  for(let i=0;i<28;i++)tube(pt(i),pt(i+1),.004,0x54534a)
 }
 for(let i=0;i<6;i++){
  const a=i*PI/3
  tube([.166,.361,.319],[.166+.137*Math.cos(a),.361+.137*Math.sin(a),.319],.004,ebony)
 }
 tube([.166,.361,.316],[.166,.361,.327],.024,steel)
 for(const cy of [.217,.268,.318,.368,.418,.468,.518])b(.381,cy,.027,.049,.023,.265,steel,'brass')
 for(let i=0;i<16;i++){
  const a=PI*i/8
  k.box(-.197+.075*Math.sin(a),.826,.08+.075*Math.cos(a),.014,.029,.01,'brass',0x696457,a)
 }
 b(-.197,.848,.08,.099,.017,.017,steel,'brass')
 // Recoil starter. The free length of cable is driven by the actual handle travel.
 const starter=new T.Group(),grip=new Kit(starter,k.m)
 starter.position.set(.322,.544,.246);parent.add(starter)
 grip.rod(V(-.085,.026,0),V(.085,.026,0),.024,'plain',0x242425,.024,14)
 for(let i=-4;i<=4;i++)grip.rod(V(i*.016,.026,0),V(i*.016+.004,.026,0),.025,'plain',0x403e38,.025,12)
 grip.rod(V(0,-.031,0),V(0,.019,0),.019,'plain',ink,.022,12)
 grip.finish()
 const cord=new T.Mesh(new T.CylinderGeometry(.006,.006,1,6),new T.MeshStandardMaterial({color:0xaba18b,roughness:.93}))
 parent.add(cord)
 const socket=V(.322,.432,.246),axis=V(0,1,0),dir=V()
 tube([.322,.38,.246],[.322,.436,.246],.025,0x403d38)
 // Worn safety strip, tank seams and the connector running out of the front socket.
 sign(parent,'БЕНЗИН    А-95',-.216,.655,.271,.241,.051,0,'#6f231a','#f4daa3')
 sign(parent,'ПОЖЕЖОНЕБЕЗПЕЧНО',.147,.803,.076,.293,.064,0,'#dbb35d','#2d2620',-PI/2)
 const hose=new T.CatmullRomCurve3([V(-.359,.35,.339),V(-.36,.285,.393),V(-.39,.078,.386),V(-.555,-.002,.417),V(-.694,.004,.197),V(-.695,.004,-.05),V(-.431,0,-.174)])
 for(let i=0;i<22;i++)k.rod(hose.getPoint(i/22),hose.getPoint((i+1)/22),.012,'plain',ebony)
 tube([-.359,.35,.322],[-.359,.35,.358],.046,ebony)
 sign(parent,'230 V   ~   50 Hz',-.27,.468,.303,.261,.043,0,'#232728','#e2daad')
 sign(parent,'ПУСК',.289,.649,.272,.141,.055,0,'#292929','#eac37c')
 for(let i=0;i<4;i++) b(.394,.649+i*.021,.273,.026,.009,.004,ivory)
 const bulb=new T.Mesh(new T.SphereGeometry(.018,10,8),new T.MeshBasicMaterial({toneMapped:false}))
 bulb.position.set(-.108,.466,.312);parent.add(bulb)
 const bloom=halo(parent,-.108,.466,.323,.422,0x92ffa8)
 let previous=null,spin=0,velocity=0,lastPower,start=0
 return (t,on,broadcast,touch)=>{
  const dt=Math.max(0,t-(previous??t));previous=t
  if(on&&!lastPower&&touch)start=t
  lastPower=on
  const pull=touch?Math.max(0,Math.sin(PI*Math.max(0,(touch-.22)/.78)))**2:0
  starter.position.set(.322-.119*pull,.544+.261*pull,.246+.431*pull)
  starter.rotation.x=pull*.63
  dir.copy(starter.position).sub(socket)
  cord.position.copy(socket).addScaledVector(dir,.5)
  cord.scale.y=dir.length()
  cord.quaternion.setFromUnitVectors(axis,dir.normalize())
  velocity+=((on?28:0)-velocity)*(1-Math.exp(-dt*(on?6.1:3.2)))
  rotor.rotation.z=spin+=velocity*dt
  toggle.rotation.x=(on?-.32:.32)+pull*.135
  const kick=start?.023*Math.exp(-(t-start)*4)*Math.sin((t-start)*24):0
  bulb.material.color.set(on?0x9aff8d:0x761e13);bloom.visible=!!on
  parent.position.y=height(engine.x,engine.z)+(on?.024+.004*Math.sin(t*40):.024)
  parent.rotation.z=kick+(on?.005*Math.sin(t*46):0)
 }
}

function satchel(k,bag=false,medic=true) {
 const c=bag?(medic?0x9b422c:0xb48a3a):0xbab7a1
 const trim=medic?0x653b2e:0x574b38
 const s=bag?1.72:1
 const b=(x,y,z,w,h,d,col=trim)=>k.box(x*s,y*s,z*s,w*s,h*s,d*s,'plain',col)
 b(0,.086,0,.345,.159,.184,c)
 b(0,.166,0,.352,.039,.195,c)
 b(0,.136,0,.354,.009,.197,ink)
 for(const t of [-1,1]) {
  b(t*.118,.093,0,.024,.184,.192)
  b(t*.118,.141,.1,.032,.028,.01,brass)
  b(t*.061,.203,0,.014,.048,.022,ink)
  b(t*.118,.189,0,.024,.011,.19)
  if(bag){
   b(.192*t,.096,0,.051,.131,.158,c)
   b(.192*t,.157,0,.058,.033,.164,trim)
  }
 }
 b(0,.227,0,.142,.017,.022,ink)
 if(medic) {
  for(const t of [0,1]){
   b(0,.085,.097,t?.031:.088,t?.088:.031,.009,bag?ivory:red)
   b(0,.189,.06,t?.019:.053,.004,t?.053:.019,bag?ivory:red)
  }
 }
}

function props(id,group,k) {
 const b=(x,y,z,w,h,d,c,kind='plain',yaw=0)=>k.box(x,y,z,w,h,d,kind,c,yaw)
 const disk=(y,h,r,c,r2=r,kind='plain')=>k.rod(V(0,y,0),V(0,y+h,0),r,kind,c,r2,24)
 switch(id){
 case 'radio': return cassette(group,k)
 case 'engine': return generator(group,k)
 case 'med': satchel(k);break
 case 'pack': satchel(k,true);break
 case 'bank':
  disk(0,.499,.212,0xbc8739,.184)
  disk(.499,.086,.184,0x9e6526,.104)
  disk(.585,.049,.104,ink,.146)
  for(const i of [-1,1]){
   k.rod(V(.145*i,.068,.141),V(.105*i,.513,.144),.021,'plain',0x534533)
   b(i*.075,.65,0,.023,.08,.031,ink)
  }
  b(0,.691,0,.175,.027,.038,ink)
  for(const h of [.058,.437])disk(h,.027,.221,ink,.204)
  break
 case 'can':
  b(0,.262,0,.371,.509,.174,red)
  b(0,.058,0,.388,.028,.19,ink)
  b(0,.486,0,.385,.021,.184,0x782619)
  for(const s of [-1,1]){
   k.rod(V(-.136,.251-.148*s,.087),V(.136,.251+.148*s,.087),.016,'plain',0x742618)
   b(.04+s*.086,.547,.001,.032,.072,.112,red)
  }
  b(.038,.578,.001,.196,.032,.113,red)
  k.rod(V(-.126,.516,0),V(-.126,.578,0),.047,'brass',ebony,.044,12)
  sign(group,'ДЛЯ ГЕНЕРАТОРА',.038,.577,.06,.188,.028,0,'#c6ac79','#382c1f')
  sign(group,'10 л',0,.423,.093,.122,.053,0,'#872c1b','#f4dab2')
  break
 case 'water':
  disk(0,.045,.042,0x4e8386,.052)
  disk(.045,.192,.052,0x648f8f)
  disk(.237,.058,.052,0xaabdb1,.019)
  disk(.295,.02,.019,0x314e59)
  for(const h of [.042,.056,.07,.207,.22,.233])disk(h,.007,.054,0x8cabaa)
  disk(.085,.107,.054,ivory)
  disk(.089,.023,.055,teal)
  sign(group,'ВОДА',0,.151,.056,.076,.032,0,'#f2e9c8','#315569')
  break
 case 'food':
  disk(0,.137,.093,0x794935)
  for(const y of [.004,.13])disk(y,.011,.097,steel,.097,'brass')
  disk(.14,.003,.082,0x535751)
  disk(.143,.003,.074,steel)
  sign(group,'КВАСОЛЯ',0,.072,.094,.145,.061,0,'#b46d31','#ffe5b4')
  break
 case 'ammo':
  b(0,.049,0,.213,.098,.142,0x4e5b38)
  b(0,.104,0,.218,.019,.145,aged)
  sign(group,'9 мм',0,.053,.072,.131,.05,0,'#34372b','#eee1a8')
  for(let i=0;i<5;i++) {
   const x=(i-2)*.026
   k.rod(V(x,.122,.044),V(x,.122,-.029),.008,'brass',brass,.008,10)
   k.rod(V(x,.122,-.029),V(x,.122,-.045),.007,'brass',0xc08344,.003,10)
  }
  break
 case 'letter': letter(group,0,.003,0,0);break
 case 'log':
  b(0,0,0,.293,.394,.014,0x574d3b)
  plane(group,.263,.368,0,0,.01,0,0,(c,w,h)=>{
   c.fillStyle='#e4d4aa';c.fillRect(0,0,w,h)
   c.fillStyle='#383b37';c.font='bold 67px monospace';c.fillText('ПОДОРОЖНІЙ ЛИСТ',146,154)
   c.font='italic 65px Georgia';c.fillText('Плюти',439,291)
   for(let j=0;j<18;j++)c.fillRect(50,322+j*54,900,3)
   for(const x of [50,273,609,948])c.fillRect(x,323,3,917)
   c.fillStyle='#763726';c.font='italic 61px Georgia';c.fillText('мама',350,421)
   c.strokeStyle='#46352c';c.lineWidth=8;c.beginPath();c.arc(731,1202,118,0,2*PI);c.stroke()
  })
  b(0,.185,.019,.126,.044,.017,steel,'brass')
  break
 case 'cache':
 case 'tools':
  b(0,.14,0,.662,.274,.388,0xb98851,'wood')
  b(0,.291,0,.685,.053,.401,0xc69c68,'wood')
  for(const s of [-1,1]) {
   b(.233*s,.16,0,.044,.321,.409,0x444738,'brass')
   b(.233*s,.248,.219,.062,.114,.023,brass,'brass')
  }
  if(id==='tools') {
   k.rod(V(-.184,.346,.097),V(.221,.346,-.072),.021,'wood',ivory)
   k.rod(V(.19,.346,-.154),V(.259,.346,.024),.032,'brass',steel,.041,9)
  } else satchelOnTop(k)
  break
 case 'nails':
  for(let i=0;i<4;i++){
   const x=-.125+.049*i
   k.box(x,.726,.012*i,.153,.062,1.246,'wood',i%2?0xd4ae72:0xac8256,PI*.5,1.414,.036*i)
  }
  b(-.089,.266,-.224,.34,.318,.235,0xb68e60,'wood')
  sign(group,'ЦВЯХИ',-.089,.271,-.343,.25,.089,PI,'#cdb389','#4c382b')
  for(const y of [.524,1.081])b(-.045,y,.025,.237,.056,.233,aged)
  for(let i=0;i<13;i++) {
   const x=-.217+.021*i
   k.rod(V(x,.411,-.224),V(x,.51,-.232+Math.sin(i)*.04),.005,'brass',steel)
  }
  break
 }
}

function satchelOnTop(k){
 k.box(.013,.392,0,.347,.152,.204,'plain',0xa99868)
 for(const x of [-.101,.101])k.box(x,.398,0,.034,.158,.217,'plain',ink)
}

export function furnish(scene,m) {
 const shell=room(scene,m)
 const layers=[]
 for(const {id,x,z,y} of items){
  const root=new T.Group(), kit=new Kit(root,m)
  const ground=height(x,z)
  const top={radio:.83,water:.835,letter:.80,med:.90,ammo:.94,food:.94,log:y,can:ground+.068,pack:ground+.013,tools:ground+.061}
  root.position.set(x,top[id]??ground,z)
  root.rotation.y=({radio:1.213,water:1.28,letter:1.26,med:-.27,ammo:-1.58,food:-1.81,
   log:PI/2,can:.42,engine:1.27,pack:.67,cache:1.17,bank:-1.34,tools:.21})[id]??0
  const update=props(id,root,kit)
  kit.finish()
  const sizes={can:[.58,.47],pack:[.95,.55],engine:[1.72,1.15],tools:[.86,.54],radio:[.786,.276],med:[.584,.315],food:[.311,.311],ammo:[.348,.242],water:[.17,.17]}
  if(sizes[id])contact(root,m,[[0,.003,0,...sizes[id]]])
  scene.add(root)
  layers.push({root,id,update,lift:update?null:collect(id,root,sizes[id]?.[1])})
 }
 return (state,hand)=>{
  const p=state.p
  shell.visible=!p||Math.hypot(p.x-15,p.z)<38
  for(const {root,id,update,lift} of layers){
   if(lift){lift(state,hand,34);continue}
   root.visible=!state.taken[id]&&(!p||Math.hypot(p.x-root.position.x,p.z-root.position.z)<(id==='engine'?72:34))
   if(root.visible&&update)update(state.time??0,state.power,state.broadcast,hand?.contact?.id===id?hand.interact:0,state)
  }
 }
}


// Project small contact shadows onto the receiving plane. One draw for the
// room keeps these marks inexpensive with shadows disabled on mobile.
function contact(parent,m,spots){
 if(!m.contact){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,.88],[.38,.74],[.71,.21],[1,0]])g.addColorStop(r,'rgba(12,7,4,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  m.contact=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false})
 }
 const pos=[],uv=[]
 for(const [x,y,z,w,d,yaw=0] of spots) {
  for(const [u,v] of [[0,0],[1,1],[1,0],[0,0],[0,1],[1,1]]) {
   const a=(u-.5)*w,b=(v-.5)*d
   pos.push(x+a*Math.cos(yaw)+b*Math.sin(yaw),y+.001,z+b*Math.cos(yaw)-a*Math.sin(yaw))
   uv.push(u,v)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 parent.add(new T.Mesh(g,m.contact))
}

function upholstery(scene,k) {
 const velvet=0x445853,edge=0x29372d
 const rounded=(x,y,z,w,h,d,c,rx=0,rz=0)=>{
  const g=new T.BoxGeometry(w,h,d,9,8,9),p=g.attributes.position
  const radius=Math.min(w,h,d)*.295
  for(let i=0;i<p.count;i++){
   const a=V().fromBufferAttribute(p,i)
   const c=V(w/2-radius,h/2-radius,d/2-radius)
   const core=a.clone().clamp(c.clone().negate(),c)
   a.sub(core).normalize().multiplyScalar(radius).add(core)
   a.y+=.007*Math.sin(a.x*17+a.z*9)
   p.setXYZ(i,a.x,a.y,a.z)
  }
  g.computeVertexNormals()
  const q=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.98}))
  q.receiveShadow=q.castShadow=true
  q.position.set(x,y,z);q.rotation.set(rx,0,rz)
  scene.add(q)
 }
 k.box(16,.274,4.455,3.195,.218,.807,'oak',0x99795b)
 k.box(16,.32,4.041,3.21,.084,.043,'plain',edge)
 for(const s of [-1,1]) {
  for(const z of [4.139,4.751])k.box(16+s*1.428,.172,z,.136,.135,.108,'oak',aged)
  rounded(16+1.482*s,.544,4.446,.286,.536,.833,velvet)
  k.rod(V(16+1.482*s,.747,4.015),V(16+1.482*s,.747,4.886),.146,'plain',edge,.146,16)
 }
 for(let i=0;i<3;i++) {
  const x=15.11+i*.89
  rounded(x,.454,4.358,.889,.196,.674,velvet)
  rounded(x,.719,4.738,.895,.78,.232,velvet,.128)
  for(const s of [-1,0,1]){
   const u=x+s*.243
   k.rod(V(u,.826,4.638),V(u,.826,4.615),.016,'plain',edge,.014,10)
  }
  k.rod(V(x-.42,.472,4.018),V(x+.42,.472,4.018),.006,'plain',0x728473)
 }
 rounded(15.036,.804,4.36,.552,.563,.205,0x914a34,.41,-.37)
 rounded(15.467,.664,4.172,.508,.386,.198,0x847454,.82,.26)
 const runner=plane(scene,.697,1.721,0,0,0,0,0,(c,w,h)=>{
  c.fillStyle='#917544';c.fillRect(0,0,w,h)
  for(let i=0;i<h;i+=277){
   c.fillStyle='#574233';c.fillRect(0,i,w,52)
   c.fillStyle='#c2a974';c.fillRect(0,i+75,w,21)
  }
  for(let i=0;i<w;i+=277){
   c.fillStyle='rgba(37,49,44,.65)';c.fillRect(i,0,57,h)
   c.fillStyle='#c2a974';c.fillRect(i+88,0,18,h)
  }
 })
 const g=new T.PlaneGeometry(.697,1.721,32,40),p=g.attributes.position,uv=g.attributes.uv
 for(let i=0;i<p.count;i++){
  const u=uv.getX(i),v=uv.getY(i)
  const edge=Math.sin(u*PI*8+v*5)*.023
  const y=v<.22?.177+1.795*v:v<.587?.572:.572+(v-.587)*1.343
  const z=v<.22?3.983: v<.587?3.983+(v-.22)*1.573:4.56+.258*(v-.587)
  p.setXYZ(i,16.169+u*.685-.122*v,y+edge,z+edge)
 }
 g.computeVertexNormals()
 runner.geometry.dispose();runner.geometry=g;runner.material.side=T.DoubleSide
}

function runner(scene) {
 const cloth=plane(scene,.538,1.113,0,0,0,0,0,(c,w,h)=>{
  c.fillStyle='#d0ba8e';c.fillRect(0,0,w,h)
  c.fillStyle='rgba(86,64,40,.22)'
  for(let x=0;x<w;x+=4)c.fillRect(x,0,2,h)
  for(let y=0;y<h;y+=6)c.fillRect(0,y,w,2)
  for(const y of [120,1659]) {
   for(const j of [0,18,190,208]){
    c.fillStyle=j===18||j===190?'#4f4133':'#843524'
    c.fillRect(0,y+j,w,11)
   }
   for(let j=0;j<10;j++)for(let k=0;k<6;k++)for(const s of [-1,1]){
    const x=j*100+43
    c.fillStyle=k===2?'#4f4133':'#913522'
    c.fillRect(x+s*k*9,y+47+k*11,13,16)
    c.fillRect(x+s*k*9,y+149-k*11,13,16)
    c.fillRect(x-5,y+92,26,26)
   }
  }
 })
 const g=new T.PlaneGeometry(.538,1.113,28,30),p=g.attributes.position,uv=g.attributes.uv
 for(let i=0;i<p.count;i++){
  const u=uv.getX(i),v=uv.getY(i)
  const r=Math.sin(PI*9*u+.76*v)
  const x=v<.331?12.724+r*.009:12.724-(v-.331)*1.108
  const y=v<.331?.462+1.116*v+r*.006:.833+.002*r
  p.setXYZ(i,x,y,-2.791+u*.534-.019*v)
 }
 g.computeVertexNormals();cloth.geometry.dispose();cloth.geometry=g;cloth.material.side=T.DoubleSide
}
