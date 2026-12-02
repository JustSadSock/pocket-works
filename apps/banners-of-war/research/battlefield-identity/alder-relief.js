// Alder Reach only. Indexed physical height mesh; continuous materials and
// retained native orthographic projection. Existing miniature production is
// unchanged. No game state, input, simulation or new terrain generator.
const S=Math.sin(Math.PI/3),T=.5,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
import {referenceFragment} from './alder-relief-reference.js';
const SUN=[-.846,.391,.362],REFERENCE_SUN=[-.61,.47,.638];
export function gridMask(t,name,x,y){
 const xx=clamp(x/t.cell,0,t.cols-1),yy=clamp(y/t.cell,0,t.rows-1),i=Math.min(t.cols-2,Math.floor(xx)),j=Math.min(t.rows-2,Math.floor(yy)),a=xx-i,b=yy-j,q=t[name],k=j*t.cols+i;
 return mix(mix(q[k],q[k+1],a),mix(q[k+t.cols],q[k+t.cols+1],a),b)
}
export function reliefMesh(F,t,roadDist,reference=false){
 const sun=reference?REFERENCE_SUN:SUN;
 if(t.geography!=='alder-reach-v1'||!t.lab)throw Error('Relief is limited to Alder Reach');
 const spacing=5,nx=F.W/spacing+1,ny=F.H/spacing+1,stride=12,vertices=new Float32Array(nx*ny*stride),indices=new Uint32Array((nx-1)*(ny-1)*6);
 const h=(x,y)=>gridMask(t,'height',x,y),len=Math.hypot(sun[0],sun[1]);let offset=0,min=Infinity,max=-Infinity;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const x=i*spacing,y=j*spacing,z=h(x,y),gx=(h(x+2,y)-h(x-2,y))/4,gy=(h(x,y+2)-h(x,y-2))/4,n=Math.hypot(gx,gy,1);let shade=0;
  for(const dist of [12,28,55,95,150]){const sx=clamp(x+sun[0]*dist/len,0,F.W),sy=clamp(y+sun[1]*dist/len,0,F.H),rise=h(sx,sy)-z-dist*sun[2]/len;shade=Math.max(shade,smooth(.1,4,rise))}
  const wet=gridMask(t,'moisture',x,y),canopy=gridMask(t,'canopy',x,y),water=gridMask(t,'waterMask',x,y),crossing=gridMask(t,'crossingMask',x,y),road=clamp(roadDist(x,y),0,40),cast=gridMask(t,'canopy',x+sun[0]*13,y+sun[1]*13);
  vertices.set([x,y,z,-gx/n,-gy/n,1/n,wet,canopy,water,crossing,road,Math.max(shade*(reference?.7:.83),smooth(.48,.92,cast)*(reference?.35:.58))],offset);offset+=stride;min=Math.min(min,z);max=Math.max(max,z);
 }
 let k=0;for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;indices.set([a,b,d,a,d,c],k);k+=6}
 return {vertices,indices,stride,nx,ny,spacing,min,max}
}
export function reliefProject(camera,p,w,h){
 const {axis,k,u,v}=camera,U=axis==='wide'?p[0]:-p[1],V=axis==='wide'?p[1]:axis==='tall'?p[0]:p[0]*S-p[2]*T;
 return {x:w/2+(U-u)*k,y:h/2+(V-v)*k}
}
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 masks;
layout(location=3) in vec2 roadShade;
uniform vec4 camera;
uniform vec2 viewport;
out vec3 world;
out vec3 N;
out vec4 geography;
out vec2 surface;
void main(){
 world=position; N=normal; geography=masks; surface=roadShade;
 vec2 projected=camera.w<.5?position.xy:camera.w<1.5?vec2(-position.y,position.x):vec2(-position.y,position.x*.8660254037844386-position.z*.5);
 vec2 q=(projected-camera.xy)*camera.z*2.0/viewport;
 float depth=camera.w<1.5?-position.z/512.0:-(position.x*.5+position.z*.8660254037844386)/2048.0;
 gl_Position=vec4(q.x,-q.y,depth,1.0);
}`;
const FS=`#version 300 es
precision highp float;
in vec3 world;
in vec3 N;
in vec4 geography;
in vec2 surface;
uniform sampler2D grassTex;
uniform sampler2D dryTex;
uniform sampler2D earthTex;
uniform sampler2D stoneTex;
uniform vec3 viewDirection;
uniform float ppm;
out vec4 outputColor;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);}
float broad(vec2 p){return noise(p*.017)*.63+noise(p*.043+13.1)*.37;}
// Two incommensurate rotated samples of existing natural textures.
vec3 material(sampler2D tex,vec2 p,float size,float w){
 vec2 a=p/size,b=mat2(.819,-.574,.574,.819)*p/(size*1.731)+vec2(.371,.683);
 return mix(texture(tex,a).rgb,texture(tex,b).rgb,w);
}
void main(){
 vec2 p=world.xy;
 float wet=geography.x,can=geography.y,river=geography.z,crossing=geography.w;
 float regional=broad(p),small=noise(p*.22+7.0),blend=smoothstep(.12,.88,regional);
 vec3 grass=material(grassTex,p,7.5,blend),dry=material(dryTex,p+23.0,11.7,1.0-blend);
 vec3 earth=material(earthTex,p+51.0,8.1,blend),stone=material(stoneTex,p-17.0,6.3,1.0-blend);
 vec3 normal=normalize(N);
 float slope=length(normal.xy);
 // A moist flood meadow gives way to dry ridge shoulders and exposed
 // material on steep faces. The forest floor follows canopy density.
 float woods=smoothstep(.34,.88,can+(.5-regional)*.10);
 float flood=smoothstep(.30,.68,wet-(world.z-12.0)*.004);
 float shoulder=smoothstep(15.0,39.0,world.z)*smoothstep(.09,.32,slope)*(1.0-flood);
 float grassLum=dot(grass,vec3(.2126,.7152,.0722));
 vec3 bent=grassLum*mix(vec3(.83,1.08,.58),vec3(.72,1.10,.69),flood);
 vec3 meadow=mix(dry*vec3(1.04,1.03,.88),mix(grass,bent,.60),.52+flood*.39);
 vec3 shoulderSoil=mix(dry,stone,smoothstep(.15,.53,slope)*.54);
 vec3 duff=mix(earth*vec3(.57,.62,.39),bent*vec3(.43,.64,.43),wet*.7+.12);
 vec3 land=mix(mix(meadow,shoulderSoil,shoulder*.82),duff,woods*.94);
 float micro=smoothstep(1.0,3.5,ppm);
 vec2 bump=vec2(noise(p*1.31+vec2(.18,0))-noise(p*1.31-vec2(.18,0)),noise(p*1.31+vec2(0,.18))-noise(p*1.31-vec2(0,.18)));
 normal=normalize(normal+vec3(bump*.12*micro,0));
 float roadWidth=mix(3.2,5.0,crossing)+small;
 float road=1.0-smoothstep(roadWidth-2.5,roadWidth+3.8,surface.x);
 float trackDistance=(surface.x-1.65)/.74;
 float track=exp(-trackDistance*trackDistance)*road;
 vec3 lane=mix(earth,stone,.25+crossing*.47)*vec3(1.13,1.04,.87);
 land=mix(land,lane,road*.87);land*=1.0-track*.10;
 float aa=max(.015,fwidth(river)*.65);
 float water=smoothstep(.48-aa,.48+aa,river);
 float bank=smoothstep(.27,.47,river)*(1.0-water);
 vec3 wetSilt=mix(earth,stone,smoothstep(.27,.77,crossing))*vec3(.74,.77,.59);
 land=mix(land,wetSilt,bank*.85);
 vec3 sun=normalize(vec3(-.846,.391,.362));
 float direct=max(0.0,dot(normal,sun)),occlusion=surface.y;
 vec3 light=vec3(.24,.32,.41)+vec3(1.51,1.34,1.03)*direct*(1.0-occlusion);
 vec3 shaded=land*light*(1.0-woods*.12);
 // Crossing affects optical depth only. Never erase the river at the ford.
 float depth=smoothstep(.48,.95,river)*(1.0-crossing*.93);
 // The visible bed and shore shallows continue across the existing ford.
 float ripple=noise(vec2(p.x*.80,p.y*.18))+noise(vec2(p.x*.22,p.y*.091)+19.3);
 vec2 wave=vec2(noise(p*vec2(.52,.17)+vec2(.18,0))-noise(p*vec2(.52,.17)-vec2(.18,0)),noise(p*vec2(.52,.17)+vec2(0,.18))-noise(p*vec2(.52,.17)-vec2(0,.18)));
 vec3 waterN=normalize(vec3(wave*.09,1.0));
 float fresnel=.064+.39*pow(1.0-max(0.0,dot(waterN,viewDirection)),4.0);
 float highlight=pow(max(0.0,dot(waterN,normalize(sun+viewDirection))),30.0);
 vec3 gravel=mix(stone,earth,.25)*vec3(.93,.97,.79);
 vec3 waterBody=mix(gravel*.78,vec3(.018,.068,.078),depth*.96+.03);
 vec3 reflection=vec3(.27,.39,.43)*(.80+.22*ripple);
 vec3 waterLit=mix(waterBody,reflection,fresnel)+vec3(.32,.31,.26)*highlight;
 waterLit*=1.0-occlusion*.47;
 vec3 result=mix(shaded,waterLit,water);
 outputColor=vec4(pow(clamp(result,0.0,1.0),vec3(1.0/2.2)),1.0);
}`;
function compile(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Alder Relief shader: '+log)}return s}
function program(gl,fragment){let v,f,p;try{v=compile(gl,gl.VERTEX_SHADER,VS);f=compile(gl,gl.FRAGMENT_SHADER,fragment);p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Alder Relief link: '+gl.getProgramInfoLog(p));return p}catch(e){if(p)gl.deleteProgram(p);throw e}finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f)}}
export class AlderRelief {
 constructor(F,t,textures,roadDist,reference=false,onLoss=()=>{}){
  const start=performance.now();this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=1;
  const gl=this.gl=this.canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
  if(!gl)throw Error('Alder Relief requires WebGL2; return to Control');
  this.textures=[];this.reference=reference;this.disposed=false;this.drawCount=0;
  this.onLoss=e=>{e.preventDefault();if(!this.disposed){this.lost=true;onLoss()}};
  this.canvas.addEventListener('webglcontextlost',this.onLoss);
  try{this.program=program(gl,reference?referenceFragment:FS);gl.useProgram(this.program);
  const m=reliefMesh(F,t,roadDist,reference);this.mesh={vertices:m.vertices.length/m.stride,triangles:m.indices.length/3,spacing:m.spacing,height:[m.min,m.max],bytes:m.vertices.byteLength+m.indices.byteLength};
  this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
  this.vertex=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.vertex);gl.bufferData(gl.ARRAY_BUFFER,m.vertices,gl.STATIC_DRAW);
  for(const [loc,size,offset] of [[0,3,0],[1,3,3],[2,4,6],[3,2,10]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,m.stride*4,offset*4)}
  this.index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW);
  this.count=m.indices.length;this.textures=[];
  for(const [unit,kind,uniform] of [[0,'grass','grassTex'],[1,'sparse','dryTex'],[2,'road','earthTex'],[3,'stone','stoneTex']]){
   const mip=textures[kind]?.at(-1);if(!mip)throw Error('Missing existing material '+kind);const tex=gl.createTexture();this.textures.push(tex);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,mip.n,mip.n,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(mip.a.buffer,mip.a.byteOffset,mip.a.byteLength));gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.uniform1i(gl.getUniformLocation(this.program,uniform),unit)
  }
  this.uniforms=Object.fromEntries(['camera','viewport','viewDirection','ppm'].map(k=>[k,gl.getUniformLocation(this.program,k)]));
  if(gl.getError()!==gl.NO_ERROR)throw Error('Alder Relief GPU upload failed');
  this.timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');this.queries=[];this.gpuSamples=[];this.gpuStatus=this.timer?'available':'unsupported';this.preparationMs=performance.now()-start;this.key=null;this.frameMs=0;
  }catch(e){this.dispose();throw e}
 }
 pollGPU(){
  const gl=this.gl,e=this.timer;if(!e||!this.queries.length||this.disposed||this.lost||gl.isContextLost())return;
  if(gl.getParameter(e.GPU_DISJOINT_EXT)){for(const q of this.queries)gl.deleteQuery(q.query);this.queries=[];this.gpuSamples=[];this.gpuStatus='disjoint';return}
  this.gpuStatus='available';while(this.queries.length&&gl.getQueryParameter(this.queries[0].query,gl.QUERY_RESULT_AVAILABLE)){const q=this.queries.shift(),ns=gl.getQueryParameter(q.query,gl.QUERY_RESULT);gl.deleteQuery(q.query);this.gpuSamples.push({draw:q.draw,kind:q.kind,ms:ns/1e6});if(this.gpuSamples.length>64)this.gpuSamples.shift()}
 }
 gpuReceipt(){this.pollGPU();return {status:this.gpuStatus,pending:this.queries?.length||0,samples:this.gpuSamples?.slice()||[]}}
 draw(camera,w,h,d,kind='viewport'){
  if(this.disposed||this.lost||this.gl.isContextLost())throw Error('Alder Relief WebGL context lost');
  this.pollGPU();const key=[camera.axis,camera.u,camera.v,camera.k,w,h,d].join('|');if(key===this.key){this.frameMs=this.resizeMs=this.validationMs=0;return false;}
  const resizeStart=performance.now(),gl=this.gl,W=Math.max(1,Math.round(w*d)),H=Math.max(1,Math.round(h*d));if(this.canvas.width!==W||this.canvas.height!==H){this.canvas.width=W;this.canvas.height=H}
  this.resizeMs=performance.now()-resizeStart;const start=performance.now();gl.viewport(0,0,W,H);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.clearColor(44/255,50/255,45/255,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.bindVertexArray(this.vao);
  const axis=camera.axis==='wide'?0:camera.axis==='tall'?1:2,un=this.uniforms;gl.uniform4f(un.camera,camera.u,camera.v,camera.k,axis);gl.uniform2f(un.viewport,w,h);gl.uniform3f(un.viewDirection,axis===2?.5:0,0,axis===2?S:1);gl.uniform1f(un.ppm,camera.k*d);
  // Asynchronous extension timing, never finish/readPixels or a busy wait.
  let query=null;if(this.timer&&this.queries.length<8){query=gl.createQuery();if(query)gl.beginQuery(this.timer.TIME_ELAPSED_EXT,query)}
  try{gl.drawElements(gl.TRIANGLES,this.count,gl.UNSIGNED_INT,0)}finally{if(query){gl.endQuery(this.timer.TIME_ELAPSED_EXT);this.queries.push({query,draw:this.drawCount+1,kind})}}
  this.frameMs=performance.now()-start;const validation=performance.now();if(gl.getError()!==gl.NO_ERROR)throw Error('Alder Relief GPU draw failed');this.validationMs=performance.now()-validation;this.key=key;this.drawCount++;return true
 }
 dispose(){if(this.disposed)return;this.disposed=true;const gl=this.gl;this.canvas.removeEventListener('webglcontextlost',this.onLoss);for(const q of this.queries||[])gl.deleteQuery(q.query);this.queries=[];for(const t of this.textures)gl.deleteTexture(t);if(this.vertex)gl.deleteBuffer(this.vertex);if(this.index)gl.deleteBuffer(this.index);if(this.vao)gl.deleteVertexArray(this.vao);if(this.program)gl.deleteProgram(this.program);this.textures=[];this.vertex=this.index=this.vao=this.program=null;this.key=null;if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();this.canvas.width=this.canvas.height=1}
}
