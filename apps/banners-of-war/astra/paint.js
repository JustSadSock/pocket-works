// Projection of recorded actors only. No simulation or wall clock in the painter:
// scrubbing backwards, playing and inspecting a plan use the same sample.
import {regimentSpriteAtlas as atlas} from '../regiment-sprite-atlas.js';
import {TAU,clamp} from './state.js';
import {looseHorse,bendAt,horseSprite} from './loose-art.js';

const art=new URL('../fighter-beta/art/',import.meta.url);
const stock=new URL('../assets/regiment-sprites/',import.meta.url);
const mounted=new Set(['knight','lightHorse','guard','horseArcher']);
const colors=['#21527f','#953630'], cloth=['#69a2c6','#d76954'];
const cycle=action=>action===0||action===1||action===7||action===8||action===12;
const names=['idle','walk','attack-2','body-hit','guard-hold','archer-shot','remove','walk','walk','evade','guard-hold',null,'guard-hold','shield-hit','attack-1','attack-3','guard-hold'];
// In a mounted action the upper byte still tracks the horse's gait. The
// rider's action clock lives in the lower byte and can restart independently.
const mountedAction=k=>k===2||k===3||k===5||k===9;
const gait=(action,word)=>mountedAction(action)?(word>>>8)/256:word/65535;

// Read the same source manifests as the infantry pilot but decode only the
// clips actually used. Keep large master sheets out of the long-lived cache.
function wardrobe(wake){
 const files=new Map(),roles={};
 const meta=name=>fetch(new URL(name+'.json',art)).then(r=>r.json());
 function prepare(type){
  if(type in roles)return;
  roles[type]=null;
  const load=async()=>{
   if(type==='sword'){
    const s=await meta('sprites');
    const [blue,red]=await Promise.all([meta('mixed-blue-boards'),meta('foot-motion')]);
    return [0,1].map(side=>{
     const bank={...side?red:blue,remove:red['sword-exit']};
     for(const [key,n,x,y] of s.clips)if(key!=='remove'){
      bank[key]={file:'clip-'+key+'-'+side+'.webp',n,columns:s.cols,px:s.px,pivot:[x*s.px,y*s.px],width:3.12};
     }
     return bank;
    });
   }
   if(type==='pike')return Promise.all([meta('pike'),meta('pike-alder-red')]);
   const bank=await meta(type==='crossbow'?'crossbow-approved':type==='spear'?'spear-trial':type);
   if(type==='archer'){
    Object.assign(bank,await meta('archer-continuous'));
    bank.idle=bank['archer-carry'];
   }
   return [bank,bank];
  };
  if(!mounted.has(type)&&type!=='militia')load().then(bank=>{roles[type]=bank;wake()}).catch(()=>{ /* stock atlas remains available offline */ });
 }
 function get(meta,redSpear=false){
  if(!meta)return null;
  const native=Array.isArray(meta),file=native?meta[0]:meta.file;
  const url=(native?stock:art).href+file;
  const id=redSpear?url+'#red':url;
  if(files.has(id))return files.get(id);
  files.set(id,null);
  const [,n,cols,px,x,y,,span]=native?meta:[file,meta.n,meta.columns,meta.px,...meta.pivot,24,meta.width];
  const image=new Image();
  image.decoding='async';
  image.onload=()=>{
   const rows=Math.ceil(n/cols);
   if(image.naturalWidth!==px*cols||image.naturalHeight!==px*rows)return;
   let sheet=image;
   const size=Math.min(span>3.5?144:112,px);
   if(size<px||redSpear){
    const canvas=document.createElement('canvas');
    canvas.width=cols*size;canvas.height=rows*size;
    const c=canvas.getContext('2d');
    if(!c)return;
    c.imageSmoothingQuality='high';c.drawImage(image,0,0,canvas.width,canvas.height);
    // The spear trial has a single blue shield bank. Transfer its dyed
    // pixels once to the opposing livery, leaving armour and wood alone.
    if(redSpear){
     const pixels=c.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;
     for(let i=0;i<d.length;i+=4){
      if(d[i+2]-d[i]<21||d[i+1]-d[i]<8)continue;
      const r=d[i],b=d[i+2];
      d[i]=b+12;d[i+1]=r-10;d[i+2]=r-14;
     }
     c.putImageData(pixels,0,0);
    }
    sheet=canvas;
   }
   files.set(id,{sheet,n,cols,size,x:-x*span/px,y:-y*span/px,span,native});
   wake();
  };
  image.src=url;
  return null;
 }
 return {prepare,get,roles};
}
function sprite(ctx,c,p){
 const i=clamp(Math.floor(c.n*p),0,c.n-1),size=c.size;
 if(!c.native)ctx.rotate(Math.PI/2);
 ctx.drawImage(c.sheet,(i%c.cols)*size,Math.floor(i/c.cols)*size,size,size,c.x,c.y,c.span,c.span);
 if(!c.native)ctx.rotate(-Math.PI/2);
}
function projectiles(ctx,shots,t,box,scale,visible){
 if(scale<2)return;
 ctx.lineCap='round';
 for(const q of shots){
  if(t<q.t||t>=q.until||visible&&!visible.has(q.id))continue;
  const a=(t-q.t)/(q.until-q.t),dx=q.x1-q.x0,dy=q.y1-q.y0;
  const x=q.x0+dx*a,y=q.y0+dy*a;
  if(x<box.sx-1||x>box.ex+1||y<box.sy-1||y>box.ey+1)continue;
  const length=Math.max(q.bolt?.45:.67,2.6/scale)/Math.max(.01,Math.hypot(dx,dy));
  ctx.strokeStyle='#30221b';ctx.lineWidth=Math.max(.95/scale,q.bolt?.047:.033);
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-dx*length,y-dy*length);ctx.stroke();
  if(scale>10){
   ctx.strokeStyle='#e6d6a4';ctx.lineWidth=.06;
   ctx.beginPath();ctx.moveTo(x-dx*length,y-dy*length);ctx.lineTo(x-dx*length*.8,y-dy*length*.8);ctx.stroke();
  }
 }
}

export function createPainter(wake=()=>{}){
 const {prepare,get,roles}=wardrobe(wake);
 const order=[];
 return (ctx,trace,time,box,visibleIds,occlusion=null)=>{
  const {actors,hz,data,start}=trace,N=actors.length;
  if(!N)return 0;
  const stride=N*5,end=data.length/stride-1;
  const elapsed=time-start,tail=(end-1)/hz;
  const sample=trace.lastOffset!==undefined&&elapsed>tail?end-1+(elapsed-tail)/(trace.lastOffset-tail):elapsed*hz;
  const tick=clamp(sample,0,end),frame=Math.floor(tick),f=tick-frame;
  const base=frame*stride,next=frame===end?0:stride;
  const seats=trace.horses,animals=seats?.data,hStride=(seats?.count??0)*5;
  const hBase=frame*hStride,hNext=next?hStride:0;
  const m=ctx.getTransform(),scale=Math.hypot(m.a,m.b),detail=scale>=4;
  order.length=0;
  ctx.save();
  if(detail)ctx.imageSmoothingEnabled=true;
  // Below four device pixels per metre the sprites lose their contrast.
  // Resolve each individual into a team mark, still from the same position.
  for(let i=0,j=base;i<N;i++,j+=5){
   const u=actors[i];
   if(visibleIds&&!visibleIds.has(u.id))continue;
   const slot=animals&&u.seat>=0?hBase+u.seat*5:-1;
   if(slot>=0&&(animals[slot+3]&7))looseHorse(ctx,get,atlas[u.type],animals,slot,hNext,f,box,scale,u.seat,occlusion);
   if(data[j+3]===11)continue;
   const x=data[j]/20,y=data[j+1]/20;
   if(x<box.sx-3||x>box.ex+3||y<box.sy-3||y>box.ey+3)continue;
   if(detail)order.push(i);
   else if(data[j+3]!==6){
    const px=x+(data[j+next]/20-x)*f,py=y+(data[j+next+1]/20-y)*f;
    const riding=mounted.has(u.type)&&!(slot>=0&&(animals[slot+3]&8));
    const r=Math.max(.7/scale,riding?.66:.42);
    const masks=occlusion?.masks(px,py,r*1.42);if(masks){ctx.save();occlusion.apply(ctx,masks)}ctx.fillStyle=colors[u.side];ctx.fillRect(px-r,py-r,r*2,r*2);if(masks)ctx.restore();
    order.push(i);
   }
  }
  if(detail){
   const depth=m.b!==0?0:1;
   // Ground debris first, then bodies in projected depth order.
   order.sort((i,j)=>{
    const a=base+i*5,b=base+j*5;
    return (data[b+3]===6)-(data[a+3]===6)||data[a+depth]-data[b+depth];
   });
   for(const i of order){
    const u=actors[i],{side}=u,j=base+i*5,k=j+next;
    const slot=animals&&u.seat>=0?hBase+u.seat*5:-1;
    const status=slot>=0?animals[slot+3]:0;
    const type=status&8?(u.type==='horseArcher'?'archer':'sword'):u.type;
    const changing=slot>=0&&((status^animals[slot+hNext+3])&8);
    const x=(data[j]+(data[k]-data[j])*f)/20,y=(data[j+1]+(data[k+1]-data[j+1])*f)/20;
    const turn=((data[k+2]-data[j+2]+32768)&65535)-32768;
    const a=(data[j+2]+turn*f)*TAU/65536;
    const action=data[j+3],after=data[k+3],horse=mounted.has(type),dead=action===6;
    const event=horse&&mountedAction(action);
    const p0=event?(data[j+4]&255)/255:data[j+4]/65535;
    const p1=event?(data[k+4]&255)/255:data[k+4]/65535;
    const delta=changing||action!==after?0:p1-p0+(cycle(action)&&p1<p0?1:0);
    let p=p0+f*delta;
    if(p>1)p-=1;
    const seed=Math.imul(i+1,0x9e3779b1)>>>0;
    const key=type==='militia'?(seed%3?'militia-fork':'militia-axe'):type;
    prepare(type);
    const bank=roles[type]?.[side],stockArt=atlas[key];
    ctx.save();if(occlusion)occlusion.apply(ctx,occlusion.masks(x,y,8));ctx.translate(x,y);ctx.rotate(a);
    if(dead){
     const size=(horse?.43:.23)+(seed%11)*.005;
     ctx.globalAlpha=clamp((p-.13)*1.7,0,.49);
     ctx.fillStyle='#692c26';ctx.beginPath();
     const angle=(seed%83)*.05;
     ctx.ellipse(-.06,.04,size,size*(.44+(seed%21)*.015),angle,0,TAU);ctx.fill();
     for(let m=1;m<=3;m++){
      const theta=(seed%119)*m*.08,r=size*(.65+(seed%17)*.03);
      ctx.beginPath();ctx.arc(r*Math.cos(theta),r*Math.sin(theta),size*(.43-.093*m),0,TAU);ctx.fill();
     }
     const board=type==='sword'?bank?.[(side?'board-':'blue-board-')+seed%10]:bank?.['spear-board'];
     const lost=get(board,side&&type==='spear');
     if(lost){ctx.globalAlpha=clamp(p*6,0,1)*(1-.56*p);sprite(ctx,lost,Math.min(1,p*1.5))}
     if(p>=1){ctx.restore();continue}
     ctx.globalAlpha=clamp((1-p)*2.3,0,1);
    }
    let clip=names[action];
    if(type==='crossbow'&&action===5)clip='crossbow-cycle';
    const moving=action===1||action===7||action===8;
    let variant=moving?(action!==1&&stockArt?.run?'run':'walk'):action===4||action===12||action===13?'brace':action===5?'release':'idle';
    let phase=p,bend=0;
    if(horse&&!dead){
     // Continue the same stride through walk ↔ run and interruptions.
     const from=gait(action,data[j+4]),to=gait(after,data[k+4]);
     // A mixed 16/8-bit boundary can round a stationary stride down
     // slightly. Only a large drop indicates a real cycle wrap.
     const step=to-from<-.5?to-from+1:Math.max(0,to-from);
     phase=changing||after===6||after===11?from:(from+f*step)%1;
     if(event||action===7){
      const h=frame?j-stride:k;
      const step2=(data[j]-data[h])**2+(data[j+1]-data[h+1])**2;
      variant=step2>(.37*20)**2?'run':step2?'walk':'idle';
     }
     if(scale>=12&&!changing&&after!==6&&after!==11){
      bend=bendAt(data,j,stride,turn,f);
      if(Math.abs(bend)<.02)bend=0;
      if(bend){
       const travel2=(data[k]-data[j])**2+(data[k+1]-data[j+1])**2;
       if(travel2<55){
        // Even a rotation below the translation threshold needs a walk.
        variant='walk';
       }else bend=0;
      }
     }
    }else if(!dead&&(status&16)){
     // A short weight transfer while climbing into the saddle. Both the
     // loose horse and the foot clip remain visible until occupancy changes.
     clip='walk';
     const angle=(status>>9)*TAU/128;
     const next=animals[slot+hNext+3];
     const up=((status>>5)&15)/9,end=changing?1:((next>>5)&15)/9;
     const reach=.77*(up+(end-up)*f)*(changing?1-f:1);
     phase=.22+up*.52;
     ctx.translate(Math.cos(angle)*reach,Math.sin(angle)*reach);
     ctx.scale(1-.12*up,1+.09*up);
    }else if(action===10||action===16){
     const up=action===10?Math.min(1,after===12?p+(1-p)*f:p):1-p;
     if(type==='sword')clip='shield-hit';
     phase=up*.36;
    }else if(action===12){
     // The sword guard-hold sheet is edge-on. Hold the raised part of
     // shield-hit instead. Keep weight shift tied to distance, even on pause.
     const sway=Math.sin(TAU*p);
     if(type==='sword'){clip='shield-hit';phase=.36+.075*sway}
     ctx.rotate(.048*sway);
    }else if(action===13){
     if(type==='sword')phase=.27+.32*p;
     ctx.translate(-.065*Math.sin(Math.PI*p),0);
    }
    const red=side&&type==='spear';
    const c=get(bank?.[clip],red)||get(stockArt?.[variant],red)||get(stockArt?.idle,red);
    if(!dead&&scale<11){
     ctx.fillStyle=colors[side];ctx.beginPath();
     ctx.ellipse(0,.04,horse?1:.41,horse?.48:.36,0,0,TAU);ctx.fill();
    }
    if(!c){
     ctx.fillStyle=colors[side];ctx.fillRect(-.28,-.27,.56,.54);
    }else{
     if(horse)ctx.scale(.8,.94);
     if(c.native){
      // Mounted and levy banks have no discrete hit or fall sheets. Keep
      // the actor anchored and use a short, event-driven shift of weight.
      if(action===2){
       const lunge=Math.sin(Math.PI*Math.min(1,p*1.32));
       // The baked rider shares a sprite with the horse. Rotating the
       // entire animal for each swing made its heading flicker mid-pass.
       if(horse)ctx.translate(.04*lunge,0);
       else{ctx.translate(.13*lunge,0);ctx.rotate((seed&1?1:-1)*.12*lunge)}
      }else if(action===3)ctx.translate(-.12*Math.sin(Math.PI*p),0);
      else if(action===9)ctx.translate(0,(seed&1?1:-1)*.13*Math.sin(Math.PI*p));
      else if(dead){ctx.rotate((seed&1?1:-1)*.3*p);ctx.scale(1-.14*p,1-.22*p)}
      else if(action===5&&horse)ctx.translate(-.08*Math.sin(Math.PI*clamp((p-.7)/.3,0,1)),0);
     }
     if(!dead&&!horse){
      // The cape sits beneath the torso so it does not cover turns or hits.
      ctx.fillStyle=colors[side];
      ctx.beginPath();ctx.moveTo(-.04,-.21);ctx.lineTo(-.29,-.15);
      ctx.lineTo(-.36,0);ctx.lineTo(-.28,.17);ctx.lineTo(-.04,.2);ctx.fill();
     }
     if(bend)horseSprite(ctx,c,phase,bend);
     else sprite(ctx,c,phase);
     if(!dead&&horse){
      // The drape follows the saddle rather than rotating separately.
      ctx.fillStyle=colors[side];
      ctx.beginPath();ctx.moveTo(-.4,-.34);ctx.lineTo(-.61,-.23);
      ctx.lineTo(-.5,0);ctx.lineTo(-.61,.23);ctx.lineTo(-.4,.34);
      ctx.lineTo(-.29,.31);ctx.lineTo(-.34,0);ctx.lineTo(-.29,-.31);ctx.fill();
      ctx.strokeStyle=cloth[side];ctx.lineWidth=.033;
      ctx.beginPath();ctx.moveTo(-.37,-.3);ctx.lineTo(-.43,0);ctx.lineTo(-.37,.3);ctx.stroke();
     }
    }
    ctx.restore();
   }
  }
  projectiles(ctx,trace.shots??[],time,box,scale,visibleIds);
  ctx.restore();
  return order.length;
 };
}
