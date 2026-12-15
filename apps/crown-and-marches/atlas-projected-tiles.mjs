// Fixed-scale, full-knowledge research prototype. Not a campaign renderer.
// Coordinates: projected world x right / y down, framebuffer x right / y up.
export function projectedRect(view,tilt,viewport){
 const cs=Math.sqrt(1-tilt*tilt),x=view.x,y=view.y*cs,dx=viewport.width/(2*view.s),dy=viewport.height/(2*view.s);
 if(![x,y,dx,dy,cs].every(Number.isFinite)||cs<=0||dx<=0||dy<=0)throw Error('Invalid projection');
 return [x-dx,y-dy,x+dx,y+dy];
}
export function tilePlan(rect,scale,core=256){
 if(!rect.every(Number.isFinite)||!(rect[2]>rect[0]&&rect[3]>rect[1])||!(scale>0)||!Number.isInteger(core)||core<=0)throw Error('Invalid tile plan');
 const span=core/scale,out=[];
 const x0=Math.floor(rect[0]/span),x1=Math.ceil(rect[2]/span),y0=Math.floor(rect[1]/span),y1=Math.ceil(rect[3]/span);
 if((x1-x0)*(y1-y0)>4096)throw Error('Tile inventory exceeds research limit');
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)out.push({key:x+':'+y,x,y,rect:[x*span,y*span,(x+1)*span,(y+1)*span],span});
 return out;
}
export function tileFootprint(tile,scale,gutter,tilt,datum,range,world){
 const cs=Math.sqrt(1-tilt*tilt),g=gutter/scale,[x0,y0,x1,y1]=tile.rect,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const raw=[x0-g,(y0-g+(range.minZ-datum)*tilt)/cs,x1+g,(y1+g+(range.maxZ-datum)*tilt)/cs];
 return raw.map((x,i)=>clamp(x,world[i%2],world[i%2+2]));
}
export const covers=(a,b)=>a[0]<=b[0]&&a[1]<=b[1]&&a[2]>=b[2]&&a[3]>=b[3];
export function destination(tile,rect,viewScale){return [(tile.rect[0]-rect[0])*viewScale,(rect[3]-tile.rect[3])*viewScale,tile.span*viewScale,tile.span*viewScale];}
export function nominalBytes(count,core=256,gutter=2){const side=core+2*gutter;return count*side*side*4+side*side*2;}
const VS=`#version 300 es
precision highp float;uniform vec4 rect;uniform vec2 viewport;uniform vec2 uvRange;out vec2 uv;
void main(){vec2 c=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));uv=mix(vec2(uvRange.x),vec2(uvRange.y),c);gl_Position=vec4((rect.xy+c*rect.zw)/viewport*2.-1.,0.,1.);}`;
const FS=`#version 300 es
precision highp float;uniform sampler2D tile;in vec2 uv;out vec4 color;void main(){color=vec4(texture(tile,uv).rgb,1.);}`;
function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e);}return s;}
export class ProjectedTileBank{
 constructor(renderer,{core=256,gutter=2,scale,tilt,datum=0,budget=48*1024*1024,world,range,depthSafe,fixedLod=null,productionTile=false}){
  if(!Number.isInteger(core)||core<=0||!Number.isInteger(gutter)||gutter<1||!(scale>0)||tilt<0||tilt>=1||!world?.every(Number.isFinite)||!range||!Number.isFinite(range.minZ)||!Number.isFinite(range.maxZ)||typeof depthSafe!=='function')throw Error('Invalid tile bank');
  Object.assign(this,{renderer,gl:renderer.gl,core,gutter,scale,tilt,datum,budget,world,range,depthSafe,fixedLod,productionTile,tiles:new Map(),side:core+2*gutter});
  const g=this.gl;this.fbo=null;this.depth=null;this.vao=null;this.program=null;
  try{
   if(this.side>g.getParameter(g.MAX_TEXTURE_SIZE))throw Error('Tile too large');
   this.fbo=g.createFramebuffer();this.depth=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,this.depth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,this.side,this.side);g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.depth);
   let vs=null,fs=null;try{vs=shader(g,g.VERTEX_SHADER,VS);fs=shader(g,g.FRAGMENT_SHADER,FS);this.program=g.createProgram();g.attachShader(this.program,vs);g.attachShader(this.program,fs);g.linkProgram(this.program);if(!g.getProgramParameter(this.program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(this.program));}finally{if(vs)g.deleteShader(vs);if(fs)g.deleteShader(fs);}
   this.vao=g.createVertexArray();this.u=Object.fromEntries(['rect','viewport','uvRange','tile'].map(k=>[k,g.getUniformLocation(this.program,k)]));
  }catch(e){this.dispose();throw e;}finally{g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindRenderbuffer(g.RENDERBUFFER,null);}
 }
 prepare(plans,view){
  const g=this.gl,needed=new Map(plans.flat().map(t=>[t.key,t])),count=new Set([...this.tiles.keys(),...needed.keys()]).size;
  if(nominalBytes(count,this.core,this.gutter)>this.budget)throw Error('Projected tile budget exceeded');
  for(const t of needed.values()){
   if(this.tiles.has(t.key))continue;
   const footprint=tileFootprint(t,this.scale,this.gutter,this.tilt,this.datum,this.range,this.world),cs=Math.sqrt(1-this.tilt*this.tilt),pose={...view,fullRaster:false,x:(t.rect[0]+t.rect[2])/2,y:(t.rect[1]+t.rect[3])/(2*cs),s:this.scale,datum:this.datum};
   if(!covers(this.renderer.terrain.bounds,footprint)||!this.depthSafe(this.renderer.terrain.bounds,this.range,pose,this.tilt))throw Error('Source region or depth coverage incomplete: '+t.key);
   const tex=g.createTexture();try{g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,this.side,this.side);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Incomplete tile framebuffer');
    const framebufferViewport={x:0,y:0,width:this.side,height:this.side,pixelRatio:1};
    if(this.productionTile)this.renderer.drawProjectedTile(pose,{tilt:this.tilt,lod:this.fixedLod,framebuffer:this.fbo,framebufferViewport});
    else this.renderer.draw(pose,{tilt:this.tilt,motion:false,framebufferViewport,...(this.fixedLod!==null?{researchLod:this.fixedLod}:{})});
    this.tiles.set(t.key,tex);
   }catch(e){g.deleteTexture(tex);throw e;}finally{g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,null,0);g.bindFramebuffer(g.FRAMEBUFFER,null);}
  }
  return {tiles:this.tiles.size,bytes:nominalBytes(this.tiles.size,this.core,this.gutter)};
 }
 evict(tile){const tex=this.tiles.get(tile.key);if(!tex)return false;this.gl.deleteTexture(tex);this.tiles.delete(tile.key);return true;}
 draw(view,viewport,plan,{clear=true}={}){
  const g=this.gl,rect=projectedRect(view,this.tilt,viewport);
  if(plan.some(t=>!this.tiles.has(t.key)))throw Error('Unprepared tile; prototype must not claim coverage');
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(viewport.x,viewport.y,viewport.width,viewport.height);if(clear)g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.disable(g.DEPTH_TEST);g.useProgram(this.program);g.bindVertexArray(this.vao);g.activeTexture(g.TEXTURE0);g.uniform1i(this.u.tile,0);g.uniform2f(this.u.viewport,viewport.width,viewport.height);g.uniform2f(this.u.uvRange,this.gutter/this.side,(this.gutter+this.core)/this.side);
  try{for(const t of plan){g.bindTexture(g.TEXTURE_2D,this.tiles.get(t.key));g.uniform4f(this.u.rect,...destination(t,rect,view.s));g.drawArrays(g.TRIANGLE_STRIP,0,4);}}finally{g.enable(g.DEPTH_TEST);}
  return plan.length;
 }
 dispose(){const g=this.gl;for(const t of this.tiles.values())g.deleteTexture(t);this.tiles.clear();if(this.fbo)g.deleteFramebuffer(this.fbo);if(this.depth)g.deleteRenderbuffer(this.depth);if(this.vao)g.deleteVertexArray(this.vao);if(this.program)g.deleteProgram(this.program);this.fbo=this.depth=this.vao=this.program=null;}
}
