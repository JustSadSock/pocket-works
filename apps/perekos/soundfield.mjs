// Same 400-sample blocks in the game and the recording. Sources are original OpenAI Sound foley.
import {atlas} from './atlas.mjs'
const {abs,min,max,floor,sqrt,tanh}=Math,rate=24000,N=400
const clamp=(n,a,b)=>max(a,min(b,n))
const pcm=new Map()
export function sample(name){
 if(!pcm.has(name)){
  const b=atob(atlas[name]),v=new Float32Array(b.length/2)
  for(let i=0;i<v.length;i++)v[i]=((b.charCodeAt(i*2)|(b.charCodeAt(i*2+1)<<8))<<16>>16)/32768
  pcm.set(name,v)
 }
 return pcm.get(name)
}
const beds=['air','roar','rush','sizzle','embers']
export class SoundField{
 constructor(seed=1171){
  this.seed=seed;this.last={};this.prev={};this.duck=0;this.n=0;this.time=-1;this.lastPhase='';this.list=[]
  this.textures=beds.map(name=>({name,data:sample(name),v:0,i:0,speed:1,pan:0}))
  this.delay=new Float32Array(2642);this.head=0
 }
 rnd(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296}
 play(name,gain=.5,x=180,speed=1,delay=0){
  if(gain<=.007)return
  if(this.list.length>=22){
   const i=this.list.findIndex(q=>q.i>q.data.length*.62)
   if(i===-1)return
   this.list.splice(i,1)
  }
  const pan=clamp((x-180)/330,-.52,.52)
  this.list.push({name,data:sample(name),i:-delay*24,speed:speed*(.963+this.rnd()*.074),l:gain*sqrt(1-pan),r:gain*sqrt(1+pan)})
 }
 pick(names){
  const a=names.split(' '),old=this.prev[names]
  let index=floor(this.rnd()*(a.length-(old!=null?1:0)))
  if(old!=null&&index>=old)index++
  this.prev[names]=index
  return a[index]
 }
 effects(l){
  const has=k=>l.events.some(e=>e.kind===k)
  const heavy=has('slam')||has('hard')||has('tap')
  for(let {kind:k,x,v,k:m} of l.events){
   const gap=({hit:8,stone:3,crack:15,hurt:24,blast:9,cast:4,break:5,clash:21,fire:5,tap:6,foot:6})[k]||2
   if(this.n-(this.last[k]??-9999)<gap)continue
   this.last[k]=this.n
   const add=(s,g,p=1,d=0)=>this.play(s.includes(' ')?this.pick(s):s,g,x,p,d)
   const wet=m===0,hot=m===1,cold=m===3
   if(k==='start'){
    add(wet?'spray splash':'ignite jet',.52)
    add(wet?'swipe':'flint',.26)
   }else if(k==='clash'){
    add('vent boil',.33,1.1);add('wash splash',.52,.89);add('thud',.39,.78)
    this.duck=max(this.duck,.54)
   }else if(k==='rupture'){
    add('spit',.45,.81);add('ice gravel',.27,1.14)
   }else if(heavy&&['slam','hard','tap'].includes(k)){
    const big=k==='slam',hard=k==='hard'
    const g=big?1:hard?.76:clamp(v*.72,.21,.57)
    // The dry contact lands first. The heavier secondary body and surface follow.
    add(big?'thud':hard?'thud whack':'block rock thud',g*.65,big?.93:1.13)
    if(big)add('breach crush',.83,.89,8)
    else if(hard)add('slam crush hook',.57,1.04,5)
    if(hot){
     add(big?'combust':hard?'ignite burst':'flare spit flint',g*.62,1,7)
     if(big)add('flint',.19,.88,58)
    }else if(wet){
     add(big?'wave':hard?'splash wave':'wash spray',g*.78,1.04,3)
     if(big)add('bubble',.23,1.14,44)
    }else add(cold?'ice':m===4?'shale crack':'zap',g*.68)
    this.duck=max(this.duck,big?1:hard?.85:.38)
   }else if(k==='foot')add('gravel rock scrape',min(.24,.14*v),1.22)
   else if(k==='cast'&&!has('fire')){
    add(cold?'ice':wet?'spray wash':hot?'flare jet ignite':'zap',.42,1.14)
    add('dash swipe gust',.26,1.38)
   }else if(k==='bind')add('silk',.53,1.22)
   else if(k==='catch'){
    add(v%2?'catch':'catch ice',.31,.82+.108*v)
    add(cold?'ice':hot?'spit boil':'wash spray splash',.22,1.06+.08*v)
    if(v===4)add('chime',.28,1.08,33)
   }else if(k==='loose'){
    add('sling',.47,1.1);add('swipe',.3)
   }else if(k==='fire'){
    add('dash gust swipe',.38,1.14);add(cold?'ice':wet?'spray':'flare',.25,1.22,6)
   }else if(k==='raise'){
    add('scrape',.51,.73);add('shale',.32,.77,83)
   }else if(k==='stone')add('block rock thud',.29,.92+this.rnd()*.36)
   else if(k==='crack'&&!has('break')){
    const channel=l.jets.some(j=>j?.hit&&!j.contact)
    if(channel){
     add('scrape shale gravel',.255,.77+this.rnd()*.55,4)
     if(this.rnd()>.54)add('crack rock',.18,1.1,15)
    }else{
     add('crack rock block shale',.46,.81+this.rnd()*.23)
     add('gravel',.14,1.51,17)
    }
   }else if(k==='break'){
    add('rubble',.62,.84);add('crush slam',.61,.76)
    add('gravel',.32,1.06,116);this.duck=max(this.duck,.65)
   }else if(k==='hurt'&&!heavy)add(hot?'flint spit':'block rock',.13)
   else if((k==='blast'||k==='hit')&&!heavy&&!has('crack')&&!has('break')){
    add(wet?'wash spray':hot?'flare ignite':cold?'ice':'rock block',k==='blast'?.32:.18)
   }
  }
 }
 tick(w,cue=false){
  // PocketNet snapshots may contain several new ticks or repeat the last one.
  const l=w.lab||{t:w.ticks,jets:[],recent:w.fx.map(e=>({...e,kind:e.type}))},live=w.phase==='fight'
  if(l.t!==this.time){
   if(l.t<this.time)this.time=-1
   const events=l.recent.filter(e=>e.t>this.time)
   this.time=l.t
   if(events.length)this.effects({...l,events})
  }
  if(this.lastPhase!==w.phase){
   if(w.phase==='pick')this.play('silk',.32)
   if(this.lastPhase==='pick'&&live)this.play('gust',.26)
   if(w.phase==='result'){this.play('chime',.25);this.play('block',.26,180,.71)}
   this.lastPhase=w.phase
  }
  if(cue)this.play('catch',.26,180,1.21)
  this.n++
  const out=new Float32Array(2*N)
  for(const q of this.list){
   const d=q.data
   for(let a=0;a<2*N;a+=2){
    if(q.i>=d.length-1)break
    if(q.i>=0){
     const j=floor(q.i),z=d[j]+(q.i-j)*(d[j+1]-d[j])
     out[a]+=z*q.l;out[a+1]+=z*q.r
    }
    q.i+=q.speed
   }
  }
  this.list=this.list.filter(q=>q.i<q.data.length-1)
  const streams=live?l.jets.filter(Boolean):[]
  const f=live&&l.front
  for(const b of this.textures){
   const fire=b.name==='roar'
   const j=streams.find(q=>q.k===(fire?1:0))
   let pan=0,volume=0,speed=1
   if(b.name==='air')volume=live?.014:.008
   else if(b.name==='sizzle'&&f){
    volume=.098+.047*min(1,abs(f.v));pan=(f.x-180)/380;speed=1.02+abs(f.v)*.091
   }else if(b.name==='embers'){
    const a=w.actors.find(a=>a.heat>1)
    if(a&&live){volume=.14*min(1,a.heat/32);pan=(a.x-180)/370}
   }else if(j&&(b.name==='rush'||fire)){
    const thrust=clamp(j.force*.48,0,1)
    volume=(.105+.092*thrust)*(fire?1.5:1)*j.fade*min(1,j.age/10)*(.48+.52*min(1,j.len/122))
    speed=(fire?.73:.76)+.29*thrust
    pan=(j.x+j.end.x-360)/590
   }
   if(f&&l.jets.some(z=>z?.strain>1.4))volume*=.38
   volume*=1-.86*this.duck
   const dv=(volume-b.v)*(this.duck>.74?.93:.38)/N
   b.speed+=(speed-b.speed)*.085;b.pan+=(pan-b.pan)*.11
   const left=sqrt(1-b.pan),right=sqrt(1+b.pan),d=b.data
   for(let n=0;n<2*N;n+=2){
    const z=floor(b.i),v=(d[z]+(b.i-z)*(d[z+1]-d[z]))*b.v
    b.v+=dv;out[n]+=v*left;out[n+1]+=v*right
    b.i+=b.speed;if(b.i>=d.length-1)b.i-=d.length-1
   }
  }
  this.duck*=.87
  if(w.phase==='result')this.tail=(this.tail||0)+1
  const gain=w.phase==='result'?clamp((50-this.tail)/18,0,1):1
  for(let i=0;i<out.length;i+=2){
   // A quiet short stereo return under the dry foreground.
   const j=this.head,d=this.delay
   const l=out[i]+.11*d[j+1],r=out[i+1]+.095*d[(j+618)%d.length]
   d[j]=l;d[j+1]=r;this.head=(j+2)%d.length
   out[i]=tanh(l*1.32)*.91*gain;out[i+1]=tanh(r*1.32)*.91*gain
  }
  return out
 }
}
