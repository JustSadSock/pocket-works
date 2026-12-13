import E from './physics.mjs';
const {N,A,D,radius,thickness,clamp}=E;
const mix=(a,b,t)=>a+(b-a)*t;
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function scene(ctx,w,h,upgrade=0,day=0){
 const r=rng(419),sx=Math.max(w/1000,h/800),sy=h/600;ctx.setTransform(sx,0,0,sy,(w-1000*sx)/2,0);
 const rect=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b)};
 const path=(p,c,stroke=null,sw=1)=>{ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=c;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw;ctx.stroke()}};
 const grad=(x,y,x2,y2,st)=>{const g=ctx.createLinearGradient(x,y,x2,y2);st.forEach(([p,c])=>g.addColorStop(p,c));return g};
 const ellipse=(x,y,rx,ry,c)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
 const radial=(x,y,rad,st)=>{const g=ctx.createRadialGradient(x,y,0,x,y,rad);st.forEach(([p,c])=>g.addColorStop(p,c));return g};
 rect(0,0,1000,600,grad(0,0,0,600,[[0,'#242820'],[.7,'#655342'],[1,'#30271e']]));
 // Masonry: irregular staggered blocks with mortar, edge chips and soot.
 for(let row=0;row<13;row++)for(let x=-60-(row%2)*42;x<1050;x+=83){
 const y=row*34-15,n=42+Math.floor(r()*18);
 rect(x+1,y+1,80,31,'rgb('+[n+18,n+9,n+2].join(',')+')');
 rect(x+3,y+2,76,1,'#75634b');rect(x+2,y+30,78,2,'#302b23');
 for(let a=0;a<16;a++){let q=r();rect(x+3+r()*74,y+3+r()*27,1+r()*7,.5+r()*1.8,q>.6?'#82725b33':'#201b1a33')}
 }
 // Back-wall beams and high arched window with exterior silhouettes.
 rect(0,0,1000,19,'#211b15');for(const x of [35,405,945]){rect(x,0,19,450,grad(x,0,x+19,0,[[0,'#241c16'],[.4,'#67503b'],[1,'#30251c']]))}
 const arch=(x,y,ww,hh)=>{ctx.beginPath();ctx.moveTo(x,y+hh);ctx.lineTo(x,y+ww/2);ctx.arc(x+ww/2,y+ww/2,ww/2,Math.PI,0);ctx.lineTo(x+ww,y+hh);ctx.closePath()};
 arch(682,45,206,283);ctx.fillStyle='#241e1a';ctx.fill();arch(695,56,180,260);ctx.save();ctx.clip();rect(695,50,180,270,grad(695,50,695,320,[[0,'#99aeb4'],[.5,'#c7c9ad'],[1,'#657c75']]));
 for(let i=0;i<14;i++){const x=690+i*16,yy=242-r()*50;rect(x,yy,14,80,'#6c7669');path([[x-3,yy],[x+7,yy-12],[x+17,yy]],'#59665b');rect(x+4,yy+9,4,8,'#b7b69c')}
 rect(781,55,7,270,'#514b3e');rect(694,158,183,8,'#575044');rect(695,255,180,7,'#575044');ctx.restore();ctx.strokeStyle='#a69777';ctx.lineWidth=5;arch(695,56,180,260);ctx.stroke();
 rect(670,318,226,13,'#9c8465');rect(675,331,216,7,'#332a20');
 // Workroom floor, flagstones converge on a vanishing point.
 path([[0,412],[1000,412],[1000,600],[0,600]],grad(0,412,0,600,[[0,'#4b4538'],[1,'#252821']]));
 for(let j=0;j<8;j++){const y=420+Math.pow(j/7,1.8)*180;ctx.strokeStyle='#1c211c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1000,y);ctx.stroke()}
 for(let j=-9;j<12;j++){ctx.beginPath();ctx.moveTo(500+j*20,414);ctx.lineTo(500+j*141,600);ctx.stroke()}
 // Glowing kiln framed by radial refractory voussoirs.
 rect(72,162,270,264,grad(72,0,342,0,[[0,'#3f362c'],[.5,'#7e6950'],[1,'#3c3026']]));
 arch(83,74,250,322);ctx.fillStyle='#786048';ctx.fill();ctx.strokeStyle='#2e281f';ctx.lineWidth=7;ctx.stroke();
 for(let i=0;i<15;i++){const a=Math.PI+i*Math.PI/15,b=a+Math.PI/15-.027;const ps=[];for(let j=0;j<=5;j++){const q=mix(a,b,j/5);ps.push([208+125*Math.cos(q),199+125*Math.sin(q)])}for(let j=5;j>=0;j--){const q=mix(a,b,j/5);ps.push([208+91*Math.cos(q),199+91*Math.sin(q)])}path(ps,i%2?'#8d7253':'#6c5945','#3d3025',1.7)}
 arch(117,108,182,267);ctx.fillStyle='#211711';ctx.fill();ctx.save();arch(128,119,160,245);ctx.clip();rect(128,118,160,248,grad(128,119,128,365,[[0,'#3e1710'],[.44,'#c74c17'],[.8,'#fa9f35'],[1,'#ffdf8d']]));
 for(let i=0;i<36;i++){const x=135+r()*150,y=242+r()*122;ellipse(x,y,4+r()*18,11+r()*41,radial(x,y,34,[[0,'#fff0a8a0'],[.4,'#f99b30aa'],[1,'#c43a0700']]))}ctx.restore();
 rect(103,375,210,14,'#8e7051');rect(91,389,232,11,'#30261c');
 const fg=radial(206,264,246,[[0,'#ffb65026'],[.45,'#f28a2d13'],[1,'#ff782000']]);rect(0,16,460,495,fg);
 // Shelf with blown vessels. Their silhouettes are deliberately varied.
 for(let yy of [177,283,389]){
 rect(435,yy,204,9,grad(435,yy,435,yy+9,[[0,'#a7875e'],[.25,'#72543b'],[1,'#30251b']]));
 for(let j=0;j<5;j++){let x=453+j*36,hh=35+r()*28,rr=10+r()*8,neck=4+r()*7;
 let col=['#6c9b92','#b6a65d','#658290','#bc7952','#88936b'][j];ctx.beginPath();ctx.moveTo(x-neck,yy-hh);ctx.bezierCurveTo(x-neck,yy-hh*.6,x-rr,yy-hh*.5,x-rr,yy-6);ctx.quadraticCurveTo(x-rr,yy,x,yy);ctx.quadraticCurveTo(x+rr,yy,x+rr,yy-6);ctx.bezierCurveTo(x+rr,yy-hh*.5,x+neck,yy-hh*.6,x+neck,yy-hh);ctx.closePath();ctx.fillStyle=grad(x-rr,0,x+rr,0,[[0,col+'a0'],[.22,'#d7e2c066'],[.35,col+'22'],[.77,col+'44'],[1,col+'dd']]);ctx.fill();ctx.strokeStyle='#e1d7af66';ctx.lineWidth=.8;ctx.stroke();ellipse(x,yy-hh,neck,2,'#c7cfb088');}
 }
 // Marver, wooden bench, iron rests; detail is procedurally textured.
 path([[30,460],[380,423],[625,460],[249,513]],'#46382b','#241b15',2);
 path([[249,513],[625,460],[625,479],[249,536]],'#38271e');path([[30,460],[249,513],[249,536],[30,481]],'#735338');
 for(let x of [54,223,565])path([[x,480],[x+18,482],[x+12,597],[x-4,597]],'#493429','#29231b');
 path([[80,456],[355,434],[490,454],[211,490]],grad(80,434,211,490,[[0,'#777e77'],[.4,'#363d3a'],[1,'#626963']]),'#a09983',1);
 for(let j=0;j<140;j++){const x=105+r()*320,y=447+r()*23;ctx.strokeStyle='#a3ab9720';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+8+r()*25,y-2);ctx.stroke()}
 path([[688,412],[980,408],[1000,456],[680,469]],'#78583a','#36271c',2);
 path([[680,469],[1000,456],[1000,475],[680,490]],'#382b22');
 for(let x of [697,952])rect(x,480,17,100,'#4b3426');
 for(let j=0;j<7;j++){const x=728+j*35,y=427+r()*16;ctx.strokeStyle='#1a201c';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x-10,y);ctx.lineTo(x+18,y+12);ctx.stroke();ctx.strokeStyle='#a49c84';ctx.lineWidth=1;ctx.stroke()}
 if(upgrade>0){rect(899,201,63,180,'#332b23');rect(904,210,54,160,'#7e6e58');ellipse(931,262,22,36,'#bd642d');ellipse(931,262,16,27,'#f3af56');rect(912,341,36,9,'#27251d')}
 // Soft light from window, floating dust and vignette.
 path([[699,107],[865,105],[638,600],[217,600]],'#ced5aa09');path([[787,160],[874,164],[939,600],[754,600]],'#f3e5bb08');
 for(let j=0;j<115;j++){const x=r()*1000,y=30+r()*490;ellipse(x,y,.3+r()*.85,.3+r()*.85,'#f4d6a42d')}
 const vig=ctx.createRadialGradient(520,290,140,520,290,660);vig.addColorStop(0,'#0a080500');vig.addColorStop(1,'#100d09bc');rect(0,0,1000,600,vig);
 ctx.setTransform(1,0,0,1,0,0);
}
const vs=String.raw`attribute vec3 p;attribute vec3 n;attribute vec4 mat;uniform vec2 aspect;uniform float scale;uniform vec2 offset;varying vec3 P,N;varying vec4 M;void main(){P=p;N=n;M=mat;gl_Position=vec4(p.x*scale*aspect.x+offset.x,p.y*scale*aspect.y+offset.y,-p.z*.18,1.0);}`;
const fs=String.raw`precision highp float;varying vec3 P,N;varying vec4 M;uniform sampler2D backdrop;uniform vec2 resolution;uniform float time;void main(){vec3 normal=normalize(N);float facing=abs(normal.z);if(M.x<0.){float hi=pow(max(0.,dot(normal,normalize(vec3(.2,.7,.7)))),21.);gl_FragColor=vec4(vec3(.16,.17,.15)+vec3(.64,.55,.42)*hi+vec3(.14,.10,.06)*facing,1.);return;}float f=.04+.96*pow(1.-facing,4.);float hot=smoothstep(.34,.98,M.x);float thick=max(.006,M.y);vec3 dye=mix(vec3(.94,.98,.92),vec3(.25,.68,.58),clamp(M.z,0.,1.));dye=mix(dye,vec3(.37,.52,.91),clamp(M.z-1.,0.,1.));dye=mix(dye,vec3(.93,.40,.16),clamp(M.z-2.,0.,1.));vec2 uv=gl_FragCoord.xy/resolution;vec2 shift=normal.xy*(.015+min(.07,thick*.09))*(.4+.6*facing);vec3 tr=texture2D(backdrop,clamp(uv+shift,0.,1.)).rgb;tr*=exp(-max(vec3(0.),1.-dye)*thick*4.);vec3 refl=vec3(.22,.24,.20)+vec3(.75,.80,.68)*pow(max(0.,dot(normal,normalize(vec3(.38,.81,.47)))),16.);float strip=pow(max(0.,dot(normal,normalize(vec3(-.55,.50,.65)))),45.);float stripe2=pow(max(0.,dot(normal,normalize(vec3(.63,-.38,.65)))),75.);float glow=smoothstep(.48,1.02,M.x);float depth=clamp(thick*1.7,.06,1.);vec3 flame=mix(vec3(.60,.075,.018),vec3(1.,.49,.105),glow);float ridges=.985+.015*sin(P.x*49.+P.y*13.+P.z*24.);vec3 warm=flame*(.48+.48*facing)*(.80+.20*depth)*ridges;float window=pow(max(0.,dot(normal,normalize(vec3(.45,.57,.68)))),38.);float band=smoothstep(.78,.86,facing)*(1.-smoothstep(.91,.97,facing));vec3 highlights=vec3(.87,.91,.81)*strip*.78+vec3(1.,.47,.19)*stripe2*.43+vec3(.74,.86,.91)*window*.46;float rim=1.-smoothstep(.035,.31,facing);vec3 edgeTint=mix(vec3(.12,.16,.15),vec3(.79,.84,.75),smoothstep(-.65,.8,normal.y));vec3 clear=mix(tr*(1.-f)+refl*f+highlights+vec3(.48,.58,.48)*band*.09,edgeTint,rim*.68);vec3 c=mix(clear,warm+highlights*mix(.5,1.,glow)+vec3(.18,.045,.004)*f,hot);c=mix(c,tr,.04*M.w);gl_FragColor=vec4(c,1.);}`;
export class Renderer{
 constructor(canvas,back){this.canvas=canvas;this.back=back;this.ctx=back.getContext('2d');this.gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});if(!this.gl)throw Error('WebGL недоступен');const gl=this.gl,shader=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};this.program=gl.createProgram();gl.attachShader(this.program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(this.program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.program));gl.useProgram(this.program);this.buf=gl.createBuffer();this.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);this.u={};for(const k of ['aspect','scale','offset','resolution','time','backdrop'])this.u[k]=gl.getUniformLocation(this.program,k);this.resize(0);}
 resize(upgrade=0,quality=1){const dpr=Math.min(1.7,devicePixelRatio||1)*quality,w=Math.max(1,Math.round(this.canvas.clientWidth*dpr)),h=Math.max(1,Math.round(this.canvas.clientHeight*dpr));if(w===this.canvas.width&&h===this.canvas.height&&this.upgrade===upgrade)return;this.canvas.width=this.back.width=w;this.canvas.height=this.back.height=h;this.upgrade=upgrade;scene(this.ctx,w,h,upgrade);const pixels=this.ctx.getImageData(0,0,w,h),flipped=new Uint8Array(pixels.data.length);for(let y=0;y<h;y++){const row=y*w*4;flipped.set(pixels.data.subarray(row,row+w*4),(h-1-y)*w*4)}const preview=document.getElementById('room-preview');if(preview)preview.src=this.back.toDataURL('image/png');const gl=this.gl;gl.viewport(0,0,w,h);gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,flipped);}
 draw(g,view=0,zoom=1,station='bench',pos=.5){
 const gl=this.gl,w=this.canvas.width,h=this.canvas.height;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!g)return;gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
 const total=g.rings.reduce((s,r)=>s+r.l,0),width=Math.min(w,h*1.8),scale=1.15/Math.max(2.3,total)*zoom,ax=width/w,ay=width/h,offset=station==='heat'?[-.40,.06]:[.08,.04];
 this.project={total,scale,ax,ay,offset};const vert=[],coords=[],ang=g.angle,tilt=g.tilt*.55,rot=view;
 const transform=(x,y,z)=>{let x1=x*Math.cos(tilt)-y*Math.sin(tilt),y1=x*Math.sin(tilt)+y*Math.cos(tilt);return [x1*Math.cos(rot)+z*Math.sin(rot),y1,-x1*Math.sin(rot)+z*Math.cos(rot)]};
 let x=-total/2;for(let k=0;k<N;k++){const r=g.rings[k],row=[];for(let j=0;j<A;j++){const a=j*D+ang,yy=r.sy*Math.cos(ang)-r.sx*Math.sin(ang),zz=r.sy*Math.sin(ang)+r.sx*Math.cos(ang),rr=radius(r,j),ii=r.i[j],out=transform(x,yy+rr*Math.sin(a),zz+rr*Math.cos(a)),inside=transform(x,yy+ii*Math.sin(a),zz+ii*Math.cos(a)),normal=transform(0,Math.sin(a),Math.cos(a));row.push({out,inside,normal,mat:[r.t[j],thickness(r,j),r.c[j],r.rough[j]]})}coords.push(row);x+=r.l}
 for(let k=0;k<N;k++)for(let j=0;j<A;j++){const p0=coords[Math.max(0,k-1)][j].out,p1=coords[Math.min(N-1,k+1)][j].out,q0=coords[k][(j+A-1)%A].out,q1=coords[k][(j+1)%A].out;const a=p1.map((v,i)=>v-p0[i]),b=q1.map((v,i)=>v-q0[i]);const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=Math.hypot(...cross);if(norm>1e-7){const n=cross.map(x=>x/norm);if(n.reduce((s,x,i)=>s+x*coords[k][j].normal[i],0)<0)n.forEach((v,i)=>n[i]=-v);coords[k][j].normal=n;}}
 const emit=(v,inner=false)=>{vert.push(...(inner?v.inside:v.out),...v.normal.map(n=>inner?-n:n),...v.mat)};
 for(let k=0;k<N-1;k++)for(let j=0;j<A;j++){const n=(j+1)%A,a=coords[k][j],b=coords[k+1][j],c=coords[k+1][n],d=coords[k][n];emit(a);emit(b);emit(c);emit(a);emit(c);emit(d);if(g.mouth){emit(a,true);emit(c,true);emit(b,true);emit(a,true);emit(d,true);emit(c,true)}}
 for(const k of [0,N-1])for(let j=0;j<A;j++){const a=coords[k][j],b=coords[k][(j+1)%A];if(g.mouth&&k===0){emit(a);emit(b);emit(b,true);emit(a);emit(b,true);emit(a,true)}else{const center={out:transform(k===0?-total/2:x-g.rings[N-1].l,0,0),normal:transform(k===0?-1:1,0,0),mat:a.mat};emit(a);emit(b);emit(center)}}
 if(!g.mouth&&!g.finished){const x0=-total/2-2.3,x1=-total/2+.018;for(let j=0;j<20;j++){const a=j*Math.PI/10,b=(j+1)*Math.PI/10;const v=(x,t)=>({out:transform(x,.045*Math.sin(t),.045*Math.cos(t)),normal:transform(0,Math.sin(t),Math.cos(t)),mat:[-1,0,0,0]});const A=v(x0,a),B=v(x1,a),C=v(x1,b),D=v(x0,b);emit(A);emit(B);emit(C);emit(A);emit(C);emit(D);}}
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vert),gl.DYNAMIC_DRAW);for(const [name,size,off] of [['p',3,0],['n',3,12],['mat',4,24]]){const loc=gl.getAttribLocation(this.program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,off)}
 gl.uniform2f(this.u.aspect,ax,ay);gl.uniform1f(this.u.scale,scale);gl.uniform2f(this.u.offset,...offset);gl.uniform2f(this.u.resolution,w,h);gl.uniform1i(this.u.backdrop,0);gl.uniform1f(this.u.time,performance.now()/1000);gl.drawArrays(gl.TRIANGLES,0,vert.length/10);
 }
}
export {scene};
