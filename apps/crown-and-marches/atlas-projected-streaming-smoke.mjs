// Browser correctness smoke for real WebGL resources, with a synthetic linear source.
// This is deliberately not a benchmark or artistic fidelity test of Genesis.
import {StreamingProjectedSurface} from './atlas-projected-streaming-surface.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const raf=()=>new Promise(ok=>requestAnimationFrame(ok));
function makeSource(gl){
 const shader=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);check(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s;};
 const vs=shader(gl.VERTEX_SHADER,`#version 300 es
 void main(){vec2 p=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));gl_Position=vec4(p*2.-1.,0.,1.);}`),fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;uniform vec4 rect;uniform vec3 view;out vec4 color;
 void main(){vec2 q=(gl_FragCoord.xy-rect.xy-rect.zw*.5)/view.z;vec2 p=view.xy+vec2(q.x,-q.y);color=vec4(.4+p.x*.002,.5+p.y*.002,.3+(p.x+p.y)*.001,1.);}`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);check(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const vao=gl.createVertexArray(),u=gl.getUniformLocation(program,'rect'),v=gl.getUniformLocation(program,'view');
 return {gl,terrain:{bounds:[-100,-100,100,100]},draw(p,{tilt,framebufferViewport:r}){gl.viewport(r.x,r.y,r.width,r.height);gl.clearColor(1,0,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform4f(u,r.x,r.y,r.width,r.height);gl.uniform3f(v,p.x,p.y*Math.sqrt(1-tilt*tilt),p.s);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.enable(gl.DEPTH_TEST);},dispose(){gl.deleteProgram(program);gl.deleteVertexArray(vao);}};
}
export async function smokeProjectedStreaming(canvas){
 canvas.width=384;canvas.height=256;const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});check(gl,'WebGL2 unavailable');
 const ext=gl.getExtension('WEBGL_debug_renderer_info'),device=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),source=makeSource(gl),tilt=.28,range={minZ:0,maxZ:0},world=source.terrain.bounds,identity='synthetic-full-v1',viewport={x:0,y:0,width:384,height:256,pixelRatio:1},base={x:0,y:0,s:4,datum:0},budget=132*132*(50*4+2*2);
 const surface=new StreamingProjectedSurface(source,{domain:[-64,-48,64,48],baseScale:4,core:128,levels:2,budget,identity,world,range,tilt});
 const read=()=>{const a=new Uint8Array(384*256*4);gl.readPixels(0,0,384,256,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
 const compare=(p)=>{surface.draw(p,viewport,identity);const a=read();source.draw(p,{tilt,framebufferViewport:viewport});const b=read();let max=0,holes=0,different=0;for(let i=0;i<a.length;i+=4){if(a[i]===255&&a[i+1]===0&&a[i+2]===255)holes++;let d=0;for(let j=0;j<4;j++)d=Math.max(d,Math.abs(a[i+j]-b[i+j]));max=Math.max(max,d);if(d)different++;}check(!holes,'Uncovered pixels: '+holes);check(max<=2,'Synthetic color mismatch: '+max);return {pose:p,holes,max,different,pixels:a.length/4};};
 try{
  surface.prime(base);const comparisons=[compare(base),compare({...base,x:.31,y:-.27,s:4.3}),compare({...base,x:-2.2,y:1.1,s:7.6})];
  const zoom={...base,x:1.3,y:.8,s:8};let before=surface.draw(zoom,viewport,identity);check(before.refined===0,'Unexpected fine textures before refinement');
  const initial=surface.schedule(before.plan,zoom,identity);check(initial,'Missing first tile submission');const waiting=surface.draw(zoom,viewport,identity);check(waiting.refined===0,'Unconfirmed texture visible');
  let completed=false;
  for(let i=0;i<240;i++){
   await raf();surface.poll(identity);const f=surface.draw(zoom,viewport,identity);if(f.refined===f.total){completed=true;break;}surface.schedule(f.plan,zoom,identity);
  }
  check(completed,'Fine coverage never completed');comparisons.push(compare(zoom));const report=surface.report();check(report.baseReady&&!report.pending&&report.builds>0&&!report.failures.length,'Invalid refinement state');check(report.actualTextures===report.resident&&report.bytes<=budget,'GPU texture inventory exceeded budget');check(gl.getError()===gl.NO_ERROR,'GL error');
  let rejectsIdentity=false;try{surface.draw(zoom,viewport,'other-knowledge');}catch{rejectsIdentity=true;}check(rejectsIdentity,'Identity mismatch admitted');
  return {scope:'synthetic linear source, actual WebGL2 resource/coverage/fence smoke; no Genesis performance claim',device,comparisons,report,rejectsIdentity};
 }finally{surface.dispose();source.dispose();}
}
