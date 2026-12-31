import {height,roadX,fenceX} from './terrain.js'
import {PI,V,rng} from './materials.js'
import {width,west,entrances,driveway} from './street.js'
import {segment} from './physics.js'

const granite=0xffd4c6, cap=0xd9c3a9, ebon=0x96664d, oak=0xab795b, iron=0x3e3b34
const rand=rng(1986)
export function pier(k,b){
 const style=b.style
 if(['tin','umber','green','blue','pale','oldGate','greyGate','plaster'].includes(style))return
 const x=b.x-b.cos*b.w/2,z=b.z+b.sin*b.w/2,y=height(x,z)
 const pale=style==='lime',wood=style==='larch',red=style==='honey'||style==='ironwork',w=red?.34:pale?.32:.426
 const h=pale?2.06:2.23
 k.box(x,y+h/2-.17,z,w,h+.32,w,red?'brick':pale?'lime':wood?'stone':'cobble',red?0xcb6448:pale?0xfffdea:wood?0xd7cbb4:granite,b.yaw)
 k.box(x,y+h,z,w+.1,.08,w+.1,'stone',red?0xb86a51:cap,b.yaw)
 if(pale||wood||red){
  for(const side of [-1,1])k.box(x+b.cos*side*w*.26,y+h+.085,z-b.sin*side*w*.26,w*.66,.041,w+.08,'brass',red?0x974b36:0x554f48,b.yaw,0,-side*.42)
 }
 if(b.side===1&&['solid','coach','arch'].includes(style)){
  const X=x-.39
  k.rod(V(x,y+1.81,z),V(X,y+1.81,z),.029,'brass',iron)
  k.rod(V(X,y+1.47,z),V(X,y+1.68,z),.061,'lit',0xffd4a0,.11,6)
  for(const a of [-1,1])for(const c of [-1,1])k.rod(V(X+.054*a,y+1.47,z+.054*c),V(X+.087*a,y+1.68,z+.087*c),.011,'brass',iron)
  k.rod(V(X,y+1.68,z),V(X,y+1.81,z),.16,'brass',iron,.03,6)
  k.rod(V(X,y+1.41,z),V(X,y+1.48,z),.023,'brass',iron,.09,6)
 }
}
export function fencePanel(a,b){
 const {w,style:s,hi}=b,y=height(b.x,b.z),h=hi-y
 const box=(x,t,v,width,l,d,m,c,tilt=0)=>a.box(x,y+t,v,width,l,d,m,c,0,0,tilt)
 if(s==='arch'||s==='coach'||s==='wicket'){
  const arch=s==='arch',gate=s==='wicket',pairs=gate?1:2
  const top=x=>gate?2.01:arch?2.48-.53*(2*x/w)**2:2.07
  const panelW=w/(pairs*2),n=gate?8:32
  for(let i=0;i<n;i++){
   const x=((i+.5)/n-.5)*w,t=top(x)
   box(x,(t+.068)/2,0,w/n+.001,t-.068,.104,'wood',i%3===1?0xca9065:0xbb805c)
   if(i%2===0){
    const r=2*x/w
    box(x+w/n/2,t,.018,2*w/n+.007,.136,.18,'wood',ebon,arch?-.39*r:0)
   }
  }
  for(let i=0;i<=pairs*2;i++){
   const u=i*panelW-w*.5,t=top(u)
   box(u,t/2+.04,0,.124,t-.065,.16,'wood',ebon)
   for(const l of [.23,.91,1.55])box(u,l,.106,.065,.065,.025,'brass',0xbd8960)
   if(i===pairs*2)break
   const x=u+panelW/2
   for(const l of [.173,.91,1.56]){
    box(x,l,0,panelW,.129,.167,'wood',ebon)
    if(l===.91)box(x,l,.093,panelW-.22,.043,.02,'brass',0x775339)
   }
   for(const l of [.535,1.24]){
    const sign=x>0?-1:1
    box(x,l,.063,Math.hypot(.5,panelW-.22),.046,.022,'wood',oak,sign*Math.atan2(.5,panelW-.22))
   }
  }
  if(gate){
   for(const f of [-1,1]){
    box(.43,1.2,.10*f,.13,.28,.071,'brass',iron)
    box(.35,1.26,.15*f,.24,.044,.047,'brass',0xe7b883)
   }
  }
 }else if(s==='granite'||s==='larch'){
  const main=s==='granite'
  box(0,.13,0,w,.67,.26,main?'cobble':'stone',main?granite:0xd7cbb4)
  box(0,.485,0,w,.06,.28,'stone',cap)
  for(let i=0;i<9;i++)box(0,.57+i*.157,0,w,.148,.112,'wood',main?[0x91654c,0x805846,0x744e3b][i%3]:0x837364)
  for(const f of [-1,1]){
   box(f*w*.442,1.2,0,.107,1.49,.15,'wood',ebon)
   if(main)a.box(0,y+1.977,f*.091,w,.066,.248,'roof',0x817367,0,f*.47)
  }
  box(0,main?2.052:1.904,0,w,.046,.232,'brass',0x635146)
 }else if(['solid','lime','cream','plaster','ironwork'].includes(s)){
  const curve=s==='ironwork',H=curve?1.37:h
  box(0,H/2-.1,0,w,H+.2,.23,s==='solid'||curve?'cobble':s==='plaster'?'stone':'lime',s==='solid'?granite:curve?0xe5e0ce:s==='cream'?0xffe4bf:0xfffbee)
  box(0,H+.03,0,w,.072,.31,'stone',s==='solid'?cap:0x76685b)
  if(curve)for(let i=0;i<18;i++){
   const x=(i/17-.5)*w,l=.47+.33*(x*2/w)**2
   box(x,H+l*.5,0,.032,l,.038,'brass',iron)
   box(x,H+l,0,w/17+.02,.041,.05,'brass',iron,.33*x)
  }
 }else if(['tin','sheet','brown','umber','blue','greyGate'].includes(s)){
  const c={tin:0x989994,sheet:0x817664,brown:0x7c5040,umber:0x5b4035,blue:0x497fab,greyGate:0xd9d5c7}[s]
  const gate=s==='brown'||s==='greyGate'
  box(0,h*.5-.07,0,w,h+.13,.102,'stone',c)
  const n=Math.floor(w/.174)
  if(s!=='tin'&&!gate)for(let i=0;i<n;i++) box(w*((i+.5)/n-.5),h*.5,b.side*.061,.049,h,.042,'brass',c)
  box(0,h,0,w,.047,.14,'brass',c)
  box(-w*.5,h*.5,0,.087,h+.13,.18,'brass',iron)
  if(gate){
   box(0,h*.5,0,.043,h,.137,'brass',iron)
   box(.23,1.19,.089*b.side,.20,.292,.093,'brass',0x4a4842)
  }
 }else{
  const old=s==='pale'||s==='oldGate',wave=s==='honey',n=Math.ceil(w/(wave?.114:.151))
  for(const l of [.39,h-.45])box(0,l,0,w,.099,.127,'wood',old?0x8a8175:ebon)
  if(wave)box(0,.053,0,w,.38,.18,'stone',0xc8967c)
  for(let i=0;i<n;i++){
   const f=(i+.5)/n,r=rand()-.5
   const top=h+(wave?.22*Math.cos(f*2*PI+PI):old?.19*r:.02*r)
   const c=old?[0xa29281,0x7b8072,0x928673][i%3]:s==='green'?0x518a68:wave?0xc08a53:0x805337
   box((f-.5)*w,top*.5+.05,b.side*.075,w/n-(old?.019:.027),top-.12,.066,'wood',c,old?r*.11:0)
  }
 }
}

export function kerbs(k){
 function strip(x,z,u,v,w,h,l,m,c){
  const b=segment([x,z],[u,v],w),y=height(x,z),dy=height(u,v)-y
  k.box(b.x,y+dy*.5+h,b.z,b.w+.011,l,w,m,c,b.yaw,0,Math.atan2(dy,b.w))
 }
 for(const side of [-1,1]){
  const edge=z=>roadX(z)+side*(width(z)*.5+.06)
  for(let z=-127;z<123;z+=1){
   if(driveway(side,z+.5))continue
   const white=side===1&&z>=-46&&z<54
   if(white||side===-1&&z>-78&&z<20){
    strip(edge(z),z,edge(z+1),z+1,.154,.055,.24,'stone',white?0xfffdef:0xa2a298)
    if(white)strip(edge(z)+.65,z,edge(z+1)+.65,z+1,1.15,.03,.055,'peat',0x998673)
   }
  }
 }
 for(const [s,a,b,d] of entrances){
  const X=s>0?fenceX:west
  const limit=z=>X(z)+s*(d+.2),edge=z=>roadX(z)+s*width(z)*.47
  const n=Math.ceil(b-a)
  for(let i=0;i<n;i++){
   const z=a+(i+.5)*(b-a)/n
   strip(edge(z),z,limit(z),z,(b-a)/n+.01,-.008,.149,d===3?'stone':'paver',0xe2e0d7)
  }
 }
 strip(6.45,7.55,10.13,7.55,6.95,.002,.13,'paver',0xc1c5c2)
 strip(6.84,7.38,6.84,0,1.63,.014,.146,'paver',0xd6cec0)
 const x=3.57,z=10.21
 k.rod(V(x,.061,z),V(x,.084,z),.31,'brass',0x574434,.31,28)
 for(let i=-4;i<=4;i++)k.box(x,.088,z+i*.05,.52-.011*i*i,.006,.018,'brass',0x786454)
 for(let i=0;i<46;i++){
  const z=rand()*196-104
  const x=roadX(z)+width(z)*(.248+rand()*.1),l=.17+rand()*.62
  for(let j=0;j<4;j++)strip(x+Math.sin(j*3+i)*.033,z+j*l,x+Math.sin((j+1)*3+i)*.033,z+(j+1)*l,.011,.081,.005,'plain',0x393732)
 }
}
