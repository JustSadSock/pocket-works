import {height,roadX,fenceX} from './terrain.js'
import {PI,V,rng} from './materials.js'
import * as T from './three.js'
import {roadY,lipX,width,west,entrances,driveway} from './street.js'
import {segment} from './physics.js'

const granite=0xe6d0bf, cap=0xc6b8a1, iron=0x403b32
const rand=rng(1986)
const timber=[0xba8d6b,0xbd8f6d,0xac8469,0xbb8a67,0xb5896d,0xb07f64]
const faded=[0xbcb1a2,0xa2a696,0xae9e89,0xabaa95,0xb2a18c,0x93927e]
const sheetColors={tin:0xaaa99b,sheet:0xa3947f,brown:0x7b5447,umber:0x764e40,blue:0x5883a1,greyGate:0xcccbba}

export function pier(k,b){
 const s=b.style
 if(['tin','umber','green','blue','pale','oldGate','greyGate','plaster'].includes(s))return
 const pale=s==='lime'||s==='cream',wood=s==='larch',red=s==='honey'||s==='ironwork'
 const w=red?.34:pale?.315:wood?.37:.418
 const h=pale?2.07:wood?2.135:2.23
 const mat=red?'brick':pale||wood?'lime':'cobble'
 const hue=red?0xe7b19a:s==='cream'?0xffe3bf:pale?0xf0eddb:wood?0xd9c8ab:granite
 function post(offset,lantern){
  const x=b.x+b.cos*offset,z=b.z-b.sin*offset,y=height(x,z)
  const seed=rng(Math.round(131*x+2039*z))
  const u=seed(),v=seed(),age=.88+seed()*.16
  const start=new Map()
  if(k.batches)for(const mesh of k.batches.values())if(mesh.k===mat||mesh.k==='stone')start.set(mesh,mesh.p.length)
  const block=(elevation,size,t,m,c)=>k.box(x,y+elevation,z,size,t,size,m,c,b.yaw)
  block(h/2-.18,w,h+.34,mat,hue)
  block(.018,w+.038,.355,wood?'lime':'stone',wood?0xcdb799:pale?0xb8b09e:red?0xae7f6a:0x968777)
  block(h-.067,w+.028,.056,'stone',wood?0xaa967e:0x94826c)
  block(h-.006,w+.086,.079,'stone',red?0xb86a51:cap)
  if(pale||red){
   for(const side of [-1,1])k.box(x+b.cos*side*w*.31,y+h+.08,z-b.sin*side*w*.31,w*.69,.031,w+.113,'brass',red?0x974b36:0x554f48,b.yaw,0,-side*.41)
  }else if(wood)block(h+.045,w+.098,.032,'brass',0x68594b)
  else block(h+.049,w+.042,.044,'stone',0xd4c0a9)
  // Keep the courses level. Offset stonework along each pier so successive
  // posts don't share identical cracks, including the two faces by the leaf.
  if(k.batches)for(const mesh of k.batches.values()){
   if(mesh.k!==mat&&mesh.k!=='stone')continue
   const {p,uv,c}=mesh
   for(let i=start.get(mesh)||0;i<p.length;i+=3){
    uv[i*2/3]+=u
    if(mesh.k!=='lime'&&mesh.k!=='brick')uv[i*2/3+1]+=v
    const damp=age*(p[i+1]<y+.2?.68:1)
    c[i]*=damp;c[i+1]*=damp;c[i+2]*=damp
   }
  }
  if(!lantern)return
  const X=x-.39
  k.box(x-.217,y+1.71,z,.04,.28,.108,'brass',iron)
  k.rod(V(x,y+1.81,z),V(X,y+1.81,z),.024,'brass',iron)
  k.rod(V(X,y+1.47,z),V(X,y+1.68,z),.061,'lit',0xffd4a0,.11,6)
  for(const a of [-1,1])for(const c of [-1,1])k.rod(V(X+.054*a,y+1.47,z+.054*c),V(X+.087*a,y+1.68,z+.087*c),.011,'brass',iron)
  k.rod(V(X,y+1.68,z),V(X,y+1.81,z),.16,'brass',iron,.03,6)
  k.rod(V(X,y+1.66,z),V(X,y+1.683,z),.135,'brass',iron,.142,6)
  k.rod(V(X,y+1.41,z),V(X,y+1.48,z),.023,'brass',iron,.09,6)
 }
 post(-b.w/2,b.side===1&&['solid','coach','arch'].includes(s))
 // The pedestrian leaf swings in the gap between the two fixed wall runs.
 const end=b.z-b.sin*b.w/2
 if(s==='solid'&&entrances.some(([side,a,c])=>side===b.side&&end>a&&end<(a+c)/2))post(b.w/2-.167,false)
}

export function fencePanel(a,b){
 const {style:s,hi}=b,y=height(b.x,b.z),h=hi-y
 // Keep the collision hinge in place while clearing the stone jamb at the latch.
 const inset=s==='wicket'?.1:0,w=b.w-2*inset
 const roll=rng(Math.round(b.z*11387)^Math.round(b.x*56123))
 const pick=colors=>colors[Math.floor(roll()*colors.length)]
 const u0=roll()*2,v0=roll()*2
 const side=b.side||1
 // Shape and tint the new vertices at bake time. Distant fixed panels only
 // receive boxes through the shared scenery writer and need no extra batches.
 function box(x,t,z,width,l,d,m,c,tilt=0,profile=''){
  const start=a.batches?.get(m)?.p.length||0
  a.box(x-inset,y+t,z,width,l,d,m,c,0,0,tilt)
  const mesh=a.batches?.get(m)
  if(!mesh)return
  const {p,n,uv,c:colors}=mesh,wood=m==='wood',sheet=m==='metal'
  const cross=wood&&width>l,shift=wood?roll():0,grain=wood?roll():0
  const patina=.9+roll()*.14
  for(let i=start,j=start*2/3;i<p.length;i+=3,j+=2){
   const u=uv[j],v=uv[j+1],alt=p[i+1]-y
   uv[j]=u0+(cross?v:u)+shift
   uv[j+1]=(m==='lime'?0:v0)+(cross?-u:v)+grain
   const damp=patina*(.65+.35*Math.max(0,Math.min(1,alt*1.65)))
   // Neutralise the dark green tint of the painted-metal scan in linear space.
   const light=sheet?(profile==='fold'?1.62:1.23):1
   colors[i]*=damp*light*(sheet?5.55:1)
   colors[i+1]*=damp*light*(sheet?4.5:1)
   colors[i+2]*=damp*light*(sheet?10.9:1)
   if(profile==='lap'){
    const lower=alt<t
    p[i+2]+=Math.sign(p[i+2])*(lower?.013:-.004)
    if(n[i+2]){n[i+1]=.102;n[i+2]*=.995}
    if(n[i+1]<0){colors[i]*=.44;colors[i+1]*=.44;colors[i+2]*=.44}
   }else if(profile==='fold'){
    const outer=(p[i+2]-z)*side>0
    p[i]=x+(p[i]-x)*(outer?.55:1)
    if(n[i]){n[i]*=.812;n[i+2]=side*.584}
   }else if(profile==='arch'){
    if(alt>t)p[i+1]=y+2.48-.53*(2*p[i]/w)**2
   }else if(profile==='crown'){
    if(alt>t)p[i+1]=y+h+.22*Math.cos(2*PI*p[i]/w)
   }
  }
 }
 if(s==='arch'||s==='coach'||s==='wicket'){
  const arch=s==='arch',gate=s==='wicket',bays=gate?1:4
  const top=x=>gate?2.01:arch?2.48-.53*(2*x/w)**2:2.07
  const panelW=w/bays,n=gate?10:Math.ceil(w/.148)
  const rail=0xa3795a
  // Recessed tongues keep daylight out while the plank edges stay legible.
  box(0,.89,0,w-.01,1.992,.058,'wood',0x463124)
  for(let i=0;i<n;i++){
   const x=((i+.5)/n-.5)*w,t=top(x)
   const sill=Math.min(.065,height(b.x+b.cos*(x-inset),b.z-b.sin*(x-inset))-y+.04)
   box(x,(t+sill)/2,0,w/n+(arch?.001:-.002),t-sill,.095+roll()*.006,'wood',pick(timber),0,arch?'arch':'')
  }
  const segments=arch?18:1
  for(let i=0;i<segments;i++){
   const u=i*w/segments-w*.5,l=w/segments,rise=top(u+l)-top(u)
   box(u+l*.5,top(u)+rise*.5-.027,0,Math.hypot(l,rise)+.014,.121,.17,'wood',rail,Math.atan2(rise,l))
  }
  for(let i=0;i<=bays;i++){
   const u=i*panelW-w*.5,t=top(u)
   box(gate?u-Math.sign(u)*.058:u,t/2,0,.121,t-.121,.16,'wood',rail)
   if(i===bays)break
   const x=u+panelW/2
   for(const l of [.16,.87,1.56]){
    box(x,l,0,panelW-.09,.102,.136,'wood',rail)
    box(x,l+.057,0,panelW-.1,.018,.119,'wood',0xc09c75)
   }
  }
  for(const face of [-1,1]){
   for(const end of gate?[-1]:[-1,1]){
    for(const l of [.16,1.56]){
     const base=end*(w/2-(gate?.07:.154))
     box(base-end*.176,l,.080*face,.429,.049,.029,'brass',iron)
     box(base-end*.391,l,.080*face,.056,.056,.029,'brass',iron,PI/4)
     for(const d of [.07,.31])box(base-end*d,l,.099*face,.021,.021,.012,'brass',0x897157,PI/4)
    }
   }
   if(gate){
    box(.425,1.19,.067*face,.096,.241,.042,'brass',iron)
    const grip=(x,d)=>V(x-inset,y+1.235,d*face)
    a.rod(grip(.425,.085),grip(.425,.103),.043,'brass',0x896744,.036)
    a.rod(grip(.425,.1),grip(.425,.145),.021,'brass',0x9b764c,.017)
    a.rod(grip(.443,.143),grip(.274,.143),.019,'brass',0xd7a26b,.015)
    a.rod(grip(.28,.143),grip(.261,.143),.021,'brass',0x98663a,.019)
    for(const l of [1.1,1.28])box(.425,l,.09*face,.012,.012,.006,'brass',0x877057)
   }else{
    box(.022,1.24,.108*face,.028,.241,.026,'brass',0x8d7048)
    for(const l of [1.13,1.35])box(.022,l,.097*face,.045,.037,.046,'brass',iron)
   }
  }
 }else if(s==='granite'||s==='larch'){
  const main=s==='granite',foot=main?.494:.421
  const top=main?1.956:2.031
  box(0,foot*.5-.18,0,w,foot+.34,.26,main?'cobble':'lime',main?granite:0xd3bd9b)
  box(0,foot,0,w,.069,.284,'stone',cap)
  const pitch=(top-foot)/9
  for(let i=0;i<9;i++){
   const c=main?pick([0xa17359,0x976b54,0x946650,0x906450]):pick([0xb99c83,0x9f816b,0xa58c73,0xc5a788])
   box(0,foot+(i+.5)*pitch,0,w+.012,pitch+.012,.115,'wood',c,(roll()-.5)*.001,'lap')
  }
  for(const f of [-1,1]){
   box(f*(w*.5-.23),(top+foot)*.5,0,.073,top-foot+.008,.163,'wood',main?0x815844:0x6f5646)
   if(main)a.box(0,y+1.977,f*.091,w,.066,.248,'roof',0x817367,0,f*.47)
  }
  box(0,main?2.052:top,0,w,.046,.218,'stone',main?0x745b46:0x5b493b)
 }else if(['solid','lime','cream','plaster','ironwork'].includes(s)){
  const curve=s==='ironwork',H=curve?1.37:h
  const type=s==='solid'||curve?'cobble':s==='plaster'?'stone':'lime'
  const color=s==='solid'?granite:curve?0xe5e0ce:s==='cream'?0xffe4bf:0xf5f0dc
  box(0,H/2-.17,0,w,H+.34,.23,type,color)
  box(0,.012,0,w,.37,.265,'stone',s==='solid'?0x9d8a78:0xbcb3a0)
  box(0,H-.019,0,w,.065,.279,'stone',0x675548)
  box(0,H+.029,0,w,.061,.336,'stone',s==='solid'?cap:0x736759)
  if(curve)for(let i=0;i<18;i++){
   const x=(i/17-.5)*w,l=.47+.33*(x*2/w)**2
   box(x,H+l*.5,0,.032,l,.035,'brass',iron)
   box(x,H+l,0,w/17+.02,.041,.05,'brass',iron,.33*x)
  }
 }else if(sheetColors[s]){
  const c=sheetColors[s],gate=s==='brown'||s==='greyGate'
  const n=Math.round(w/(s==='tin'?.232:.173))
  const finish=a.batches?'metal':'stone'
  box(0,h*.5-.113,0,w+.006,h+.22,.082,finish,c)
  if(!gate)for(let i=0;i<n;i++){
   const x=w*((i+.5)/n-.5)
   box(x,h*.5-.08,side*.053,.086,h+.154,.029,finish,c,0,'fold')
   if(i%6===1)for(const t of [.39,h-.34])box(x,t,side*.071,.018,.018,.01,finish,0x877c6e,PI/4)
  }
  box(0,h,0,w,.043,.154,finish,c)
  box(-w*.5,h*.5-.072,0,.067,h+.22,.174,finish,0x51473e)
  if(gate){
   for(const l of [.18,h-.12])box(0,l,0,w,.073,.134,finish,c)
   box(0,h*.5,0,.043,h,.137,finish,0x4d4236)
   box(.23,1.19,.089*side,.14,.247,.083,finish,0x4a4842)
  }
 }else{
  const old=s==='pale'||s==='oldGate',wave=s==='honey',n=Math.ceil(w/(wave?.114:.151))
  for(const l of [.39,h-.45])box(0,l,0,w,.099,.113,'wood',old?0x837866:0x905c46)
  if(wave)box(0,.011,0,w,.464,.18,'stone',0xbb866e)
  if(old)box(-w*.5,h*.46,0,.11,h+.19,.154,'wood',0x837364)
  for(let i=0;i<n;i++){
   const f=(i+.5)/n,r=roll()-.5
   const top=h+(wave?.22*Math.cos(f*2*PI+PI):old?.159*r:.034*r)
   const c=old?pick(faded):s==='green'?0x79ad7b:wave?0xeeb674:0x896047
   const width=w/n-(old?.011+roll()*.023:.027)
   const lean=old?r*.045:0
   box((f-.5)*w,top*.5+.05,side*.082,width,top-.12,.062,'wood',c,lean,wave?'crown':'')
  }
 }
}

export function kerbs(k){
 // Connecting ribbons are sampled along both sides of the drive. A single
 // rotated box floats at one end or cuts into the grade on a sloping road.
 const groups=new Map()
 function pave(mat,clr,start,end,left,right,rise,scale){
  let a=groups.get(mat)
  if(!a){a={p:[],uv:[],c:[],ix:[]};groups.set(mat,a)}
  const base=a.p.length/3,rows=Math.ceil((end-start)*3),cols=9
  const tint=new T.Color(clr)
  for(let j=0;j<=rows;j++){
   const z=start+(end-start)*j/rows,u=left(z),v=right(z)
   for(let i=0;i<=cols;i++){
    const f=i/cols,x=u+(v-u)*f,y=height(x,z)+rise(f,x,z)
    const occ=.76+.24*Math.min(1,Math.min(f,1-f)*6)
    a.p.push(x,y,z)
    a.c.push(tint.r*occ,tint.g*occ,tint.b*occ)
    a.uv.push(x/scale,-z/scale)
    if(i<cols&&j<rows){
     const n=base+j*(cols+1)+i
     a.ix.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2)
    }
   }
  }
 }
 function strip(x,z,u,v,w,h,l,m,c,ground=height){
  const b=segment([x,z],[u,v],w),y=ground(x,z),dy=ground(u,v)-y
  k.box(b.x,y+dy*.5+h,b.z,Math.hypot(b.w,dy)+.003,l,w,m,c,b.yaw,0,Math.atan2(dy,b.w))
 }
 for(const side of [-1,1]){
  const edge=z=>lipX(side,z)+side*.059
  for(let z=-136;z<130;z++){
   if(driveway(side,z+.5))continue
   const verge=side===1?z>=-119&&z<54:z>-40&&z<20
   if(verge){
    const worn=rand()*.019
    const kerbColour=side===1?0xd6cfbd:0xb7b4a9
    strip(edge(z),z,edge(z+1),z+1,.147,.038-worn,.231,'stone',kerbColour)
   }
  }
 }
 for(const [a,b] of [[-112,-85],[-79,-44]]){
  pave('stone',0xe3e0d9,a,b,west,z=>west(z)+.68,()=>.105,1.42)
  pave('stone',0xead9bf,a,b,z=>west(z)+.654,z=>lipX(-1,z)+.05,(t)=>.069-.017*t,1.82)
  for(let z=a;z<b;z++)strip(west(z)+.68,z,west(z+1)+.68,z+1,.062,.023,.166,'stone',0xb4a68d)
 }
 // End the kerb at each recessed entrance. Shoulder joints flare slightly.
 for(const [s,a,b,d] of entrances){
  const X=s>0?fenceX:west
  const limit=z=>X(z)+s*(d+.22),edge=z=>lipX(s,z)-s*.046
  const mat=d||a>80?'stone':'paver'
  pave(mat,d?0xe1d4bf:a>80?0xab9682:a===6.5?0xe6ded4:0xc6c0b8,
    a,b,s>0?edge:limit,s>0?limit:edge,
    f=>.061+.029*(s>0?f:1-f),d?2.5:1.75)
 }
 pave('paver',0xc1c5c2,4.05,11.02,()=>4.79,()=>10.13,()=>.083,1.75)
 pave('paver',0xc1c5c2,-.83,5.13,()=>6.015,()=>7.66,()=>.084,1.75)
 for(const [name,a] of groups){
  const g=new T.BufferGeometry()
  for(const [name,array,count] of [['position',a.p,3],['uv',a.uv,2],['color',a.c,3]])g.setAttribute(name,new T.Float32BufferAttribute(array,count))
  g.setIndex(a.ix);g.computeVertexNormals()
  const mat=k.m[name].clone();mat.vertexColors=true
  const obj=new T.Mesh(g,mat);obj.receiveShadow=true;k.root.add(obj)
 }
 // Kerbed tree pit in the gravel apron at the bend.
 const px=west(-80)+.51,pz=-80
 for(let i=0;i<4;i++){
  const a=i*PI*.5+.35
  const dx=Math.cos(a),dz=Math.sin(a)
  strip(px+dx,pz+dz,px-dz,pz+dx,.093,.089,.167,'stone',0xc2b8a7)
 }
 const seed=rng(1980)
 for(let i=0;i<96;i++){
  const a=seed()*PI*2,r=.29+.31*seed()
  const x=px+Math.cos(a)*r,z=pz+Math.sin(a)*r
  k.box(x,height(x,z)+.138,z,.048,.026,.093,'plain',i%2?0x4b6325:0x72752b,a,.3+seed(),seed()-.5)
 }
 // Set the drain flush with the sloping apron.
 const x=3.57,z=10.21,y=height(x,z)+.082
 const dx=(height(x+.3,z)-height(x-.3,z))/.6,dz=(height(x,z+.3)-height(x,z-.3))/.6
 const up=V(-dx,1,-dz)
 k.rod(V(x,y,z).addScaledVector(up,-.092),V(x,y,z).addScaledVector(up,.006),.302,'brass',0x504639,.302,28)
 for(let i=-4;i<=4;i++)k.box(x,y+.012+i*dz*.05,z+i*.05,.52-.011*i*i,.008,.018,'brass',0x756c5c,0,-Math.atan(dz),Math.atan(dx))
 for(let i=0;i<41;i++){
  const z=rand()*234-118
  const u=(rand()>.55?1:-1)*(.24+rand()*.199),l=.082+rand()*.24
  let x=roadX(z)+width(z)*u
  for(let j=0;j<5;j++){
   const x1=x+(rand()-.5)*.078+roadX(z+(j+1)*l)-roadX(z+j*l)
   strip(x,z+j*l,x1,z+(j+1)*l,.007+rand()*.009,.004,.003,'plain',0x423d37,roadY)
   x=x1
  }
 }
}
