// The answering voice. Coordinates are thousandths of a body length.
// The head and jaw keep their shape while the caudal peduncle and fins trail the roll.
const ink = '#102d40', ivory = '#fff0c8', brass = '#edbc74';
const {sin,cos,PI} = Math;
function ease(a,b,t) {
  const u = Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
function wash(c,y,h,...inks) {
  const g=c.createLinearGradient(0,y,0,y+h);
  inks.forEach((v,i)=>g.addColorStop(i/(inks.length-1),v));
  return g;
}
const plates = new Map();
function print(c,d,color,line=0,stroke=ink) {
  if(!plates.has(d)) plates.set(d,new Path2D(d));
  const p=plates.get(d);
  if(color) { c.fillStyle=color; c.fill(p); }
  if(line) { c.strokeStyle=stroke; c.lineWidth=line; c.stroke(p); }
  return p;
}
function freckles(n) {
  let s=77867;
  const r=()=>(s=(s*16807)%2147483647)/2147483647;
  return Array.from({length:n},()=>[r(),r(),r(),r(),r()]);
}
const flecks=freckles(350);
function speckle(c,x,y,w,h,n,offset,color) {
  c.beginPath();
  for(let i=0;i<n;i++) {
    const [a,b,f,g]=flecks[offset+i];
    c.moveTo(x+w*a,y+h*b+f*2);
    c.ellipse(x+w*a,y+h*b,.4+3*f*f,.2+1.3*g,-.16,0,PI*2);
  }
  c.fillStyle=color; c.fill();
}
function fin(c,near,t) {
  c.save();
  c.translate(near?-108:-127,near?43:54);
  const beat=ease(.05,.42,t)-ease(.46,.79,t);
  c.rotate(near?.06+.79*beat:-.25+1.81*beat);
  c.scale(near?1:.67,near?1:-.82);
  print(c,'M-13 3 Q-8 -25 25 -25 C91 -16 102 -8 167 -13 Q183 -23 198 -14 Q216 -22 237 -15 Q259 -22 272 -12 Q296 -14 307 -5 Q332 -4 337 7 Q354 7 368 25 Q333 39 260 38 C177 40 162 33 121 22 Q80 14 31 26 Q-5 31 -13 3',near?wash(c,-26,65,ink,'#27556a','#96abab','#e5d6b8'):'#4b7379',2.8);
  print(c,'M-10 0 Q-1 -22 29 -22 C84 -13 148 1 197 -12 L207 -9 L225 -13 L237 -10 Q262 -17 268 -10 L274 -8 Q324 -6 363 24 Q311 17 276 8 L290 14 Q236 4 242 13 Q185 2 101 5 Q62 1 29 20 Q-5 29 -10 0',near?'#163345':'#315767');
  print(c,'M169 16 Q246 37 293 24 L271 31 L325 26 L310 32 L362 25 Q290 52 169 16',ivory);
  speckle(c,175,-6,102,32,36,0,'#fbdb9d95');
  c.restore();
}
function tail(c,k) {
  c.save();c.translate(459,52+k);c.rotate(.23+k/272);
  c.scale(1,.84+.14*sin(k*.03));
  print(c,'M-32 -24 C5 -45 11 -99 99 -137 Q78 -97 82 -71 L80 -51 L91 -15 L88 -7 L95 5 L87 11 Q95 22 88 37 Q91 61 78 85 L77 94 Q51 162 64 192 Q14 158 -5 86 Q-8 58 -38 24Z',wash(c,-135,315,'#3a646d',ink,'#20435a','#56858a'),3);
  print(c,'M4 34 Q39 72 59 176 Q38 142 26 121 L33 130 Q12 93 4 34 M15 -42 Q34 -98 93 -132 Q69 -96 54 -72 Q56 -82 63 -93Z','#a2b9ad');
  print(c,'M8 -22 Q33 -97 99 -137 Q54 -92 8 -22 M86 23 Q77 96 55 125 Q68 94 86 23',brass);
  speckle(c,17,-66,50,162,44,72,'#eed59874');
  c.restore();
}
function body(c,k) {
  const skin=wash(c,-152,300,'#527976','#225068','#143346','#0c2638','#1e4858');
  c.beginPath();
  c.moveTo(-389,-39);
  c.bezierCurveTo(-370,-78,-240,-100,-220,-106);
  c.bezierCurveTo(-201,-111,-207,-105,-188,-114);
  c.bezierCurveTo(-161,-143,-39,-159,47,-143);
  c.bezierCurveTo(121,-134,186,-110+k*.09,223,-91+k*.17);
  c.bezierCurveTo(246,-83+k*.23,253,-105+k*.23,284,-101+k*.32);
  c.bezierCurveTo(274,-93+k*.32,253,-73+k*.31,286,-55+k*.34);
  c.bezierCurveTo(351,-24+k*.55,399,19+k*.8,469,32+k);
  c.quadraticCurveTo(493,64+k,450,81+k);
  c.bezierCurveTo(369,57+k*.68,316,69+k*.36,235,89+k*.19);
  c.bezierCurveTo(76,128,-40,174,-191,106);
  c.bezierCurveTo(-330,51,-422,8,-389,-39);
  c.closePath(); c.fillStyle=skin; c.fill(); c.strokeStyle=ink; c.lineWidth=3; c.stroke();
  c.save();c.clip();
  print(c,'M-394 -41 Q-330 -63 -253 -59 L-311 -50 Q-263 -69 -175 -80 Q-205 -71 -213 -58 C-83 -90 -19 -60 18 -44 Q-49 -56 -97 -41 Q26 -47 194 9 Q170 4 127 5 Q195 11 260 55 Q-5 98 -339 54Z','#102d4096');
  print(c,'M-344 -80 Q-288 -81 -211 -113 L-243 -93 Q-205 -104 -156 -134 Q-80 -152 64 -146 C8 -143 -65 -128 -95 -101 L-72 -107 Q-129 -100 -223 -83 Q-258 -75 -344 -80','#89a59883');
  print(c,'M-224 -102 Q-122 -134 -100 -135 L-125 -124 Q-93 -140 -26 -147 Q-102 -153 -224 -102 M-29 -126 Q119 -146 250 -62 Q126 -137 -29 -126','#f5d48c6e');
  c.strokeStyle='#aac5aa6e';
  for(let i=0;i<21;i++) {
    const [a,b,f]=flecks[i];
    c.beginPath();c.moveTo(-70+120*b,-123+98*a);
    c.quadraticCurveTo(100,-120+144*a,130+f*208,-80+144*a+f*k*.52);
    c.lineWidth=.55+f*1.15; c.stroke();
  }
  speckle(c,-390,-149,590,115,170,0,'#faf1be55');
  speckle(c,-170,-148,109,65,42,95,'#fac87595');
  speckle(c,48,-63,220,128,67,6,'#869b9077');
  c.restore();
  c.save();c.translate(459,52+k);c.rotate(.23+k/272);
  print(c,'M-59 -9 Q-19 -21 7 -26 L0 -20 L43 -47 Q18 -17 53 -5 L27 0 L47 33 L-8 13 L9 38 Q-64 3 -87 15 L-57 -4Z','#143347');
  print(c,'M-63 -1 Q-4 -16 47 -9 L-23 -11 Q-44 -6 -63 -1','#3b5b67');
  c.restore();
  // Ventral pleats fan out below the hinge of the jaw.
  const belly=print(c,'M-393 -32 C-380 -12 -340 -14 -288 -4 Q-233 7 -188 34 C-71 104 82 108 218 92 C70 132 -41 173 -193 107 Q-392 30 -397 -12 Q-399 -24 -393 -32',wash(c,-25,164,'#6f9090','#dda667','#f5dda6','#fff3cd','#c4c6ac'),3);
  c.save(); c.clip(belly);
  c.strokeStyle='#204157';
  for(let i=0;i<15;i++) {
    const u=i/14;
    c.beginPath();c.moveTo(-410,-30+44*u);
    c.bezierCurveTo(-344,23*u,-305,-31+122*u,-199,37+77*u);
    c.bezierCurveTo(-91,104+64*u,20,118+49*u,224,92);
    c.lineWidth=1.4+(1-u)*1.5;c.stroke();
  }
  speckle(c,-393,-15,114,70,40,43,'#132d4277');
  c.restore();
  print(c,'M-394 -34 C-364 -16 -314 -22 -272 -8 Q-221 3 -187 28 Q-236 5 -277 -1 Q-379 -13 -394 -34',ink);
  print(c,'M-393 -33 Q-369 -19 -335 -19 C-270 -21 -206 15 -191 27 Q-256 -8 -339 -13 Q-390 -17 -393 -33','#e0cb99');
  for(let i=0;i<11;i++) {
    const x=-382+15*i,y=-52-32*Math.sqrt(i/10);
    c.beginPath();c.arc(x,y,2+(i%3)*1.55,0,PI*2); c.fillStyle=ink;c.fill();
    c.beginPath();c.arc(x-1,y-1,2+(i%3),3.3,5.95);c.strokeStyle=brass;c.lineWidth=1.6;c.stroke();
  }
  print(c,'M-222 1 Q-184 24 -148 0 Q-177 12 -192 7Z M-190 21 Q-160 21 -138 12 Q-149 23 -190 21','#618988');
  print(c,'M-206 11 Q-186 -1 -161 14 Q-187 24 -206 11',ink);
  c.beginPath(); c.arc(-185,12,6,0,PI*2);c.fillStyle=brass;c.fill();
  c.beginPath(); c.arc(-186,11,4,0,PI*2);c.fillStyle=ink;c.fill();
  c.fillStyle=ivory; c.fillRect(-188,8,3,3);
  c.beginPath(); c.moveTo(-376,-58);c.bezierCurveTo(-331,-81,-264,-91,-217,-104);
  c.bezierCurveTo(-167,-107,-135,-171,45,-144);
  c.bezierCurveTo(127,-132,196,-104+k*.12,225,-90+k*.17);
  c.strokeStyle='#ffda92'; c.lineWidth=3; c.stroke();
}

// Each plume enters and subsides in its own section of the wake.
// A ballistic spray envelope bounds the rolling, foam-tipped crests.
function surge(c,x,u,factor,n) {
  if(u<=0 || u>=1)return;
  c.save(); c.translate(x,0);c.scale(factor,factor);
  c.globalAlpha*=ease(0,.065,u)*(1-ease(.62,1,u));
  const radius=140+385*u;
  const shadow=c.createLinearGradient(-radius,0,radius,0);
  shadow.addColorStop(0,'#12374b00');shadow.addColorStop(.5,'#12374b5c');shadow.addColorStop(1,'#12374b00');
  c.fillStyle=shadow;c.beginPath();
  c.ellipse(0,8+13*u,radius,8+14*u,0,0,PI*2);c.fill();
  c.fillStyle='#f5e4bcad'; c.beginPath();
  for(let i=0;i<52;i++){
    const [a,b,f,g]=flecks[i+100];
    const r=(125+390*u)*(a-.5)*2, h=4+b*(14+24*u);
    c.moveTo(r,h);c.ellipse(r,h,4+43*f,1+1.5*g,0,0,PI*2);
  }
  c.fill();
  for(let i=0;i<17;i++){
    const [a,b,f,g]=flecks[i+12];
    const v=(u-.14*a)*1.47;
    if(v<=0 || v>=1)continue;
    const dir=i%2===0?1:-1;
    const h=(.27+.75*b)*4*v*(1-v);
    c.save();
    c.translate(dir*(f*146+198*v*g),1+5*g);
    c.scale(dir*(.33+.98*f)*ease(0,.15,v), h);
    print(c,'M-117 1 Q-41 -15 -21 -71 Q-19 -89 -9 -83 Q-1 -111 10 -97 Q38 -146 73 -131 Q44 -127 40 -110 Q71 -130 101 -117 Q70 -119 63 -90 Q48 -62 65 -46 Q91 -14 145 0Z',wash(c,-130,130,ivory,'#b2d2c9','#4b8890','#193d53'));
    print(c,'M-94 -2 Q-34 -16 -21 -71 Q-19 -89 -9 -83 Q-1 -111 10 -97 Q38 -146 73 -131 Q44 -127 40 -110 Q71 -130 101 -117 Q66 -118 63 -90 Q52 -54 84 -24 Q45 -53 54 -85 Q15 -57 20 -20 Q10 -44 24 -76 Q-5 -43 -11 -26 L-5 -65 Q-33 -16 -94 -2',ivory);
    c.restore();
  }
  c.beginPath();
  for(let i=0;i<n;i++){
    const [a,b,f,g,r]=flecks[i];
    const age=(u-.16*g)/(.17+.59*b);
    if(age<=0||age>=1) continue;
    const px=(a-.5)*(383+540*age*f), py=-4*age*(1-age)*(32+338*b*b);
    const radius=1+r*r*3;
    c.moveTo(px,py);c.ellipse(px,py,radius,radius*(1+Math.abs(age-.5)*2),a-.5,0,PI*2);
  }
  c.fillStyle='#fff6da';c.fill();
  c.restore();
}
// Rivulets leave the throat and fin edge with the animal's velocity.
function runoff(c,t,dx,portrait) {
  c.beginPath();
  for(let i=0;i<134;i++){
    const [a,b,f,g,r]=flecks[210+i];
    const at=.15+.35*a;
    const age=t-at;
    if(age<0 || age>.265)continue;
    const v=at-.426;
    const pitch=.24-2.93*v+.24*portrait;
    const x=-358+b*497, y=127-x*x*.00088;
    const px=dx-(t-.426)*612+x*cos(pitch)-y*sin(pitch)+age*(72+290*f);
    const py=(6560*v*v-349)*(1+portrait*1.14)+x*sin(pitch)+y*cos(pitch)+age*(200+710*g+age*7300);
    if(py>0)continue;
    const size=(.55+1.6*r)*(1-ease(.12,.265,age));
    c.moveTo(px,py);c.ellipse(px,py,size,size*(1.6+age*4),.09,0,PI*2);
  }
  c.fillStyle='#fff3cbcc';c.fill();
}
export function drawWhale(c,{width,height,water,t,quality=1}) {
  if(t<=0||t>=1) return;
  const size=Math.min(width*.81,height*1.20)/1000;
  const portrait=ease(1.35,.55,width/height);
  const dx=(.596-portrait*.082)*width/size;
  const v=t-.426;
  const y=(6560*v*v-349)*(1+portrait*1.14);
  const pitch=.24-2.93*v+.24*portrait;
  const k=116*sin((t-.225)*9)+22;
  const n=quality>=1.5?350:235;
  c.save();c.translate(0,water);c.scale(size,size);c.lineJoin='round';
  surge(c,dx+180,t/.64,.94,n);
  c.save();
  c.beginPath();c.rect(0,-water/size,width/size,water/size);c.clip();
  runoff(c,t,dx,portrait);
  c.translate(dx-v*612,y);c.rotate(pitch);
  fin(c,false,t);tail(c,k);body(c,k);fin(c,true,t);
  c.restore();
  surge(c,dx+60,(t-.08)/.52,.61,n);
  surge(c,dx-401,(t-.541-.078*portrait)/.38,1,n);
  surge(c,dx-163,(t-.612-.036*portrait)/.35,.8,n);
  surge(c,dx+101,(t-.697)/.303,.56,n);
  c.restore();
}

