import {drawLiving,afterHit} from './living-art.mjs'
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

let lights=[]
function glow(p,k,r,alpha=.5){
 if(!lights[k]){
  let a=document.createElement('canvas');a.width=a.height=96;let h=a.getContext('2d'),z=h.createRadialGradient(48,48,1,48,48,48)
  z.addColorStop(0,C[k]);z.addColorStop(.5,C[k]+'68');z.addColorStop(1,C[k]+'00')
  h.fillStyle=z;h.fillRect(0,0,96,96);lights[k]=a
 }
 c.save();c.globalCompositeOperation='screen';c.globalAlpha*=alpha;c.drawImage(lights[k],p.x-r,p.y-r,2*r,2*r);c.restore()
}
import {renderForgeMage,drawMageBust,forgeMageStatus} from './mage-pixel.mjs'
import {drawForgeParticle,forgeImpactFrame,forgeReactionFrame} from './forge-spells.mjs'
import {drawMaterial} from './tide-materials.mjs'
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
const recoilSprite=document.createElement('canvas')
recoilSprite.width=recoilSprite.height=108
function mage(a,scale=1,ghost=-1,preview=false,tick=0){
 const {x,y,flash=0,cast=0}=a
 const face=cast>3?(a.castTh??a.face):a.face
 // The lower fighter always casts the local preview, even for a joining player.
 const id=preview&&seat===1?1-a.id:a.id,player=id===seat
 if(!a.hp){gem(x,y,5,cream);gem(x,y,3,C[id]);return}
 const now=reduced?0:clock+id*1.71
 const speed=min(1,hypot(a.vx||0,a.vy||0)/2),stride=sin(now*14)*speed*.65
 const recoil=reduced?0:sin(cast*PI/16)*2.5
 c.save()
 c.translate(round(2*(x-cos(face)*recoil))/2,round(2*(y+6+stride-sin(face)*recoil+flash*.29))/2)
 c.scale(scale,scale)
 const h=ghost<0&&!reduced?a.impact:null,age=h?tick-h.t:99
 const opts={mageId:portraits[id],enemy:!player,face,casting:cast/38,
  time:now,moving:reduced?0:speed,flash:flash/40,shield:a.shield,alpha:ghost>=0?.58:1}
 if(h&&age>=0&&age<h.pin+19){
  const u=max(0,age-h.pin),p=h.power
  const hang=sin(PI*sat(u/13)),brace=sin(PI*sat((u-12)/6))
  const tilt=clamp((cos(h.th)+.36*sin(h.th))*.52,-.44,.44)
  const kick=p*(hang*.76+max(0,1-u/4)*.5-brace*.27)
  const z=snapLocal(p*(hang*6.1-brace*1.45))
  const s=recoilSprite.getContext('2d')
  s.setTransform(2,0,0,2,54,66);s.clearRect(-27,-33,54,54)
  renderForgeMage(s,looks[id],{...opts,casting:0,time:now-min(age,h.pin)/60,moving:hang>.1?1:0,pose:{impact:p}})
  if(age<h.pin+2){
   s.save();s.globalCompositeOperation='source-atop'
   s.globalAlpha=age<h.pin?.88:.4
   s.fillStyle=h.k===1?'#ffe9aa':'#d1fbff';s.fillRect(-25,-31,50,47);s.restore()
  }
  c.save();c.imageSmoothingEnabled=false
  rect(-8,3,16,3,'#11182377')
  c.translate(snapLocal(cos(h.th)*kick*2),-z+snapLocal(sin(h.th)*kick*1.5));c.rotate(tilt*kick)
  c.drawImage(recoilSprite,-27,-33,54,54)
  c.restore()
 }else renderForgeMage(c,looks[id],opts)
 function snapLocal(x){return round(x*2)*.5}
 if(ghost<0&&scale===1){
  rect(-7,7,14,2,'#101c20');rect(-6,7,12,1,player?'#9ae9e6':'#ffaf6e')
  if(player){rect(-2,-27,5,1,'#fff0c0');rect(-1,-26,3,1,'#fff0c0');rect(0,-25,1,1,'#fff0c0')}
 }
 c.restore()
 if(cast&&!low&&!preview){
  const k=a.castK??a.castColor??a.id,energy=sat(cast/16)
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
 const length=D(p,q),n=clamp(round(length/5),3,23),t=reduced?0:clock*2.7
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
 const alpha=c.globalAlpha
 c.globalAlpha*=.36;line(points,K[k],6)
 c.globalAlpha*=1.8;line(points,C[k],3)
 for(let path of branches)line(path,C[k],1)
 c.globalAlpha=alpha;line(points,'#f7fff1',1.15)
 for(let v of points)speck(v,'#ffffff',1.1)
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
 const {x,y,r,f,k,th,age}=o,t=age/60
 const grow=sat(age/10)
 if(f===3){
  c.save();c.globalAlpha=.16+.84*grow
  mage({...o,face:th,hp:1,flash:0},max(.1,grow),k,w.preview)
  dustRing(o,r,k,t,.56);c.restore();return
 }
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
 if(f===4){vortex(o,t);return}
 if(f===1){
  const arm=sat((age-20)/17)
  dot(x,y,r*.88,'#10151597',0,.54)
  if(arm>0){
   glow(o,k,r*2.1,arm*(.32+.16*sin(t*7)))
   dustRing(o,r+sin(t*5)*2,k,t,.55)
   for(let j=0;j<4;j++){
    const p=off(o,(r+3)*arm,j*PI/2+t*.57)
    gem(p.x,p.y,2*arm,H[k])
   }
  }
 }
 const height=o.z||0,p=pos(x,y-height)
 if(f===5){
  const u=age/o.life,mark=sat((age-5)/12)
  c.save();c.globalAlpha=mark*.86
  dot(o.q.x,o.q.y,5+u*r,'#061a2285',0,.54)
  dustRing(o.q,17+19*(1-u),k,t,.64);dustRing(o.q,18*u,k,t,.64)
  c.restore()
 }
 if(f!==1&&o.slot>=0){
  dot(x,y+5,r*.84/(1+height/130),'#08130f66',0,.41)
  if(!low)glow(p,k,r*(k===1?3.1:2.3),k===4?.14:.33)
 }
 drawMaterial(c,o,low)
 if(f===7){
  const front=Array.from({length:25},(_,j)=>off(p,r*1.31,th+(j-12)*.115))
  line(front,K[k],3.5);line(front,C[k],2);line(front.slice(4,21),H[k],1)
 }
 if(f===6)for(const d of [-1,1]){
  const tip=off(p,r*1.45,th+d*(1.6+.57*sin(t*23+o.uid)))
  line([off(p,r*.61,th),tip,off(tip,r*.68,th+3)],H[k],1.25)
 }
 if(o.charge!=null)for(let j of [-1,1]){
  let u=off(p,j*(r+3),clock*7);speck(u,K[o.charge],2.5);speck(u,H[o.charge],1.5)
 }
 if(o.m.includes('burst'))dustRing(p,r+2,k,t)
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
  const f=sin(j*14.57+clock*6.16),a=sat((end-w.ticks)/45)*sat((w.ticks-(w.tiles[j][4]??-20)+1)/9)
  const wet=!k||k===3,hot=lit>w.ticks,h=hot?2:k
  c.globalAlpha=.69*a
  const up=w.tiles[j-36]?.[0]===k,left=w.tiles[j-1]?.[0]===k
  const right=w.tiles[+j+1]?.[0]===k,down=w.tiles[+j+36]?.[0]===k
  const color=hot?'#168d9a':wet?(k===3?'#659bd4':'#176287'):K[k]
  if(w.lab&&(k===3||k===4||k===1)){
   const age=w.ticks-w.tiles[j][4],q=j*4.716
   const opacity=sat((end-w.ticks)/126)*a
   if(k===1){
    const s=(1-.43*sat(age/84))
    c.globalAlpha=opacity*.32
    dot(x+sin(q)*2,y+cos(q*2)*1.8,(7.3+cos(q)*1.8)*s,'#632f26',0,.7)
    line([pos(x-5,y+cos(q)*4),pos(x,y+sin(q)*4),pos(x+4,y+cos(q+3)*3)],1,'#da632e')
    c.globalAlpha=opacity*.9
    for(let n=0;n<4;n++){
     const p=q+n*8.1,u=(clock*1.73+abs(sin(p)))%1
     c.globalAlpha=opacity*s*(1-u*.62)
     rect(x+sin(p)*5+s*sin(u*4),y+cos(p)*3-u*9*s,1.2,n%2?1.2:2.6,n%2?'#ff952f':'#ffcf6d')
    }
   }else if(k===3){
    c.globalAlpha=opacity*.31
    dot(x,y,5,'#78aafa',0,.76)
    c.globalAlpha=opacity*.61
    line([pos(x-4,y+sin(q)*4),pos(x+sin(q)*2,y-2),pos(x+4,y+cos(q)*3)],'#b1dcff',.86)
    rect(x+cos(q)*4,y+sin(q)*4,1.5,1.5,'#d6efff')
   }else{
    c.globalAlpha=opacity*.77
    line([pos(x-3,y+sin(q)*3),pos(x+sin(q),y-1),pos(x+3,y+cos(q)*2)],'#523a36',1.7)
    rect(x+4*sin(q),y+2,2,1.5,'#dea773')
   }
   c.globalAlpha=1;continue
  }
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
    // Sample a continuous shoreline in world coordinates. Adjacent rows share
    // the same waves, while only open edges receive a glint.
    for(let row=-2;row<=2;row++){
     const v=y+2*row,u=abs(row),edge=(row<0?!up:!down)?u*u*.7:0
     const phase=v*.16+sin(v*.26+x*.04)+clock*.67
     const ripple=wet&&!k?1.7*sin(phase)+.8*cos(v*.7):1.6*sin(v*.27+j)
     const l=left?-5:-5+round(edge+ripple)
     const r=right?5:5-round(edge+1.4*cos(phase*1.3+x*.01))
     if(r<=l)continue
     rect(x+l,v-1,r-l,2,color)
     if(wet&&!left)rect(x+l,v-1,1,2,ripple<-.84?H[h]:C[h])
     if(wet&&!right)rect(x+r-1,v-1,1,2,ripple>1.23?C[h]:K[h])
    }
   }
   c.globalAlpha=a*.82
   if(wet){
    if(!up)rect(x-3,y-5,5,1,C[h])
    if(!down)rect(x-2,y+4,4,1,K[h])
    if(f>.15)rect(x-4,y+2*f,3+2*f,.7,C[h])
    if(!low&&!k){
     const ripple=sin(x*.098+clock*2.8)+sin(y*.26-clock*3.4)
     if(ripple>1.22){
      rect(x-3,y+ripple,6,1,H[h])
      rect(x-1,y+ripple-1,5,1,C[h])
     }
    }
    if(k===3){
     const b=cos(j*5.23),d=sin(j*1.15)
     line([pos(x-4,y+4*d),pos(x+b,y-1),pos(x+b*4,y-5)],H[k],.65)
     if(d>.1)poly([pos(x-4,y+3),pos(x+b*4,y-5),pos(x+3,y+d)],C[k])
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
 for(let o of w.wakes||[])drawMaterial(c,o,low,o.fade*.75)
 for(let o of w.shots)entity(o,w)
 for(let e of w.fx){
  if(e.t>w.ticks)continue
  const k=e.k,f=sat((w.ticks-e.t)/32),r=e.r*(1-(1-f)**3),blast=e.type==='blast'
  if(e.type==='arc'){
   if(f<.76){
    c.save();c.globalAlpha=sat((.76-f)*2.05)
    filament(e,pos(e.ex,e.ey),2,e.id)
    if(!low)glow(e,2,21,.29*(1-f))
    c.restore()
   }
   continue
  }
  if(e.type==='cast'){
   if(!low&&f<.35)glow(e,k,11,.5*(1-f/.35))
   continue
  }
  if(e.type==='land'){
   const z=sat(f*2)
   c.globalAlpha=(1-z)*.68
   for(let i=0;i<8;i++){
    const p=off(e,z*10,i*2.4)
    speck(pos(p.x,p.y-14*z*(1-z)),i%3?K[k]:H[k],1.2)
   }
   c.globalAlpha=1;continue
  }
  if(e.ex!=null){
   const q=pos(e.ex,e.ey),u=sat(f*2)
   c.globalAlpha=(1-u)*.91
   line([e,mix(e,q,u)],C[k],1.6)
   for(let j=0;j<5;j++)speck(mix(e,q,sat(u*1.42-j*.091)),H[k],2)
   c.globalAlpha=1
   if(e.type==='transfer'||e.type==='absorb'||e.type==='imprint')continue
  }
  const steam=e.type==='steam',hit=e.type==='hurt'
  const body=e.uid?{th:e.th,r:e.size}:impacts?.get(e.id),heading=body?.th??e.id*2.41
  const intensity=clamp((body?.r??7)/9,.5,1.8),big=blast||e.r>43
  const power=big?1.46:hit?1.18:intensity
  if(!low&&f<.43&&!steam){
   const brightness=w.fx.length>16?.5:1
   glow(e,k,min(65,2.45*e.r)*power,(.43-f)*brightness)
  }
  if(!e.uid||blast||steam){
   const stamp=steam?forgeReactionFrame('steam',f,reduced):forgeImpactFrame(baseStyles[k],f,1,reduced)
   drawForgeParticle(c,stamp,e.x,e.y,schools[k],1-f,blast?2:1)
  }
  if(blast||e.type==='block'||k===0&&!steam){
   c.globalAlpha=(1-f)*.85
   dustRing(e,r,k,f,k===0?.47:.85)
   if(k===0)dot(e.x,e.y,r*.77,'#b8f6ff',.65,.47)
  }
  if(k===5||k===6){
   c.globalAlpha=(1-f)**2
   for(let j=0;j<6;j++){
    const a=heading+j*U/6
    const curve=Array.from({length:10},(_,i)=>off(e,r*i*.104,a+(k===5?1.6:-.6)*i/10+f))
    line(curve,C[k],1.35)
    if(k===6){
     const tip=curve[9]
     poly([tip,off(tip,r*.32,a-.75),off(tip,r*.16,a+.34)],H[k])
    }
   }
   c.globalAlpha=1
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
 if(w.lab){c.save();drawLiving(c,w);c.restore()}
 // The readable silhouette is always above additive light and reflected fragments.
 for(let a of w.actors){
  if(!mini)footfall(w,a)
  mage(a,mini?2:1,-1,mini,w.ticks)
 }
 if(w.lab&&!reduced)afterHit(c,w)

}

export const names=['Вода','Огонь','Молния','Лёд','Камень','Ветер','Ростки']
export const titles=['Снаряд','Мина','Щит','Двойник','Воронка','Метеор','Стая','Волна']
export const labels=['Веер','Эхо','Возврат','Охота','Взрыв','Орбита','Рикошет','Размах','Осколки','Вытяжка','След','Тяга','Деление','Слияние','Толчок','Пульс','Зеркало','Пробой']
const bronze='#b18152',paper='#f8e7bf'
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
export const meanings=['Три направления','Повторный каст','Летит обратно','Ищет цель','Удар по площади','Кружит рядом','Отскок от края','Больше размер','Бьёт осколками','Крадёт жизнь','Широкий след','Притягивает','Раздваивается','Сливает заряды','Отталкивает','Бьёт волнами','Отражает удар','Проходит насквозь']
export const schoolNotes=['Проводит ток','Поджигает пол','Бьёт по воде','Замораживает','Замедляет','Сдвигает цель','Питает щит']

export const colors=C
export function sealArt(canvas,sp,mod=null){
 const key=[sp.k,sp.f,sp.m.join(','),mod].join(':')
 if(canvas.dataset.seal===key)return
 canvas.dataset.seal=key
 c=canvas.getContext('2d')
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,80,80)
 seal(pos(40,40),sp,37,false,mod)
}
export function paintPortrait(canvas,id,full=false){
 const look=looks[id],portrait=portraits[id]
 if(canvas.look===look&&canvas.portrait===portrait&&canvas.own===(id===seat))return
 if(forgeMageStatus()==='ready'){
  canvas.look=look;canvas.portrait=portrait;canvas.own=id===seat
 }
 const g=canvas.getContext('2d')
 g.clearRect(0,0,canvas.width,canvas.height)
 if(full){
  renderForgeMage(g,look,{x:64,y:108,mageId:portrait,enemy:id!==seat,face:PI/2,scale:4})
 }else drawMageBust(g,look,0,0,72,76,{mageId:portrait,enemy:id!==seat})
}
export function playerName(id,online){
 return looks[id]?.source&&looks[id].source!=='guest'?looks[id].name:id===seat?'Вы':online?'Соперник':'Заря'
}
export function previewFrame(canvas,w,time){
 clock=reduced?w.ticks/60:time;low=true;loadCourt()
 world(w,true)
 const g=canvas.getContext('2d')
 g.imageSmoothingEnabled=false
 g.drawImage(cache,124,152,472,836,0,0,canvas.width,canvas.height)
}
export function render(g,ui){
 const {w,me,held}=ui
 clock=reduced?w.ticks/60:ui.clock;low=ui.low||reduced
 loadCourt();world(w,false,ui.impacts)
 if(held?.aim!=null){
  const a=w.actors[me],sp=a.spells[held.slot]
  for(let i=0;i<6;i++){
   const q=off(a,22+i*10,held.aim)
   gem(q.x,q.y,2.6,ink);gem(q.x,q.y,1.7,H[sp.k])
  }
 }
 // Always the same 360 × 440 court. The surrounding controls have their own CSS size.
 g.drawImage(cache,0,124,720,880,0,0,720,880)
}
