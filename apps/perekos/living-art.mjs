import {flow} from './confluence.mjs'
const {arcPoint}=flow
const {abs,min,max,cos,sin,round,floor,PI,hypot,atan2}=Math
const sat=x=>min(1,max(0,x)),tau=2*PI
const ink='#121e2c',ice='#f2fff7'
const pigments=[
 ['#082e56','#125f96','#1b9ed3','#43e4ee','#c4fff9','#ffffff'],
 ['#692944','#c23626','#fa6224','#ffac2a','#ffec8c','#fffedf'],
 ['#412755','#744290','#9958e9','#df92fb','#ffe8ff',ice],
 ['#292859','#4949af','#6d8dff','#a9d3ff','#ecf9ff',ice],
 ['#352d35','#6f4d45','#b17654','#dfb578','#ffdc90',ice],
 ['#153441','#27776f','#66bfac','#abf1ca','#defff0',ice],
 ['#294226','#447c30','#75bb48','#c5ec69','#fcffaf',ice]]
const at=(o,th,r,z=0)=>({x:o.x+r*cos(th)-sin(th)*z,y:o.y+r*sin(th)+cos(th)*z})
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
const hash=i=>{const x=sin(i*32.773+9.67)*41563.728;return x-floor(x)}
const snap=v=>round(v*2)/2
let g
function pixel(p,s,c){
 g.fillStyle=c;g.fillRect(snap(p.x-s*.5),snap(p.y-s*.5),s,s)
}
function line(ps,w,c,fill=false){
 if(!ps.length||w<=0)return
 g.beginPath()
 g.moveTo(snap(ps[0].x),snap(ps[0].y))
 for(let i=1;i<ps.length;i++)g.lineTo(snap(ps[i].x),snap(ps[i].y))
 if(fill){g.closePath();g.fillStyle=c;g.fill()}
 else{g.lineWidth=w;g.strokeStyle=c;g.stroke()}
}
const poly=(ps,c)=>line(ps,1,c,true)
function diamond(p,r,c){
 const {x,y}=p
 poly([{x,y:y-r},{x:x+r,y},{x,y:y+r},{x:x-r,y}],c)
}
const lights=new Map()
function light(p,r,k,alpha){
 if(r<=0)return
 const color=pigments[k][2]
 if(!lights.has(k)){
  const c=document.createElement('canvas');c.width=c.height=96
  const ctx=c.getContext('2d'),rad=ctx.createRadialGradient(48,48,0,48,48,48)
  rad.addColorStop(0,color);rad.addColorStop(.42,color+'70');rad.addColorStop(1,color+'00')
  ctx.fillStyle=rad;ctx.fillRect(0,0,96,96);lights.set(k,c)
 }
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=sat(alpha)
 g.drawImage(lights.get(k),p.x-r,p.y-r,2*r,2*r);g.restore()
}
function jet(j,l){
 const k=j.k,p=pigments[k],t=j.age,end=j.end,d=hypot(end.x-j.x,end.y-j.y),th=atan2(end.y-j.y,end.x-j.x)
 if(d<1)return
 const a=cos(th),b=sin(th),w=sat(t/18)*(.8+.19*j.power)*j.fade
 const axis=(x,y)=>({x:j.x+a*x-b*y,y:j.y+b*x+a*y})
 const twist=(x,u)=>sin(u*PI)*((k?3.3:4.9)*sin(x*.063-t*.167)+(k?1.35:.84)*cos(x*.137-t*.293))
 const width=(u,x)=>w*(3.6+7.8*u**.56+2.1*sin(x*.126-t*.45)+(k?1.6:.57)*cos(x*.29-t*.46)+u**9*4)
 g.save();g.globalAlpha=j.fade
 for(let x=5;x<d;x+=16)light(axis(x,0),29*w,k,.19)
 // Compact continuous mass, narrow winding grooves and a broken rim, with different material profiles.
 const n=max(3,Math.ceil(d/1.6))
 const slices=[]
 for(let i=0;i<=n;i++){
  const u=i/n,x=u*d,y=twist(x,u),r=width(u,x)
  const lobe=k?1+sin(x*.55-t*.38)*.18+sin(x*.95-t*.51)*.13:1
  slices.push({x,y,r:r*lobe,u})
 }
 function ribbon(radius,offset,color,alpha){
  const left=[],right=[]
  for(const {x,y,r,u} of slices){
   const phase=x*.099-t*.28,side=offset*sin(phase+.47*radius)
   const half=radius*r*(.89+.18*cos(x*.23-t*.74+offset))
   left.push(axis(x,y+side*r-half));right.push(axis(x,y+side*r+half))
  }
  g.globalAlpha=alpha*j.fade;poly([...left,...right.reverse()],color)
 }
 ribbon(1.22,0,p[0],.68);ribbon(1,.05,p[1],1)
 ribbon(.82,-.09,p[2],1);ribbon(.53,.23,p[3],1)
 ribbon(.24,.3,p[4],.96);ribbon(.083,.21,p[5],.98)
 g.globalAlpha=j.fade
 if(!k){
  for(let z=0;z<2;z++){
   let pts=[]
   for(const {x,y,r} of slices){
    const ph=x*.105-t*.23+PI*z
    pts.push(axis(x,y+sin(ph)*r*1.01))
    if(cos(ph)<-.27){if(pts.length>1)line(pts,1.55,p[4]);pts=[]}
   }
   if(pts.length>1)line(pts,1.55,p[4])
  }
 }
 if(k){
  for(let i=0;i<32;i++){
   const s=i%2?-1:1,h=hash(i+226),x=(hash(i)*296+t*(1.38+h*.65))%296
   if(x>d||x<7)continue
   const u=x/d,wid=width(u,x),y=twist(x,u),l=min(x*.94,8+25*h)
   const center=axis(x,y),tip=axis(x-l,y+s*wid*(1.12+h*.93))
   tip.y-=l*.23
   const base=axis(x-l*.37,y+wid*s*(1.25+.4*h))
   const shoulder=axis(x-l*.59,y+wid*s*(.69+h*.64))
   g.globalAlpha=j.fade*sat((d-x)/11)*sat(x/20)
   poly([center,base,tip,shoulder,axis(x-l,y+wid*s*.5)],p[2])
   poly([center,lerp(center,base,.79),lerp(base,tip,.5),shoulder],p[3])
  }
 }
 for(let i=0;i<145;i++){
  const h=hash(i),sign=i%2?1:-1,x=(h*424+(1.65+hash(i+26)*2.8)*t)%424
  if(x>d)continue
  const u=x/d,edge=twist(x,u),r=width(u,x)
  const dist=(.45+hash(i*7)*2.3)*sign
  const y=edge+dist*r*(.5+.66*u),q=axis(x,y)
  const life=sat((d-x)*.16)*sat(x/17)
  g.globalAlpha=j.fade*life
  if(i%4===0){
   const h=min(x,6+13*hash(23+i)),tip=axis(x-h,y*.59)
   if(k)poly([tip,axis(x-h*.36,y+sign*1.6),q,axis(x-h*.6,y-sign*2.1)],p[i%3?3:2])
   else line([tip,axis(x-h*.7,y*.86),q],1.25,p[4])
  }else pixel(q,i%3?1:2,p[2+i%4])
 }
 light(j,28*w,k,.5);light(end,36*w,k,.56)
 g.restore()
}
function scatter(l,p,th,intensity,clash,k=0){
 // Polar ejecta. Sample the moving source at the tick each particle was ejected.
 const age=clash?l.front.age:l.t
 const t=l.t
 g.save()
 for(let i=0;i<(clash?142:65);i++){
  const h=hash(i),dt=(t+i*13)%32
  if(dt>age)continue
  const u=dt/32,side=i%2?1:-1,r=h*2.6+.75
  const origin=clash?l.history?.at(-dt-1)||p:p
  const v=clash?th+side*PI/2+(hash(i*3)-.5)*1.43:th+(h-.5)*4.35
  const q=at(origin,v,dt*r*(1-.31*u))
  q.y+=u*u*14
  g.globalAlpha=(1-u)*intensity
  const tint=clash?i%5===0?1:0:k,colors=pigments[tint]
  if(i%4===0)line([at(q,v,-6*(1-u)),q],1.25,colors[3+i%3])
  pixel(q,i%6?1.5:2.5,colors[3+i%3])
 }
 if(clash){
  for(let i=0;i<24;i++){
   const dt=(t+i*17)%36
   if(dt>age)continue
   const u=dt/36,side=i%2?-1:1
   const z=at(l.history?.at(-dt-1)||p,th+side*PI*.5,dt*(.55+1.5*hash(i)),sin(i+u)*u*18)
   z.y-=u*u*26
   const r=(5+hash(i)*9)*(.5+u)
   g.globalAlpha=.36*(1-u)
   for(let j=-2;j<=2;j++){
    const d=r*(1-abs(j)*.16)
    g.fillStyle=j<0?'#effffa':'#adc4d1';g.fillRect(round(z.x-d),round(z.y+j*r*.33),round(2*d),round(r*.4))
   }
  }
  g.globalAlpha=1
  for(let side of [-1,1]){
   const pts=[]
   for(let i=-30;i<=30;i+=2){
    const s=i/30
    pts.push(at(p,th,side*2+(.75+abs(s))*sin(t*.48+i*.36)-s*s*l.front.v*2,i))
   }
   line(pts,4,pigments[side===1?1:0][3]);line(pts,1.4,ice)
  }
  light(p,42,0,.34);light(p,33,1,.51)
  diamond(p,8,ice);line([at(p,th,-14),at(p,th,14)],1.5,ice)
 }
 g.restore()
}
function arc(s,l,alpha=1){
 const t=l.t,r=s.r,z=sat(s.age/22)
 if(r<1)return
 g.save()
 const a=i=>arcPoint(s,i*.045*z)
 const far=Array.from({length:53},(_,i)=>a(i-26))
 const inner=far.map((p,i)=>lerp(s,p,.62+abs(i-26)*.012))
 const color=pigments[s.k]
 g.globalAlpha=alpha*.25;poly([...far,...inner.reverse()],color[2])
 g.globalAlpha=alpha*.8;line(far,6.3,color[0]);line(far,3.75,color[2])
 g.globalAlpha=alpha;line(far,1.5,ice)
 for(let i=-6;i<=6;i++){
  const p=a(i*4),q=a(i*4+2)
  const u=lerp(s,p,.83+.12*abs(i)/6)
  line([u,p,q],.75,color[3])
  if(i%2===0)diamond(p,2.4,color[4])
  if(i===-6||i===6){
   light(p,12,s.k,.8)
   diamond(p,5.5,color[3]);diamond(p,3,ice)
  }
 }
 for(let i=0;i<29;i++){
  const u=(hash(i)+t*.02)%1
  const p=lerp(s,a((i%2?1:-1)*25*(1-u*.7)),1-u*.28)
  g.globalAlpha=alpha*(1-u)
  pixel(p,i%5?1:2,color[4])
 }
 g.globalAlpha=alpha
 for(const b of s.stock){
  const p=arcPoint(s,b.offset),c=pigments[b.k]
  const rad=7.9+sin(t*.19+b.age*.13)*.65+max(0,7-b.age*.5)
  light(p,22,b.k,.74);diamond(p,rad+1.3,ink);diamond(p,rad,c[2])
  if(b.k===3){
   for(let i=0;i<4;i++)line([p,at(p,i*PI/2+t*.035,rad+1)],1.8,c[4])
  }else for(let i=0;i<7;i++)pixel(at(p,t*.13+i*2.4,rad*.9),2,c[3])
  diamond(p,rad*.63,c[4]);diamond(p,rad*.36,c[5])
 }
 g.restore()
}
function ridge(s){
 const t=s.age
 if(t<27){
  const q=lerp(s.o,s.center,min(t/17,1))
  g.save();g.globalAlpha=sat(1-(t-17)/10)
  const a=[]
  for(let i=0;i<=19;i++)a.push(at(lerp(s.o,q,i/19),s.th,0,2.7*sin(i*13)))
  line(a,4,'#37242a');line(a,1.25,'#f9c680')
  diamond(q,4,'#ffdc89');light(q,17,s.k,.8)
  g.restore()
 }
 const blocks=s.pieces.filter(b=>b.hp>0&&b.rise>0).sort((a,b)=>a.y-b.y)
 for(const b of blocks){
  g.save()
  g.translate(snap(b.x),snap(b.y))
  g.scale(b.rise**.23,b.rise)
  const h=17+round(hash(b.uid)*11),y=-h,tilt=round(hash(b.uid+31)*7)-4
  const pts=(ps,c)=>poly(ps.map(([x,y])=>({x,y})),c)
  const lavender=b.k===3
  const p=![1,3,4].includes(b.k)?pigments[b.k]:b.k===1?['#2f1d2c','#532037','#863033','#e04a22','#ffbe4a']:lavender?['#162857','#414877','#6686c4','#86c3fa','#e4ffff']:['#271f2c','#594044','#885c4d','#bc8b66','#f7cc86']
  g.globalAlpha=.38
  g.fillStyle=ink;g.fillRect(-12,3,26,9);g.globalAlpha=1
  pts([[-12,6],[-12,y+7],[-7+tilt,y],[5+tilt,y-3],[12,y+4],[12,3],[7,9],[-7,9]],p[0])
  pts([[-10,4],[-10,y+6],[9,y+5],[10,3],[7,7],[-6,7]],p[2])
  pts([[-9,y+6],[-6+tilt,y+1],[4+tilt,y-1],[10,y+4],[3,y+8],[-4,y+9]],p[4])
  pts([[-8,y+5],[-3+tilt,y+2],[4+tilt,y+1],[7,y+4],[0,y+6]],p[3])
  pts([[4,y+8],[10,y+5],[10,3],[7,6],[4,6],[1,y+12]],p[1])
  pts([[-10,y+7],[-5,y+9],[-2,3],[-8,1]],p[3])
  pts([[-9,1],[-4,3],[6,3],[7,7],[-6,7]],p[1])
  for(let i=0;i<7;i++)pixel({x:-8+hash(b.uid*7+i)*14,y:y+9+hash(b.uid+i)*12},1.5,i%2?p[1]:p[3])
  if(b.k===1){
   line([{x:-7,y:y+6},{x:1,y:y+7},{x:8,y:y+4}],1.4,'#fff1a2')
   for(let z=0;z<6;z++){
    const u=(hash(z+23*b.uid)+s.age*.036)%1
    const x=8*sin(b.uid*3+z*11.72+u),r=(1-u)*4
    pts([[x-r,y+5-u*13],[x,y-7-u*15],[x+r,y+5-u*13]],z%2?'#ff7f27':'#ffda55')
   }
   light({x:0,y},20,1,.45)
  }
  if(b.hp<1){
   const f=1-b.hp,x=hash(b.uid)*5-2
   const crack=[{x,y:y-2},{x:x+3,y:y+5},{x:x-2,y:y+10},{x:x+1,y:y+13},{x:x-3,y:y+18},{x:x+2,y:6}].slice(0,2+Math.ceil(4*f))
   const chain=crack.slice(0,3).concat([{x:-8,y:y+9},{x:-10,y:y+7}])
   line(chain,2.2,ink);line(crack,3.3,ink);line(crack,1.5,b.flash>7?'#fffce6':'#ff9746')
   if(b.flash>4)light({x,y:y+6},19,1,.73)
  }
  g.restore()
 }
}
export function drawLiving(c,w){
 g=c
 const l=w.lab
 g.globalAlpha=1;g.lineJoin='bevel';g.lineCap='butt'
 for(const scar of l.scars)residue(scar,w.ticks-scar.t)
 for(const s of l.walls)ridge(s)
 for(const j of l.jets)if(j){
  jet(j,l)
  if(j.contact)deflect(j,l)
  else if(j.hit)scatter(l,j.end,j.th,j.fade,false,j.k)
 }
 for(const s of l.arcs)if(s)arc(s,l)
 for(const s of l.echoes)arc({...s,stock:[],r:s.r+(12-s.fade)*1.3},l,s.fade/12)
 for(const q of l.returns){
  diamond(q,q.r*.77,pigments[q.k][2]);diamond(q,q.r*.48,pigments[q.k][4]);light(q,18,q.k,.62)
 }
 for(const q of w.shots)if(q.returned){
  light(q,23,q.k,.36)
  for(let i=0;i<3;i++)pixel(at(q,q.th,-6-i*4,sin(l.t*.25+i)*6),2,ice)
 }
 if(l.front){
  scatter(l,l.front,l.front.th,1,true)
  for(const j of l.jets){
   if(!(j?.strain>.3))continue
   const p=pigments[j.k],f=l.front
   g.save()
   for(let i=0;i<19;i++){
    const u=(hash(i)+l.t*.11)%1,side=i%2?1:-1
    const q=at(f,j.th,-u*16,side*u*(12+j.strain*2.7))
    g.globalAlpha=(1-u)*.92;line([at(q,j.th,6,-side*4),q],1.7,p[4])
   }
   g.restore()
  }
 }
 for(const scar of l.scars)eruption(scar,w.ticks-scar.t)
 for(const d of l.debris){
  g.save()
  g.globalAlpha=sat((90-d.age)/24)
  const r=d.r,q={x:d.x,y:d.y-d.z}
  g.fillStyle='#1c141788';g.fillRect(d.x-r,d.y-r*.4,2*r,r*.8)
  const pts=Array.from({length:5},(_,i)=>at(q,d.th+i*1.26,r))
  poly(pts,'#493336');poly([pts[0],pts[1],pts[2],q,pts[4]],'#b58462')
  line([pts[0],pts[1],pts[2]],1.5,'#ffd98a')
  g.restore()
 }
}

// These effects use historical contact positions and the incoming tangent.
// Foreshortening only affects the floor, never the actual hit volume.
function residue(s,t){
 if(s.kind!=='strike'||s.scale<.48||t>86)return
 const p=pigments[s.k]||pigments[4],wet=s.k===0,hot=s.k===1
 const u=sat(t/16),r=(8+s.scale*8)*(.82+.18*u)
 const ground=at(s,s.th,r*.93);ground.y+=11
 g.save()
 g.globalAlpha=.68*sat((86-t)/39)*sat(t/6)
 for(let j=0;j<7;j++){
  const a=hash(j+s.t)*tau
  const q=at(ground,a,r*.8*hash(j+19))
  q.y=ground.y+(q.y-ground.y)*.63
  const size=r*(.55-hash(j)*.23)
  for(let y=-2;y<=2;y++){
   const width=size*(1-.13*y*y)
   g.fillStyle=wet?'#134563':hot?'#362527':'#302e39'
   g.fillRect(round(q.x-width),round(q.y+y*size*.24),round(width*2),Math.ceil(size*.26))
  }
  const tip=at(ground,s.th+(j-3)*.36,r*(1.14+hash(j)*.6))
  const mid=at(lerp(q,tip,.52),s.th+PI*.5,(hash(31+j)-.5)*7)
  line([q,mid,tip],.92,wet?p[3]:hot?'#754439':'#2c2831')
 }
 for(let i=0;i<14;i++){
  const q=at(ground,i*2.4,r*hash(i+s.t))
  q.y=ground.y+(q.y-ground.y)*.51
  if(hot)q.y-=((t+5*i)%16)*.4
  pixel(q,i%2?1:1.5,p[2+(i+floor(t/5))%3])
 }
 g.restore()
}
function deflect(j,l){
 const p=pigments[j.k],t=l.t,water=j.k===0,th=j.th
 // Tangential sheets wrap around the collision circle, then shed spray.
 g.save()
 for(let side of [-1,1]){
  for(let i=0;i<6;i++){
   const u=(t*.043+i*.167)%1,h=hash(i*11+side)
   const d=u*(22+11*h)
   const q=at(j.end,th,d,side*(5+(13+h*3)*sin(u*2.32)+u*6))
   const base=at(j.end,th,d*.39,side*(9+7*u))
   const origin=at(j.end,th,-4,side*3)
   q.y+=water?7*u*u:-11*u*u
   g.globalAlpha=sat(1-u)*j.fade
   if(water){
    line([origin,base,q],2.3,p[2])
    line([base,q],1.1,p[4]);pixel(q,2.1,ice)
   }else{
    poly([origin,base,q,at(base,th,6,-5*side)],p[i%2?2:3])
    line([origin,base,q],1.2,p[4])
   }
  }
 }
 g.restore()
}
function eruption(s,t){
 if(t>35||t<0)return
 const p=pigments[s.k]||pigments[4],hot=s.k===1,wet=s.k===0
 const split=s.kind==='rupture',land=s.kind==='land',big=s.breach
 const r=s.scale,th=s.th,life=sat(1-t/35)
 g.save()
 if(!land&&t<14)light(s,(big?57:32)*r,s.k,.66*(1-t/14))
 if(!land&&t<16){
  const u=t/16
  for(let side of [-1,1]){
   const pts=[]
   for(let j=0;j<=19;j++){
    const a=th+side*(.12+1.86*j/19)
    const q=at(s,a,r*(7+32*(1-(1-u)**2))*(.93+.08*sin(j*4+s.t)))
    if(split)q.y-=u*12
    pts.push(q)
   }
   g.globalAlpha=(1-u)*.85
   line(pts,3*(1-u),p[3]);line(pts,1.1*(1-u),p[5])
  }
 }
 const count=land?11:split?42:big?58:22
 for(let i=0;i<count;i++){
  const h=hash(i+s.t),b=hash(i*23+s.t),v=(land?.65:.95)*r*(.38+1.47*h)
  const u=t/(15+b*20)
  if(u>=1)continue
  const side=i%2?1:-1
  const a=land?i*2.39:th+side*(split?.68+b*1.48:.09+b*(i%4?1.45:3))
  const d=(4+t*(2.72-u*1.24))*v
  const q=at(s,a,d)
  q.y+=land?(s.y-q.y)*.73-15*u*(1-u):hot?-u*u*29:26*u*u
  g.globalAlpha=sat((1-u)*1.5)
  if(land)pixel(q,1.1+h*1.7,i%2?'#eabd87':'#553c39')
  else{
   const tail=at(q,a,-v*(1-u)*6)
   if(i%3===1&&hot)poly([at(tail,a,0,2),q,at(tail,a,0,-2)],p[2])
   if(i%3||u<.42)line([tail,q],(1-u)*1.4,p[3])
   pixel(q,i%5?1.4:2.7,p[3+i%3])
  }
 }
 if(split||big){
  for(let j=0;j<13;j++){
   const u=(t-j%5)/30
   if(u<0||u>=1)continue
   const q=at(s,th+sin(j*13)*1.7,(8+34*u)*(.65+hash(j)*.9))
   q.y-=u*31
   const d=3+u*9
   g.globalAlpha=.36*sin(u*PI)
   for(let h=-2;h<=2;h++){
    const a=d*(1-.135*h*h)
    g.fillStyle=wet||split?h<=0?'#e3ffff':'#98bacb':h<0?'#bf9181':'#583e42'
    g.fillRect(round(q.x-a),round(q.y+h*d*.35),round(a*2),Math.ceil(d*.36))
   }
  }
 }
 g.restore()
}
export function afterHit(c,w){
 g=c;g.save()
 for(const a of w.actors)if(a.heat){
  const t=w.ticks,h=sat(a.heat/26)
  for(let i=0;i<13;i++){
   const u=(t*.054+hash(i))%1
   const x=a.x+sin(i*4)*10+(sin(t*.17+i)*3-a.vx*2)*u
   const y=a.y+7-23*u
   g.globalAlpha=h*(1-u)
   if(i%3===0)poly([{x:x-2,y},{x:x+2,y},{x:x+sin(i+t*.2)*2,y:y-7}],i%2?'#ffaf22':'#ff5524')
   pixel({x,y},i%2?1.6:1,i%3?'#ffbf50':'#fff4a4')
  }
 }
 for(const s of w.lab.scars){
  const t=w.ticks-s.t
  if(t<0||t>7||s.kind!=='strike')continue
  const r=s.scale,p=pigments[s.k]||pigments[4],u=t/8
  g.globalAlpha=1-u
  for(let i=0;i<7;i++){
   const a=s.th+i*tau/7
   const tip=at(s,a,(i?8+hash(i)*9:22)*r*(1-.48*u))
   poly([at(s,a,0,-3*r),tip,at(s,a,0,3*r)],p[3])
   line([s,tip],1,ice)
  }
  diamond(s,6*r*(1-u),ice)
 }
 g.restore()
}
