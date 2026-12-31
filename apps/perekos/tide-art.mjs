const {sin,cos,atan2,abs,max,min,PI,hypot,floor,round}=Math,U=PI*2
const clamp=(n,a,b)=>max(a,min(b,n)),sat=n=>clamp(n,0,1),D=(a,b)=>hypot(a.x-b.x,a.y-b.y),dir=(a,b)=>atan2(b.y-a.y,b.x-a.x),off=(a,r,t)=>({x:a.x+r*cos(t),y:a.y+r*sin(t)}),pos=(x,y)=>({x,y}),mix=(a,b,k)=>pos(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k)
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(round(x),round(y),round(w),round(h))}
function dot(x,y,r,color,stroke=0,ratio=1){
 if(r<=0)return
 c.beginPath();c.ellipse(round(x),round(y),r,r*ratio,0,0,U)
 if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke()}else{c.fillStyle=color;c.fill()}
}
function line(ps,col,w=1){
 if(ps.length<2)return
 c.beginPath();c.moveTo(round(ps[0].x),round(ps[0].y));for(let j=1;j<ps.length;j++)c.lineTo(round(ps[j].x),round(ps[j].y))
 c.lineWidth=w;c.strokeStyle=col;c.lineJoin='round';c.stroke()
}
function poly(ps,col){c.fillStyle=col;c.beginPath();for(let p of ps)c.lineTo(round(p.x),round(p.y));c.closePath();c.fill()}
function gem(x,y,r,col){poly([pos(x,y-r),pos(x+r,y),pos(x,y+r),pos(x-r,y)],col)}
function txt(str,x,y,size,color=cream,bold=700,f='Segoe UI',maxW=350){
 c.font=bold+' '+size+'px "'+f+'",sans-serif';c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.fillText(str,x,y,maxW)
}
let lights=[]
function glow(p,k,r,alpha=.5){
 if(!lights[k]){
  let a=document.createElement('canvas');a.width=a.height=96;let h=a.getContext('2d'),z=h.createRadialGradient(48,48,1,48,48,48)
  z.addColorStop(0,C[k]);z.addColorStop(.5,C[k]+'68');z.addColorStop(1,C[k]+'00')
  h.fillStyle=z;h.fillRect(0,0,96,96);lights[k]=a
 }
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=alpha;c.drawImage(lights[k],p.x-r,p.y-r,2*r,2*r);c.restore()
}
function arc(a,b,k,w=2,seed=0){
 let ps=[a],n=max(2,round(D(a,b)/9))
 for(let j=1;j<n;j++)ps.push(off(mix(a,b,j/n),min(10,n*.92)*sin(seed+j*13.43+floor(clock*22)*7.56),dir(a,b)+1.57))
 ps.push(b);line(ps,K[k],w+3);line(ps,C[k],w+1);line(ps,'#fffef2',max(1,w-1))
}
function rune(p,r,k){
 dot(p.x,p.y,r,K[k],3,.58);dot(p.x,p.y,r,H[k],1,.58)
 for(let j=0;j<8;j++){let a=clock*2+j*.785;gem(p.x+r*cos(a),p.y+.58*r*sin(a),2,H[k])}
}
function icon(p,k,r=18){
 let {x,y}=p
 if(k===0){poly([pos(x,y-r),pos(x+r*.58,y),pos(x-r*.58,y)],H[k]);dot(x,y+2,.6*r,H[k]);dot(x,y+3,.36*r,C[k])}
 if(k===1||k===5){
  for(let j of [-1,1])poly([p,pos(x+j*r,y-r*.7),pos(x+j*r*.62,y+r*.4),pos(x,y+r*.64)],H[k])
  gem(x,y,r*.56,C[k]);gem(x,y-2,r*.25,cream)
 }
 if(k===2)poly([pos(x+4,y-r),pos(x-r*.68,y+2),pos(x,y+1),pos(x-3,y+r),pos(x+r*.7,y-2),pos(x+2,y-2)],H[k])
 if(k===3){dot(x,y,r*.59,H[k],2);dot(x,y,r*.37,dark);line([pos(x-r,y+5),pos(x+r,y-5)],H[k],2)}
 if(k===4){dot(x-3,y+4,r*.52,H[k]);line([pos(x-3,y+4),pos(x+r*.66,y-r)],H[k],6)}
}
import {flow} from './confluence.mjs'
const C=['#38c9f3','#ff622d','#bf88ff','#93e4ff','#ffab55','#85fdd4','#a3da5f','#ffc66a']
const H=['#a5ffff','#ffe278','#f7dcff','#fffafa','#ffe4ad','#ebfff0','#f1ff92','#fff8cf']
const K=['#0b5495','#b13039','#6f3bee','#4898d2','#944644','#0c917e','#498547','#98532c']
const ink='#10162b',dark='#101f31',cream='#fff0d2',gold='#ffc374'
const court=new Image(),art=new Image()
court.src=new URL('./assets/maple-court.png',import.meta.url).href
art.src=new URL('./assets/maple-mages.png',import.meta.url).href
const cache=document.createElement('canvas');cache.width=720;cache.height=1280
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let c,clock=0,low=false
const paths=new Map()
function path(s,color,border=0){
 if(!paths.has(s))paths.set(s,new Path2D(s))
 let p=paths.get(s);c.fillStyle=color;c.fill(p)
 if(border){c.strokeStyle=ink;c.lineWidth=border;c.stroke(p)}
}
// Reuse the eight hand-plotted scarf/stride phases of the original courtyard study.
function mage(a,scale=1,ghost=-1){
 const {x,y,id,face,flash=0,cast=0}=a,k=ghost<0?id:ghost
 if(!a.hp){gem(x,y,7,cream);gem(x,y,5,C[k]);return}
 const stride=min(1,hypot(a.vx||0,a.vy||0)/2),ix=reduced?0:floor(clock*(3+stride*12))%8
 if(a.shield>0)rune(a,23+a.shield*.28,3)
 dot(x,y+13,16*scale,'#060e2588',0,.35)
 c.save();c.translate(round(x),round(y));c.scale((cos(face)>0?1:-1)*scale,scale)
 if(ghost>=0)c.globalAlpha=.69
 const kick=cast?sin(PI*cast/16)*3:0
 c.translate(-kick,flash*.52-kick*.58+(reduced?0:sin(clock*5)+stride*sin(clock*17)*1.6))
 if(art.naturalWidth)c.drawImage(art,ix*90,(id+2*+(cast>0))*90,90,90,-45,-47,90,90)
 else gem(0,0,14,C[k])
 c.restore()
 if(cast)glow(off(a,21,face),k,23,.47)
 if(flash){dot(x,y,29-flash,H[k],.8);glow(a,7,38,flash*.055)}
 if(ghost<0){line([pos(x-9,y+17),pos(x+9,y+17)],ink,2);line([pos(x-8,y+17),pos(x+8,y+17)],H[id],1)}
}
function entity(o,w){
 const {x,y,r,f,k,th,age}=o,t=age/60
 if(f===3){mage({...o,face:th,hp:1,flash:0},1,k);rune(o,17,k);return}
 if(f===2){
  let pts=Array.from({length:14},(_,j)=>off(o,r,th+(j-6.5)*.169))
  line(pts,ink,7);line(pts,K[k],5);line(pts,C[k],3);line(pts,H[k],1)
  for(let i of [0,6,13])gem(pts[i].x,pts[i].y,4,H[k])
  for(let i=0;i<o.stamina;i++)gem(x-5+i*5,y,2,gold)
  return
 }
 if(f===1){rune(o,r+5*sin(t*6),k);gem(x,y,r,ink);gem(x,y,r*.75,C[k]);gem(x,y,r*.4,H[k]);return}
 if(f===4){
  glow(o,k,3.8*r,.5)
  for(let j=0;j<(low?7:17);j++){
   let a=j*2.41+t*2.9,b=r*(1.26+(j%5)*.34)
   line(Array.from({length:10},(_,i)=>off(o,b-i*.81,a+i*.079)),j%3?C[k]:H[k],1)
  }
  dot(x,y,r,ink);dot(x,y,r,H[k],2);dot(x,y,r+3,K[k],1.5)
  for(let j=0;j<o.energy;j++){let q=off(o,r*1.53,clock*4+j*U/o.energy);gem(q.x,q.y,4,gold)}
  return
 }
 if(o.charge!=null)for(let j of [-1,1]){
  let u=off(o,j*(r+5),clock*7)
  gem(u.x,u.y,3.2,K[o.charge]);gem(u.x,u.y,2,H[o.charge])
 }
 let tail=o.tail||[]
 if(f===5){rune(o.q,17+19*(1-age/o.life),k);dot(o.q.x,o.q.y,18*age/o.life,H[k],1,.62)}
 if(!tail.length&&o.v&&age>2)tail=Array.from({length:min(age,9)},(_,i)=>off(o,-(min(age,9)-i)*o.v,th))
 if(tail.length){
  let pts=[...tail,o]
  if(k===2)arc(pts[0],o,k,3,o.uid)
  else{
   for(let i=1;i<pts.length;i++)line([pts[i-1],pts[i]],i<pts.length/2?K[k]:C[k],i*r*1.27/pts.length)
   line(pts.slice(-4),H[k],r*.42)
   if(!low)for(let j=0;j<pts.length-1;j++){
    let q=off(pts[j],r*(.66+.78*sin(t*7+j)),th+(j%2?1.57:-1.57))
    dot(q.x,q.y,j%2?.72:1.15,H[k])
   }
  }
 }
 if(!low)glow(o,k,r*3.4,.44)
 c.save();c.translate(x,y);c.rotate(th);c.scale(r/10,r/10)
 if((f===6||f===5||k===4&&f===0)&&art.naturalWidth){
  const wing=f===6,size=wing?54:32
  c.rotate(wing?PI/2:t*4-th)
  c.drawImage(art,floor(clock*13)%8*90,360+(wing?0:104),90,104,-size*.44,-size*.5,size*.88,size)
  gem(0,0,6,K[k]);gem(0,0,4,C[k]);gem(0,0,2,H[k])
 }else if(f===7){  path('M-8 -26Q26 0 -8 26L1 1Z',C[k],2)
  path('M-2 -17Q16 0 -2 17L5 0Z',H[k])
 }else if(f===5||k===4){
  c.rotate(t*6)
  path('M-11 -4L-4 -11L6 -9L11 1L6 10L-6 8Z',K[k],1.5)
  path('M-9 -4L-4 -10L4 -8L7 -3L-3 1Z',C[k])
  path('M-10 -2L-1 1L3 -3L0 2L7 8L-2 3Z',H[k])
 }else if(k===3){
  path('M17 0L-5 -8L-14 0L-5 8Z',C[k],2);path('M16 0L-6 -6L-10 0Z',cream)
 }else if(k===1){
  path('M-21 -6L-8 -4L-16 -12L5 -8L12 0L5 8L-16 10L-9 4L-22 5Z',C[k],1);gem(2,0,7,H[k])
 }else{
  dot(0,0,11,K[k]);dot(0,0,9.5,C[k]);dot(1,-2,6.5,H[k]);dot(2,-3,3.5,'#fff')
  if(!k)dot(0,0,12,H[k],.8)
  for(let j=0;j<(k===6?6:3);j++){let a=clock*6+U*j/(k===6?6:3);gem(cos(a)*12,sin(a)*12,k===6?5:2,H[k])}
 }
 c.restore()
 if(o.m.includes('burst'))dot(x,y,r+4,H[k],1)
}
// Rasterize the detailed original once. Combat still operates on the 360 x 640 court.
let ground
function world(w,mini=false){
 c=cache.getContext('2d');c.setTransform(2,0,0,2,0,0);c.imageSmoothingEnabled=false
 if(!ground&&court.naturalWidth){
  ground=document.createElement('canvas');ground.width=720;ground.height=1280
  const g=ground.getContext('2d')
  g.imageSmoothingQuality='high';g.drawImage(court,0,2,720,1148)
 }
 rect(0,0,360,640,dark)
 if(ground)c.drawImage(ground,0,0,360,640)
 rect(0,0,360,640,mini?'#11152abe':'#0c173b65')
 if(!reduced)for(let j=0;j<28;j++){
  let y=84+(j*241+clock*(36+j%7))%420,x=29+(j*139+cos(2*clock+j)*17+clock*13)%302
  rect(x,y,2.5,1.5,j%3?'#ec6d31':'#ffc266')
  rect(x+sin(clock*3+j)*1.5,y-1,1,1,'#ffd786')
  rect((j%2?350:1)+j%7,140+(j*131+clock*63)%315,1,2,'#c3fff8ac')
 }
 for(let p of [pos(53,80),pos(306,81)])glow(p,4,23,.44+sin(clock*6)*.06)
 for(let j in w.tiles){
  let [k,end,id,lit]=w.tiles[j],{x,y}=flow.center(+j)
  if(k===7)continue
  const f=sin(j*14.57+floor(clock*8)*.77),a=min(1,(end-w.ticks)/45)
  const wet=!k||k===3,hot=lit>w.ticks,h=hot?2:k
  c.globalAlpha=.69*a
  const up=w.tiles[j-36]?.[0]===k,left=w.tiles[j-1]?.[0]===k
  const right=w.tiles[+j+1]?.[0]===k,down=w.tiles[+j+36]?.[0]===k
  const color=hot?'#8f5ed3':wet?(k===3?'#659bd4':'#146696'):K[k]
  if(k===1){
   // One bed of coal. The moving edge sheds irregular tongues and fine embers.
   const phase=+j*19.413,heat=sat((end-w.ticks)/170),z=(clock*1.52+j*.426)%1
   const h=sin(phase+clock*6),wisp=cos(phase*7.9-clock*9),ox=x+sin(phase*2)*3,oy=y+cos(phase*113)*3
   c.globalAlpha=a*(.3+.19*heat)
   dot(x,y,6.7,'#692331',0,.83)
   c.globalAlpha=a*(.39+.27*heat)
   dot(ox,oy,4.3+wisp,'#d53b1d',0,.68)
   c.globalAlpha=a*.89
   let length=(up?4:7)+5*h+heat*3
   if(length>4){
    const lean=wisp*3,mid=oy-length*.51
    poly([pos(ox-3,oy+2),pos(ox-2,mid),pos(ox+lean,mid+1),pos(ox+lean*1.7,oy-length),pos(ox+3,mid),pos(ox+3,oy+1),pos(ox,oy+3)],C[1])
    poly([pos(ox-1.6,oy+1),pos(ox+lean*.74,mid),pos(ox+1.6,oy+1)],H[1])
   }
   if(wisp>0)rect(ox+3*h,oy-z*17,1,1.5,H[1])
  }else{
   if(up&&left&&right&&down)rect(x-5,y-5,10,10,color)
   else{
    // Interlocking 2 px strips break up the edges of the physical ten-unit cell.
    for(let row=-2;row<=2;row++){
     const v=abs(row),edge=(row<0?!up:!down)?v*v*.7:0
     let l=left?-5:-5+round(edge+sin(j*15+row)),r=right?5:5-round(edge+cos(j*9+row))
     rect(x+l,y+row*2-1,r-l,2,color)
     if(wet&&!left)rect(x+l,y+row*2-1,.75,2,C[h])
     if(wet&&!right)rect(x+r-1,y+row*2-1,.75,2,C[h])
    }
   }
   c.globalAlpha=a*.82
   if(wet){
    if(!up)rect(x-2,y-5,5,.8,H[h])
    if(f>.15)rect(x-4,y+2*f,4+3*f,.7,C[h])
    if(k===3)line([pos(x-4,y+3),pos(x+1,y-1),pos(x,y-4)],H[k],.55)
    if(hot&&f>.4)line([pos(x-2,y+5),pos(x+2,y),pos(x-1,y-5)],H[h],1)
   }
  }
  if(k===6){for(let d of [-1,1])line([pos(x,y+3),pos(x+2*d,y-1),pos(x+4*d,y-2+f)],C[k],1.7);gem(x,y,1.6,H[k])}
  if(k===4)line([pos(x-3,y+2),pos(x,y-3),pos(x+4,y)],ink,1.4)
  c.globalAlpha=1
 }
 for(let o of w.shots)entity(o,w)
 for(let a of w.actors)mage(a,mini?1.46:1)
 for(let e of w.fx){
  let k=e.k,f=sat((w.ticks-e.t)/32),r=e.r*(1-(1-f)**3)
  c.globalAlpha=sat(1.46-f*1.8)*(w.fx.length>25?.74:1)
  if(e.type==='cast'&&w.shots.length>12)continue
  if(e.type==='imprint'){for(let i=0;i<6;i++){let p=off(e,r,i*1.047+f);gem(p.x,p.y,3-2*f,H[k])}}
  else if(e.type==='arc'){if(f<.72)arc(e,pos(e.ex,e.ey),2,e.r,e.id)}
  else if(e.type==='steam'){for(let j=0;j<4;j++)dot(e.x+sin(j*8+e.id)*r*.61,e.y-27*f+6*cos(j),r*.58,'#bbd8dba6')}
  else{
   if(f<.69)dot(e.x,e.y,r,H[k],max(.5,2.2-f*4),.86)
   if(f<.4&&!low)glow(e,k,r*1.53,.37)
   if(e.type==='blast'){
    dot(e.x,e.y,r*.75,C[k],3*(1-f))
    for(let j=0;j<16;j++){
     let p=off(e,r*(1.2+.44*sin(j*19)),j*.393+e.id)
     gem(p.x,p.y+f*f*12,3.6*(1-f),j%2?C[k]:H[k])
    }
   }
   for(let j=0;j<(low?5:12);j++){
    let a=e.id+j*2.4,l=r*(1+.33*sin(j*42))
    line([off(e,l,a),off(e,l*(.47+.52*f),a)],j%2?C[k]:H[k],j%3?.7:1.6)
   }
  }
  c.globalAlpha=1
 }
}

export const pads=[pos(299,552),pos(221,573),pos(151,540)]
const names=['Вода','Огонь','Молния','Лёд','Камень','Ветер','Ростки']
const titles=['Снаряд','Мина','Щит','Двойник','Воронка','Метеор','Стая','Волна']
const labels=['Веер','Эхо','Возврат','Охота','Взрыв','Орбита','Рикошет','Размах','Осколки','Вытяжка','След','Тяга','Деление','Слияние','Толчок','Пульс','Зеркало','Пробой']
function seal(p,sp,r){
 const {k,f}=sp
 dot(p.x,p.y,r,K[k]);dot(p.x,p.y,r-2,dark);dot(p.x,p.y,r-1,C[k],1.7)
 if(f===2){
  let x=p.x,y=p.y
  poly([pos(x-13,y-11),pos(x+13,y-11),pos(x+10,y+5),pos(x,y+15),pos(x-10,y+5)],C[k]);gem(x,y,7,ink)
 }else if(f===3){gem(p.x-7,p.y,10,C[k]);gem(p.x+6,p.y,10,H[k])}
 else if(f===4){dot(p.x,p.y,r*.4,C[k],2);line([off(p,-r*.68,-.36),off(p,r*.68,-.36)],H[k],2)}
 else if(f===1){gem(p.x,p.y,10,H[k]);rune(p,15,k)}
 else if(f===6||f===7)for(let i=-1;i<=1;i++)gem(p.x+i*10,p.y+abs(i)*6-4,6,H[k])
 else if(k===6)for(let j=0;j<6;j++){let q=off(p,9,j*U/6);gem(q.x,q.y,6,C[k])}
 else icon(p,k,r*.59)
 for(let i=0;i<sp.m.length;i++)gem(p.x+(i-(sp.m.length-1)*.5)*5,p.y+r-5,2,gold)
}
function button(y,v){
 poly([pos(72,y-22),pos(288,y-22),pos(299,y),pos(288,y+22),pos(72,y+22),pos(61,y)],gold)
 txt(v,180,y,16,ink)
}
export function render(g,ui){
 let {w,me,previews,choices,slot,move,held,online,paused,pending,press}=ui
 clock=ui.clock;low=ui.low||reduced
 world(w)
 c=g;c.setTransform(2,0,0,2,0,0);c.imageSmoothingEnabled=false
 rect(0,0,360,640,dark);c.drawImage(cache,0,0,360,640)
 const a=w.actors[me],pick=w.phase==='pick',end=w.phase==='result'
 rect(0,0,360,63,dark)
 for(let j=0;j<2;j++){
  let b=w.actors[j],x=12+j*198
  txt(me===j?'ВЫ':online?'СОПЕРНИК':'ЗАРЯ',x+31,17,10,H[j])
  txt(Math.ceil(b.hp),x+124,17,13,cream,800,'monospace')
  rect(x,31,137,7,'#4c3d46');rect(x,31,b.hp*1.37,7,C[j]);rect(x,31,b.hp*1.37,2,H[j])
  if(b.shield)rect(x,39,b.shield*4,2,cream)
  b.spells.forEach((sp,i)=>gem(x+i*13+5,51,4,C[sp.k]))
 }
 gem(180,26,20,gold);gem(180,26,19,ink)
 if(online){line([pos(174,20),pos(186,32)],cream,2);line([pos(186,20),pos(174,32)],cream,2)}
 else for(let j of [-1,1])rect(178+j*4,20,4,12,cream)
 txt(Math.ceil((flow.duration-w.ticks)/60),180,55,10,gold)
 rect(0,502,360,138,dark);rect(0,502,360,1,'#b48058')
 dot(62,560,41,'#264153');dot(62,560,41,'#77949d',1);dot(62+move.x*28,560+move.y*28,16,'#98bdca')
 pads.forEach((p,i)=>{
  let sp=a.spells[i],r=i?28:35
  if(!sp){dot(p.x,p.y,r,'#3a5263',1);gem(p.x,p.y,3,'#526477');return}
  seal(p,sp,r)
  if(a.cool[i]>0){
   dot(p.x,p.y,r,'#090f2280');c.beginPath();c.arc(p.x,p.y,r,-1.57,-1.57+U*(1-a.cool[i]/flow.cooldown(sp)));c.strokeStyle=H[sp.k];c.lineWidth=3;c.stroke()
  }
  if(held?.slot===i){
   dot(p.x,p.y,r+5,cream,1)
   if(held.aim!=null){
    let tip=off(p,r+5,held.aim);dot(tip.x,tip.y,7,H[sp.k])
    for(let l=0;l<6;l++){let q=off(a,26+l*10,held.aim);dot(q.x,q.y,1.7,H[sp.k])}
   }
  }
 })
 let lo=flow.stages[max(0,w.stage-1)],hi=flow.stages[w.stage]||flow.duration
 for(let j=0;j<11;j++){rect(16+30*j,618,27,3,'#374754');rect(16+30*j,618,27*(j<w.stage-1?1:j===w.stage-1?sat((w.ticks-lo)/(hi-lo)):0),3,gold)}
 if(pick&&!paused){
  rect(0,0,360,640,'#071529e0')
  txt(!w.stage?'Первая стихия':[2,4].includes(w.stage)?'Новая магия':'Эволюция',180,116,26,cream,700,'Georgia')
  for(let i=0;i<11;i++)gem(90+i*18,151,i===w.stage?5:2.6,i<=w.stage?gold:'#597789')
  if(w.picked[me])txt('Соперник выбирает…',180,320,16)
  else choices.forEach((option,j)=>{
   let {sp,mod}=option,k=sp.k,x=12+j*114,y=194-(pending===j?9:0)
   world(previews[j],true);c=g
   rect(x-1,y-1,110,265,pending===j?gold:C[k]);rect(x,y,108,263,dark)
   c.drawImage(cache,92,148,536,834,x,y,108,183)
   rect(x,y+183,108,1,C[k]);seal(pos(x+54,y+183),sp,19)
   txt(mod?labels[flow.mods.indexOf(mod)]:option.element||!w.stage?names[k]:titles[sp.f],x+54,y+221,14,cream,700,'Segoe UI',99)
   txt( !w.stage?['След','Горение','Разряд'][k]:option.element?titles[sp.f]:names[k],x+54,y+243,11,H[k])
  })
  if(![0,2,4].includes(w.stage))a.spells.forEach((sp,j)=>{
   let p=pos(180+76*(j-(a.spells.length-1)/2),532)
   seal(p,sp,26)
   if(j===slot){dot(p.x,p.y,31,gold,2);gem(p.x,p.y-34,4,gold)}
   txt(titles[sp.f],p.x,580,10,H[sp.k])
  })
  if(online)txt(ui.left,180,610,13,gold)
  txt('×',330,31,23,cream)
 }
 if(end||paused){
  rect(0,0,360,640,'#061325cf')
  txt(end?w.champion===null?'Ничья':w.champion===me?'Победа':'Поражение':online?'Покинуть бой?':'Пауза',180,147,32,cream,700,'Georgia')
  if(end){
   let winner=w.actors[w.champion??me]
   mage({...winner,x:180,y:274,cast:0,flash:0},2.58)
   txt('Вы   '+Math.ceil(a.hp)+'    /    '+Math.ceil(w.actors[1-me].hp)+'   Соперник',180,350,15)
   a.spells.forEach((sp,i)=>seal(pos(180+(i-(a.spells.length-1)/2)*68,416),sp,26))
   if(!online)button(494,'Снова')
  }else{
   button(303,'Продолжить')
   txt(online?'Бой продолжается':'WASD   ·   1   2   3',180,383,14,H[0])
   txt(ui.sound?'Звук включён':'Звук выключен',180,451,14,cream)
  }
  txt('В меню',180,560,17,gold)
 }
 if(online&&!end&&!paused&&ui.stale)txt('Ждём подключения…',180,84,14,gold)
 if(press&&clock-press.t<.32){c.globalAlpha=sat(1-(clock-press.t)*3);dot(press.x,press.y,7+(clock-press.t)*71,cream,2);c.globalAlpha=1}
}
