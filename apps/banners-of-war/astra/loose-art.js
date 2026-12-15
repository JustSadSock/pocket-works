// Reuse each mount's head, barding, tail and moving legs. The stock sheets
// bake in the rider. Replace that strip once per decoded sheet, never per draw.
import {clamp,TAU} from './state.js';

const saddled=new WeakMap(),height=28;
function emptySaddle(c){
 if(saddled.has(c))return saddled.get(c);
 const {sheet,size,n,cols}=c;
 const canvas=document.createElement('canvas');
 canvas.width=size*cols;canvas.height=height*Math.ceil(n/cols);
 const g=canvas.getContext('2d');
 if(!g)return null;
 const pad=g.createLinearGradient(0,-10,0,10);
 pad.addColorStop(0,'#211f1b');pad.addColorStop(.45,'#716250');pad.addColorStop(1,'#211c18');
 const leather=g.createLinearGradient(-10,0,6,0);
 leather.addColorStop(0,'#976141');leather.addColorStop(.2,'#3b241d');
 leather.addColorStop(.75,'#5a3827');leather.addColorStop(1,'#251b14');
 for(let i=0;i<n;i++){
  const x=i%cols*size,y=Math.floor(i/cols);
  g.setTransform(1,0,0,1,x+size/2,y*height+height/2);
  const sy=y*size+size/2;
  // Crop away the fixed rider and the narrow strip held along the flank.
  g.drawImage(sheet,x,sy-13,35,26,-48,-13,35,26);
  g.drawImage(sheet,x+56,sy-10,40,17,8,-10,40,17);
  g.fillStyle=pad;g.beginPath();g.ellipse(-3,0,16,9,0,0,TAU);g.fill();
  g.fillRect(-13,-9,19,18);
  g.strokeStyle='#261d18';g.lineWidth=1.5;
  g.fillStyle=leather;g.beginPath();
  g.moveTo(-12,-6);g.quadraticCurveTo(-5,-4,4,-6);
  g.quadraticCurveTo(7,0,4,6);g.quadraticCurveTo(-5,4,-12,6);
  g.quadraticCurveTo(-15,0,-12,-6);g.fill();g.stroke();
  g.strokeStyle='#a07659';g.lineWidth=1.3;
  g.beginPath();g.moveTo(-11,-5);g.quadraticCurveTo(-14,0,-11,5);g.stroke();
  g.beginPath();g.moveTo(3,-4);g.quadraticCurveTo(5,0,3,4);g.stroke();
  for(const side of [-1,1]){
   g.fillStyle='#30211d';g.fillRect(-3,side*6,2,side*4);
   g.strokeStyle='#b29c76';g.lineWidth=1;
   g.strokeRect(-4,side*9,4,side*2);
   g.fillRect(-9,side*6,1,side*1);
  }
 }
 saddled.set(c,canvas);
 return canvas;
}

// A look-behind must remain valid on seeks and one-sample planning frames.
export function bendAt(data,j,stride,turn,f){
 const k=j+stride;
 const before=j<stride?turn:((data[j+2]-data[j-stride+2]+32768)&65535)-32768;
 const after=k+stride>=data.length?turn:((data[k+stride+2]-data[k+2]+32768)&65535)-32768;
 return clamp((turn+before+(after-before)*f)*TAU/(2*65536*.125),-1,1);
}

// Short tapered pastern and hoof, drawn under the body at the same texel
// density as the stock gait. Cache once, shared by all horses and clips.
let hoof;
function hoofStamp(){
 if(hoof)return hoof;
 const tile=document.createElement('canvas');
 tile.width=14;tile.height=7;
 const g=tile.getContext('2d');
 if(!g)return null;
 const shade=g.createLinearGradient(0,0,0,7);
 shade.addColorStop(0,'#251b17');shade.addColorStop(.35,'#6c4933');
 shade.addColorStop(.72,'#483327');shade.addColorStop(1,'#231a18');
 g.fillStyle=shade;g.beginPath();g.moveTo(0,0);g.lineTo(12,2);
 g.lineTo(12,5);g.lineTo(0,7);g.closePath();g.fill();
 g.fillStyle='#231b18';g.beginPath();g.ellipse(11.5,3.5,2.5,2.2,0,0,TAU);g.fill();
 g.fillStyle='#796858';g.fillRect(11,2,2,1);
 hoof=tile;return tile;
}

// The projection of each planted hoof moves against the angular travel
// of its shoulder or hip. Recover it in the shorter swing part of the step.
// Four different phases give the inside and outside legs separate contacts.
function stepping(ctx,phase,bend){
 const amount=Math.abs(bend),stamp=hoofStamp();
 if(!stamp)return;
 for(let leg=0;leg<4;leg++){
  const side=leg<2?-1:1,front=leg%2;
  const hip=front?.51:-.64,root=side*.16;
  const t=(phase+leg*.25)%1,swing=Math.max(0,(t-.62)/.38);
  const sweep=(t<.62?.31-t:-.31*Math.cos(Math.PI*swing))*bend;
  const lift=Math.sin(Math.PI*swing);
  const dx=-root*sweep+(front?.08:-.08)*amount+.095*lift;
  const dy=hip*sweep+side*amount*(.12+.032*lift);
  const span=Math.sqrt(dx*dx+dy*dy);
  if(span<.075)continue;
  ctx.save();ctx.translate(hip,root);
  ctx.transform(dx/span,dy/span,-dy/span,dx/span,0,0);
  ctx.drawImage(stamp,0,-.12,span*1.18,.24);
  ctx.restore();
 }
}

// 96 px stock sheets face right. Isolate the neck above the lower strip
// carrying the rider's equipment. Only the neck turns towards the inside
// shoulder. A two-pixel overlap keeps the joint closed at any angle.
export function horseSprite(ctx,c,phase,bend,loose=false,fold=0){
 const sheet=loose?emptySaddle(c):c.sheet;
 if(!sheet)return;
 const {size,n,cols,span}=c,i=clamp(Math.floor(n*phase),0,n-1);
 const h=loose?height:size,x=i%cols*size,y=Math.floor(i/cols)*h,s=span/size;
 if(!bend&&!fold){
  ctx.drawImage(sheet,x,y,size,h,-span/2,-h*s/2,span,h*s);
  return;
 }
 if(bend&&Math.abs(bend)>.09)stepping(ctx,phase,bend);
 const joint=19,cut=size/2+joint,neckHeight=h/2+7;
 ctx.drawImage(sheet,x,y,cut+1,h,-span/2,-h*s/2,(cut+1)*s,h*s);
 if(!loose)ctx.drawImage(sheet,x+cut+1,y+neckHeight,size-cut-1,h-neckHeight,(joint+1)*s,7*s,(size-cut-1)*s,(h-neckHeight)*s);
 ctx.save();ctx.translate(joint*s,0);
 ctx.rotate(bend*.19+fold*.45);
 ctx.scale(1-.24*Math.abs(fold),1);
 ctx.drawImage(sheet,x+cut-1,y,size-cut+1,neckHeight,-s,-h*s/2,(size-cut+1)*s,neckHeight*s);
 ctx.restore();
}

// Occupancy of this horse and the state of its original rider are independent.
// In particular, a dead or off-camera rider must not hide a fleeing animal.
export function looseHorse(ctx,get,art,data,j,next,f,box,scale,seat,occlusion=null){
 const state=data[j+3]&7;
 if(!state||state>=4)return;
 const k=j+next,after=data[k+3]&7;
 const blend=after<4?f:0;
 const x=(data[j]+(data[k]-data[j])*blend)/20,y=(data[j+1]+(data[k+1]-data[j+1])*blend)/20;
 if(x<box.sx-2||x>box.ex+2||y<box.sy-2||y>box.ey+2)return;
 const dead=state===3;
 if(scale<4){
  if(!dead){
   const r=Math.max(.55,.65/scale);
   const masks=occlusion?.masks(x,y,r*1.42);if(masks){ctx.save();occlusion.apply(ctx,masks)}ctx.fillStyle='#594130';ctx.fillRect(x-r,y-r,r*2,r*2);if(masks)ctx.restore();
  }
  return;
 }
 const p=data[j+4]/65535,delta=data[k+4]/65535-p;
 const phase=p+(state===after?f*(delta+(state===1&&delta<-.5?1:0)):0);
 if(dead&&phase>=1)return;
 const moving=state===1;
 const fast=moving&&((data[k]-data[j])**2+(data[k+1]-data[j+1])**2>(.37*20)**2);
 const c=(moving&&get(fast?art.run:art.walk))||get(art.idle);
 const turn=((data[k+2]-data[j+2]+32768)&65535)-32768;
 const bend=moving&&scale>=12?bendAt(data,j,next,turn,f):0;
 ctx.save();if(occlusion)occlusion.apply(ctx,occlusion.masks(x,y,8));ctx.translate(x,y);ctx.rotate((data[j+2]+turn*blend)*TAU/65536);
 let fold=0;
 if(dead){
  // Seen from directly above, the legs fold beneath the animal. Let the
  // forequarters buckle first, the croup settle a beat later and the
  // head tuck towards the shoulder. Keep the same camera and projection.
  const side=seat%2?1:-1;
  const drop=Math.sin(Math.min(1,phase*2.8)*Math.PI/2);
  const settle=Math.sin(clamp((phase-.15)*2.5,0,1)*Math.PI/2);
  fold=side*drop;
  ctx.globalAlpha*=clamp((1-phase)*2.45,0,1);
  ctx.fillStyle='rgba(69,35,24,.13)';
  for(let i=0;i<3;i++){
   ctx.beginPath();ctx.ellipse(.34*(i-1),side*(i===1?.1:-.03),.48*settle,.31*settle,side*.29*i,0,0,TAU);ctx.fill();
  }
  ctx.translate(.09*drop,side*.09*settle);
  ctx.rotate(side*.14*settle);
  ctx.scale(1-.10*drop,1-.12*settle);
 }
 ctx.scale(.8,.94);
 ctx.fillStyle=c?'rgba(39,25,16,.14)':'#594130';
 ctx.beginPath();ctx.ellipse(.01,.04,1.04,.38,0,0,TAU);ctx.fill();
 if(c)horseSprite(ctx,c,moving?phase%1:0,bend,true,fold);
 ctx.restore();
}
