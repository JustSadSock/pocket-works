import {drawCrane} from './crane.js';
import {drawIslands} from './islands.js';
import {drawWhale} from './whale.js';
import {clamp,bellHeight} from './flight.js';

const {sin,cos,PI,min,max}=Math, tau=2*PI;
function rng(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function layer(w,h){
  const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);
  return c.getContext('2d');
}
function wash(c,top,bottom,...colors){
  const g=c.createLinearGradient(0,top,0,bottom);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
}
function paper(){
  const c=layer(256,256),d=c.createImageData(256,256),r=rng(45);
  for(let i=0;i<d.data.length;i+=4){
    const light=r()>.45;
    d.data[i]=light?255:60;d.data[i+1]=light?242:37;d.data[i+2]=light?203:23;
    d.data[i+3]=r()*21;
  }
  c.putImageData(d,0,0);
  c.fillStyle='#71371720';for(let i=0;i<245;i++)c.fillRect(r()*256,r()*256,r()*7,.42);
  return c.canvas;
}
function sky(w,h,q,chapter){
  const c=layer(w*q,h*q),r=rng(157);
  const tall=w<h, sx=w*(tall?.625:.702),sy=h*(tall?.395:.33),R=min(h*.197,w*.31);
  c.scale(q,q);
  c.fillStyle=wash(c,0,h*.79,...[
    ['#edbd89','#ffe5b3','#ffebbe','#f9b974'],
    ['#a2beb5','#e8e1be','#f9dfad','#ffae72'],
    ['#8d9fa7','#e6ba9e','#ffcb88','#ea7145'],
    ['#a2c6c2','#f5e7c3','#ffd8a4','#f49960']
  ][chapter]);c.fillRect(0,0,w,h);
  // A lightly misregistered solar print, broken up by narrow banks of cloud.
  oval(c,sx-1,sy+1,R+2,R+1,'#ffdda2');
  oval(c,sx,sy,R,R,wash(c,sy-R,sy+R,'#cf3121','#f04b28','#fb7635','#f4a354'));
  c.save();c.clip();
  for(let i=0;i<2250;i++){
    c.fillStyle=i%3?'#ffefaa1c':'#8f26151b';
    c.fillRect(sx+R*(2*r()-1),sy+R*(2*r()-1),R*r()*.2,r()*1.4);
  }
  c.restore();
  for(let i=0;i<24;i++){
    const x=r()*w,y=h*(.035+r()*.54),span=w*(.025+r()*.136);
    c.fillStyle=i%4?'#fff1cb72':'#e59c6444';
    c.beginPath();c.moveTo(x-span,y);
    for(let j=-8;j<=8;j++)c.lineTo(x+span*j/8,y-(1-Math.abs(j/8))*h*.012*r());
    c.lineTo(x+span*1.7,y);c.lineTo(x-span*.7,y+1.6);c.fill();
    for(let j=0;j<5;j++)c.fillRect(x-span*r(),y+1+r()*6,span*r(),r()*1.5);
  }
  return {image:c.canvas,sx,sy,R};
}
const bellBody=new Path2D('M-17 9Q-14 7-14 1C-15-22 15-22 14 1Q14 6 17 9Q0 15-17 9Z');
const crest=new Path2D('M0-9Q-2-4-9-5L-3-1L0 6L3-1L9-5Q3-4 0-9');
function chime(c,b,x,y,size,t,focus){
  const age=b.hit?t-b.at:0;
  if(age>.72)return;
  c.save();c.translate(x,y);c.scale(size,size);
  if(b.hit===1){
    c.globalAlpha=clamp(1-age/.72);
    c.lineWidth=2.5;c.strokeStyle='#fffbcd';
    c.beginPath();c.arc(0,0,25+age*88,0,tau);c.stroke();
    for(let i=0;i<17;i++){
      const a=i*2.39,d=(18+age*(69+i*5));
      c.save();c.translate(cos(a)*d,sin(a)*d+age*age*68);c.rotate(a+age*5);
      oval(c,0,0,2+i%6,1.75,i%3?'#fff4b0':'#be3524');c.restore();
    }
    c.restore();return;
  }
  c.globalAlpha=b.hit?clamp(.5-age):focus?1:.8;
  const bob=sin(t*3+b.phase);
  // A tapered brush circle marks the actual contact zone.
  for(let i=0;i<2;i++){
    c.strokeStyle=i?'#aa4524':'#fff6ce';c.lineWidth=i?1.2:3;
    c.beginPath();c.arc(0,0,29+i+bob*2,-1.37+sin(t)*.23,4.15+sin(t)*.23);c.stroke();
  }
  c.rotate(.12*bob+.12);
  c.lineWidth=6;c.strokeStyle='#fff7d5';c.stroke(bellBody);
  c.fillStyle='#643226';c.fillRect(-.75,-31,1.5,58);
  oval(c,0,-17,3.3,4,'#b43b20');oval(c,0,18,2,3,'#ffcf61');
  c.fillStyle=wash(c,-16,12,...(b.gold?['#fff4a7','#ffbd25','#cb5011']:['#fb7033','#c93219','#861824']));
  c.strokeStyle='#452020';c.lineWidth=2;c.fill(bellBody);c.stroke(bellBody);
  oval(c,0,9,16,2,'#552328');oval(c,-4,8,11,1,'#ffc15e');
  c.fillStyle='#ffecaa';c.fill(crest);
  c.translate(0,22);c.rotate(.35+.24*sin(t*5+b.phase));
  c.fillStyle=b.gold?'#ffbf31':'#c63620';c.fillRect(-4,0,8,21);
  c.fillStyle='#ffeabb';c.fillRect(-1,4,2,10);
  c.restore();
}
function sea(c,mirror,w,h,y,sx,t,x,q){
  const water=h-y;
  mirror.drawImage(c.canvas,0,(y-water*2)*q,w*q,water*2*q,0,0,mirror.canvas.width,mirror.canvas.height);
  c.fillStyle=wash(c,y,h,'#ffc78c','#8fb6ac','#387787','#153d55');c.fillRect(0,y,w,water+1);
  c.save();c.globalAlpha=.51;c.translate(0,y);c.scale(1,-1);
  const mh=mirror.canvas.height;
  for(let i=0;i<36;i++){
    const z=i/36,dy=water*z,dx=(sin(i*78+t*2.2)+sin(i*3.7+t))*(2+z*11);
    c.drawImage(mirror.canvas,0,mh*(1-z-1/36),mirror.canvas.width,mh/36,dx-22,-dy-water/36,w+44,water/36+.65);
  }
  c.restore();
  const r=rng(112);
  for(let i=0;i<310;i++){
    const z=r(),speed=.12+z*z*.8;
    const px=((r()*w-x*speed)%(w+80)+w+80)%(w+80)-40;
    c.fillStyle=i%3?'#fff1c467':'#16485b58';
    c.fillRect(px,y+water*z,w*(.007+r()*.07)*(.4+z),.6+z*1.7);
  }
  for(let i=0;i<118;i++){
    const z=r(),k=(.033+z*.085)*min(h,w);
    c.fillStyle=i%5?'#ffe09fba':'#fff9d3';
    c.fillRect(sx+(r()-.67)*k*2+sin(t*2+i)*k*.16,y+water*z,k*(.2+r()),.55+z*1.9);
  }
}
export class Print{
  constructor(canvas){
    this.c=canvas.getContext('2d',{alpha:false});
    this.texture=this.c.createPattern(paper(),'repeat');
  }
  size(w,h,q,chapter){
    this.w=w;this.h=h;this.q=q;
    this.c.canvas.width=Math.ceil(w*q);this.c.canvas.height=Math.ceil(h*q);
    this.sky=sky(w,h,q,chapter);
    this.mirror=layer(min(960,w),min(250,h*.3));
  }
  draw(g,t,motion=true){
    const {c,w,h,q,sky}=this;
    const tall=w<h, intro=g?(motion?clamp(g.time/1.42):1):0;
    const u=intro*intro*(3-2*intro),a=g?.x||0;
    const distance=motion?a*h*.405:0;
    const horizon=h*.78, water=h*.805;
    const x=w*((tall?.56:.62)*(1-u)+(tall?.235:.272)*u);
    const y=h*((.445+.013*sin(t*2))*(1-u)+(g?.y||0)*u);
    const length=(1-u)*min(w*.56,h*.535)+u*min(w*.226,h*.209);
    c.setTransform(q,0,0,q,0,0);c.drawImage(sky.image,0,0,w,h);
    if(motion){
      for(let i=0;i<11;i++){
        const p=(.82+i*.014-t*.008+5)%1,dy=(.145+Math.abs(i-5)*.012+.008*sin(i*13+t*.8))*h;
        const s=(.006+.004*cos(i*2))*min(w,h);
        c.strokeStyle='#582e2cbd';c.lineWidth=max(.8,s*.19);
        c.beginPath();c.moveTo(p*w-s,dy-s*sin(i+t*3));c.lineTo(p*w,dy+1);c.lineTo(p*w+s,dy-s*sin(i+t*3));c.stroke();
      }
    }
    drawIslands(c,{width:w,height:h,horizon,x:distance,time:t,quality:q});
    sea(c,this.mirror,w,h,horizon,sky.sx,t,distance,q);
    if(g&&g.breach>=0&&motion){
      const b=g.breach, swell=Math.sin(PI*b/6.4)**2;
      c.save();c.globalAlpha=.16*swell;c.fillStyle='#ffca6d';c.fillRect(0,0,w,h);
      c.globalAlpha=.56*swell;
      for(let i=0;i<37;i++){
        const age=b-.36-(i%8)*.07;
        if(age<0)continue;
        const bx=w*(.68+age*.13*cos(i*6.7)),by=h*(.776-age*(.097+.11*sin(i*2.49)**2));
        const s=min(w,h)*(.003+.004*sin(i)**2);
        c.beginPath();c.moveTo(bx-s,by-s*sin(6*b+i));c.lineTo(bx,by);c.lineTo(bx+s,by-s*sin(6*b+i));
        c.strokeStyle='#21323b';c.lineWidth=1.35;c.stroke();
      }
      c.restore();
    }
    if(g&&g.breach>=0)drawWhale(c,{width:w,height:h,water,t:g.breach/6.4,time:t,quality:q});
    if(g){
      const space=w*(tall?.335:.29);
      for(const [i,b] of g.bells.entries()){
        const bx=x+(b.x-g.x)*space;
        if(bx<-90||bx>w+90)continue;
        const scale=clamp(min(w,h)/505,.71,1.4);
        if(!b.low)chime(c,b,bx,h*bellHeight(b,g.time),scale,g.time,i===g.next);
        if(b.fork&&(!b.hit||b.low))chime(c,{...b,gold:false},bx,.62*h,scale,g.time,i===g.next);
      }
      // The wake curves with the actual flight history, tapering back into the sea.
      if(g.trail.length>1&&motion){
        c.save();
        const n=g.trail.length;
        for(let k=0;k<3;k++){
          c.beginPath();
          for(let i=0;i<n;i++){
            const pt=g.trail[i],age=g.time-pt.t;
            const px=x-(g.x-pt.x)*space*.89;
            const py=pt.y*h+age*age*h*.095+sin(pt.t*15+k)*age*length*.075;
            c.lineTo(px,py+k*age*length*.045);
          }
          c.strokeStyle=['#fff6b7bf','#fdb65394','#fffce7cf'][k];
          c.globalAlpha=clamp(n/63)*.82;c.lineWidth=[2.8,1.3,.88][k]*clamp(h/620,.7,1.4);c.stroke();
        }
        c.restore();
      }
      if(g.power>0){
        const r=rng(666);
        for(let j=0;j<42;j++){
          const z=(g.time*1.73+r())%1;
          if(!g.wet&&z<(1-g.power)*3.15)continue;
          const px=x-z*length*1.8,py=water+h*(.11*z*z-z*.16*r());
          oval(c,px,py,1+z*length*.029,1.4,'#fffce0');
          if(j%3===0)oval(c,px,water+3*r(),length*.16,1,'#fff6c9');
        }
      }
    }
    const pose={time:t,phase:g?g.phase:.08+2.75*(1-cos(t*1.6)),pitch:g?g.pitch:-.08,
      speed:g?clamp((g.speed-.9)*2):.22,dive:g?.dive||0,wind:g?Math.abs(g.wind):.12,
      flare:g?.flash||0};
    if(y>h*.605){
      c.save();c.beginPath();c.rect(0,water,w,h-water);c.clip();c.globalAlpha=.32;
      c.translate(x,water+(water-y)*.62);c.scale(length/200,-length/310);drawCrane(c,pose);c.restore();
    }
    c.save();c.translate(x,y);c.scale(length/200,length/200);drawCrane(c,pose);c.restore();
    c.fillStyle=this.texture;c.fillRect(0,0,w,h);
  }
}
