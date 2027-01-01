import * as T from './three.js'
const PI=Math.PI,ink='#1c4e84',white='#fff2cd'
const paints = new Map()
export function pigment(key,draw,size=256){
  if(paints.has(key))return paints.get(key)
  const el=document.createElement('canvas')
  el.width=el.height=size
  const c=el.getContext('2d')
  c.scale(size/256,size/256)
  draw(c)
  const t=new T.CanvasTexture(el)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  paints.set(key,t)
  return t
}
function dot(c,x,y,r,color,ratio=1,a=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,r*ratio,a,0,2*PI);c.fill()
}
function bloom(c,x,y,r,color){
  for(let i=0;i<8;i++){
    const a=PI*i/4+.2
    dot(c,x+r*.58*Math.cos(a),y+r*.58*Math.sin(a),r*.42,color,.36,a)
  }
  dot(c,x,y,r*.18,'#bd6a18')
}
function path(c,points,col,width){
  c.lineWidth=width;c.lineCap=c.lineJoin='round';c.strokeStyle=col
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.stroke()
}
export function tile(key){
  return pigment('tile'+key,c=>{
    const type=key[0],zone=+key[2]||0
    const base={A:'#c43f24',B:'#0c5da4',a:'#fffcec',b:'#ffbd28','=':'#a3e4ee','~':'#62c3b9','o':'#e59439','X':'#fd8058','#':'#af693e',':':'#ebbd88','!':'#e9be87',L:'#5c7592',O:'#2d4763',v:'#8fd4d0','>':'#8fd4d0','<':'#8fd4d0','^':'#8fd4d0'}[type]||['#ffe6b8','#ffecc9','#fce2b5','#fff0cd','#fbdfb4'][+key[1]]||'#fce7b9'
    c.fillStyle=(type==='.'&&[null,'#ffdea6','#ebcea5','#eaf7ff','#bccfe5','#f7e8bc','#ffd6b0','#ffe7bb'][zone])||base;c.fillRect(0,0,256,256)
    const g=c.createRadialGradient(120,110,80,128,128,173)
    g.addColorStop(0,'#ffffff11');g.addColorStop(1,'#67380c66')
    c.fillStyle=g;c.fillRect(0,0,256,256)
    c.translate(128,128)
    if(type==='.'){
      c.globalAlpha=.55
      for(let i=0;i<4;i++){
        c.rotate(PI/2)
        dot(c,-92,-92,6,ink)
        dot(c,-70,-95,12,ink,.32,-.12)
        dot(c,-95,-70,12,ink,.32,1.69)
      }
      if(key[1]==='3')bloom(c,0,0,47,'#43729291')
      if(zone===1||zone===7){
        for(let j=0;j<4;j++){c.rotate(PI/2);path(c,[[-52,-107],[0,-97],[52,-107]],'#b4682c',4)}
      }
      if(zone===3||zone===4){
        for(let j=0;j<4;j++){c.rotate(PI/2);path(c,[[-100,-5],[-91,27],[-100,59]],'#5788bb',5)}
      }
      if(zone===6)path(c,[[-110,31],[-76,43],[-54,32],[-23,48]],'#d69d6b',3)
    }
    if('ABab'.includes(type)){
      const col='ab'.includes(type)?ink:white
      c.strokeStyle=col;c.lineWidth=6;c.beginPath();c.arc(0,0,98,0,2*PI);c.stroke()
      if(type==='a'){
        const points=[]
        for(let i=0;i<104;i++)points.push([i*.72*Math.cos(i/9),i*.72*Math.sin(i/9)])
        path(c,points,col,12)
      }else if(type==='b'){
        c.lineWidth=12;c.strokeRect(-59,-40,118,80);path(c,[[-58,-36],[0,6],[58,-36]],col,10)
      }else{
        c.font='bold 130px Georgia';c.fillStyle=col;c.textAlign='center';c.fillText(type==='A'?'Л':'Т',0,42)
      }
    }
    if('<>^v'.includes(type)){
      c.rotate('>v<^'.indexOf(type)*PI/2)
      for(const i of [-41,29])path(c,[[i-22,-58],[i+26,0],[i-22,58]],ink,21)
    }
    if(type==='~'){
      for(let j=-1;j<2;j++){
        let pts=[]
        for(let i=-95;i<95;i+=3)pts.push([i,j*49+10*Math.sin(i/14)])
        path(c,pts,'#fff6d4',10)
      }
    }
    if(type==='!'){
      path(c,[[-111,-108],[-20,-34],[-40,-6],[22,16],[-5,44],[80,119]],'#794535',14)
      path(c,[[22,16],[44,-36],[115,-65]],'#794535',9)
    }
    if(type===':'){
      for(let i=0;i<2;i++){path(c,[[-99,-62],[-46,0],[-99,62]],ink,18);c.rotate(PI)}
    }
    if(type==='='){
      for(let i=0;i<6;i++){path(c,[[0,0],[76,0]],'#fbfffe',6);path(c,[[56,-16],[39,0],[56,16]],'#fbfffe',6);c.rotate(PI/3)}
    }
    if(type==='X'||type==='#'){
      for(let j=0;j<2;j++){for(let i=-4;i<=4;i++)path(c,[[-130,i*32-130],[130,i*32+130]],'#653521',6);c.rotate(PI/2)}
    }
    let seed=746
    const r=()=>((seed=seed*16807%2147483647)/2147483647)
    for(let i=0;i<2300;i++){
      c.globalAlpha=r()*.16
      dot(c,r()*256-128,r()*256-128,r()*2.5,r()>.56?'#844a1e':'#ffffed')
    }
  })
}
// The shader and the foam ribbons sample the same three travelling waves.
export function swell(x,z,t){
  return .024*Math.sin(.82*x+1.7*z-2.04*t)+.012*Math.sin(2.18*x-1.07*z+2.61*t)
    +.008*Math.sin(-.96*x+3.68*z+2.97*t)
}
export function sea(theme,cove=false){
  const u={time:{value:0},horizon:{value:new T.Color(theme[5])},deep:{value:new T.Color(theme[0])},shoal:{value:new T.Color(theme[1])},
    splash0:{value:new T.Vector4(0,0,2,0)},splash1:{value:new T.Vector4(0,0,2,0)},
    wind:{value:1}}
  const m=new T.ShaderMaterial({uniforms:u,vertexShader:
  `varying vec2 sea;
  varying vec2 slope;
  uniform float time,wind;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    sea=p.xz;
    vec3 phi=vec3(dot(sea,vec2(.82,1.7)),dot(sea,vec2(2.18,-1.07)),dot(sea,vec2(-.96,3.68)))
      +time*vec3(-2.04,2.61,2.97);
    vec3 a=vec3(.024,.012,.008)*wind;
    vec3 g=cos(phi)*a;
    slope=vec2(dot(g,vec3(.82,2.18,-.96)),dot(g,vec3(1.7,-1.07,3.68)));
    p.y+=dot(sin(phi),a);
    gl_Position=projectionMatrix*viewMatrix*p;
  }`,
  fragmentShader:
  `varying vec2 sea;
  varying vec2 slope;
  uniform float time;
  uniform vec4 splash0,splash1;
  uniform vec3 deep,shoal,horizon;
  vec2 rand(vec2 v){return fract(sin(vec2(dot(v,vec2(81.1,32.4)),dot(v,vec2(25.7,94.6))))*321.9);}
  // Bend both the submerged caustics and the sunlight around an impact.
  vec3 pulse(vec4 hit){
    if(hit.w<=0.)return vec3(0.);
    vec2 from=sea-hit.xy;
    float dist=length(from);
    float crest=dist-.29-hit.z*2.3;
    float envelope=hit.w*(1.-smoothstep(.25,1.38,hit.z))*(1.-smoothstep(.08,1.17,abs(crest)));
    return vec3(from/max(.12,dist)*sin(crest*13.),cos(crest*13.))*envelope;
  }
  void main(){
    float t=time*.37;
    vec2 p=sea*vec2(1.43,2.);
    vec3 wake=pulse(splash0)+pulse(splash1);
    p+=.18*sin(p.yx*2.+t)+.07*sin(p*4.-t*1.6)+.15*wake.xy+slope*.6;
    vec2 f=fract(p);
    float a=4.,b=4.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 q=vec2(float(i),float(j));
      vec2 r=q+.5+.36*sin(t+6.28*rand(floor(p)+q))-f;
      float d=dot(r,r);
      b=min(b,max(a,d));a=min(a,d);
    }
    float light=.45+.19*sin(sea.x*1.21+t)+.22*sin(sea.y*1.03+sin(sea.x*.64-t))+.14*cos(sea.x*2.+sea.y*.47+t);
    float caustic=1.-smoothstep(.0,.071,b-a);
    float glare=smoothstep(.82,.97,sin(p.x+1.4*p.y)*sin(2.5*p.y-t));
    vec3 c=mix(deep,shoal,light*.91+.11*a)+caustic*vec3(.28,.30,.19)*(.16+light*.47);
    c+=vec3(1.,.95,.82)*glare*caustic*1.5;
    vec2 ray=sea-cameraPosition.xz;
    float sky=clamp(.056+slope.y*1.5+slope.x*.54,0.,.14)*smoothstep(2.,23.,length(ray));
    c=mix(c,horizon,sky);
    c*=1.+slope.y*1.8+min(0.,wake.z)*.36;
    c+=vec3(.24,.68,.62)*max(0.,wake.z)*.58;
    float mist=smoothstep(6.,17.,-sea.y);
    gl_FragColor=vec4(mix(c,horizon,mist),1.);
    #include <colorspace_fragment>
  }`})
  if(cove){
    // In the harbour the eye looks straight down through green water.
    // A second, slower caustic layer sits below the reflected shop fronts.
    m.fragmentShader=m.fragmentShader.replace('float mist=',`
      vec2 bay=sea+.58*slope+.09*wake.xy;
      float lip=abs(bay.x)+.19*sin(6.4*bay.y-t)+.13*sin(bay.y*16.+time);
      float pier=smoothstep(3.3,5.55,lip);
      float roof=.5+.5*sin(bay.y*2.15+bay.x*.39+.35*cos(t+bay.x*11.));
      vec3 shade=mix(vec3(.08,.34,.46),vec3(.76,.49,.25),smoothstep(.37,.57,roof));
      c=mix(c,c*shade,pier*.83);
      float facet=sin(bay.x*7.4+bay.y*13.+t*2.)+cos(bay.y*17.-bay.x*2.8-t*4.);
      c+=vec3(.06,.32,.26)*smoothstep(1.35,1.91,facet)*(.32+pier);
      c+=vec3(1.,.88,.54)*smoothstep(1.88,2.,facet)*smoothstep(.42,.91,roof)*.69;
      float stripe=abs(fract(bay.y*.32+.19*cos(bay.x*2.+t)+facet*.048)-.5);
      c+=vec3(.04,.22,.24)*(1.-smoothstep(.0,.045,stripe))*.36;
      c*=.75+.25*(1.-smoothstep(2.1,5.,abs(sea.y)));
      float mist=`)
  }
  // Fine tessellation under the camera falls away towards the mist.
  const seaFloor=new T.PlaneGeometry(180,180,72,72)
  const grid=seaFloor.attributes.position
  const stretch=x=>x*(.13+.87*(x/90)**2)
  for(let i=0;i<grid.count;i++)grid.setXY(i,stretch(grid.getX(i)),stretch(grid.getY(i)))
  const w=new T.Mesh(seaFloor,m)
  w.rotation.x=-PI/2;w.position.y=-.29
  return w
}
