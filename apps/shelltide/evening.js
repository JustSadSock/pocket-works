import * as T from './three.js'

// The painted horizon is built once per aspect ratio. Its lower half is
// reflected through a moving water surface, including the lamp on the cape.
function paintSky(ctx,w,h,cape,portrait,xSun,radius){
  const c=ctx
  const blend=(g,stops)=>{for(const [at,color] of stops)g.addColorStop(at,color);return g}
  const disc=(x,y,r,ink)=>{
    c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  const glow=(x,y,r,ink)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r)
    for(const [a,color] of ink)g.addColorStop(a,color)
    disc(x,y,r,g)
  }
  const shape=(d,col)=>{c.fillStyle=col;c.fill(new Path2D(d))}
  c.fillStyle=blend(c.createLinearGradient(0,0,0,h),[
    [0,'#344782'],[.24,'#85619a'],[.48,'#ed8189'],[.69,'#ffaf71'],[1,'#ffe18b']])
  c.fillRect(0,0,w,h)
  const y=h-radius*1.42
  glow(xSun,y,radius*5.6,[[0,'#fffabe'],[.24,'#ffc654ed'],[.64,'#ff925d71'],[1,'#ff775b00']])
  let state=448
  const rand=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
  for(let j=0;j<94;j++){
    const x=rand()*w,cy=rand()*h*.54
    disc(x,cy,rand()*1.25+.42,'rgba(255,248,205,'+(.62-rand()*.53)+')')
  }
  // Layered curls of sunset cirrus have long, warm undersides.
  function bank(x,y,a,b,top,bottom,mirror=1){
    c.save();c.translate(x,y);c.scale(a*mirror,b)
    const cloud=blend(c.createLinearGradient(0,-103,0,15),[[0,top],[.8,bottom],[1,'#ffbf8352']])
    shape('M-102 4 Q-82 -5 -50 -3 Q-29 -18 13 -15 C38 -54 83 -55 96 -42 C109 -76 147 -83 173 -68 C215 -128 294 -109 320 -81 Q358 -91 378 -56 C408 -71 465 -62 481 -20 L501 6 Q152 14 -102 4Z',cloud)
    shape('M-139 6 Q-83 2 10 5 Q201 12 452 5 L333 12 L51 12Z M-65 21 L123 17 L89 21Z M73 -21 Q106 -62 138 -50 Q101 -45 73 -21','#ffda8e9c')
    shape('M-152 -27 Q-142 -36 -119 -34 Q-96 -50 -70 -37 L-43 -37 L-92 -29Z M-32 30 L36 24 L9 29Z','#ffcb8e99')
    c.restore()
  }
  const u=radius/80
  bank(xSun+radius*1.63,y-.87*radius,u*1.53,u*1.8,'#725785','#ef7c79')
  bank(xSun-radius*1.33,y-.12*radius,u*1.3,u*1.55,'#914f81','#ff996d',-1)
  bank(xSun+radius*1.9,y-2.52*radius,u*.94,u*.91,'#75497d99','#e78b8eaf')
  bank(xSun-radius*1.7,y-1.88*radius,u*1.73,u*1.72,'#513e7f','#bc6393',-1)
  bank(xSun+radius*.48,y+.83*radius,u*.75,u*.43,'#ff8b50aa','#ffb46d')
  glow(xSun,y,radius*1.75,[[0,'#fff5a5'],[.45,'#fff0858c'],[1,'#ffbf6800']])
  disc(xSun,y,radius,blend(c.createLinearGradient(0,y-radius,0,y+radius),[[0,'#ffffdc'],[.52,'#fff9b8'],[1,'#ffdf77']]))
  for(let j=0;j<22;j++){
    const cy=y+radius*(.19+rand()*.92),x=xSun+radius*(rand()-.55)*4.5
    c.fillStyle=j%3?'#ffba5760':'#ffe2939e'
    c.beginPath();c.ellipse(x,cy,radius*(rand()*.81+.14),(.6+rand()*1.2)*u,-.016,0,Math.PI*2);c.fill()
  }
  for(const side of [-1,1]){
    c.save();c.translate(xSun,h);c.scale(side*u,u)
    shape('M-35 -2 L-11 -7 L12 -4 Q62 -26 87 -22 L117 -34 L134 -32 Q172 -79 233 -57 L265 -61 L336 -96 L1860 -125 L1900 4 H-37Z','#d16a7480')
    shape('M60 0 Q76 -14 120 -9 L152 -19 L159 -36 L195 -49 L211 -43 L240 -74 L263 -65 L321 -108 L347 -103 L395 -160 L444 -157 L485 -106 L625 -140 L1460 -153 V3Z','#954b67ab')
    for(let j=0;j<31;j++){
      const x=232+rand()*410,hh=35+(x-196)*.31+rand()*59
      c.fillStyle='#744669'
      c.beginPath();c.moveTo(x-4,0);c.quadraticCurveTo(x-10,-hh*.83,x,-hh)
      c.quadraticCurveTo(x+8,-hh*.76,x+4,0);c.fill()
    }
    shape('M95 0 Q118 -5 153 -9 L210 -14 L259 -45 L310 -43 L335 -89 L371 -93 L407 -108 L550 -130 L1900 -202 V2Z','#734667')
    c.restore()
  }
  // A tiny flock crossing the gold rim.
  c.save();c.translate(xSun,y);c.scale(u,u)
  for(const [x,y,k] of [[-131,-26,1],[-82,-56,.66],[-61,-13,.52],[63,-101,.48],[92,-97,.62]]){
    c.save();c.translate(x,y);c.scale(k,k);c.rotate(-.21)
    shape('M-22 -8Q-9 -9 0 -2Q8 -11 23 -9Q6 -5 0 4Q-8 -4 -22 -8Z','#8b4750')
    c.restore()
  }
  c.restore()
  const wide=Math.min(w*(portrait?.63:.395),radius*(portrait?5.15:6.3))
  const left=Math.max(xSun+radius*.94,w*(portrait?.76:.884)-wide*.645)
  const tall=wide*640/1100,lantern=left+wide*.645,ly=h-tall*(1-102/640)
  if(cape.naturalWidth){
    c.drawImage(cape,left,h-tall,wide,tall)
    glow(lantern,ly,tall*.17,[[0,'#fffdea'],[.094,'#ffffac'],[.27,'#ffde61ae'],[1,'#ff934300']])
  }
  const haze=blend(c.createLinearGradient(0,h-radius*.44,0,h),[[0,'#ffd68800'],[1,'#fbb27c69']])
  c.fillStyle=haze;c.fillRect(0,h-radius*.44,w,radius*.44)
  return [lantern/w,ly/h]
}

const vertex=`
varying vec2 at;
void main(){
  at=vec2(uv.x,1.-uv.y);
  gl_Position=vec4(position.xy,1.,1.);
}`
const fragment=`
varying vec2 at;
uniform sampler2D sky;
uniform float t,horizon,sun,aspect;
uniform vec2 lamp;
float noise2(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
vec3 sampleSky(vec2 q){
  return texture2D(sky,vec2(q.x,1.-q.y)).rgb;
}
void main(){
  vec2 p=at;
  float h=p.y-horizon;
  float x=(p.x-sun)*aspect;
  vec3 col;
  if(h<0.){
    vec2 q=vec2(p.x,p.y/horizon);
    col=sampleSky(q);
    vec2 ray=vec2((lamp.x-q.x)*aspect,(lamp.y-q.y)*horizon);
    float center=abs(ray.y-ray.x*(.14+.21*sin(t*.46)));
    col+=vec3(1.,.77,.46)*.31*(1.-smoothstep(0.,.0015+abs(ray.x)*.12,center))*(1.-smoothstep(.0,.47,abs(ray.x)))*step(0.,ray.x);
  }else{
    float z=1./(.08+h);
    vec2 d=vec2(x*z*2.7,z);
    float bend=sin(d.x*1.9+d.y*6.5+t*.85)*.071;
    float ripple=sin(d.x*4.4+d.y*14.+t*1.2)+.55*sin(d.y*24.+d.x*3.-t*1.54)+.28*cos(d.x*10.+d.y*37.+t*1.94);
    float chop=sin(d.y*19.4+bend*6.+t*.91+d.x*1.4)+.52*ripple;
    float line=smoothstep(.69,1.42,chop);
    float offset=ripple*(.005+h*.038)+bend*.07;
    vec3 reflection=sampleSky(vec2(p.x+offset/aspect,clamp(1.-h*1.6+ripple*.035,0.,1.)));
    vec3 sea=mix(vec3(.16,.51,.58),vec3(.018,.135,.25),smoothstep(.0,.46,h));
    sea+=vec3(.01,.1,.106)*(line+.22*ripple);
    col=mix(sea,reflection,.53*exp(-7.2*h)+line*.11);
    float distance=abs(x+offset);
    float track=1.-smoothstep(.008,.139+h*.22,distance);
    col=mix(col,vec3(1.,.57,.25),track*(.33+.5*line)*exp(-2.1*h));
    col+=vec3(1.3,.91,.49)*smoothstep(.78,1.32,ripple+chop*.34)*track;
    col+=vec3(.5,.35,.20)*smoothstep(1.5,1.76,chop)*(.25+track);
    col+=vec3(.22,.12,.04)*(1.-smoothstep(0.,.003,h));
  }
  col+=(noise2(floor(gl_FragCoord.xy))-.5)*.017;
  gl_FragColor=vec4(col,1.);
}`

export function evening(scene){
  const page=document.createElement('canvas'),ctx=page.getContext('2d',{alpha:false})
  const tex=new T.CanvasTexture(page)
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
  const cape=new Image()
  let changed=true
  cape.onload=()=>{changed=true}
  cape.src=new URL('./assets/headland.svg',import.meta.url).href
  const uniforms={sky:{value:tex},t:{value:0},aspect:{value:1},sun:{value:.6},
    horizon:{value:.42},lamp:{value:new T.Vector2(2,1)}}
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,depthWrite:false,depthTest:false})
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  sky.renderOrder=-1000;sky.frustumCulled=false
  scene.add(sky)
  let last=''
  return {
    get dirty(){return changed},
    draw(w,h,portrait,time){
      uniforms.t.value=time
      const key=w+'x'+h
      if(!changed&&key===last)return
      // WebGL2 texture storage is immutable. Reallocate only on size changes.
      if(last&&last!==key)tex.dispose()
      last=key;changed=false
      const aspect=w/h,shore=portrait?.463:.435
      page.width=Math.min(2600,Math.ceil(w*1.38))
      page.height=Math.min(1690,Math.ceil(page.width*shore/aspect))
      const xSun=portrait?.365:.63
      const radius=Math.min(page.height*(portrait?.142:.201),page.width*(portrait?.121:.061))
      const pos=paintSky(ctx,page.width,page.height,cape,portrait,page.width*xSun,radius)
      uniforms.aspect.value=aspect
      uniforms.horizon.value=shore
      uniforms.sun.value=xSun
      uniforms.lamp.value.set(...pos)
      tex.needsUpdate=true
    }
  }
}
