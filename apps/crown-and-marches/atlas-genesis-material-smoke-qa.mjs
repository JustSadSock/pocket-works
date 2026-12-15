// Actual Genesis fragment shader, synthetic texture fixture; no FPS claims.
import {chromium,webkit} from '@playwright/test';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const current=readFileSync(new URL('./world-rendering-baked.mjs',import.meta.url),'utf8').match(/const FS=`([\s\S]*?)`;/)?.[1],anchor='if(landscape>0.&&micro>.5){float nearDetail=';
assert.ok(current&&current.split(anchor).length===2);
const original=current.replace(anchor,'if(landscape>0.){float nearDetail=');
const engine=process.env.GENESIS_ENGINE||'chromium',software=process.env.GENESIS_SWIFTSHADER==='1';
assert.ok(['chromium','webkit'].includes(engine)&&(!software||engine==='chromium'));
const args=engine==='chromium'?['--no-sandbox',...(software?['--disable-gpu-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]:[];
const browser=await ({chromium,webkit})[engine].launch({headless:process.env.GENESIS_HEADFUL!=='1',args,...(process.env.GENESIS_CHROMIUM_EXECUTABLE&&engine==='chromium'?{executablePath:process.env.GENESIS_CHROMIUM_EXECUTABLE}:{})});
try{
 const page=await browser.newPage();
 const result=await page.evaluate(async ({current,original})=>{
 const c=document.createElement('canvas');c.width=128;c.height=128;const g=c.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});if(!g)throw Error('WebGL2 unavailable');
 const vs=`#version 300 es
 out vec2 uv;void main(){uv=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));gl_Position=vec4(uv*2.-1.,0.,1.);}`;
 const shader=(type,src)=>{const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s;};
 const program=fs=>{const p=g.createProgram(),a=shader(g.VERTEX_SHADER,vs),b=shader(g.FRAGMENT_SHADER,fs);g.attachShader(p,a);g.attachShader(p,b);g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));g.deleteShader(a);g.deleteShader(b);return p;};
 const old=program(original),next=program(current),vao=g.createVertexArray();g.bindVertexArray(vao);
 for(let i=0;i<2;i++){const t=g.createTexture(),pixels=new Uint8Array(16*16*4);for(let j=0;j<256;j++){const x=j%16,y=j>>4;pixels.set(i?[Math.round(x*17),Math.round(y*17),100,255]:[95+x*5,110+y*4,75+((x+y)%7)*6,255],j*4);}g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,16,16,0,g.RGBA,g.UNSIGNED_BYTE,pixels);}
 function draw(p,scale,micro,landscape){g.useProgram(p);const u=n=>g.getUniformLocation(p,n);g.uniform1i(u('material'),0);g.uniform1i(u('detailMask'),1);g.uniform2f(u('texel'),1/16,1/16);g.uniform2f(u('origin'),3,7);g.uniform2f(u('extent'),10,10);g.uniform1f(u('scale'),scale);g.uniform1f(u('micro'),micro);g.uniform1f(u('landscape'),landscape);g.viewport(0,0,128,128);g.drawArrays(g.TRIANGLE_STRIP,0,4);const a=new Uint8Array(128*128*4);g.readPixels(0,0,128,128,g.RGBA,g.UNSIGNED_BYTE,a);return a;}
 function diff(a,b){let pixels=0,max=0;for(let i=0;i<a.length;i+=4){let d=0;for(let j=0;j<4;j++)d=Math.max(d,Math.abs(a[i+j]-b[i+j]));if(d)pixels++;max=Math.max(max,d);}return {pixels,max};}
 const rows=[];for(const landscape of [0,1,2,3])for(const scale of [8,16,64,125]){const o=draw(old,scale,1,landscape),n=draw(next,scale,1,landscape),balanced=draw(next,scale,.5,landscape),economy=draw(next,scale,0,landscape),r={landscape,scale,full:diff(o,n),balanced:diff(n,balanced),economy:diff(n,economy)};if(r.full.pixels)throw Error('Full shader mismatch: '+JSON.stringify(r));if(scale===125&&landscape>0&&!r.balanced.pixels)throw Error('Balanced setting has no effect');if(scale>=64&&!r.economy.pixels)throw Error('Economy setting has no effect');rows.push(r);}
 if(g.getError()!==g.NO_ERROR)throw Error('GL error');const ext=g.getExtension('WEBGL_debug_renderer_info');return {scope:'actual Genesis fragment shader, synthetic textures; not terrain fidelity or performance',device:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),rows};
 },{current,original});
 result.shaderSha256=createHash('sha256').update(current).digest('hex');
 const dir=join(process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/atlas-integration','genesis-stage-b');mkdirSync(dir,{recursive:true});writeFileSync(join(dir,`${engine}-${software?'swiftshader':'default'}-material-smoke.json`),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}finally{await browser.close();}
