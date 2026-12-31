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
 c.save();c.globalCompositeOperation='screen';c.globalAlpha*=alpha;c.drawImage(lights[k],p.x-r,p.y-r,2*r,2*r);c.restore()
}
import {renderForgeMage,drawMageBust} from './mage-pixel.mjs'
import {drawForgeParticle,forgeProjectileFrame,forgeImpactFrame,forgeReactionFrame} from './forge-spells.mjs'
import {flow} from './confluence.mjs'
const C=['#45c2eb','#ff782c','#65f3d5','#98bfff','#dbab76','#b1ecd3','#b1da72','#ffc66a']
const H=['#c3f5f7','#ffe4a2','#eaffee','#f6faff','#ebe7c5','#e1ffde','#e3f3ad','#fff8cf']
const K=['#206899','#b33c21','#107974','#4a589f','#77513e','#376653','#435e3c','#98532c']
const schools=['tide','fire','storm','frost','stone','wind','leaf']
const baseStyles=['orb','flame','bolt','arc','rock','wave','echo']
const ink='#081917',dark='#102b2a',cream='#fff2d2',gold='#f2c37b'
const court=new Image()
court.src=new URL('./assets/maple-court.png',import.meta.url).href

const cache=document.createElement('canvas');cache.width=720;cache.height=1280
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let c,clock=0,low=false
let portraits=['kindle','wire'],seat=0,looks=[]
export function castPortraits(ids,me,own,rival){
 portraits=ids;seat=me;looks=me?[rival,own]:[own,rival]
}
function mage(a,scale=1,ghost=-1,preview=false){
 const {x,y,face,flash=0,cast=0}=a
 // The lower fighter always casts the local preview, even for a joining player.
 const id=preview&&seat===1?1-a.id:a.id,player=id===seat
 if(!a.hp){gem(x,y,5,cream);gem(x,y,3,C[id]);return}
 const now=reduced?0:clock+id*1.71
 const speed=min(1,hypot(a.vx||0,a.vy||0)/2),stride=sin(now*14)*speed*.65
 const recoil=reduced?0:sin(cast*PI/16)*2.5
 c.save()
 c.translate(round(2*(x-cos(face)*recoil))/2,round(2*(y+6+stride-sin(face)*recoil+flash*.29))/2)
 c.scale(scale,scale)
 renderForgeMage(c,looks[id],{mageId:portraits[id],enemy:!player,face,casting:cast/38,
  time:now,moving:reduced?0:speed,flash:flash/40,shield:a.shield,alpha:ghost>=0?.58:1})
 if(ghost<0&&scale===1){
  rect(-7,7,14,2,'#101c20');rect(-6,7,12,1,player?'#9ae9e6':'#ffaf6e')
  if(player){rect(-2,-27,5,1,'#fff0c0');rect(-1,-26,3,1,'#fff0c0');rect(0,-25,1,1,'#fff0c0')}
 }
 c.restore()
 if(cast&&!low&&!preview){
  const k=a.castColor??a.id,energy=sat(cast/16)
  const tip=pos(x-cos(face)*recoil+(cos(face)<-.383?-9:9),y-sin(face)*recoil-(cast>3?12:9))
  glow(tip,k,8+energy*13,energy*.51)
  glow(off(a,13,face),k,14+cast,cast*.02)
  for(let j=0;j<5;j++){
   const p=off(tip,3+(1-energy)*(10+j),j*1.257+energy*2)
   speck(p,j%2?C[k]:H[k],energy>.6?1.5:1)
  }
 }
}
function speck(p,col,size=1){
 c.fillStyle=col
 c.fillRect(round(p.x*2)*.5,round(p.y*2)*.5,size,size)
}
// Sample a broken discharge along a moving channel. Short branches are cosmetic.
function filament(p,q,k,seed){
 const length=D(p,q),n=clamp(round(length/5),3,23),t=reduced?0:floor(clock*19)
 const th=dir(p,q),points=[p],branches=[]
 for(let i=1;i<n;i++){
  const u=i/n,j=seed*7.41+5.93*t+i*59.28
  const v=off(mix(p,q,u),min(6,length*.14)*sin(PI*u)*(sin(j)+.42*cos(j*11.7)),th+1.57)
  points.push(v)
  if(!low&&i%4===2&&length>14){
   let a=th+(sin(j)>0?1:-1)*(.6+.6*abs(cos(j)))
   const bend=off(v,3+abs(sin(j))*5,a)
   branches.push([v,bend,off(bend,5,a+.85),off(bend,10+3*sin(j),a-.15)])
  }
 }
 points.push(q)
 c.save()
 c.globalAlpha*=.36;line(points,K[k],6)
 c.globalAlpha*=1.8;line(points,C[k],3)
 for(let path of branches)line(path,C[k],1)
 c.globalAlpha=1;line(points,'#f7fff1',1.15)
 for(let v of points)speck(v,'#ffffff',1.1)
 c.restore()
}
function streak(o,tail,k,t){
 if(tail.length<2||o.slot<0)return
 const {r,uid}=o,pts=tail.concat(o),n=pts.length-1,width=min(12,r*.83)
 const side=[],a=[],b=[]
 for(let i=0;i<=n;i++){
  const u=i/n,p=pts[i],v=dir(pts[max(0,i-1)],pts[min(n,i+1)])+PI/2
  const ripple=sin(t*26+i*.88+uid),w=width*u**1.35*(.85+.14*ripple)
  side.push(v);a.push(off(p,w,v));b.push(off(p,-w,v))
 }
 c.save()
 if(k===0||k===1||k===3){
  c.globalAlpha=k===1?.74:.56
  poly([...a,...b.slice().reverse()],K[k])
  c.globalAlpha=.8
  if(k===1){
   for(let j=0;j<3;j++){
    const plume=pts.slice().map((p,i)=>{
     const u=i/n,h=sin(i*.85+uid+t*21+j*2)
     return off(pos(p.x,p.y-6*(1-u)),width*(1-u)*h,side[i])
    })
    for(let i=1+j;i<=n;i++){
     let d=i/n
     line([plume[i-1],plume[i]],j===0?'#ff6528':j===1?'#ffb331':'#fff9b8',max(.65,width*d*(1.34-j*.46)))
    }
   }
  }else{
   line(a,H[k],1);line(b,C[k],1.5)
   for(let i=2;i<n;i+=3){
    const v=off(pts[i],width*.32*sin(t*20+i),side[i])
    if(k===3){line([a[i],v,b[i+1]],H[k],.8);line([v,a[i+1]],cream,.65)}
    else line([pts[i-1],v],H[k],1.2)
   }
  }
 }else if(k===5||k===6){
  c.globalAlpha=.87
  for(let d of [-1,1]){
   const curve=pts.map((p,i)=>off(p,width*d*sin(t*17+i*.52)*(.8-i/n*.36),side[i]))
   line(curve,d>0?H[k]:C[k],1.3)
   for(let i=2;i<n;i+=4)if(k===6)poly([curve[i],off(curve[i],4,side[i]),curve[i+1]],C[k])
  }
 }else if(k===4){
  for(let i=0;i<n;i+=2){
   let p=off(pts[i],width*(1-i/n)*sin(t*11+uid+i),side[i])
   c.globalAlpha=.17+i/n*.41;rect(p.x-2,p.y+3,4,3,K[k]);rect(p.x-1,p.y+2,3,1,H[k])
  }
 }
 c.restore()
}
function vortex(o,t){
 const {x,y,r,k,energy}=o,size=r*(.51+.032*energy)
 glow(o,k,r*2.7,.38)
 for(let j=0;j<5;j++){
  const phase=j*U/5+t*(2.6+energy*.2)
  let p
  for(let i=0;i<=21;i++){
   const u=i/21,a=phase+u*2.8,s=r*(2.4-u*1.95)
   const q=pos(x+s*cos(a),y+s*sin(a)*.83)
   if(i){c.globalAlpha=u*.86;line([p,q],i%5===0?H[k]:C[k],.45+u*2.1)}
   p=q
  }
 }
 c.globalAlpha=1
 dot(x,y,size+2,K[k]);dot(x,y,size,ink);dustRing(o,size,k,t)
 for(let j=0;j<energy;j++)speck(off(o,size+4,t*4+j*U/energy),gold,2.5)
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
 if(f===3){mage({...o,face:th,hp:1,flash:0},1,k,w.preview);dustRing(o,13,k,t,.56);return}
 if(f===2){
  const arc=Array.from({length:20},(_,j)=>off(o,r,th+(j-9.5)*.13))
  c.globalAlpha=.2+.07*o.energy;poly([o,...arc],C[k]);c.globalAlpha=1
  if(!low)glow(off(o,r,th),k,19,.27)
  for(let j=0;j<arc.length;j+=4)line([arc[j],off(o,r*.48,th+(j-10)*.13)],C[k],.65)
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
  dot(x,y,r*.88,'#10151597',0,.54)
  if(age>=36)glow(o,k,r*2.1,.32+.16*sin(t*7))
  dustRing(o,r+sin(t*5)*2,k,t,.55)
  for(let j=0;j<4;j++){
   const p=off(o,r+3,j*PI/2+t*.57)
   gem(p.x,p.y,2,H[k])
  }
  drawForgeParticle(c,forgeProjectileFrame({style:'orb'},clock,reduced),x,y,school)
  return
 }
 if(f===4){vortex(o,t);return}
 if(f===5){
  const u=age/o.life
  dot(o.q.x,o.q.y,5+u*r,'#061a2285',0,.54)
  dustRing(o.q,17+19*(1-u),k,t,.64);dustRing(o.q,18*u,k,t,.64)
 }else if(o.slot>=0)dot(x-1,y+7,r*.78,'#08130f66',0,.45)
 const tail=o.tail?.length>1?o.tail:Array.from({length:min(age,8)},(_,i)=>off(o,-(min(age,8)-i)*o.v,th))
 const style=f===5?'rock':f===6?'echo':f===7?'wave':baseStyles[k]
 if(k===2&&tail.length>1)filament(tail[0],o,k,uid)
 else streak(o,tail,k,t)
 if(o.slot>=0&&f===7){
  const front=Array.from({length:19},(_,j)=>off(o,r*1.18,th+(j-9)*.16))
  line(front,K[k],4);line(front,C[k],2);line(front.slice(3,16),H[k],1)
 }
 if(o.slot>=0&&f===6)for(let d of [-1,1]){
  const tip=off(o,r*1.45,th+d*(1.6+.57*sin(t*23+uid)))
  line([off(o,4,th),tip,off(tip,4,th+3)],H[k],1.4)
 }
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
 if(o.slot>=0){
  glow(o,k,r*(k===1?4.2:3),k===4?.23:.44)
  if(k===1||k===2)glow(off(o,2,th),7,9,.47)
 }
 const frame=forgeProjectileFrame({style,vx:cos(th),vy:sin(th),owner:o.id},clock,reduced)
 const size=o.slot<0?.7:f===5?2:f===7?1.5:clamp(r/6,1,2)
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
   if(i%4===0){
    for(let k=0;k<6;k++){
     const flicker=round(sin(i+time*U*3+k*.46)*k*.71)
     g.fillStyle=k<2?'#fff4b2cf':k<4?'#ff8b26b2':'#f6541f66'
     g.fillRect(xx+flicker-2,y-k*2,5-floor(k*.66),3)
    }
   }
  }
 }
 return coalSheet
}
let ground
function loadCourt(){
 if(!ground&&court.naturalWidth){
  ground=document.createElement('canvas');ground.width=720;ground.height=1280
  const g=ground.getContext('2d')
  g.imageSmoothingQuality='high';g.drawImage(court,0,2,720,1148)
 }
}
// Ground contact follows velocity, even when aiming backwards.
function footfall(w,a){
 if(!a.hp)return
 const {x,y,vx,vy}=a,cell=w.tiles[floor(x/10)+36*floor(y/10)]
 const k=cell?.[0],wet=k===0
 dot(x,y+11,12,'#0f191d52',0,.31)
 if(low)return
 if(k===1||cell?.[3]>w.ticks)glow(pos(x,y+8),k===1?1:2,19,.26)
 const speed=sat(hypot(vx,vy)/2.1)
 if(speed<.18)return
 const phase=(clock+a.id*1.71)*14/PI,f=phase%1
 const heel=pos(x+(floor(phase)%2?3:-3)-vx*f*7,y+10-vy*f*7)
 c.save()
 c.globalAlpha=speed*(1-f)*.8
 if(wet)dot(heel.x,heel.y,3+10*f,H[0],1,.4)
 for(let j=0;j<4;j++){
  const h=sin(f*PI)*(j+1)*(k===1?2:1)
  const p=pos(heel.x+f*(j-1.5)*5,heel.y-h)
  speck(p,k===1||wet||k===3?(j%2?H[k]:C[k]):'#c3b38f',j%2?1.5:1)
 }
 c.restore()
}
function world(w,mini=false,impacts){
 c=cache.getContext('2d');c.setTransform(2,0,0,2,0,0);c.imageSmoothingEnabled=false
 rect(0,0,360,640,dark)
 if(ground)c.drawImage(ground,0,0,360,640)
 rect(0,0,360,640,mini?'#081c2ba8':'#0818267b')
 if(!reduced)for(let j=0;j<28;j++){
  const phase=clock*3+j
  let y=84+(j*241+clock*(31+j%7))%420,x=29+(j*139+cos(phase*.64)*17+clock*13)%302
  if(!low&&!mini)for(const a of w.actors){
   const dx=x-a.x,dy=y-a.y,r=hypot(dx,dy)
   if(r>1&&r<50){
    const push=(1-r/50)*(7+12*sin(a.cast*PI/16))
    x+=dx/r*push;y+=dy/r*push
   }
  }
  const wLeaf=1+abs(cos(phase))*2
  rect(x+2,y+6,wLeaf,1,'#0b161d52')
  rect(x,y,wLeaf,1.5,j%3?'#da5625':'#ffc266')
  rect(x+sin(phase)*1.5,y-1,1,1,'#ffd786')
  rect((j%2?350:1)+j%7,140+(j*131+clock*63)%315,1,2,'#c3fff8ac')
 }
 for(let p of [pos(53,80),pos(306,81)])glow(p,7,23,.44+sin(clock*6)*.06)
 for(let j in w.tiles){
  let [k,end,id,lit]=w.tiles[j],{x,y}=flow.center(+j)
  if(k===7)continue
  const f=sin(j*14.57+floor(clock*8)*.77),a=min(1,(end-w.ticks)/45)
  const wet=!k||k===3,hot=lit>w.ticks,h=hot?2:k
  c.globalAlpha=.69*a
  const up=w.tiles[j-36]?.[0]===k,left=w.tiles[j-1]?.[0]===k
  const right=w.tiles[+j+1]?.[0]===k,down=w.tiles[+j+36]?.[0]===k
  const color=hot?'#168d9a':wet?(k===3?'#659bd4':'#176287'):K[k]
  if(k===1){
   // Cached cinders are offset within each active cell. Only heat and age control opacity.
   const heat=sat((end-w.ticks)/165)
   c.globalAlpha=a*(.38+.52*heat)
   const n=(+j*53+floor(clock*14))%64
   if(!low&&heat>.45&&j%5===1)glow(pos(x,y),1,21,heat*.14)
   c.globalAlpha=a*(.26+.65*heat)*(up&&right&&left&&down?.7:1)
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
    if(!down)rect(x-3,y+4,6,1,K[h])
    if(f>.15)rect(x-4,y+2*f,4+3*f,.7,C[h])
    if(!low&&!k){
     const ripple=sin(x*.098+clock*2.8)+sin(y*.26-clock*3.4)
     if(ripple>1.22){
      rect(x-3,y+ripple,6,1,H[h])
      rect(x-1,y+ripple-1,5,1,C[h])
     }
    }
    if(k===3){
     line([pos(x-4,y+3),pos(x+1,y-1),pos(x,y-4)],H[k],.65)
     if(f>.2)poly([pos(x-4,y+2),pos(x+4,y-4),pos(x+1,y+2)],C[k])
    }else if(!hot&&!low&&j%9===1){
     const phase=(clock*.92+j*.283)%1
     c.globalAlpha=(1-phase)*a*.7
     dot(x,y,.3+phase*5.5,H[k],.7,.45)
    }
    if(hot&&f>.4)line([pos(x-2,y+5),pos(x+2,y),pos(x-1,y-5)],H[h],1)
   }
  }
  if(k===6){for(let d of [-1,1])line([pos(x,y+3),pos(x+2*d,y-1),pos(x+4*d,y-2+f)],C[k],1.7);gem(x,y,1.6,H[k])}
  if(k===4)line([pos(x-3,y+2),pos(x,y-3),pos(x+4,y)],ink,1.4)
  c.globalAlpha=1
 }
 for(let o of w.shots)entity(o,w)
 for(let e of w.fx){
  const k=e.k,f=sat((w.ticks-e.t)/32),r=e.r*(1-(1-f)**3),blast=e.type==='blast'
  if(e.type==='arc'){if(f<.65)filament(e,pos(e.ex,e.ey),2,e.id);continue}
  if(e.type==='cast'&&w.shots.length>12)continue
  const steam=e.type==='steam',hit=e.type==='hurt'
  const body=impacts?.get(e.id),heading=body?.th??e.id*2.41
  const intensity=clamp((body?.r??7)/9,.5,1.8),big=blast||e.r>43
  const power=big?1.46:hit?1.18:intensity
  if(!low&&f<.43&&!steam){
   const brightness=w.fx.length>16?.5:1
   glow(e,k,min(65,2.45*e.r)*power,(.43-f)*brightness)
  }
  if(e.type!=='cast'){
   const stamp=steam?forgeReactionFrame('steam',f,reduced):forgeImpactFrame(baseStyles[k],f,1,reduced)
   drawForgeParticle(c,stamp,e.x,e.y,schools[k],1-f,blast?2:1)
  }
  if(blast||e.type==='block'||e.type==='imprint'||k===0&&!steam){
   c.globalAlpha=(1-f)*.85
   dustRing(e,r,k,f,k===0?.47:.85)
   if(k===0)dot(e.x,e.y,r*.77,'#b8f6ff',.65,.47)
  }
  if(steam||k===1&&blast){
   for(let i=0;i<(low?3:7);i++){
    const shift=sin(i*11.21+e.id)*r*.44
    const v=pos(e.x+shift+f*sin(i*37+f*5)*6,e.y+cos(i*21)*5-f*(18+3*i))
    const width=(2+min(13,e.r*.23)*f)*(1+.22*sin(i))
    c.globalAlpha=(1-f)*(steam?.35:.22)
    for(let j=-3;j<=3;j++){
     let h=width*Math.sqrt(1-j*j/10)
     rect(v.x-h,v.y+j*width*.25,h*2,max(1,width*.33),steam?j<0?'#ecfffd':'#92bdca':'#41292c')
    }
   }
  }
  if(k===2&&f<.28&&!low&&e.type!=='cast'){
   for(let i=0;i<(big?6:3);i++)filament(e,off(e,r*(.7+.12*i),heading+i*2.4),k,e.id+i)
  }
  if(k===3||k===4){
   c.globalAlpha=(1-f)*.74
   for(let j=0;j<5;j++){
    const th=heading+j*2.4
    const a=off(e,r*.27,th),b=off(a,r*.32,th+.65)
    line([e,a,b,off(b,r*.24,th-.62)],k===3?H[k]:ink,.85)
   }
  }
  // Ballistic fragments retain forward momentum. Their projected shadows stay on the floor.
  const amount=(low?7:14)*(blast?4:steam||hit?2:1)
  for(let j=0;j<amount;j++){
   const a=e.id*2.73+j*2.399,v=.28+.68*abs(sin(j*17.13+e.id))
   const launch=off(e,body?r*.31*intensity:0,heading)
   const p=off(launch,r*v,a)
   const gravity=k===4?29:k===3?17:11
   const height=gravity*v*4*f*(1-f)
   const heavy=k===4||k===3
   if(heavy&&j%3===0){
    c.globalAlpha=.36*(1-f);rect(p.x-1,p.y,4,2,ink)
   }
   p.y-=steam?f*27:k===1?18*f:height
   c.globalAlpha=(1-f)*(steam?.53:1)
   if(heavy&&j%3===0){
    const tip=off(p,4*power,a+f*7)
    poly([tip,off(p,3,a+f*7+2),off(p,3,a+f*7-2)],K[k]);speck(tip,H[k],1.8)
   }else{
    if(!low&&j%3===0)line([p,off(p,-(1-f)*v*8*power,a)],C[k],k===0?.85:1.25)
    speck(p,steam?'#daf7fc':j%3?C[k]:H[k],j%3?.9:steam?2.2:1.6)
   }
  }
  c.globalAlpha=1
 }
 // The readable silhouette is always above additive light and reflected fragments.
 for(let a of w.actors){
  if(!mini)footfall(w,a)
  const cast=a.cast&&w.fx.findLast(e=>e.type==='cast'&&D(e,a)<55)
  mage(cast?{...a,castColor:cast.k}:a,mini?2:1,-1,mini)
 }

}

export const pads=[pos(299,552),pos(221,573),pos(151,540)]
const names=['Вода','Огонь','Молния','Лёд','Камень','Ветер','Ростки']
const titles=['Снаряд','Мина','Щит','Двойник','Воронка','Метеор','Стая','Волна']
const labels=['Веер','Эхо','Возврат','Охота','Взрыв','Орбита','Рикошет','Размах','Осколки','Вытяжка','След','Тяга','Деление','Слияние','Толчок','Пульс','Зеркало','Пробой']
const bronze='#8f673d',jade='#72e0c4',paper='#f8e7bf',pine='#214541'
function bevel(x,y,w,h,cut,col){
 poly([pos(x+cut,y),pos(x+w-cut,y),pos(x+w,y+cut),pos(x+w,y+h-cut),pos(x+w-cut,y+h),pos(x+cut,y+h),pos(x,y+h-cut),pos(x,y+cut)],col)
}
function plate(x,y,w,h,color=dark,trim=bronze){
 bevel(x,y+3,w,h,7,'#071513bb');bevel(x,y,w,h,7,trim)
 bevel(x+1,y+1,w-2,h-2,6,ink);bevel(x+3,y+3,w-6,h-6,5,color)
 rect(x+7,y,w-14,1,gold);rect(x+7,y+h-2,w-14,1,'#4d3826')
 for(const sx of [x+6,x+w-6])for(const sy of [y+6,y+h-6])gem(sx,sy,1.4,trim)
}
function track(y,label){
 const w=label.length*3.4+12
 for(let d of [-1,1]){
  rect(d<0?36:180+w,y,144-w,1,'#88704c')
  gem(180+d*w,y,3,gold);gem(180+d*144,y,2,gold)
 }
 txt(label,180,y,10,gold,700,'monospace')
}
function glyph(p,sp,r){
 const {k,f}=sp
 c.save();c.translate(p.x,p.y);c.scale(r/16,r/16)
 const P=(points,color=H[k])=>poly(points.map(([x,y])=>pos(x,y)),color)
 if(f===2){
  P([[-13,-10],[0,-15],[13,-10],[11,4],[6,11],[0,15],[-6,11],[-11,4]])
  P([[-10,-8],[0,-12],[10,-8],[8,4],[0,12],[-8,4]],C[k])
  P([[0,-11],[9,-7],[7,4],[0,11]],K[k]);gem(0,-1,5,cream)
 }else if(f===3){
  for(let d of [-1,1]){dot(d*6,-6,5,d<0?C[k]:H[k]);P([[d*1,1],[d*7,-1],[d*12,2],[d*15,11],[d,8]],d<0?C[k]:H[k])}
 }else if(f===1){gem(0,0,14,H[k]);gem(0,0,11,K[k]);gem(0,0,6,C[k]);gem(0,0,3,cream);for(let j of [-1,1])for(let i of [-1,1])gem(j*11,i*11,2,H[k])}
 else if(f===4){for(let j=0;j<3;j++){c.rotate(U/3);P([[-1,-4],[5,-10],[15,-8],[9,-14],[1,-15],[-6,-11],[-7,-4],[0,0]],j?C[k]:H[k])}dot(0,0,4,cream)}
 else if(f===5){P([[-12,3],[-6,-7],[15,-15],[8,1],[1,11],[-7,13]],C[k]);dot(-4,5,8,H[k]);gem(-4,5,5,K[k]);gem(-5,4,2,cream)}
 else if(f===6){for(let i=-1;i<=1;i++){c.save();c.translate(i*10,abs(i)*8-4);P([[-7,-4],[0,-1],[7,-4],[0,7]],i?C[k]:H[k]);c.restore()}}
 else if(f===7||k===5){for(let j=0;j<3;j++){const y=j*7-9;P([[-15,y+2],[-4,y-2],[7,y+1],[15,y-2],[9,y+5],[-4,y+2],[-15,y+6]],j===1?H[k]:C[k])}}
 else if(k===0){
  P([[0,-16],[11,1],[11,8],[6,14],[-5,14],[-11,8],[-11,1]],C[k])
  P([[0,-11],[-7,3],[-5,8],[-2,9],[-3,4]],H[k]);rect(4,3,3,4,cream)
 }else if(k===1){
  P([[-11,10],[-13,2],[-7,-7],[-6,0],[0,-9],[-2,-16],[7,-9],[8,-4],[12,-6],[13,4],[8,12],[0,15]],C[k])
  P([[-6,10],[-5,4],[-2,6],[3,-5],[7,5],[5,12],[0,15]],H[k])
  P([[-2,11],[1,6],[4,12],[0,14]],cream)
 }else if(k===2){P([[2,-15],[12,-15],[3,-3],[11,-3],[-7,16],[-3,3],[-12,3]],C[k]);P([[4,-14],[-6,0],[1,0],[-5,12],[8,-2],[1,-2],[10,-14]],H[k])}
 else if(k===3){for(let j=0;j<6;j++){c.rotate(PI/3);line([pos(0,0),pos(0,-15)],H[k],2);line([pos(-4,-12),pos(0,-8),pos(4,-12)],C[k],2)}gem(0,0,4,cream)}
 else if(k===4){P([[-14,3],[-5,-12],[8,-11],[15,1],[8,12],[-9,12]],C[k]);P([[-14,3],[-5,-12],[8,-11],[1,-1]],H[k]);P([[3,0],[8,-10],[14,1],[7,10]],K[k])}
 else{P([[-10,12],[-13,3],[-6,-7],[13,-13],[10,4],[3,11]],C[k]);line([pos(-13,14),pos(7,-6)],H[k],2)}
 c.restore()
}
// Gold inlays show the proposed change while the bezel retains the material.
function inlay(p,mod){
 let x=p.x,y=p.y
 const arrow=(a,b)=>{
  const v=dir(b,a)
  line([a,b],cream,2);line([off(b,5,v-.7),b,off(b,5,v+.7)],gold,2)
 }
 const points=(...values)=>values.map(([dx,dy])=>pos(x+dx,y+dy))
 const [top,bottom,left,right]=points([0,-11],[0,11],[-12,0],[12,0])
 if(mod==='fan'||mod==='split'){
  for(let j of mod==='fan'?[-1,0,1]:[-1,1])arrow(bottom,pos(x+11*j,y-9))
 }else if(mod==='return'||mod==='bounce'){
  const [a,b,d]=points([-9,9],[-7,-8],[9,6])
  line([a,b],cream,2);arrow(b,d)
 }else if(mod==='echo'||mod==='pulse'){
  for(let j=0;j<3;j++)dot(x+(mod==='echo'?(j-1)*7:0),y,mod==='echo'?5:2+j*4,j?cream:gold,1.7)
 }else if(mod==='orbit'||mod==='hunt'||mod==='giant'){
  dot(x,y,10,gold,1.5);gem(x,y,mod==='giant'?8:4,cream)
  if(mod==='orbit')gem(x+7,y-7,4,cream)
  if(mod==='hunt')for(let a of [top,bottom,left,right])line([off(p,7,dir(p,a)),off(p,14,dir(p,a))],cream,2)
 }else if(mod==='repel'||mod==='magnet'||mod==='fuse'){
  gem(x,y,3.5,gold)
  for(let a of [top,left,right,bottom]){
   const m=off(p,5,dir(p,a))
   if(mod==='repel')arrow(m,a);else arrow(a,m)
  }
 }else if(mod==='mirror'){
  for(let d of [-1,1])line(points([d*10,-8],[d*3,0],[d*10,8]),cream,2)
  line([top,bottom],gold,2)
 }else if(mod==='trail'||mod==='leech'||mod==='pierce'){
  if(mod==='leech')glyph(p,{k:0,f:0},9)
  else arrow(bottom,top)
  for(let d of [-1,1])for(let j=0;j<3;j++)gem(x+d*8,y+7-6*j,j+1,gold)
 }else{
  for(let i=0;i<8;i++){
   let a=i*PI/4
   if(mod==='burst')line([off(p,5,a),off(p,i%2?9:13,a)],cream,2)
   else gem(x+cos(a)*10,y+sin(a)*10,i%2?2:3,cream)
  }
  gem(x,y,4,gold)
 }
}
function seal(p,sp,r,active=false,mod=null){
 const {x,y}=p,k=sp.k
 const disk=(radius,col)=>poly(Array.from({length:12},(_,j)=>off(p,radius,PI*j/6+PI/12)),col)
 disk(r+2,ink);disk(r+1,active?paper:bronze);disk(r-1,'#503a2c');disk(r-3,active?gold:'#b99257')
 disk(r-4,ink);disk(r-6,K[k])
 const paint=c.createLinearGradient(x,y-r,x,y+r)
 paint.addColorStop(0,K[k]);paint.addColorStop(1,ink)
 disk(r-7,paint)
 for(let j=0;j<4;j++)gem(x+cos(j*PI/2)*(r-3.5),y+sin(j*PI/2)*(r-3.5),2,active?cream:gold)
 if(mod)inlay(p,mod);else glyph(p,sp,(r-5)*.68)
 for(let i=0;i<sp.m.length;i++){
  const q=off(p,r-6,PI/2+(i-(sp.m.length-1)*.5)*.19);gem(q.x,q.y,2.3,ink);gem(q.x,q.y,1.7,gold)
 }
}
function button(y,v){
 plate(76,y-23,208,46,gold,cream);rect(88,y-18,184,1,cream)
 txt(v,180,y,16,ink);gem(98,y,4,bronze);gem(262,y,4,bronze)
}
function progress(w,y){
 const n=w.stage,lo=flow.stages[max(0,n-1)],hi=flow.stages[n]||flow.duration
 const t=w.phase==='pick'?n:n-1+sat((w.ticks-lo)/(hi-lo))
 rect(30,y-1,300,3,ink);rect(30,y,300,1,'#677169');rect(30,y,300*sat(t/10),1,gold)
 for(let j=0;j<11;j++){
  const x=30+j*30,r=[0,2,4].includes(j)?5:3
  gem(x,y,r+2,ink);gem(x,y,r,j<=t?gold:'#687b70');if(j>t)gem(x,y,r-1,pine)
  if(j===floor(t))gem(x,y,r*.65,cream)
 }
}
function hud(w,ui){
 const {me,online}=ui
 rect(0,0,360,63,ink);rect(0,1,360,58,dark)
 for(let j=0;j<2;j++){
  const id=j?1-me:me,a=w.actors[id],d=j?-1:1,px=j?337:23,home=j?314:46
  const tone=j?'#f88a55':jade
  bevel(px-19,9,38,43,7,bronze);bevel(px-18,10,36,41,6,ink)
  bevel(px-16,12,32,37,5,j?'#4f3429':pine)
  drawMageBust(c,looks[id],px-15,13,30,35,{mageId:portraits[id],enemy:!!j,time:reduced?0:clock+id*1.71})
  const size=100
  const bar=(w,y,h,col)=>rect(home+(j?-w:0),y,w,h,col)
  txt(j?(online?'СОПЕРНИК':'ЗАРЯ'):'ВЫ',home+d*(j&&online?31:14),16,10,tone)
  txt(Math.ceil(a.hp),home+d*85,16,14,cream,800,'monospace')
  bar(size,26,10,ink);bar(size-1,27,8,'#573a2d');bar(a.hp,27,8,tone);bar(a.hp,27,2,j?'#ffe3ae':'#d8ffed')
  for(let i=1;i<5;i++)rect(home+d*i*20,28,1,7,'#1221278c')
  if(a.shield)bar(a.shield*size/12,37,2,'#bafaff')
  a.spells.forEach((sp,i)=>{let x=home+d*(7+i*16);glyph(pos(x,48),sp,6)})
 }
 rect(0,59,360,4,'#583925');rect(0,59,360,1,gold)
 plate(154,4,52,54,pine,gold)
 const t=Math.ceil((flow.duration-w.ticks)/60)
 txt(floor(t/60)+':'+String(t%60).padStart(2,'0'),180,21,15,t<11?'#ffab79':cream,800,'monospace')
 for(let j of [-1,1])rect(178+j*4,34,4,11,gold)
}
function controls(a,w,ui){
 const {move,held}=ui
 rect(0,502,360,138,ink)
 const bg=c.createLinearGradient(0,504,0,640)
 bg.addColorStop(0,'#284b42');bg.addColorStop(.58,'#16332f');bg.addColorStop(1,'#0d2221')
 rect(0,506,360,134,bg)
 for(let j=0;j<22;j++){
  const x=j*18
  line([pos(x-8,509),pos(x,516),pos(x+8,509)],'#50736870',1)
 }
 rect(0,503,360,2,bronze);rect(0,503,360,1,gold)
 const center=pos(62,560),stick=pos(62+move.x*24,560+move.y*24)
 dot(62,560,41,ink);dot(62,560,40,'#8f875e',1);dot(62,560,34,pine)
 for(let j=0;j<8;j++){
  const q=off(center,31,j*PI/4)
  gem(q.x,q.y,j%2?1.5:3,j%2?'#729182':'#cfbc87')
 }
 dot(stick.x,stick.y+2,19,ink);dot(stick.x,stick.y,18,'#a48d60');dot(stick.x,stick.y,16,'#305a4a')
 dot(stick.x,stick.y,14,'#528771',1);gem(stick.x,stick.y,7,gold);gem(stick.x,stick.y,5,pine)
 pads.forEach((p,i)=>{
  const sp=a.spells[i],r=i?30:36,active=held?.slot===i
  if(!sp){
   const next=i===1?2:4
   dot(p.x,p.y,r-4,'#112926');dot(p.x,p.y,r-5,'#657568',1)
   dot(p.x,p.y-6,5,'#a5b2a1',2);rect(p.x-7,p.y-6,14,10,'#a5b2a1');rect(p.x-1,p.y-3,2,4,ink)
   txt(Math.ceil(max(0,flow.stages[next]-w.ticks)/60)+' с',p.x,p.y+14,10,'#c2c9b0')
   return
  }
  seal(p,sp,r,active)
  if(a.cool[i]>0){
   const f=a.cool[i]/flow.cooldown(sp)
   c.beginPath();c.moveTo(p.x,p.y);c.arc(p.x,p.y,r-4,-PI/2,-PI/2+U*f);c.fillStyle='#030f14bf';c.fill()
   c.beginPath();c.arc(p.x,p.y,r,-PI/2+U*f,PI*1.5);c.strokeStyle=H[sp.k];c.lineWidth=2;c.stroke()
   if(a.cool[i]>60){dot(p.x,p.y,11,"#071613d9");txt(Math.ceil(a.cool[i]/60),p.x,p.y,14,cream)}
  }else if(!reduced)glow(off(p,r-4,-1.58+sin(clock*2+i)),sp.k,8,.55)
  if(active&&held.aim!=null){
   let tip=off(p,r+4,held.aim);gem(tip.x,tip.y,6,H[sp.k])
   for(let l=0;l<6;l++){let q=off(a,22+l*10,held.aim);gem(q.x,q.y,1.9,H[sp.k])}
  }
  txt(sp.f?titles[sp.f]:names[sp.k],p.x,p.y+r+10,10,cream,700,'Segoe UI',68)
 })
 progress(w,625)
}

const meanings=['Три направления','Повторный каст','Летит обратно','Ищет цель','Удар по площади','Кружит рядом','Отскок от края','Больше размер','Бьёт осколками','Крадёт жизнь','Широкий след','Притягивает','Раздваивается','Сливает заряды','Отталкивает','Бьёт волнами','Отражает удар','Проходит насквозь']
const schoolNotes=['Проводит ток','Поджигает пол','Бьёт по воде','Замораживает','Замедляет','Сдвигает цель','Питает щит']
function draft(g,ui){
 const {w,me,previews,choices,slot,pending,online}=ui
 const a=w.actors[me],unlock=[0,2,4].includes(w.stage)
 if(ground)c.drawImage(ground,0,0,360,719)
 rect(0,0,360,640,'#071d1b94')
 const blur=c.createLinearGradient(0,0,0,640)
 blur.addColorStop(0,'#07171517');blur.addColorStop(.35,'#091b1acc');blur.addColorStop(.78,'#0a2524ee');blur.addColorStop(1,'#061a18')
 rect(0,0,360,640,blur)
 plate(308,12,40,38,pine);txt('×',328,30,20,cream)
 track(66,'С Л И Я Н И Е')
 txt(!w.stage?'Первая стихия':unlock?'Новая печать':'Эволюция',180,101,27,cream,700,'Georgia')
 progress(w,135)
 if(w.picked[me])txt('Соперник выбирает…',180,310,16)
 else choices.forEach((option,j)=>{
  const {sp,mod}=option,k=sp.k,x=10+j*114,focus=pending===j
  const enter=reduced?1:sat((ui.clock-ui.since-j*.045)*5)
  const y=164+(1-enter)**3*18-(focus?7:0)
  const mid=x+56,name=mod?labels[flow.mods.indexOf(mod)]:option.element||!w.stage?names[k]:titles[sp.f]
  const note=mod?meanings[flow.mods.indexOf(mod)]:option.element||!w.stage?schoolNotes[k]:names[k]
  plate(x,y,112,281,dark,focus?cream:gold)
  world(previews[j],true);c=g
  c.drawImage(cache,123,152,474,836,x+5,y+5,102,171)
  rect(x+5,y+5,102,3,K[k])
  bevel(x+5,y+5,23,17,3,ink)
  txt(['I','II','III'][j],x+17,y+14,10,cream,700,'Georgia')
  rect(x+4,y+176,104,100,paper)
  rect(x+4,y+176,104,3,bronze)
  for(let d of [-1,1])gem(mid+d*40,y+191,2.5,bronze)
  seal(pos(mid,y+178),sp,24,focus,mod)
  txt(name,mid,y+220,15,ink,800,'Georgia',97)
  txt(note,mid,y+241,11,'#4a4230',700,'Segoe UI',96)
  rect(mid-30,y+260,60,1,'#c49961');gem(mid,y+260,4,bronze)
  if(focus)glow(pos(mid,y+178),k,55,.48)
 })
 if(!unlock&&!w.picked[me]){
  track(478,'ЧТО УСИЛИТЬ')
  a.spells.forEach((sp,j)=>{
   const p=pos(180+76*(j-(a.spells.length-1)/2),532)
   seal(p,sp,26,j===slot)
   if(j===slot){gem(p.x,p.y-33,4,gold);dot(p.x,p.y,31,gold,1)}
   txt(sp.f?titles[sp.f]:names[sp.k],p.x,578,11,j===slot?cream:C[sp.k])
  })
 }else if(!w.picked[me]){
  track(484,'ВЫБЕРИ ОДНУ ИЗ ТРЁХ')
  for(let j=0;j<3;j++){
   const p=pos(118+j*62,538)
   if(a.spells[j])seal(p,a.spells[j],21)
   else{
    gem(p.x,p.y,21,j===a.spells.length?gold:'#4a6459');gem(p.x,p.y,19,dark)
    txt(j===a.spells.length?'+':['I','II','III'][j],p.x,p.y,16,j===a.spells.length?cream:'#789586')
   }
  }
 }
 if(online)txt(ui.left+' с',180,613,13,gold)
}
function overlay(ui){
 const {w,me,online}=ui,end=w.phase==='result',a=w.actors[me]
 rect(0,0,360,640,'#041d19ab');plate(34,75,292,529,dark,gold)
 track(111,end?'ИТОГ ДУЭЛИ':'С Л И Я Н И Е')
 txt(end?w.champion===null?'Ничья':w.champion===me?'Победа':'Поражение':online?'Выйти из боя?':'Пауза',180,152,29,cream,700,'Georgia')
 if(end){
  const winner=w.actors[w.champion??me]
  glow(pos(180,246),w.champion===me?0:1,70,.34)
  mage({...winner,x:180,y:266,cast:0,flash:0,face:PI/2,vx:0,vy:0,shield:0},4)
  txt('Вы    '+Math.ceil(a.hp)+'     /     '+Math.ceil(w.actors[1-me].hp)+'    Соперник',180,324,15)
  track(366,'ВАШИ ПЕЧАТИ')
  a.spells.forEach((sp,i)=>seal(pos(180+(i-(a.spells.length-1)/2)*68,416),sp,25))
  if(!online)button(494,'Снова')
 }else{
  a.spells.forEach((sp,i)=>seal(pos(180+(i-(a.spells.length-1)/2)*66,223),sp,23))
  button(303,'Продолжить')
  txt(online?'Бой продолжается':'Тяни печать, чтобы направить удар',180,370,13,cream)
  if(!online)txt('WASD   ·   1   2   3',180,399,12,jade)
  plate(94,430,172,42,pine);txt(ui.sound?'Звук включён':'Звук выключен',180,451,14,cream)
 }
 plate(94,537,172,44,pine);txt('В меню',180,559,15,gold)
}
export function render(g,ui){
 const {w,me,online,paused,press}=ui
 clock=reduced?w.ticks/60:ui.clock;low=ui.low||reduced
 loadCourt()
 c=g;c.setTransform(2,0,0,2,0,0);c.imageSmoothingEnabled=false
 rect(0,0,360,640,dark)
 if(w.phase==='pick'&&!paused)draft(g,ui)
 else{
  world(w,false,ui.impacts);c=g
  c.drawImage(cache,0,0,360,640)
  hud(w,ui);controls(w.actors[me],w,ui)
  if(w.phase==='result'||paused)overlay(ui)
  else if(online&&ui.stale)txt('Ждём подключения…',180,84,14,gold)
 }
 if(!reduced&&press&&clock-press.t<.25){c.globalAlpha=sat(1-(clock-press.t)*4);dot(press.x,press.y,6+(clock-press.t)*72,cream,1);c.globalAlpha=1}
}
