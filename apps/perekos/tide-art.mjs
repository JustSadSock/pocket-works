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
import {renderForgeMage} from './mage-pixel.mjs'
import {drawForgeParticle,forgeProjectileFrame,forgeImpactFrame,forgeReactionFrame} from './forge-spells.mjs'
import {flow} from './confluence.mjs'
const C=['#65b8d0','#ec9856','#76cbc9','#aaccea','#a6b989','#9bd7af','#b0d173','#ffc66a']
const H=['#c3f5f7','#ffe4a2','#eaffee','#f6faff','#ebe7c5','#e1ffde','#e3f3ad','#fff8cf']
const K=['#25566d','#924432','#285b60','#425982','#465b46','#376653','#435e3c','#98532c']
const schools=['tide','fire','storm','frost','stone','wind','leaf']
const baseStyles=['orb','flame','bolt','arc','rock','wave','echo']
const ink='#10162b',dark='#101f31',cream='#fff0d2',gold='#ffc374'
const court=new Image()
court.src=new URL('./assets/maple-court.png',import.meta.url).href

const cache=document.createElement('canvas');cache.width=720;cache.height=1280
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let c,clock=0,low=false
let portraits=['kindle','wire'],seat=0,looks=[]
export function castPortraits(ids,me,own,rival){
 portraits=ids;seat=me;looks=me?[rival,own]:[own,rival]
}
function mage(a,scale=1,ghost=-1){
 const {x,y,id,face,flash=0,cast=0}=a,player=id===seat
 if(!a.hp){gem(x,y,5,cream);gem(x,y,3,C[id]);return}
 const speed=min(1,hypot(a.vx||0,a.vy||0)/2),stride=reduced?0:sin(clock*14)*speed
 const recoil=reduced?0:sin(cast*PI/16)*2.5
 c.save()
 c.translate(round(2*(x-cos(face)*recoil))/2,round(2*(y+6+stride-sin(face)*recoil+flash*.29))/2)
 c.scale(scale,scale)
 renderForgeMage(c,looks[id],{mageId:portraits[id],enemy:!player,face,casting:cast/38,
  time:clock,moving:reduced?0:speed,flash:flash/40,shield:a.shield,alpha:ghost>=0?.58:1})
 if(ghost<0){
  rect(-7,7,14,2,'#101c20');rect(-6,7,12,1,player?'#9ae9e6':'#ffaf6e')
  if(player){rect(-2,-25,5,1,'#fff0c0');rect(-1,-24,3,1,'#fff0c0');rect(0,-23,1,1,'#fff0c0')}
 }
 c.restore()
 if(cast&&!low)glow(off(a,11,face),a.id,13,.31)
}
function speck(p,col,size=1){
 c.fillStyle=col
 c.fillRect(round(p.x*2)*.5,round(p.y*2)*.5,size,size)
}
function filament(p,q,k,seed){
 const t=reduced?0:floor(clock*21),n=max(2,round(D(p,q)*1.5)),th=dir(p,q)+1.57
 let prev=p
 for(let i=1;i<=n;i++){
  let u=i/n,jitter=sin(u*14+t+seed)*2+sin(u*37+seed*7)*1.24
  let v=off(mix(p,q,u),jitter*sin(PI*u),th)
  speck(v,K[k],1.6);speck(prev,H[k],.85)
  if(!low&&i%9===0)speck(off(v,3+cos(seed+i)*2,th*(i%2?1:-1)),C[k])
  prev=v
 }
}
function dustRing(p,r,k,phase,ratio=1,portion=U,start=0){
 const n=max(7,min(86,round(r*portion*.63)))
 for(let j=0;j<=n;j++){
  const t=start+j/n*portion,rad=r+sin(phase*3+j*.77)*.83
  speck(pos(p.x+cos(t)*rad,p.y+sin(t)*rad*ratio),j%4?C[k]:H[k],j%5?1:1.5)
 }
}
function entity(o,w){
 const {x,y,r,f,k,th,age,uid}=o,t=age/60,school=schools[k]
 if(f===3){mage({...o,face:th,hp:1,flash:0},1,k);dustRing(o,13,k,t,.56);return}
 if(f===2){
  // The intercept surface is a layered, chipped pixel arc.
  for(let l=-2;l<=2;l++){
   for(let j=-28;j<=28;j++){
    const u=j/28,a=th+u*1.24
    speck(off(o,r+l,a),abs(l)===2?ink:l===1?H[k]:C[k],1.1)
    if(l===2&&j%4===0)speck(off(o,r+4+2*sin(j+t*6),a),H[k],.8)
   }
  }
  for(let i=0;i<o.stamina;i++)rect(x-4+i*3,y,1.6,1.6,gold)
  return
 }
 if(f===1){
  dustRing(o,r+sin(t*5)*2,k,t,.55)
  drawForgeParticle(c,forgeProjectileFrame({style:'orb'},clock,reduced),x,y,school)
  return
 }
 if(f===4){
  if(!low)glow(o,k,r*2,.23)
  for(let j=0;j<(low?52:124);j++){
   const v=(j*.618-t*.83+5)%1,a=j*2.41+t*4+v*2.3
   const p=off(o,r*(.48+v*1.73),a)
   speck(p,j%4?C[k]:H[k],v>.7?.75:1.45)
   if(j%4===0)speck(off(p,2,a+1.57),H[k],.85)
  }
  for(let j=-9;j<=9;j++){
   let h=round(Math.sqrt(85-j*j))
   rect(x-h,y+j,h*2,1,ink)
  }
  dustRing(o,10,k,t)
  for(let j=0;j<o.energy;j++)speck(off(o,14,t*4+j*U/o.energy),gold,2.5)
  return
 }
 if(f===5){dustRing(o.q,17+19*(1-age/o.life),k,t,.64);dustRing(o.q,18*age/o.life,k,t,.64)}
 const tail=o.tail?.length?o.tail:Array.from({length:min(age,8)},(_,i)=>off(o,-(min(age,8)-i)*o.v,th))
 const style=f===5?'rock':f===6?'echo':f===7?'wave':baseStyles[k]
 if(k===2&&tail.length>1)filament(tail[0],o,k,uid)
 // Trails are sampled from the actual curved trajectory. Older motes slip sideways.
 let count=low?10:26
 for(let j=0;tail.length&&j<count;j++){
  const u=(j*.618033+uid*.01+t*.45)%1,z=u*tail.length,i=floor(z)
  const center=mix(tail[i],tail[i+1]||o,z-i)
  const d=sin(j*57.13+uid)*(.7+(1-u)*r*.86)
  const p=off(center,d,th+1.57)
  if(k===1)p.y-=(1-u)**2*7
  if(k===4)p.y+=(1-u)**2*8
  c.globalAlpha=.26+.74*u
  speck(p,j%5===0?H[k]:j%3?C[k]:K[k],j%3?.8:1.55)
 }
 c.globalAlpha=1
 if(!low&&o.slot>=0)glow(o,k,r*1.65,.29)
 const frame=forgeProjectileFrame({style,vx:cos(th),vy:sin(th),owner:o.id},clock,reduced)
 const size=o.slot<0?.65:f===5?2:f===7?1.5:r>=12?1.5:1
 c.save();c.translate(round(x*2)*.5,round(y*2)*.5);c.scale(size,size)
 if(!drawForgeParticle(c,frame,0,0,school))rect(-2,-2,4,4,H[k])
 c.restore()
 if(o.charge!=null)for(let j of [-1,1]){
  let u=off(o,j*(r+3),clock*7);speck(u,K[o.charge],2.5);speck(u,H[o.charge],1.5)
 }
 if(o.m.includes('burst'))dustRing(o,r+2,k,t)
}
// Rasterize the detailed original once. Combat still operates on the 360 x 640 court.
let coalSheet
function coals(){
 if(coalSheet)return coalSheet
 coalSheet=document.createElement('canvas');coalSheet.width=64*32;coalSheet.height=44
 const g=coalSheet.getContext('2d')
 for(let n=0;n<64;n++){
  const time=n/64
  const x=n*32+16
  for(let i=0;i<15;i++){
   const phi=i*5.377,xx=round(x+10*sin(phi)+2*cos(time*U+phi))
   const y=round(29+sin(i*34.71)*6)
   g.fillStyle=i%3?'#6d392679':'#d3643138'
   g.fillRect(xx-3,y-3,7,5)
   const t=(time*(i%3+2)+i*.618)%1
   const z=round(xx+sin(t*5+phi)*2),h=y-round(t*t*21)
   g.fillStyle=t<.33?'#ffdc84':t<.58?'#ff994b':'#da5425'
   g.fillRect(z,h,t>.66?1:2,t>.75?2:3)
   if(t<.42){g.fillStyle='#ffe5a5';g.fillRect(z,h+2,2,1)}
  }
 }
 return coalSheet
}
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
   // Cached cinders are offset within each active cell. Only heat and age control opacity.
   const heat=sat((end-w.ticks)/165)
   c.globalAlpha=a*(.56+.44*heat)
   const n=(+j*53+floor(clock*14))%64
   c.drawImage(coals(),n*32,0,32,44,x-8+round(1.7*sin(j*12.52)),y-15+round(1.5*cos(j*27.19)),16,22)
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
 for(let a of w.actors)mage(a,mini?2:1)
 for(let e of w.fx){
  const k=e.k,f=sat((w.ticks-e.t)/32),r=e.r*(1-(1-f)**3),blast=e.type==='blast'
  if(e.type==='arc'){if(f<.65)filament(e,pos(e.ex,e.ey),2,e.id);continue}
  if(e.type==='cast'&&w.shots.length>12)continue
  const steam=e.type==='steam',hit=e.type==='hurt'
  if(!low&&f<.32&&!steam)glow(e,k,min(43,r*1.44),.26)
  if(e.type!=='cast'){
   const stamp=steam?forgeReactionFrame('steam',f,reduced):forgeImpactFrame(baseStyles[k],f,1,reduced)
   drawForgeParticle(c,stamp,e.x,e.y,schools[k],1-f,blast?2:1)
  }
  if(blast||e.type==='block'||e.type==='imprint'){
   c.globalAlpha=(1-f)*.85
   dustRing(e,r,k,f,.85)
  }
  const amount=(low?6:12)*(blast?5:steam||hit?2:1)
  for(let j=0;j<amount;j++){
   const th=e.id+j*2.399,v=.26+.7*abs(sin(j*17.13+e.id))
   const p=off(e,r*v,th)
   p.y+=steam?-f*27:k===4?f*f*22:k===1?-12*f:f*f*6
   c.globalAlpha=(1-f)*.97
   speck(p,steam?'#d3e4dc':j%3?C[k]:H[k],j%3?.9:steam?2.2:1.5)
   if(!low&&j%4===0)speck(off(p,-3,th),H[k],.75)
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
 clock=reduced?w.ticks/60:ui.clock;low=ui.low||reduced
 world(w)
 c=g;c.setTransform(2,0,0,2,0,0);c.imageSmoothingEnabled=false
 rect(0,0,360,640,dark);c.drawImage(cache,0,0,360,640)
 const a=w.actors[me],pick=w.phase==='pick',end=w.phase==='result'
 rect(0,0,360,63,dark)
 for(let j=0;j<2;j++){
  let b=w.actors[j],x=12+j*198
  txt(me===j?'ВЫ':online?'СОПЕРНИК':'ЗАРЯ',x+31,17,10,H[j])
  txt(Math.ceil(b.hp),x+124,17,13,cream,800,'monospace')
  rect(x,31,137,7,'#4c3d46');rect(x,31,b.hp*1.37,7,j===me?C[0]:C[1]);rect(x,31,b.hp*1.37,2,j===me?H[0]:H[1])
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
   mage({...winner,x:180,y:274,cast:0,flash:0},4)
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
