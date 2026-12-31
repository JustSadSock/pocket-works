import * as T from './three.js';

// A retired emergency power van. The sign, damage and grime are drawn at
// build time, in the same metre coordinates as the stamped body panels.
function enamel(kind, side, random) {
  const c = document.createElement('canvas');
  const flank = kind === 'side';
  const back = kind === 'rear';
  const width = flank ? 5 : back ? 1 : 2;
  c.width = 256 * width;
  c.height = 614;
  const g = c.getContext('2d', {willReadFrequently: true});
  const span = 320 * width;
  g.scale(.8,.8);
  const line = (x, y, u, v, w, col) => {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke();
  };
  const mark = (text, x, y, h, col, w) => {
    g.fillStyle = col;
    g.font = '900 ' + h + 'px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(text, x, y, w);
  };
  const rect = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const spot = (x, y, w, h, color) => {
    g.fillStyle = color;
    if (w < 1.7) { g.fillRect(x,y,2*w,2*h); return; }
    g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 6.284); g.fill();
  };
  const shade = g.createLinearGradient(0, 0, 0, 670);
  for (const [s, color] of [[0, '#959585'], [.18, '#d2cfc0'], [.39, '#e0ddcd'], [.7, '#d0c5ab'], [.87, '#978364'], [1, '#4f4436']]) shade.addColorStop(s, color);
  rect(0, 0, span, 768, shade);
  rect(0, 409, span, 7, '#913c13');
  rect(0, 421, span, 70, '#cd5314');
  rect(0, 491, span, 6, '#a54113');
  rect(0, 503, span, 5, '#ac4013');
  if (flank) {
    const a = side < 0 ? 1 : -1;
    const u = z => 800 + a * z * 320;
    const center = u(.92);
    const x = center - 400;
    // Recessed cargo panel: dark seam, lower reflected line and stencil.
    g.lineWidth = 5;
    g.beginPath(); g.roundRect(x, 125, 800, 250, 23);
    g.strokeStyle = '#8b8067'; g.stroke();
    g.lineWidth = 3; g.translate(0,5); g.strokeStyle = '#fff8df'; g.stroke(); g.translate(0,-5);
    mark('АВАРІЙНА', center + a*44, 285, 118, '#343c39', 610);
    mark('Е  Н  Е  Р  Г  О  С  Л  У  Ж  Б  А', center, 344, 37, '#4c5045', 657);
    const door = u(-1.14);
    mark('17', door, 484, 73, '#f9e8b3', 98);
    for(let j=0;j<5;j++) {
      const cx=u(1.32 + j*.177);
      line(cx-14*a, 424, cx+6*a, 458, 11, '#f1d297');
      line(cx+6*a, 455, cx-14*a, 491, 11, '#f1d297');
    }
    mark('БРИГАДА', u(.517), 474, 34, '#e9daba', 168);
    for (const z of [-1.48,1.51]) {
      const cx=u(z);
      for(let j=0;j<260;j++) {
        const angle=random()*Math.PI;
        const r=142+random()*random()*56;
        const px=cx+Math.cos(angle)*r,py=660-Math.sin(angle)*r;
        spot(px,py,random()*6,random()*4,'#48251462');
        if(j%7===0) line(px,py,px+random()*3,py+random()*51,random()*3,'#8a380e57');
      }
    }
    for(const z of [-.49,-.405,2.24]) {
      const cx=u(z);
      line(cx,101,cx,644,4,'#5e5546');
      line(cx+4,107,cx+4,645,3,'#e2dbc7');
    }
    line(u(-1.87),395,u(-1.87),564,4,'#524839');
    line(u(-1.87),395,u(-.48),395,3,'#9f9484');
    line(u(-1.87),548,u(-.49),548,5,'#554e3e');
    for(let j=0;j<9;j++) {
      const sx=u(-.12);
      rect(sx-44,177+j*16,88,6,'#504c40');
      rect(sx-44,183+j*16,88,3,'#f0e6d0');
    }
  } else if (back) {
    mark(side<0 ? 'АВАР' : 'ІЙНА', 160, 476, 60, '#faeaca', 272);
    if (side>0) mark('ϟ', 166, 569, 65, '#443e31', 122);
  }
  // Weathering: smudges, runs, breaking enamel, clusters of exposed primer.
  for(let j=0;j<width*160;j++) {
    const x=random()*span, y=random()*620;
    spot(x,y,random()*45,random()*31,random()<.5?'#56452c07':'#fff6d808');
    const sy=random()<.5?112+random()*10:384+random()*148;
    const len=random()**2*180+8;
    const stain=g.createLinearGradient(x,sy,x,sy+len);
    stain.addColorStop(0,'#6e321621');stain.addColorStop(1,'#60351100');
    rect(x,sy,1+random()**3*7,len,stain);
  }
  for(let j=0;j<width*36;j++) {
    const x=random()*span,y=random()<.57?610+random()*55:random()<.3?90+random()*21:random()*545;
    const size=y>600?8+random()*21:1+random()**2*12;
    for(let k=0;k<29;k++) {
      const sx=x+(random()-.5)*size*3, sy=y+(random()-.5)*size;
      const radius=random()**2*size*.32;
      spot(sx,sy,radius*2,radius*2,'#8032101c');
      spot(sx,sy,radius,radius*.87,random()<.56?'#773715cb':'#392519ab');
    }
    line(x,y,x+3,y+random()*90,random()*3,'#752c0e2d');
  }
  for(let j=0;j<width*760;j++) {
    const x=random()*span,y=657-random()**2*196,r=random()**4*6+.37;
    spot(x,y,r,r*.77,'#311e1454');
  }
  for(let j=0;j<width*170;j++) {
    const x=random()*span,y=160+random()*460;
    line(x,y,x+random()**2*120,y+random()*10-5,random()*2,'#fef5d453');
  }
  const data=g.getImageData(0,0,c.width,c.height);
  let noise=73498;
  for(let i=0;i<data.data.length;i+=4) {
    noise=Math.imul(noise,1664525)+1013904223|0;
    const n=(noise>>24)*.077;
    for(let j=0;j<3;j++)data.data[i+j]+=n;
  }
  g.putImageData(data,0,0);
  return canvasMap(c);
}

function canvasMap(c) {
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function glassMap(random) {
  const c=document.createElement('canvas');
  c.width=768; c.height=448;
  const g=c.getContext('2d');
  const sky=g.createLinearGradient(0,0,0,448);
  sky.addColorStop(0,'#8f9d97db'); sky.addColorStop(.36,'#546568b0');
  sky.addColorStop(.72,'#1a2528c7'); sky.addColorStop(1,'#172321de');
  g.fillStyle=sky;g.fillRect(0,0,768,448);
  for(let j=0;j<820;j++) {
    const x=random()*768;
    g.fillStyle='#39362510';
    g.fillRect(x,0,random()*6,random()**2*436);
    g.fillStyle='#ddedfa33';
    g.fillRect(x,random()*448,random()*2,random()**3*5);
  }
  for(let j=0;j<18;j++) {
    let x=244, y=223, a=j*.349;
    g.strokeStyle=random()<.42?'#e7eee9d0':'#dbeeee86';
    g.lineWidth=random()*1.8;
    g.beginPath();g.moveTo(x,y);
    const length=1+random()**3*22;
    for(let k=0;k<length;k++) {
      a+=(random()-.5)*.5;
      const step=6+random()*20;
      x+=Math.cos(a)*step; y+=Math.sin(a)*step;
      g.lineTo(x,y);
      if(random()<.35) {
        g.lineTo(x+random()*36-18,y+random()*30-15);g.moveTo(x,y);
      }
    }
    g.stroke();
  }
  return canvasMap(c);
}

// Split rectangular panels into a flat centre and curved shoulder strips.
function pressing(w,h,d,r) {
  r=Math.min(r,w*.48,h*.48,d*.48);
  if(r<=0)return new T.BoxGeometry(w,h,d);
  const geo=new T.BoxGeometry(w,h,d,3,3,3);
  const {position:p,normal:n}=geo.attributes;
  const outer=[w*.5,h*.5,d*.5];
  for(let i=0;i<p.count;i++) {
    const coords=[p.getX(i),p.getY(i),p.getZ(i)];
    const dir=coords.map((v,j)=>Math.abs(v)>outer[j]*.7?Math.sign(v):0);
    const length=Math.hypot(...dir);
    const points=coords.map((v,j)=>Math.sign(v)*(outer[j]-r)+r*dir[j]/length);
    p.setXYZ(i,...points);
    n.setXYZ(i,...dir.map(v=>v/length));
  }
  return geo;
}

export function makeVan() {
  const van=new T.Group();
  van.name='Emergency power · 17';
  let seed=1193;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const material=(opts={})=>new T.MeshStandardMaterial({roughness:.79,vertexColors:true,...opts});
  const trim=material();
  const chrome=material({metalness:.4,roughness:.42});
  const windowMat=material({forceSinglePass:true,transparent:true,opacity:.68,roughness:.21,depthWrite:false,side:T.DoubleSide});
  const windshield=material({map:glassMap(random),forceSinglePass:true,transparent:true,roughness:.22,depthWrite:false,side:T.DoubleSide});
  const paint=(kind,side)=>material({map:enamel(kind,side,random),roughness:.65,metalness:.09});
  const front=paint('front',0);
  const dark=0x191a18, belt=0x363630, body=0xc6c3ae, black=0x0c0e0d, rim=0x928979;
  let frame=new T.Matrix4();
  // Batch by finish. No Object3D or GPU draw call per tread, seam or bolt.
  const batches=new Map();
  function add(geo, finish, col, x,y,z, rx=0,ry=0,rz=0,project) {
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
    matrix.setPosition(x,y,z);
    geo.applyMatrix4(matrix);
    if(project) {
      const {position:p,uv}=geo.attributes;
      for(let i=0;i<p.count;i++)uv.setXY(i,...project(p.getX(i),p.getY(i),p.getZ(i)));
    }
    geo.applyMatrix4(frame);
    if(!batches.has(finish))batches.set(finish,{pos:[],nor:[],uv:[],rgb:[],idx:[]});
    const a=batches.get(finish), {position,normal,uv}=geo.attributes;
    const offset=a.pos.length/3;
    const c=new T.Color(col);
    for(let i=0;i<position.count;i++) {
      a.pos.push(position.getX(i),position.getY(i),position.getZ(i));
      a.nor.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      a.uv.push(uv.getX(i),uv.getY(i));a.rgb.push(c.r,c.g,c.b);
    }
    const index=geo.index;
    for(let i=0;i<(index?.count??position.count);i++)a.idx.push(offset+(index?index.getX(i):i));
    geo.dispose();
  }
  const box=(x,y,z,w,h,d,col,r=0,finish=trim,rx=0,ry=0,rz=0,project)=>
    add(pressing(w,h,d,r),finish,col,x,y,z,rx,ry,rz,project);
  const tube=(x,y,z,r,len,col,rz=0,rx=0,steps=16,finish=trim)=>
    add(new T.CylinderGeometry(r,r,len,steps),finish,col,x,y,z,rx,0,rz);
  const ring=(x,y,z,r,t,col,rx=0,ry=0,segments=28)=>
    add(new T.TorusGeometry(r,t,5,segments),trim,col,x,y,z,rx,ry);
  const half=Math.PI/2;
  const wheels=[-1.48,1.51];
  const face=(x,y)=>[.5-x*.5,y/2.4];

  // Sills, steel floor and double-skinned roof.
  box(0,.35,0,1.39,.22,4.49,black,.035);
  box(0,.507,.12,1.76,.14,4.36,belt,.025);
  box(0,.558,1,1.815,.074,2.67,0x54493b);
  box(0,2.114,.525,1.916,.173,3.736,body,.08);
  box(0,2.181,.57,1.798,.089,3.49,0xbdbaaa,.04);
  for(let j=-3;j<=3;j++)box(j*.213,2.223,.716,.049,.023,2.949,0xa8a797,.009);
  for(let j=-5;j<=5;j++)box(j*.143,.598,.94,.014,.008,2.67,dark);
  // Sloping bonnet, plenum, windscreen, seals and two resting wipers.
  box(0,.841,-2.193,1.834,.613,.427,0xffffff,.077,front,0,0,0,face);
  box(0,1.153,-2.137,1.814,.089,.496,0xe5e0ca,.037,front,-.155,0,0,(x,y,z)=>[.5-x*.535,.7+(-z-2)*.31]);
  box(0,1.187,-1.942,1.746,.051,.113,dark,.018);
  add(new T.PlaneGeometry(1.772,1.091),windshield,0xffffff,0,1.629,-1.607,.628,0,0,(x,y)=>[.5-x/1.772,(y-1.189)/.88]);
  for (const s of [-1,1]) {
    box(s*.878,1.629,-1.607,.055,1.121,.058,dark,.017,trim,.628);
    box(0,1.629+s*.432,-1.607+s*.314,1.81,.049,.061,dark,.015,trim,.628);
    box(s*.408,1.265,-1.905,.717,.021,.026,black,.007,trim,.628,0,.071);
    box(s*.408+.154,1.246,-1.932,.401,.015,.018,dark,0,trim,.628,0,-.132);
  }
  box(0,.461,-2.394,1.932,.25,.204,belt,.057);
  box(0,.457,-2.493,1.435,.062,.014,dark);
  box(0,.472,2.351,1.966,.236,.222,0x33332d,.058);
  box(0,.481,2.469,1.091,.072,.084,dark,.017);
  box(0,.82,-2.403,1.047,.366,.06,black,.028);
  for(let j=-2;j<=2;j++)box(0,.817+j*.059,-2.436,.952,.028,.019,0x4f5049);
  box(0,.817,-2.458,.068,.207,.01,rim,0,chrome);
  box(0,.567,-2.476,.505,.132,.023,0x605541,.01);
  box(0,.567,-2.49,.486,.115,.011,0x978465);
  // Cab.
  box(0,1.092,-1.586,1.75,.213,.568,0x383834,.076);
  box(0,1.26,-1.781,.34,.09,.025,0x494f50);
  box(0,1.963,-1.319,.32,.088,.037,black,.014);
  ring(-.426,1.17,-1.282,.17,.017,black,-.7);
  tube(-.426,1.092,-1.373,.05,.26,dark,0,.87);
  box(-.426,1.166,-1.282,.335,.039,.04,dark);
  box(0,1.301,-.404,1.807,1.472,.084,0x484841);
  box(0,1.62,-.45,.838,.434,.023,black,.009);
  box(0,1.62,-.352,.838,.434,.023,black,.009);
  for(const s of [-1,1]) {
    box(s*.424,.805,-.949,.533,.21,.624,0x403b33,.065);
    box(s*.424,1.218,-.661,.532,.738,.143,0x393936,.068,trim,.115);
    box(s*.424,1.632,-.617,.315,.18,.147,0x313330,.063);
    box(s*.724,.855,-2.382,.391,.236,.124,belt,.035);
    box(s*.682,.874,-2.45,.256,.173,.036,0xc3b89c,.017,chrome);
    for(let j=-3;j<=3;j++)box(s*.682+j*.031,.874,-2.469,.011,.164,.005,0xa39c87);
    box(s*.869,.855,-2.421,.09,.177,.071,0xac561e,.021,chrome);
    box(s*.718,.458,-2.49,.173,.065,.023,0x847d67,.01);
    box(s*.851,1.988,-1.098,.117,.063,.209,dark,.02);
    tube(s*.89,1.265,-1.618,.022,.24,black,half);
    box(s*.997,1.333,-1.605,.123,.284,.158,dark,.029,trim,0,s*.156);
    box(s*.997,1.34,-1.527,.108,.243,.015,0x56615c,.006,chrome,0,s*.156);
  }
  for(const s of [-1,1]) {
    // Punched wheel arches and cab window, as an actual extrusion.
    const wall=new T.Shape();
    wall.moveTo(-2.363,.405);
    for(const z of wheels) {
      wall.lineTo(z-.436,.389);
      wall.absarc(z,.389,.436,Math.PI,0,true);
    }
    wall.lineTo(2.355,.389);wall.lineTo(2.355,2.001);
    wall.quadraticCurveTo(2.35,2.086,2.268,2.086);
    wall.lineTo(-1.274,2.086);
    wall.lineTo(-1.955,1.212);
    wall.lineTo(-2.307,1.149);
    wall.quadraticCurveTo(-2.379,1.125,-2.375,1.039);
    wall.closePath();
    const cab=new T.Path();
    cab.moveTo(-1.786,1.234);cab.lineTo(-1.218,1.989);
    cab.lineTo(-.578,1.989);cab.lineTo(-.578,1.234);cab.closePath();
    wall.holes.push(cab);
    const shell=new T.ExtrudeGeometry(wall,{depth:.041,curveSegments:13,bevelEnabled:true,bevelSegments:2,bevelThickness:.011,bevelSize:.011});
    add(shell,paint('side',s),0xffffff,s*.936+.0205,0,0,0,-half,0,(_,y,z)=>[.5-s*z/5,y/2.4]);
    box(s*.961,1.974,-.883,.025,.042,.684,dark,.009);
    box(s*.961,1.247,-1.177,.025,.042,1.187,dark,.009);
    box(s*.961,1.609,-.586,.029,.784,.047,dark,.009);
    box(s*.961,1.615,-1.49,.026,.951,.037,dark,.009,trim,.645);
    box(s*.961,1.441,-1.466,.023,.409,.026,dark);
    box(s*.964,1.004,-.687,.034,.086,.237,belt,.016);
    box(s*.982,1.023,-.687,.021,.027,.182,rim,.009,chrome);
    box(s*.966,1.087,.066,.049,.29,.053,dark,.014);
    box(s*.968,1.222,1.026,.032,.029,1.926,0x615d52);
    box(s*.952,2.086,.533,.055,.036,3.7,0x6e6857,.014);
    box(s*.964,.52,0,.025,.046,2.091,dark);
    box(s*.877,.327,-.41,.237,.058,.952,belt,.018);
    const pane=new T.Shape(cab.getPoints());
    add(new T.ShapeGeometry(pane),windowMat,0x354347,s*.933,0,0,0,-half);
    // Brake, indicator, reversing lenses and frame.
    box(s*.918,1.217,2.33,.132,1.681,.095,0x918978,.023);
    box(s*.909,.885,2.386,.119,.493,.069,dark,.018);
    for(const [i,color] of [0x79180e,0xb6aa8f,0x892310,0xc56619].entries())
      box(s*.909,.717+i*.114,2.423,.103,.102,.032,color,.014,chrome);
    for (const z of wheels) {
      tube(s*.858,.344,z,.354,.212,0x20201e,half,0,32);
      ring(s*.936,.344,z,.288,.06,0x242321,0,half);
      tube(s*.989,.344,z,.218,.034,0x474236,half,0,30);
      ring(s*1.009,.344,z,.205,.014,rim,0,half);
      tube(s*1.004,.344,z,.176,.021,0x837762,half,0,30);
      tube(s*1.024,.344,z,.095,.033,0x554d41,half,0,22);
      for(let j=0;j<32;j++) {
        const a=j*Math.PI/16, y=Math.cos(a), dz=Math.sin(a);
        box(s*.872,.344+y*.352,z+dz*.352,.181,.015,.042,0x2c2a26,0,trim,a);
        if(j%4===0)tube(s*1.014,.344+y*.145,z+dz*.145,.026,.013,dark,half,0,9);
        if(j%8===0)tube(s*1.045,.344+y*.063,z+dz*.063,.015,.022,rim,half,0,6);
      }
      add(new T.TorusGeometry(.44,.02,5,25,Math.PI),trim,0x4b4032,s*.96,.389,z,0,half,0);
      box(s*.861,.279,z+.443,.197,.393,.023,0x312f27,0,trim,.063);
      box(s*.778,.693,z,.262,.227,.801,0x38362f,.046);
    }
    box(s*.756,1.52,1.012,.252,.056,2.421,0x574c3d);
    box(s*.894,1.462,.959,.039,1.163,2.728,0x504d46);
    for(const z of [.103,1.329,2.194])box(s*.834,1.3,z,.078,1.356,.053,0x514737);
    for(let j=0;j<4;j++)box(s*.765,1.64,1.134+j*.246,.182,.203,.201,j%2?0x746047:0x494c42,.017);
    // Door coordinates are relative to their hinges. Keep a gap between
    // them, with one open just enough to see the spilled tools.
    frame=new T.Matrix4().makeRotationY(s*(s<0?.27:.978));
    frame.setPosition(s*.853,0,2.34);
    const skin=paint('rear',s);
    const project=(x,y)=>[.5+x+s*.424,y/2.4];
    const door=(cx,y,w,h)=>box(cx,y,0,w,h,.065,0xffffff,.019,skin,0,0,0,project);
    door(-s*.42,.863,.838,.682);
    door(-s*.42,1.979,.838,.157);
    for(const cx of [-s*.052,-s*.789])door(cx,1.554,.102,.714);
    add(new T.PlaneGeometry(.651,.711),windowMat,0x39484a,-s*.42,1.554,-.002);
    for(const y of [1.209,1.9])box(-s*.42,y,.024,.663,.036,.029,black,.01);
    for(const cx of [-s*.105,-s*.734])box(cx,1.552,.026,.032,.702,.034,black,.011);
    for(const y of [.705,1.762]) {
      box(-s*.035,y,.034,.103,.063,.047,belt,.007);
      tube(0,y,.053,.018,.119,0x78715e,0,0,8);
    }
    box(-s*.691,1.147,.04,.159,.048,.055,dark,.011);
    if(s<0) {
      box(-s*.417,.641,.037,.451,.123,.021,0x514737);
      box(-s*.417,.641,.051,.42,.105,.011,0x94846b);
    }
    frame.identity();
  }
  box(-.472,.753,1.728,.449,.298,.588,0x584434,.023);
  box(-.472,.883,1.728,.47,.044,.606,0x826744,.011);
  box(.326,.689,1.038,.52,.164,.268,0x834121,.027,trim,0,.117);
  box(.326,.821,1.038,.204,.092,.039,dark,.012);
  box(.327,.84,1.038,.157,.035,.051,0x66513d);
  for(let j=0;j<5;j++)ring(.41,.623+j*.023,1.891,.181+random()*.043,.014,j%4?dark:0x904017,half,0,16);
  box(.309,.623,2.016,.145,.039,.038,0x925232,.012,trim,0,.87);
  box(.116,.601,1.732,.261,.008,.202,0xb8b09a,0,trim,0,-.28);
  // Warning beacon under a dusty amber cover.
  box(0,2.243,-.948,1.492,.077,.299,0x353632,.038);
  for(const s of [-1,1]) {
    box(s*.447,2.316,-.948,.546,.104,.252,0xa94e11,.044,chrome);
    for(let j=-3;j<=3;j++)box(s*.447+j*.059,2.312,-1.075,.008,.068,.012,0xcb812b);
  }
  box(0,2.309,-.948,.323,.123,.243,0x6d6e65,.023);
  for(const [finish,a] of batches) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(a.pos,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(a.nor,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(a.rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2));
    geo.setIndex(a.idx);
    const mesh=new T.Mesh(geo,finish);
    mesh.castShadow=!finish.transparent;
    mesh.receiveShadow=true;
    van.add(mesh);
  }
  return van;
}
