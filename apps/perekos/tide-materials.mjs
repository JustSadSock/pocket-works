// Procedural material silhouettes. Local X follows flight, local Y lies across it.
// Geometry follows the observed path, including turns, deflections and altitude.
const {sin,cos,PI,min,max,hypot,atan2}=Math,TAU=PI*2
const xy=(x,y)=>({x,y})
const offset=(p,d,a)=>xy(p.x+d*cos(a),p.y+d*sin(a))
const mix=(a,b,f)=>xy(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f)
export function drawMaterial(c,o,low,fade=1){
 const {k,r,age,uid,f}=o
 const t=age/60,seed=uid*2.39,phase=seed+t*9
 const tail=o.tail||[],last=tail.at(-1)
 const head=xy(o.x,o.y-(o.z||0))
 const th=last&&hypot(head.x-last.x,head.y-last.y)>.3?atan2(head.y-last.y,head.x-last.x):o.th
 const wake=fade!==1||o.fade!=null
 const size=r*(f===7?1.2:f===6?.79:1)
 const cx=cos(th),cy=sin(th)
 const local=(x,y)=>xy(head.x+x*cx-y*cy,head.y+x*cy+y*cx)
 const stroke=(pts,col,w=1,opacity=1,fill=false)=>{
  if(pts.length<2)return
  c.globalAlpha=opacity*fade;c.beginPath();c.moveTo(pts[0].x,pts[0].y)
  for(let j=1;j<pts.length;j++)c.lineTo(pts[j].x,pts[j].y)
  if(fill){c.closePath();c.fillStyle=col;c.fill()}
  else{c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 }
 const fill=(ps,col,a=1)=>stroke(ps,col,1,a,true)
 const dot=(p,col,s=1,a=1)=>{
  c.globalAlpha=fade*a;c.fillStyle=col;c.fillRect(Math.round(p.x*2)/2,Math.round(p.y*2)/2,s,s)
 }
 const curve=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
 const pts=tail.slice()
 if(last&&hypot(head.x-last.x,head.y-last.y)<.1)pts.pop()
 pts.push(head)
 const n=pts.length-1
 const lateral=(i,d)=>{
  const a=pts[max(i-1,0)],b=pts[min(i+1,n)],len=hypot(b.x-a.x,b.y-a.y)||1
  return xy(pts[i].x-(b.y-a.y)*d/len,pts[i].y+(b.x-a.x)*d/len)
 }
 const ribbon=(w,col,a=1,shift=()=>0)=>{
  if(!n)return
  const l=[],h=[]
  for(let i=0;i<=n;i++){
   const s=i/n,b=shift(s,i),v=w(s,i)
   h.push(lateral(i,b+v));l.push(lateral(i,b-v))
  }
  fill(h.concat(l.reverse()),col,a)
 }
 c.save();c.lineCap='round';c.lineJoin='round'
 if(k===0){
  // Two shoulders roll off a broad, pressurised front. Foam lags behind the rim.
  ribbon(s=>size*(.22+.6*s),'#095595',.53)
  ribbon(s=>size*(.14+.4*s),'#21b7d4',.53,s=>size*.15*sin(phase+8*s))
  for(const side of [-1,1]){
   stroke(pts.map((_,i)=>lateral(i,side*size*(.19+i/max(1,n)*.62+.11*sin(phase+i*.69+side*.93)))), '#70eaff',1,.62)
  }
  if(!wake){
   const crest=(u,depth)=>{
    const v=2*u-1,rag=.08*sin(v*9+phase)+.045*sin(v*18-phase*1.2)
    return local(size*(.74-1.14*v*v+rag-depth*(.78+.15*sin(v*11-phase))),size*v*1.28)
   }
   const rim=curve(28,s=>crest(s,0))
   fill(rim.concat(curve(18,s=>crest(1-s,1.22))),'#0964ab')
   fill(rim.concat(curve(24,s=>crest(1-s,.73))),'#28badb')
   fill(rim.concat(curve(24,s=>crest(1-s,.27))),'#9bf6f7')
   stroke(rim,'#f0ffff',1.4)
   for(const side of [-1,1]){
    const curl=curve(15,u=>{
     const a=u*4.4
     return local(size*(-.46-.46*u-.3*sin(a)),side*size*(1.2-.3*u+.24*cos(a)))
    })
    stroke(curl,'#2da5d5',2.5);stroke(curl,'#d9ffff',1)
   }
   for(let i=0;i<(low?7:18);i++){
    const u=(i*.618+t*1.2)%1,p=crest((sin(i*53.1)*.5+.5),u*.7)
    p.x+=sin(i*33)*u*5;p.y-=9*u*(1-u)
    dot(p,'#e2ffff',i%4?.9:1.7,1-u)
   }
  }
 }else if(k===1){
  // Nested turbulent envelopes and detached tongues sharing the same centreline.
  for(const [j,col] of ['#b62e1c','#ff5c19','#ffad20','#fff5a8'].entries()){
   const flame=(s,i)=>size*(1-j*.17)*(s**(1+j*.78))*(.88+.21*sin(s*14-phase*1.8)+.13*sin(s*27+seed+phase))
   ribbon(flame,col,j?.94:.73,(s,i)=>size*(1-s)*.51*sin(s*11+phase*1.5+j*.54))
  }
  for(let i=0;i<n;i+=low?4:2){
   const s=i/n,d=sin(seed+i*97.57)
   const p=lateral(i,d*size*(1.3-.52*s));p.y-=15*(1-s)**2
   dot(p,i%4?'#ffb637':'#fff097',i%3?1:1.65,.29+.7*s)
  }
  if(!wake){
   for(let j=0;j<3;j++){
    const radius=size*(1-j*.28)
    const body=curve(24,u=>{
     const a=TAU*u,m=radius*(1+.13*sin(a*5+phase*2)+.063*sin(a*9-phase))
     return local(m*cos(a)-size*.18*j,m*sin(a))
    })
    fill(body,['#fb5716','#ffbb24','#fffee1'][j])
   }
   for(let j=0;j<(low?2:6);j++){
    const s=(t*3+j*.618)%1,h=sin(j*47.4+seed)
    const tongue=curve(8,u=>{
     const p=local(-size*(.29+u*(1+s)*1.25),size*(h*(.68+u*.8)+u*.27*sin(phase+j+u*4)))
     p.y-=u*u*size*.65;return p
    })
    stroke(tongue,j%2?'#ff9b1b':'#ff5615',max(.8,size*.27*(1-s)),.92)
   }
  }
 }else if(k===2){
  // The main leader stays connected. Smaller branches grow from its actual bends.
  if(n){
   const leader=[pts[0]]
   for(let i=1;i<=n;i++){
    const a=pts[i-1],b=pts[i],d=hypot(b.x-a.x,b.y-a.y),count=max(1,Math.ceil(d/4))
    const angle=atan2(b.y-a.y,b.x-a.x)+PI/2
    for(let j=1;j<=count;j++){
     const s=(i-1+j/count)/n,bend=sin(PI*s)**.65
     const b1=sin(s*38+phase*.92)+.29*sin(s*17-phase),b2=sin(s*119+seed-phase*2.8)
     leader.push(offset(mix(a,b,j/count),size*bend*(b1*.65+b2*.37),angle))
    }
   }
   stroke(leader,'#00adaa',7,.28);stroke(leader,'#2cffdc',3,.9);stroke(leader,'#f4fff7',1.35)
   for(let j=3;j<leader.length-1;j+=low?9:5){
    const side=j%2?1:-1,u=sin(phase+j)*.5+.5
    const a=th+side*(1.1+u*.56),p=leader[j]
    const branch=[p,offset(p,size*.86,a),offset(p,size*1.4,a-side*.42),offset(p,size*(1.6+u),a)]
    stroke(branch,'#acfff3',.85,.48+u*.48)
    dot(branch[3],'#caffea',1.3,.7)
   }
  }
  if(!wake){
   for(let j=0;j<3;j++){
    const a=phase+j*TAU/3
    stroke([head,offset(head,size*.62,a+.77),offset(head,size*1.08,a)],'#82ffdd',1.3)
   }
   stroke([local(-size*.7,0),local(size,0)],'#ffffff',2)
   stroke([local(0,-size*.52),local(0,size*.52)],'#ffffff',1.2)
  }
 }else if(k===3){
  // Facets lengthen with the launch impulse. Cold vapour falls off the bevels.
  ribbon(s=>size*s*.5,'#7caefc',.36)
  for(let i=1;i<n;i+=2){
   const p=lateral(i,sin(i+seed)*size*(1-i/n*.56))
   stroke([p,offset(p,2+i/n*3,th)],'#c1f8ff',.85,.68)
  }
  if(!wake){
   for(const side of [-1,1,0]){
    const length=size*(side?1.38:2.25)*(.7+.3*min(1,o.v/5))
    const h=size*(side?.37:.62),bend=side*h*1.25
    const a=local(length*(side?.11:.83),bend),l=local(-length*.54,bend-h),v=local(-length*1.2,bend*2)
    const edge=local(-length*.54,bend+h),core=local(-length*.4,bend)
    fill([a,l,v,edge],'#34519c');fill([a,l,core],'#ecffff');fill([a,edge,core],'#75c9ff')
    fill([l,v,core],'#a6e7ff');stroke([v,edge,a,l],'#c5efff',.7)
   }
  }
 }else if(k===4){
  for(let j=0;j<n;j+=low?3:1){
   const p=lateral(j,size*.7*sin(seed+j*13.8))
   p.y+=(1-j/n)*9
   dot(p,j%2?'#c8915e':'#654738',1+j%3,.18+.63*j/n)
  }
  if(!wake){
   // Angular stone with stable strata and light from the upper left.
   const roll=age*.115+seed
   const rock=(p,r,angle)=>{
    const hull=curve(8,u=>offset(p,r*(1+.14*cos(3*u*TAU+seed)),angle+u*TAU))
    const inner=hull.map(v=>mix(p,v,.58))
    fill(hull,'#58463e')
    for(let j=0;j<8;j++){
     const a=angle+(j+.5)*TAU/8
     const l=-.55*cos(a)-sin(a)
     fill([hull[j],hull[j+1],inner[j+1],inner[j]],l>.8?'#ffe6af':l>0?'#b38c67':l>-.6?'#765641':'#352d32')
    }
    fill(inner,'#997352');fill([inner[0],inner[5],inner[6],inner[7]],'#c39a71')
    stroke([hull[1],inner[1],inner[4],hull[5]],'#4b3530',.9)
    if(o.energy)stroke([inner[1],inner[4]],'#ffcc76',1.1)
   }
   rock(head,size,roll)
   if(!low)for(let j=0;j<3;j++)rock(offset(head,(1.15+.16*sin(phase+j))*size,roll*.7+j*2.1),size*.23,-roll)
  }
 }else if(k===5){
  // A vortex pair sheds curved streamlines and carries leaves to the outer rim.
  for(const side of [-1,1]){
   const wind=pts.map((p,i)=>lateral(i,side*size*(1.35-.7*i/max(1,n)+.31*sin((p.t??0)*.31+phase*.56+side))))
   for(let j=1;j<=n;j++){
    const a=j/n
    stroke([wind[j-1],wind[j]],'#69d9c6',3.3*a,.28*a)
    stroke([wind[j-1],wind[j]],'#e2ffe1',.4+a,.85*a)
   }
   if(wake)continue
   const curl=curve(38,s=>{
    const u=TAU*1.3*s+phase*.17,r=size*(1-s)*.86
    return local(-size*.27+r*sin(u),side*(size*.68+r*cos(u)))
   })
   stroke(curl,'#42ac9d',3,.54);stroke(curl,'#d6ffef',1.1)
   const wing=curve(18,s=>local(size*(.94-1.92*s*s),side*size*s*1.7))
   stroke(wing,'#9cfdeb',3,.58);stroke(wing,'#f5ffdd',1.15)
   for(let j=0;j<5;j++){
    const a=phase*1.65+j*1.29
    const p=local(size*sin(a)*.81,side*size*(1.1+.91*cos(a)))
    stroke([p,offset(p,2.4,th+side*a)],j%2?'#ffb752':'#c3ffb7',1.2)
   }
  }
 }else{
  // Roots grow at fixed points along the ground. Buds only open behind the growing tip.
  const leaf=(p,a,h)=>{
   const v=offset(p,h,a),q=offset(p,h*.57,a+.55),b=offset(p,h*.47,a-.48)
   fill([p,q,v,b],'#62ad44');fill([p,q,v],'#c8ef64');stroke([p,v],'#ebffae',.6)
  }
  for(const side of [-1,1]){
   const vine=pts.map((p,i)=>lateral(i,side*size*(.43*sin((p.t??age)*.33+seed)+.27*sin((p.t??age)*.14+side)+.2)))
   stroke(vine,'#244628',3.4);stroke(vine,'#95d953',1.55)
   for(let i=1;i<n;i++){
    const tick=pts[i].t??i
    if(tick%6!==(side>0?0:3))continue
    const grow=min(1,(n-i)/5,i/4)
    const a=th+side*(1.08+.43*sin(tick)),end=offset(vine[i],size*grow*1.1,a)
    stroke([vine[i],end],'#9fc657',1.3)
    leaf(end,a-.22,size*.84*grow)
    leaf(mix(vine[i],end,.63),a+side*1.24,size*.57*grow)
   }
  }
  if(!wake){
   for(let j=0;j<5;j++)leaf(head,th+j*TAU/5+.16*sin(phase),size*1.2)
   fill([local(size,0),local(0,size*.47),local(-size*.55,0),local(0,-size*.47)],'#fff9bd')
  }
 }
 // A mote is born at a measured sample, then coasts independently of the head.
 // Its seed remains fixed when the history window advances or the frame rate changes.
 if(!low&&n>1&&k!==2){
  const pale=['#ddffff','#fff6ad','','#d8ffff','#c9986c','#d4ffde','#efffa1'][k]
  const deep=['#41caff','#ff7026','','#a8ceff','#462f24','#8adcca','#acd852'][k]
  const now=o.sampleTime??pts[n-1].t+1
  for(let i=0;i<n;i++){
   const a=pts[i],b=pts[i+1],dt=now-a.t
   const dx=b.x-a.x,dy=b.y-a.y,d=hypot(dx,dy)
   if(d<.4)continue
   for(let j=0;j<(k===0||k===1?3:1);j++){
    const key=seed+a.t*13.217+j*4.322,side=sin(key*1.39),life=9+6*(1+cos(key*2.43))
    const u=dt/life
    if(u>=1||u<=0)continue
    const push=side*size*((k===0?.69:.42)+u*(k===0?1.19:.98))
    const coast=min(size,dt*.72)
    const rise=k===1?u*16:k===3||k===4?-u*u*11:(1-u)*u*27
    const p=xy(a.x+(coast*dx-push*dy)/d,a.y+(coast*dy+push*dx)/d-rise)
    if(k===3&&j===0)stroke([p,offset(p,5*(1-u),th+side*.42)],pale,1,1-u)
    else dot(p,j||side>0?pale:deep,.7+1.1*(1-u),1-u)
   }
  }
 }
 c.restore()
}
