import {renderForgeMage,forgeMageReady} from './mage-pixel.mjs'

// Display letters on a half-brick grid. The step in the baseline is the game's name.
function wordmark(canvas){
 const c=canvas.getContext('2d')
 const alphabet={
  П:[127,127,99,99,99,99,99,99,99],
  Е:[127,127,96,96,126,96,96,127,127],
  Р:[126,127,99,99,127,126,96,96,96],
  К:[99,99,102,108,120,108,102,99,99],
  О:[62,127,99,99,99,99,99,127,62],
  С:[63,127,96,96,96,96,96,127,63]
 }
 const fill=(dx,dy,color)=>{
  c.fillStyle=color
  for(const [i,k] of [...'ПЕРЕКОС'].entries()){
   const x=7+21*i,y=4+Math.abs(3-i)
   for(const [j,row] of alphabet[k].entries()){
    for(let a=0;a<7;a++)if(row&(64>>a))c.fillRect(x+a*2+(a>2?4:0)+dx,y+j*2+dy,a===2?6:2,2)
   }
  }
 }
 for(let y=-2;y<=4;y++)for(let x=-2;x<=2;x++)fill(x,y,'#1b192b')
 fill(0,2,'#ab5130')
 const color=c.createLinearGradient(0,6,0,24)
 color.addColorStop(0,'#fffbe1');color.addColorStop(.56,'#ffe5a2');color.addColorStop(.57,'#ffcc73');color.addColorStop(1,'#ffae53')
 fill(0,0,color)
}

const {round,sin,cos,abs,min,max,PI}=Math
function landscape(c,w,h,mx,feet){
 let seed=11276
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function box(x,y,dx,dy,tone){c.fillStyle=tone;c.fillRect(round(x),round(y),round(dx),round(dy))}
 function oval(x,y,rx,ry,color){
  for(let j=-ry;j<=ry;j++){
   let a=round(rx*Math.sqrt(1-(j/ry)**2))
   box(x-a,y+j,2*a+1,1,color)
  }
 }
 const grad=(from,to,colors)=>{
  const a=c.createLinearGradient(0,from,0,to)
  colors.forEach((v,j)=>a.addColorStop(j/(colors.length-1),v))
  return a
 }
 function halo(x,y,r,tone){
  let g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,tone);g.addColorStop(1,tone.slice(0,7)+'00');box(x-r,y-r,2*r,2*r,g)
 }
 function twig(points,size,col){
  for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[x,y]=points[i],n=max(abs(x-a),abs(y-b),1)
   for(let j=0;j<=n;j++)box(a+(x-a)*j/n,b+(y-b)*j/n,size,size,col)
  }
 }
 const lake=feet-40,sun=max(35,round(feet*.165)),cy=lake-sun*(feet<185?.62:.95),span=min(156,w*.47)
 box(0,0,w,h,grad(0,lake,['#151e38','#373251','#935065','#f78359','#ffca72']))
 for(let j=0;j<w*.65;j++)box(rng()*w,rng()*lake*.69,1,1,rng()<.6?'#ffdea86b':'#ffebbc34')
 halo(mx,cy,sun*2.4,'#ffad4bed')
 oval(mx,cy,sun,sun,'#ffd879');oval(mx,cy,sun-2,sun-2,'#fff2ad')
 for(let j=0;j<56;j++){
  let x=rng()*w,y=(.43+rng()*.5)*lake
  if(abs(x-mx)<sun*.76)continue
  for(let k=0;k<7;k++){
   let len=rng()*40+3
   box(x+(rng()-.5)*53-len/2,y-rng()*5,len,1+rng()*2,k===0?'#ffe093b0':'#ffc37a48')
  }
 }
 for(let i=0;i<5;i++)box(mx-sun*.85+rng()*sun,cy+sun*(.3+i*.13),rng()*sun+12,1,'#ffb357a3')
 // Mountain silhouettes have ridges lit on the valley side, then bands of low mist.
 for(let n=0;n<4;n++){
  const color=['#cf6754','#9d5054','#57334b','#23253c'][n]
  let rock=0
  for(let x=0;x<w;x++){
   rock=rock*.82+(rng()-.5)*4
   let slope=min(1,abs(x-mx)/span)
   let v=lake-21+10*n-(44+n*5)*slope+sin(.071*x+n*17)*11+sin(.178*x+n*8)*3+rock
   if(n===3)v+=5
   box(x,v,1,h,color)
   if(rng()>.5)box(x,v,1,1+rng()*5,'#ff985328')
   if(n>=2&&rng()<.18){
    const height=3+rng()*12
    for(let j=0;j<height;j++)box(x-j*.21,v-height+j,1+j*.43,2,color)
   }
  }
  box(0,lake-28,w,40,grad(lake-28,lake+12,['#ffbb7900','#ffbc7769']))
 }
 function shrine(x,y,n){
  const black='#38263c'
  box(x-5,y,11,20,black)
  for(let i=0;i<n;i++){
   let half=14-i*2
   box(x-6,y-7,13,9,black)
   for(let j=-1;j<=1;j++)box(x+4*j,y-6,2,3,j?'#f77e47':'#ffd070')
   for(let j=-half;j<=half;j++){
    let yf=y-12+min(abs(j)*.52,4)-max(0,abs(j)-half+3)*.8
    box(x+j,yf,1,3.5,black)
   }
   y-=10
  }
  box(x,y-11,1,12,black);box(x-1,y-6,3,2,black)
 }
 shrine(mx+span*.61,lake-18,3)
 box(0,lake,w,52,grad(lake,feet,['#d36655','#57354c','#233146']))
 for(let j=0;j<w*2;j++){
  let x=rng()*w,y=rng()*42
  box(x,lake+y,rng()*12,1,abs(x-mx)<sun*rng()?'#ffce73ae':'#ff94723d')
 }
 for(let side of [-1,1]){
  let x=mx+side*span*.86
  const bark='#171828',map=(dx,dy)=>[x-side*dx,feet+dy]
  const wood=(s,col,...points)=>twig(points.map(([dx,dy])=>map(dx*min(1,span/140),dy)),s,col)
  wood(9,bark,[-25,0],[-15,-76],[3,-109],[4,-144],[25,-163])
  wood(4,bark,[-14,-78],[17,-98],[30,-96],[55,-103],[59,-109])
  wood(2,bark,[19,-98],[26,-113],[39,-119])
  wood(2,bark,[25,-95],[51,-90],[67,-98])
  wood(2,'#833747',[-20,0],[-14,-76],[1,-109])
  for(let i=0;i<68;i++){
   const [a,b]=map(rng()*93-42,-92-rng()*76)
   if(abs(a-mx)<span*.46||abs(a-mx)<span*.65&&b<feet-125)continue
   let r=4+rng()*12
   let base=['#521e30','#852336','#ae2d2a','#551f36'][i%4]
   oval(a,b,r,round(r*.55),base)
   for(let j=0;j<55;j++){
    let d=(rng()-.5)*r*2.6,e=(rng()-.5)*r
    box(a+d,b+e,1+rng()*3,1+rng()*2,e<0?['#eb4825','#ff8131','#e4381d','#b52e29'][j%4]:base)
   }
  }
  // Hanging, ribbed paper lamps.
  for(const [dx,dy,r] of [[33,-68,5],[11,-54,7]]){
   let [a,b]=map(dx,dy)
   box(a,feet-101,1,101+dy,bark)
   halo(a,b,30,'#ff631073')
   box(a-3,b-r-3,7,2,bark);box(a-3,b+r+2,7,2,bark)
   box(a,b+r+4,1,7,'#fc4f25');box(a-1,b+r+9,3,4,'#ba3322')
   oval(a,b,r,r+2,'#ff5e25');oval(a,b,r-2,r+1,'#ffad37')
   for(let i=-r;i<r;i+=3)box(a-r,b+i,r*2,1,'#ac261145')
   box(a-1,b-4,3,8,'#fff597')
  }
  for(let i=0;i<5;i++){
   let [a,b]=map(13-26*i,-20)
   box(a-2,b,5,22,bark);box(a-3,b-2,7,3,'#503344');box(a-3,b-2,7,1,'#fa7837')
   box(a,b+5,-side*27,3,bark)
  }
 }
 box(0,feet-5,w,h,'#111a27')
 for(let i=0;i<6;i++){
  const y=feet-5+i*(i+5)
  for(let x=-30;x<w;){
   let dx=18+rng()*42
   box(x,y,dx-1,5+i*2,['#664151','#4d3343','#3f3242','#282739','#222032','#161c2c'][i])
   box(x,y,dx-1,1,i===0?'#efa069':'#76505a')
   for(let j=0;j<6;j++)box(x+rng()*dx,y+2+rng()*(3+i),rng()*6,1,'#211e3170')
   x+=round(dx)
  }
 }
 box(0,feet+4,w,h,grad(feet+4,feet+60,['#10192400','#101924']))
 for(let i=0;i<150;i++){
  let x=rng()*w
  if(abs(x-mx)<34)continue
  box(x,feet+rng()*24-7,rng()*3+1,1+rng(),['#f88937','#b43329','#902834','#7c3845'][i%4])
 }
 halo(mx,feet-24,46,'#ffd1658c')
 oval(mx,feet+1,26,4,'#201929ac')
 box(0,0,w,36,grad(0,36,['#0c1427ae','#0c142700']))
}
export function installValley(getLook){
 const scene=document.querySelector('#valley'),hero=document.querySelector('#hero-preview')
 const plate=document.createElement('canvas'),pen=scene.getContext('2d',{alpha:false})
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const menu=document.querySelector('#menu')
 wordmark(document.querySelector('#wordmark'))
 let active=false,last=-100,requested=false,focusX,floor
 function resize(){
  requested=false
  const r=scene.getBoundingClientRect(),a=hero.getBoundingClientRect()
  const scale=a.width?a.width/72:max(1,min(r.width/218,r.height/312))
  let w=plate.width=scene.width=round(r.width/scale),h=plate.height=scene.height=round(r.height/scale)
  focusX=a.width?round((a.x+a.width/2-r.x)/scale):round(w/2)
  floor=a.width?round((a.y+a.height*.84-r.y)/scale):round(h*.74)
  landscape(plate.getContext('2d'),w,h,focusX,floor)
  paint(0)
  if(!active){active=true;requestAnimationFrame(frame)}
 }
 function paint(t){
  pen.drawImage(plate,0,0)
  if(menu.hidden)return
  const ctx=hero.getContext('2d')
  ctx.clearRect(0,0,128,144)
  const {look,id}=getLook()
  ctx.save();ctx.translate(64,111);ctx.scale(1.5,1.5)
  renderForgeMage(ctx,look,{mageId:id,scale:4,time:t,face:PI/2})
  ctx.restore()
  for(let i=0;i<32;i++){
   let u=(i*.619+t*(.045+i%3*.013))%1
   const x=round(focusX+sin(t*.94+i*11)*9+(i*109%236)-118+u*15)
   const y=round(floor+5-u*153)
   pen.globalAlpha=sin(PI*u);pen.fillStyle=i%3?'#ffdf79':'#ff8037'
   pen.fillRect(x,y,i%4?1:2,i%3?1:2)
  }
  pen.globalAlpha=1
 }
 function schedule(){if(!requested){requested=true;requestAnimationFrame(resize)}}
 const observer=new ResizeObserver(schedule)
 observer.observe(scene);observer.observe(hero)
 window.addEventListener('appviewportchange',schedule)
 forgeMageReady().then(schedule)
 function frame(t){
  if(menu.hidden||document.hidden||reduced.matches){active=false;return}
  if(t-last>=50){last=t;paint(t*.001)}
  requestAnimationFrame(frame)
 }
 reduced.addEventListener('change',schedule)
 document.addEventListener('visibilitychange',schedule)
 resize()
 return schedule
}
