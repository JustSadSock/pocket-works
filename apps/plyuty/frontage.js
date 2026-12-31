import {height,roadX,fenceX} from './terrain.js'
import {Kit,PI,V,rng} from './materials.js'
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
 if(!b.posts)return
 const pale=s==='lime'||s==='cream',wood=s==='larch',red=s==='honey'||s==='ironwork'
 const mat=red?'brick':pale||wood?'lime':'cobble'
 const hue=red?0xe7b19a:s==='cream'?0xffe3bf:pale?0xf0eddb:wood?0xdbc9ac:granite
 function post({x,y,z,w,h},lantern){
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
  }else if(wood)block(h+.045,w+.098,.051,'stone',0xdac3a5)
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
 b.posts.forEach((p,i)=>post(p,i===0&&b.side===1&&['solid','coach','arch'].includes(s)))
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
   const light=sheet?(profile==='fold'?1.62:1.23):s==='larch'&&wood?1.86:1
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
  const main=s==='granite',foot=main?.494:.35
  const top=main?1.956:2.031
  box(0,foot*.5-.18,0,w,foot+.34,.26,main?'cobble':'lime',main?granite:0xd3bd9b)
  box(0,foot,0,w,.069,.284,'stone',cap)
  const count=main?9:5,pitch=(top-foot)/count
  for(let i=0;i<count;i++){
   const c=main?pick([0xa17359,0x976b54,0x946650,0x906450]):pick([0xd0c4ad,0xbfb2a5,0xd2bda7,0xcdbaa4])
   box(0,foot+(i+.5)*pitch,0,w+.012,pitch+.012,.115,'wood',c,(roll()-.5)*.001,'lap')
   if(!main){
    const t=foot+(i+1)*pitch
    box(0,t-.006,0,w,.014,.138,'wood',0x77665a)
    for(const side of [-1,1])for(const e of [-1,1])box(e*(w*.5-.33),t-.056,.066*side,.021,.021,.013,'brass',0x8a7767,PI/4)
   }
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
   if(w>1)box(.23,1.19,.089*side,.14,.247,.083,finish,0x4a4842)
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

// Gate vertices are local to a rotating leaf. The posts are baked at its
// closed transform even when the player resumes with the gate already open.
export function pedestrianGate(a,k,b){
 const {w,angle,ground:y,gateStyle:style}=b,h=b.hi-y
 const face=b.key==='home'?1:b.side, metal=b.material==='metal'
 const picket=style==='oldGate',dark=picket?0x756452:metal?0x565957:0x69513f
 const c=Math.cos(angle),s=Math.sin(angle),yaw=angle
 const latch=w/2-(b.key==='home'?.292:style==='coach'||style==='slats'?.307:.212)
 const post=(u,h,v)=>V(b.hinge.x+c*u+s*v,y+h,b.hinge.z-s*u+c*v)
 const ref={x:b.hinge.x+c*w*.5,z:b.hinge.z-s*w*.5,cos:c,sin:s}
 if(style==='wicket')fencePanel(a,{...b,...ref,style:'wicket'})
 else{
  for(const end of [-.052,w+.052]){
   const p=post(end,0,0)
   k.box(p.x,y+h*.5-.067,p.z,.135,h+.212,.17,'wood',dark,yaw)
   k.box(p.x,y+h+.06,p.z,.177,.044,.219,'brass',iron,yaw)
  }
  const ground=u=>{const p=post(u+w/2,0,0);return height(p.x,p.z)-y}
  const bottom=Math.max(.084,ground(-w/2)+.035,ground(w/2)+.035)
  const N=Math.round(w/(metal?.134:picket?.148:.119))
  const random=rng(style.length*4861+Math.floor(b.hi*10))
  const palette=style==='slats'?[0xa17f66,0x866750,0x9a8264]:picket?faded:timber
  const ring=(x,t,z,width,l,d,m,color,tilt=0)=>a.box(x,y+t,z*face,width,l,d,m,color,0,0,tilt)
  if(!picket)ring(0,(h+bottom)*.5,0,w-.02,h-bottom,.067,metal?'plain':'oak',metal?0x888d86:0x55382a)
  for(let i=0;i<N;i++){
   const u=w*((i+.5)/N-.5),color=palette[Math.floor(random()*palette.length)]
   const top=picket?h+.103*(random()-.53):h
   ring(u,(top+bottom)*.5,metal?.012:picket?.052:.028,w/N-(picket?.019:.003),
     top-bottom,.053,metal?'plain':'wood',metal?0x839399:color,picket?.012*(random()-.5):0)
   if(metal)ring(u,(h+bottom)*.5,.047,.028,h-bottom,.031,'plain',0x8e9e9d)
  }
  for(const f of [-1,1]){
   if(picket&&f>0)continue
   for(const z of [bottom+.173,h-.265])ring(0,z,.071*f,w-.017,.109,.057,metal?'brass':'wood',dark)
   if(!picket)for(const x of [-1,1])ring(x*(w-.112)/2,(h+bottom)*.5,.071*f,.092,h-bottom,.057,metal?'brass':'wood',dark)
  }
  const l=w-.17,t=h-bottom-.56
  ring(0,(h+bottom)*.5-.058,-.083,Math.hypot(l,t),.098,.052,metal?'brass':'wood',dark,Math.atan2(t,l))
  if(!picket)ring(0,h,0,w-.008,.041,.166,metal?'brass':'oak',dark)
  for(const alt of [bottom+.173,h-.265]){
   ring(-w/2+.227,alt,.113,.446,.043,.024,'brass',iron)
   for(const x of [.078,.286,.418])ring(x-w/2,alt,.129,.022,.022,.014,'brass',0xa69775,PI/4)
   const at=t=>V(-w/2+.009,y+alt+t,.116*face)
   a.rod(at(-.085),at(.085),.031,'brass',iron)
  }
  for(const f of [-1,1]){
   ring(latch-.06,1.06,.116*f,.099,.261,.03,'brass',iron)
   const pt=(x,z)=>V(latch+x,y+1.018,z*f*face)
   a.rod(pt(-.06,.12),pt(-.06,.195),.023,'brass',0x978465)
   a.rod(pt(-.06,.195),pt(-.227,.195),.019,'brass',0x9b896e)
  }
 }
 // Latch plate, eye and shackle fit the same local area as the strike test.
 a.box(latch+.049,y+1.222,.128*face,.243,.076,.052,'brass',iron)
 a.box(latch,y+1.216,.162*face,.032,.042,.064,'brass',0xae9d82)
 const lock=new T.Group(),l=new Kit(lock,a.m)
 a.root.add(lock)
 lock.position.set(latch,y+1.22,face*.202)
 const arc=i=>V(.049*Math.cos(i*PI/8),-.049+.05*Math.sin(i*PI/8),0)
 for(let i=0;i<8;i++)l.rod(arc(i),arc(i+1),.013,'brass',0xc8cbc7)
 for(const side of [-1,1]){
  l.rod(V(side*.049,-.051,0),V(side*.049,-.11,0),.014,'brass',0xbcbdb0)
  l.box(0,-.155,side*.037,.022,.05,.01,'plain',0x2f241f)
  l.rod(V(0,-.131,side*.029),V(0,-.131,side*.047),.019,'plain',0x1e1b15)
 }
 l.box(0,-.151,0,.148,.123,.074,'brass',0xe7b36a)
 for(const e of [-.206,-.095])l.box(0,e,0,.151,.018,.081,'brass',0x997035)
 l.finish()
 return lock
}

// Secondary boundaries occupy one batch per material per small yard.
// Only the damaged span changes visibility, keeping intact neighbours.
export function partitions(scene,m,parts){
 const groups=new Map(),spans=[]
 for(const b of parts){
  if(!b.partition)continue
  const id=b.id.split('_')[1]
  if(!groups.has(id))groups.set(id,new Kit(scene,m))
  const k=groups.get(id),metal=b.style==='zinc',old=b.style==='reed'
  const mat=metal?'iron':'wood',h=b.hi-height(b.x,b.z)
  const start=k.batches.get(mat)?.p.length||0
  const random=rng(Math.round(172*b.x+619*b.z))
  function plank(u,v,z,w,l,d,col,roll=0){
   k.box(b.x+b.cos*u+b.sin*z,v,b.z-b.sin*u+b.cos*z,w,l,d,mat,col,b.yaw,0,roll)
  }
  const y=height(b.x,b.z),sill=u=>height(b.x+b.cos*u,b.z-b.sin*u)-.066
  const N=Math.ceil(b.w/(metal?.83:old?.166:.14))
  for(let i=0;i<N;i++){
   const u=b.w*((i+.5)/N-.5),base=sill(u)
   const t=y+h+(old?.124:.027)*(random()-.5),shade=old?faded:timber
   plank(u,(base+t)*.5,0,b.w/N-(metal?-.006:old?.022:.002),t-base,.071,
    metal?0x9aafae:shade[Math.floor(random()*shade.length)],old?.024*(random()-.5):0)
   if(metal)plank(u+b.w/(2*N),y+h*.46,0,.056,h+.043,.113,0x778a86)
  }
  for(const t of [.235,h-.214])plank(0,y+t,.056,b.w,.095,.056,metal?0x6c7872:0x715d4c)
  plank(-b.w/2+.045,y+h*.47,0,.108,h+.126,.164,metal?0x4b5355:0x6c584b)
  if(!old)plank(0,y+h+.026,0,b.w+.003,.053,.145,metal?0x82918b:0x735c4a)
  spans.push({b,k,start,mat,end:k.batches.get(mat).p.length,broken:false})
 }
 for(const k of groups.values()){
  const offset=scene.children.length
  const names=[...k.batches.keys()]
  k.finish()
  for(const q of spans)if(q.k===k){
   q.geom=scene.children[offset+names.indexOf(q.mat)].geometry
   if(!q.geom.boundingSphere)q.geom.computeBoundingSphere()
   delete q.k
  }
 }
 return ()=>{
  for(const q of spans){
   const broken=!!q.b.broken
   if(broken===q.broken)continue
   const p=q.geom.attributes.position
   if(broken){
    q.original=p.array.slice(q.start,q.end)
    p.array.fill(0,q.start,q.end)
   }else{
    p.array.set(q.original,q.start);q.original=null
   }
   p.needsUpdate=true;q.broken=broken
  }
 }
}

// Damage is generated only upon impact and rebuilt from local strike
// coordinates on load. Broken leaves leave traversable piles of debris.
export function scars(scene,m){
 const debris=new Map()
 return (b,owner)=>{
  const prev=debris.get(b)
  if(b.hp===b.max&&!prev)return
  const hits=b.hits||[],last=hits[hits.length-1]
  if(prev&&prev.hp===b.hp&&prev.last===last)return
  if(prev){
   prev.g.removeFromParent()
   for(const child of prev.g.children)child.geometry.dispose()
   debris.delete(b)
  }
  if(b.hp===b.max)return
  const g=new T.Group(),k=new Kit(g,m),low=height(b.x,b.z)
  const wood=b.material!=='metal'&&b.kind!=='metal',glass=b.kind==='glass'
  const stone=['lime','solid','cream','ironwork'].includes(b.style)
  const r=rng(Math.floor(b.x*7919+b.z*131))
  if(!b.broken){
   if(owner)owner.add(g)
   else{scene.add(g);g.position.set(b.x,0,b.z);g.rotation.y=b.yaw}
   const thickness=b.key?.109:stone?.126:b.partition?.057:.082
   for(const hit of hits){
    if(![hit.u,hit.y].every(Number.isFinite))continue
    const side=Math.sign(hit.v)||1
    const u=Math.max(-b.w/2+.026,Math.min(b.w/2-.026,hit.u))
    const depth=side*thickness
    const splinter=(x,y,angle,w,h,d,z,c)=>k.box(u+x,hit.y+y,depth+side*z,w,h,d,'plain',c,0,0,angle)
    splinter(0,0,.6,.053,.064,.079,0,0x24170f)
    for(let j=0;j<8;j++){
     const angle=j*.785+r()*.32,w=.04+r()*(stone?.139:.092)
     const edge=stone?0xb7a797:wood?0xbb8f61:0x999993
     splinter(Math.cos(angle)*w*.38,Math.sin(angle)*w*.38,angle,w,.006+r()*.013,.026,.016,j%2?edge:0x352a21)
    }
   }
  }else{
   scene.add(g)
   g.position.set(b.x,0,b.z);g.rotation.y=b.yaw
   const panel=glass?'glass':stone?'stone':wood?'wood':'iron'
   const ground=(u,v)=>height(b.x+b.cos*u+b.sin*v,b.z-b.sin*u+b.cos*v)
   const tone=glass?0x9dced0:stone?0xb7aa9b:wood?0xaa7854:0x81867a
   for(let i=0;i<(glass?24:stone?16:11);i++){
    const u=(r()-.5)*b.w*.93,v=(r()-.5)*(glass?1.72:1.22)
    const y=ground(u,v)+(glass?.143:.085)+r()*.046
    const w=glass?.06:stone?.14:wood?.097:.171
    k.box(u,y,v,w*(.7+r()),glass?.007:stone?.128:.047,w*(1.3+r()*(wood?7:2)),panel,tone,
     r()*PI,.03+(r()-.5)*.19,(r()-.5)*.4)
   }
   if(!glass&&!stone){
    for(const side of [-1,1]){
     const u=side*(b.w*.5-.115),n=wood?4:2
     for(let j=0;j<n;j++){
      const h=.14+r()*.52
      k.box(u+side*(j/n-.5)*.18,ground(u,0)+h*.45,.021,.066,h,.053,panel,tone,0,r()-.5,-side*r()*.25)
     }
    }
    const u=(r()-.5)*b.w*.4
    k.box(u,low+.13,.47,b.w*.76,.082,wood?.099:.39,panel,tone,.23,.13,.016)
   }
  }
  k.finish()
  debris.set(b,{g,hp:b.hp,last})
 }
}
