// Three print blocks in world coordinates. Each group ends below the tide
// line, so a silhouette never touches a vertical tile edge.
const ink = '#142f40', slate = '#32515a';
const cache = new Map();

function seed(n) {
  let s = Math.imul(n + 173, 1274126177);
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function shape(c, color, pts) {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i],pts[i+1]);
  c.fillStyle = color;
  c.fill();
}

// Submit hundreds of small chisel cuts with one clip per ink, rather
// than asking the rasterizer to intersect each cut with the coastline.
function cuts(c) {
  const plates = new Map();
  return {
    add(pigment,p) {
      let plate=plates.get(pigment);
      if(!plate) { plate=new Path2D(); plates.set(pigment,plate); }
      plate.moveTo(p[0],p[1]);
      for(let i=2;i<p.length;i+=2) plate.lineTo(p[i],p[i+1]);
      plate.closePath();
    },
    print() {
      for(const [pigment,plate] of plates) {
        c.fillStyle=pigment;
        c.fill(plate);
      }
    }
  };
}

function wash(c,h,...colors) {
  const g = c.createLinearGradient(0,-h,0,0);
  colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));
  return g;
}

// A midpoint split preserves ledges while breaking the contours like a gouge.
function ridge(r, points, roughness) {
  const path = [points[0],points[1]];
  function cut(x,y,X,Y,a) {
    if (X-x < 4) { path.push(X,Y); return; }
    const t=.28+r()*.44, u=x+(X-x)*t, v=y+(Y-y)*t+(r()-.5)*a;
    cut(x,y,u,v,a*.62);
    cut(u,v,X,Y,a*.62);
  }
  for(let i=2;i<points.length;i+=2) {
    const [x,y,X,Y] = points.slice(i-2,i+2);
    cut(x,y,X,Y,roughness*Math.pow(X-x,.71));
  }
  return path;
}

function peak(c,r) {
  const p = ridge(r,[-740,12,-370,-78,-246,-131,-106,-217,-42,-270,-31,-273,27,-276,77,-231,165,-164,344,-91,720,9],.56);
  shape(c,wash(c,270,'#a18178','#deb095','#ffe2ae'),p);
  c.save();
  c.clip();
  // Snow recedes down radial gullies. The warm paper shows through the west face.
  shape(c,'#f8d6aa',[-350,-310,320,-310,240,-158,80,-216,96,-184,41,-233,13,-241,-2,-222,-8,-241,-45,-211,-31,-243,-162,-173,-91,-228,-289,-130]);
  for(let i=0;i<77;i++) {
    const a = r()*2-1, x=a*56, y=-260+r()*28, l=r()**2*132+18;
    const z=x + l*a*2.1 + r()*11;
    const light=r()>.36;
    shape(c,light?'#ffe7bc65':'#936f6d58',[x,y,x+(light?4:9)*r(),y-4,z,y+l,x+(z-x)*.67-6,y+l*.61,x+(z-x)*.39,y+l*.33]);
  }
  c.restore();
}

function range(c,r,h,w,mid) {
  const knots = [-w,8];
  for(let j=-5;j<=5;j++) knots.push(w*(j+r()*.52)/6,-h*(.38+.62*r())*(1-Math.abs(j)/7));
  knots.push(w,9);
  const p=ridge(r,knots,mid?1.6:1.05);
  shape(c,mid?wash(c,h,'#526e77','#849597','#eecba5'):wash(c,h,'#b49b91','#e1baa5','#ffe1b0'),p);
  c.save(); c.clip();
  const marks=cuts(c);
  for(let i=0;i<p.length-2;i+=2) {
    const x=p[i],y=p[i+1], len=r()*.72;
    marks.add(p[i+3]<y?'#ffe3b01a':'#26516a13',[x,y-3,p[i+2]+r()*10,p[i+3]-1,x+y*len*.62,y*(1-len),x+y*len*.27,y*(1-len*.61)]);
  }
  marks.print();
  c.restore();
  if(mid) {
    c.fillStyle='#4d6c73a8'; c.beginPath();
    for(let i=0;i<p.length-2;i+=2) {
      const x=p[i],y=p[i+1], l=r()*r()*11;
      if(y>-40) continue;
      c.moveTo(x-3,y+1); c.lineTo(x-2,y-l); c.lineTo(x+3,y+3);
    }
    c.fill();
  }
}

function bough(c,r,x,y,size) {
  const p=[x-size,y];
  for(let j=-10;j<=10;j++) {
    const a=j/10;
    p.push(x+a*size,y-size*(.30+.17*r()+.08*Math.sin(j*1.13))*Math.sqrt(1-a*a));
  }
  for(let j=8;j>=-8;j-=2) p.push(x+j*.1*size,y+size*(r()-.33)*.25);
  shape(c,ink,p);
  for(let j=1;j<18;j+=3) {
    const u=p[2*j],v=p[2*j+1];
    shape(c,'#9ca07788',[u,v,u+size*.23,v-size*.04,u+2,v+size*.08]);
  }
}

function pine(c,r,x,y,s,d) {
  c.save(); c.translate(x,y+2); c.scale(s*d,s);
  shape(c,ink,[-6,4,4,-25,1,-42,24,-61,26,-82,51,-101,28,-80,28,-58,8,-39,13,-24,7,4]);
  shape(c,'#ce9c5c92',[-4,2,5,-24,1,-42,24,-61,4,-40,7,-24]);
  for(let j=0;j<5;j++) {
    const a=[8,7,26,27,42][j], b=-28-j*16;
    const u=a+(j%2===0?1:-1)*(43-j*4+r()*21);
    const v=b-17-r()*8;
    const elbow=(a+u)/2+8;
    shape(c,ink,[a-2,b+4,elbow,b-2,u-8,v+12,u,v,u-5,v+8,elbow,b-6,a,b-2]);
    shape(c,ink,[elbow,b-3,elbow-13,b-16,elbow-8,b-15,elbow+3,b-3]);
    bough(c,r,elbow-12,b-15,12);
    shape(c,ink,[u-6,v+9,u+14,v-6,u-4,v+4]);
    bough(c,r,u,v,22+r()*18);
    bough(c,r,u-16,v+5,14+r()*13);
  }
  c.restore();
}

function temple(c, x,y,s, floors) {
  c.save(); c.translate(x,y+3); c.scale(s,s);
  shape(c,ink,[-45,0,-45,-5,-40,-6,-40,-9,40,-9,40,-6,45,-5,45,0]);
  c.translate(0,-8);
  for(let i=0;i<floors;i++) {
    const w=48-i*3, b=w*.57;
    c.fillStyle=ink; c.fillRect(-b,-29,2*b,30);
    for(let k=-3;k<=3;k++) {
      c.fillStyle=k<0?'#f6b363':'#955446';
      c.fillRect(k*b/4-1.5,-17,3,11);
    }
    c.fillStyle='#ae5234'; c.fillRect(-b-6,-4,2*b+12,2);
    c.fillStyle=ink; c.fillRect(-b-7,-2,2*b+14,3);
    c.beginPath();
    c.moveTo(-w,-32); c.quadraticCurveTo(-w+8,-24,-9,-46);
    c.lineTo(9,-46); c.quadraticCurveTo(w-8,-24,w,-32);
    c.lineTo(w-6,-25); c.lineTo(b+4,-21); c.lineTo(b,-17);
    c.lineTo(-b,-17); c.lineTo(-b-4,-21); c.lineTo(-w+6,-25);
    c.fill();
    shape(c,'#557077',[-w,-31,-w+12,-30,2,-46,-18,-30,-w+6,-27]);
    shape(c,'#d29459',[-w,-32,-w+7,-30,-9,-46,-w+11,-28]);
    c.fillStyle=ink; c.fillRect(-11,-48,22,3);
    c.translate(0,-34);
  }
  shape(c,ink,[-10,-12,0,-22,10,-12,2,-12,0,-56,-2,-12]);
  for(let i=0;i<7;i++) c.fillRect(-4+i*.27,-21-i*4,8-i*.54,1.6);
  c.restore();
}

function rock(c,r,x,y,w,h) {
  c.save(); c.translate(x,y);
  const p=ridge(r,[-w,6,-w*.71,-h*.33,-w*.46,-h*.74,-w*.33,-h*.94,w*.17,-h,w*.54,-h*.8,w*.64,-h*.29,w,6],1.32);
  shape(c,wash(c,h,ink,slate,'#4e7176'),p);
  c.save(); c.clip();
  const marks=cuts(c);
  for(let i=0;i<p.length-2;i+=2) {
    const u=p[i],v=p[i+1],k=(.23+r()*.67),dx=v*k*(r()*.26+.1);
    const light=p[i+3]<v && r()<.52;
    marks.add(light?'#89a79d56':'#0c23394f',[u,v-2,p[i+2]+r()*11,p[i+3]-2,u+dx*.36+3,v*(1-k*.43),u+dx,v*(1-k),u+dx*.6-2,v*(1-k*.68)]);
    if(light) marks.add('#f3b46c64',[u,v,p[i+2],p[i+3]-2,u+dx*.45,v*(1-k*.52)]);
  }
  // Broken striations run horizontally through the angled grain.
  for(let i=0;i<h*.62;i++) {
    const u=(r()-.5)*w*1.7, v=-r()*h, l=r()*w*.35;
    marks.add(i%3===0?'#8bb0ae52':'#182d405f',[u,v,u+l*.44,v-3,u+l,v-4,u+l*.42,v-.4]);
  }
  marks.print();
  c.restore();
  for(let i=0;i<p.length;i+=2) {
    const u=p[i], v=p[i+1];
    if(v> -9 || r()>.75) continue;
    bough(c,r,u,v+1,r()*10+3);
    if(h>48 && r()<.038) pine(c,r,u,v,.12+r()*.24,-1);
  }
  c.restore();
}

function coast(c,r,variant) {
  if(variant===0) {
    rock(c,r,58,0,223,150);
    temple(c,73,-141,1.04,4);
    temple(c,-2,-126,.75,1);
    pine(c,r,139,-123,.72,1);
    pine(c,r,-43,-111,.75,-1);
    rock(c,r,115,0,166,86);
    rock(c,r,-68,0,120,56);
    pine(c,r,-110,-45,.69,-1);
    rock(c,r,-189,0,47,25);
  } else if(variant===1) {
    rock(c,r,-28,0,203,108);
    rock(c,r,80,0,116,47);
    pine(c,r,25,-91,1.26,1);
    pine(c,r,113,-35,.5,1);
    rock(c,r,180,0,53,16);
  } else if(variant===2) {
    rock(c,r,-142,0,80,52);
    rock(c,r,8,0,92,97);
    pine(c,r,-6,-90,.54,-1);
    rock(c,r,99,0,77,34);
  } else {
    rock(c,r,-100,0,123,67);
    temple(c,-85,-63,.7,2);
    rock(c,r,104,0,103,93);
    pine(c,r,115,-83,.47,-1);
    c.strokeStyle=ink;
    for(const height of [37,49]) {
      c.lineWidth=height===37?6:2;
      c.beginPath(); c.moveTo(-62,-height); c.quadraticCurveTo(6,-height-37,63,-height); c.stroke();
    }
    for(let i=-55;i<=55;i+=10) {
      c.fillStyle=ink; c.fillRect(i,-67+i*i*.0045,1.8,13);
    }
  }
  for(let i=0;i<10;i++) {
    const x=(r()-.5)*683;
    rock(c,r,x,0,9+r()*43,3+r()**2*15);
  }
  c.fillStyle='#ffe0ae90';
  for(let i=0;i<30;i++) c.fillRect((r()-.5)*510,-r()*5,1+r()**2*38,.68);
}

function print(id,layer,scale) {
  if(layer===2) id=((id%4)+4)%4;
  const name=layer+':'+id+':'+scale;
  const hit=cache.get(name);
  if(hit) { cache.delete(name); cache.set(name,hit); return hit; }
  const r=seed(37*layer+id);
  const w=[1536,1260,800][layer],h=[300,275,395][layer];
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w*scale); canvas.height=Math.ceil(h*scale);
  const c=canvas.getContext('2d');
  c.translate(canvas.width/2,canvas.height);
  c.scale(scale,scale);
  if(layer===0) {
    if(id%3===0) peak(c,r);
    range(c,r,108+r()*60,700,false);
  } else if(layer===1) {
    range(c,r,id===0?160:105+r()*123,602,true);
  } else {
    coast(c,r,((id%4)+4)%4);
  }
  const sheet={canvas,w,h};
  cache.set(name,sheet);
  if(cache.size>16) cache.delete(cache.keys().next().value);
  return sheet;
}

export function drawIslands(ctx,{width,height,horizon,x,quality=1}) {
  const size=Math.min(height, width*1.4)/1000;
  if(!(size>0)) return;
  const scale=Math.max(.5,Math.min(1.25,Math.ceil(size*quality*4)/4));
  for(let layer=0; layer<3; layer++) {
    const pitch=[1220,1030,1120][layer]*size;
    const center=width*[.36,.15,width<height?.796:.87][layer]-x*[.041,.129,.33][layer];
    const lo=layer===2?Math.min(-1,Math.floor(-center/pitch)):Math.floor(-center/pitch), hi=Math.ceil((width-center)/pitch);
    for(let id=lo; id<=hi; id++) {
      let at=center+id*pitch;
      if(layer===2 && id<0) at=width*.012+(id+1)*pitch-x*.33;
      const radius=[768,630,400][layer]*size;
      if(at+radius<0 || at-radius>width) continue;
      const {canvas,w,h}=print(id,layer,scale);
      ctx.drawImage(canvas,at-size*w/2,horizon-size*h,size*w,size*h);
    }
  }
}

