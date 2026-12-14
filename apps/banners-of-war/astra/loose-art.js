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

// Occupancy of this horse and the state of its original rider are independent.
// In particular, a dead or off-camera rider must not hide a fleeing animal.
export function looseHorse(ctx,get,art,data,j,next,f,box,scale,seat){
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
   ctx.fillStyle='#594130';ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  return;
 }
 const p=data[j+4]/65535,delta=data[k+4]/65535-p;
 const phase=p+(state===after?f*(delta+(state===1&&delta<-.5?1:0)):0);
 if(dead&&phase>=1)return;
 const moving=state===1;
 const fast=moving&&((data[k]-data[j])**2+(data[k+1]-data[j+1])**2>(.37*20)**2);
 const c=(moving&&get(fast?art.run:art.walk))||get(art.idle);
 const sheet=c&&emptySaddle(c);
 const turn=((data[k+2]-data[j+2]+32768)&65535)-32768;
 ctx.save();ctx.translate(x,y);ctx.rotate((data[j+2]+turn*blend)*TAU/65536);
 if(dead){
  const fall=Math.sin(Math.min(1,phase*2)*Math.PI/2),side=seat%2?1:-1;
  ctx.globalAlpha*=clamp((1-phase)*2.6,0,1);
  ctx.translate(0,side*.16*fall);ctx.rotate(side*.27*fall);
  // As the barrel rolls onto one side the folded legs come into view.
  ctx.lineCap='round';ctx.lineJoin='round';
  for(let leg=0;leg<4;leg++){
   const hip=(leg<2?-.48:.36)+(leg%2?.07:-.07);
   const knee=hip+(leg<2?.13:-.07)*fall;
   const y=side*fall*(leg%2?.45:.57),hoof=knee+(leg<2?-.24:.16)*fall;
   ctx.strokeStyle=leg%2?'#51392a':'#37281f';ctx.lineWidth=.11;
   ctx.beginPath();ctx.moveTo(hip,0);ctx.lineTo(knee,y*.63);ctx.stroke();
   ctx.lineWidth=.066;ctx.beginPath();ctx.moveTo(knee,y*.63);ctx.lineTo(hoof,y);ctx.stroke();
   ctx.fillStyle='#291e18';ctx.beginPath();ctx.arc(hoof,y,.045,0,TAU);ctx.fill();
  }
  ctx.scale(1-.07*fall,1-.29*fall);
 }
 ctx.scale(.8,.94);
 ctx.fillStyle=sheet?'rgba(39,25,16,.14)':'#594130';
 ctx.beginPath();ctx.ellipse(.01,.04,1.04,.38,0,0,TAU);ctx.fill();
 if(sheet){
  const i=moving?Math.floor(c.n*phase)%c.n:0,h=c.span*height/c.size;
  ctx.drawImage(sheet,i%c.cols*c.size,Math.floor(i/c.cols)*height,c.size,height,c.x,-h/2,c.span,h);
 }
 ctx.restore();
}
