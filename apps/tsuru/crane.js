// Tsuru. Side projection of a shoulder/elbow/carpus chain with separate
// aerodynamic lag on the primaries. One body length = 200 units.
const ink = '#142637', milk = '#fffbee', pearl = '#e6ded1', blue = '#a9b7bb';
const {sin, cos, max} = Math;
const cut = new Map();
function plate(c, path, color, line, width=.62) {
  let p=cut.get(path);
  if (!p) { p=new Path2D(path); cut.set(path,p); }
  c.fillStyle=color; c.fill(p);
  if(line){ c.strokeStyle=line; c.lineWidth=width; c.stroke(p); }
}
function paint(c, color, line, width=.62) {
  c.fillStyle=color; c.fill();
  if(line){c.lineWidth=width; c.strokeStyle=line; c.stroke();}
}

// Flight feather. A long asymmetric outer web and a shorter hooked inner
// web meet along a bent shaft. The tip stays narrow as the wing flexes.
function quill(c,x,y,u,v,w,b,color,edge,shaft) {
  const dx=u-x, dy=v-y, n=1/(Math.hypot(dx,dy)||1);
  const a=-dy*w*n, d=dx*w*n;
  c.beginPath(); c.moveTo(x,y);
  c.bezierCurveTo(x+.2*dx+(b+.88)*a,y+.2*dy+(b+.88)*d,
    u-.15*dx+.58*a,v-.15*dy+.58*d,u,v);
  c.bezierCurveTo(u-.15*dx-.6*a,v-.15*dy-.6*d,
    x+.47*dx+(b-1.15)*a,y+.47*dy+(b-1.15)*d,x,y);
  paint(c,color,edge,.42);
  if(shaft) {
    c.beginPath(); c.moveTo(x,y);
    c.quadraticCurveTo(x+dx*.47+b*a*.4,y+dy*.47+b*d*.4,u-.094*dx,v-.094*dy);
    c.strokeStyle=shaft; c.lineWidth=.33; c.stroke();
  }
}

const length=[43,56,64,67,66,62,57,53,48,43,39];
const spread=[21,14,5,-4,-13,-20,-26,-31,-35,-38,-39];
function wing(c,side,phase,fold,flare,wind) {
  const near=side>0;
  const bright=near?milk:'#e0dbcf', shade=near?'#dfdcd0':'#aab5b7';
  const edge=near?'#667783':'#475c68', thin=near?'#c3b7a5':'#909997';
  const back=near?'#2b4152':'#142637';
  // Shoulder starts to recover while the fingers still displace air.
  const recover=max(0,-sin(phase))*(1-flare);
  const f=fold+.41*recover*(1-fold);
  const swing=(lag)=>-(cos(phase-lag)*(1-flare)+flare)*1.08*(1-fold)-.20-.12*fold;
  const shoulder=swing(-.24), elbow=swing(.17)+.14, hand=swing(.62)+.19;
  const rootX=4-side*3, rootY=-3+side*2;
  const run=(a)=>-side*.39*cos(a);
  const rise=(a)=>sin(a)+side*.19*cos(a);
  const ex=rootX-12-18*f+28*run(shoulder)*(1-f);
  const ey=rootY+26*rise(shoulder)*(1-f)-7*f;
  const wx=ex+21+4*f+34*run(elbow)*(1-f);
  const wy=ey+31*rise(elbow)*(1-.76*f)-2*f;
  const point=t=>{
    const a=(1-t)*(1-t), b=2*t*(1-t), d=t*t;
    return [a*rootX+b*(ex-7)+d*wx,a*rootY+b*ey+d*wy];
  };
  // Broad black trailing secondaries. Their inner edges overlap even on
  // the recovery stroke when the wrist moves ahead of the elbow.
  for(let i=0;i<12;i++) {
    const t=i/12, [x,y]=point(t);
    const u=x-43+10*t+5*f-3*sin(t*3.14)-1.35*sin(t*18)+run(elbow)*12;
    const v=y+7*(1-t)+rise(elbow)*(13+11*t)*(1-f);
    quill(c,x-4,y,u,v,8.2-4*f,-.65,i%3===1?back:ink,ink,'#657584');
  }
  // Fan each remex independently. The last fingers separate under load.
  for(let i=10;i>=0;i--) {
    const t=i/10, a=hand+.19*t*sin(phase)*(1-fold)+wind*.038*sin(phase*2-t*6);
    const span=length[i]*(1-.76*f);
    const sweep=spread[i]*(1-f)-47*f;
    const x=wx-9*t, y=wy+rise(a)*span*.08;
    const u=wx+sweep+run(a)*span;
    const v=wy+rise(a)*span+5*f;
    const w=(5.55+5.2*t)*(1-.48*f);
    quill(c,x,y,u,v,w,-1.13*rise(a)*(1-t),i>8?back:i>4?shade:bright,
      i>8?ink:edge,i>8?edge:thin);
  }
  // Bind the feather roots to a single curved leading edge.
  c.beginPath(); c.moveTo(rootX,rootY+3);
  c.quadraticCurveTo(ex-15,ey,wx-20,wy+rise(hand)*10*(1-f));
  c.quadraticCurveTo(wx+6,wy+rise(hand)*17*(1-f),wx+2,wy);
  c.bezierCurveTo(wx-1,wy-(wy-ey)*.35,ex,ey,rootX,rootY-4);
  paint(c,bright,edge,.46);
  for(let row=0;row<2;row++) for(let i=0;i<12;i++) {
    const t=(i+row*.26)/12, [x,y]=point(t);
    const l=(29-8*row-4*t+1.7*sin(t*17))*(1-.27*f);
    quill(c,x+2,y,x-l,y+rise(elbow)*(18-row*5)*(1-f)+3*(1-t),
      (6-row)*(1-.55*f),-.4,row?bright:shade,row?shade:thin,null);
  }
  c.beginPath(); c.moveTo(rootX-13,rootY+2);
  c.quadraticCurveTo(ex-14,ey,wx-11,wy);
  c.quadraticCurveTo(wx-4+run(hand)*24,wy+rise(hand)*27*(1-f),wx+2,wy);
  c.bezierCurveTo(wx,wy-(wy-ey)*.28,ex+6,ey,rootX,rootY-4);
  c.quadraticCurveTo(rootX+6,rootY,rootX-13,rootY+2);
  paint(c,bright);
  c.beginPath(); c.moveTo(wx+2,wy);
  c.bezierCurveTo(wx,wy-(wy-ey)*.28,ex+6,ey,rootX,rootY-4);
  c.strokeStyle=edge; c.lineWidth=.6; c.stroke();
  // Short tapered strokes trace the lift of the marginal coverts.
  c.beginPath();
  for (let i=0;i<24;i++) {
    const t=(i*7%23)/26;
    const [x,y]=point(t);
    const a=x-1.8-(i*7%5)*1.75;
    const b=y+rise(elbow)*(1+i%4);
    c.moveTo(a,b); c.lineTo(a-4-i%3,b+rise(elbow)*2);
    c.lineTo(a-1,b+.48); c.closePath();
  }
  paint(c,shade);
}

function silk(c,time,phase,speed,pitch,wind,short) {
  const hue=short?'#a92721':'#e03620';
  const length=short?156:204;
  const wave=time*5.2+sin(time*2.8)*.36;
  const points=[];
  for(let i=0;i<=40;i++) {
    const t=i/40, d=t*length;
    const a=wave-t*(short?8:10)+.7*short;
    const y=4+11*sin(t*3.1)+t*(15-8*speed+wind*9)*sin(a)
      +t*3*sin(phase-t*9)+pitch*length*t*t*.39+short*7*t;
    const w=(3.45-.9*short)*(1-t*t)*(.69+.31*cos(1.8*a));
    points.push([18-d,y,w]);
  }
  const ribbon=(upper,lower,color)=>{
    c.beginPath();
    for(const [x,y,w] of points)c.lineTo(x,y+upper*w);
    for(let i=40;i>=0;i--){const [x,y,w]=points[i];c.lineTo(x,y+lower*w);}
    paint(c,color);
  };
  ribbon(-1,1,hue);
  ribbon(-1,-.63,short?'#de522b':'#ff9153');
  ribbon(.55,1,'#9c2a26');
}

function body(c,time,phase,pitch,dive) {
  c.save(); c.translate(-27,4);
  c.rotate(-.04+.042*sin(phase-.5)-.08*pitch);
  plate(c,'M0 0L-34 1Q-37 0-39 1L-66 0L-76 -2L-68 1L-79 2L-67 3L-72 6L-64 3L-36 3L0 5Z',ink);
  plate(c,'M0 1L-33 5Q-36 4-38 6L-62 6L-69 4L-65 7L-76 9L-65 9L-70 12L-61 8L-36 8L0 5Z','#324252');
  c.restore();
  plate(c,'M-10 -7Q-35 -8-56 -2L-48 0Q-51 1-54 4L-39 5Q-25 12-10 10L0 6Z',pearl,ink);
  plate(c,'M11 -5C-7 -17-27 -7-49 -2L-38 -2L-46 1L-33 2L-40 4C-26 5-24 14-3 12C9 12 18 7 24 4L26 -3Z',milk,ink,.88);
  plate(c,'M-35 1C-15 7-11 14 15 5Q1 18-27 7L-22 7Z',blue);
  plate(c,'M-21 1Q-6 9 9 6L0 9Q-13 8-21 1',pearl);
  c.save();
  c.translate(9,0); c.rotate(-pitch*.19+.022*sin(phase+.4)+.016*sin(time*1.6));
  plate(c,'M-4 -6C21 -3 25 -5 42 -11Q53 -16 61 -16C70 -17 72 -11 66 -8C61 -6 56 -10 47 -6C23 5 19 7 -3 8Z',ink);
  plate(c,'M-6 -6C9 -6 18 -3 39 -11Q53 -16 60 -16C46 -14 35 -5 20 -2L26 -2L16 2L18 2L1 6L-5 3Z',milk);
  plate(c,'M32 -2Q46 -9 58 -9Q46 -10 32 -2','#425767');
  c.translate(62,-12); c.rotate(-.025-pitch*.17+.12*dive+.025*sin(time*2.4));
  plate(c,'M3 -2L28 1L3 2Z','#d9a455',ink,.72);
  plate(c,'M3 0L27 1L7 1Z',ink);
  plate(c,'M-9 -3Q-1 -8 7 -2L5 2Q1 5-8 3L-4 0Z',ink);
  plate(c,'M-27 5Q-14 -4 1 -5Q-2 -2-5 -1L-3 -1L-10 1L-9 0L-16 2L-14 1Z',milk);
  plate(c,'M-8 -3C-4 -8 4 -8 7 -2Q0 -4-8 -3Z','#e6371b','#93291f',.36);
  c.beginPath();c.arc(1,-.8,1.28,0,7);paint(c,'#ffcb73');
  c.beginPath();c.arc(1.3,-.82,.79,0,7);paint(c,ink);
  c.restore();
}

export function drawCrane(c,{time=0,phase=0,dive=0,pitch=0,speed=0,flare=0,wind=0}={}) {
  c.save();
  c.rotate(pitch);
  c.lineCap='round'; c.lineJoin='round';
  wing(c,-1,phase,dive,flare,wind);
  body(c,time,phase,pitch,dive);
  silk(c,time,phase,speed,pitch,wind,1);
  silk(c,time,phase,speed,pitch,wind,0);
  plate(c,'M8 -6Q17 -7 23 -5Q17 -1 21 9Q16 10 8 8Q12 1 8 -6Z','#d6331c','#a92f22',.6);
  plate(c,'M10 -5L21 -5Q14 -4 11 5Z','#ff8a51');
  wing(c,1,phase,dive,flare,wind);
  c.restore();
}

