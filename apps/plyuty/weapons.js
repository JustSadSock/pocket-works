import * as T from './three.js'
import {tau,clamp,smooth,mix,V,dark,rubber,silver,brass,trim,cuff,surface,Skin} from './rig.js'
const { sin, cos, abs, PI, max, min } = Math

// Worn varnish, flecks of oxide and fine scratches need different highlights.
// The channels are generated once and shared by the weapons.
const finishes=new Map()
function finish(skin,kind) {
  const mesh=skin.finish('steel')
  if(!finishes.has(kind)){
    const mat=surface('steel').clone(),wood=kind==='ash',blued=kind==='blued'
    const N=256,texels=new Uint8Array(N*N*4)
    let state=496
    const noise=()=>((state=Math.imul(1664525,state)+1013904223>>>0)>>>8)/16777216
    const value=new Float32Array(N*N)
    for(let i=0;i<value.length;i++)value[i]=noise()
    function noiseAt(x,y){
      const X=Math.floor(x),Y=Math.floor(y)
      const a=smooth(x-X),b=smooth(y-Y)
      const pick=(i,j)=>value[((Y+j)&255)*N+((X+i)&255)]
      return mix(mix(pick(0,0),pick(1,0),a),mix(pick(0,1),pick(1,1),a),b)
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      let t
      if(wood) {
        const u=x+4*sin(y*.049+sin(x*.072))+1.9*sin(y*.022+x*.062)
        const lines=Math.pow(abs(sin(u*.23+sin(u*.11))),12)
        t=.63+.22*noiseAt(u*.16,y*.023)+.17*noiseAt(u,.044*y)-.27*lines+.07*noise()
      } else {
        const pit=noiseAt(x*.17,y*.17)*.52+noiseAt(x*.06,y*.06)*.48
        const scratch=noiseAt(.073*x,.93*y)
        t=.49+.5*pit+.16*noise()+.11*scratch-(pit<.23?.34:0)
      }
      const v=255*clamp(t)
      texels.set([v,v,v,255],(y*N+x)*4)
    }
    const map=new T.DataTexture(texels,N,N)
    map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=4
    map.repeat.set(wood?1.05:1.85,wood?.63:1.85);map.needsUpdate=true
    Object.assign(mat,{map,bumpMap:map,bumpScale:wood?.00067:blued?.00023:.00051,
      metalness:wood?.015:blued?.32:.41,roughness:wood?.72:blued?.38:.56})
    finishes.set(kind,mat)
  }
  mesh.material=finishes.get(kind)
  return mesh
}

// Bent bands are laid against the taper of the stave and overlap on one side.
// Closing the ends of the bolts keeps their faces solid when seen edge-on.
function cudgel(){
  const grip=new Skin(), collars=new Skin(), club=new T.Group()
  grip.loft(0xb17b50,[[-.15,0,0],[-.144,.026,.025],[-.126,.024,.024],[-.1,.019,.019],
    [.136,.022,.02],[.19,.025,.022],[.26,.036,.032],[.315,.041,.036],
    [.42,.049,.045],[.482,.05,.047],[.502,.049,.046],[.512,.042,.04],[.514,0,0]],40,(p,a,j)=>{
      p.f*=.78+.14*sin(14*a+j*.23)+.075*cos(a*5-j*.46)
      p.y+=.001*sin(a*7+j)
      if(j>9)p.f*=.59
    })
  for(let i=0;i<12;i++){
    const y=.041+.012*i
    grip.loft(i===1||i===10?0xa77232:i%3?0x383633:0x514431,[[y,.0255,.023],[y+.01,.026,.024],[y+.014,.0255,.023]],18,
      (p,a)=>{p.y+=.004*sin(a+i*.34)})
  }
  const patina=0x655950,edge=0xa49175
  for(let k=0;k<3;k++){
    const y=.261+k*.108,r=[.039,.048,.053][k],d=r-.004
    const band=(p,a,j)=>{p.y+=.003*sin(2*a+k)+.002*cos(4*a-k);p.f*=.86+.21*sin(8*a+k);if(j===2||j===4)p.col=edge}
    collars.loft(patina,[[y-.02,r-.005,d-.005,0,0,.36],[y-.017,r,d],
      [y-.015,r+.001,d+.001],[y-.013,r,d],[y+.013,r,d],[y+.015,r+.001,d+.001],
      [y+.018,r-.004,d-.004,0,0,.65]],32,band)
    for(let j=0;j<7;j++){
      const a=j*tau/7+.38+k*.32,u=cos(a),v=sin(a)
      const pt=(q,h=0)=>[u*(r+q),y+h,v*(d+q)]
      const length=j%3===k%3?.015:.008
      collars.cord(dark,pt(-.004),pt(.002),.011,.01,12)
      collars.cord(edge,pt(.002),pt(.004),.01,.009,12)
      collars.cord(patina,pt(.004),pt(length),.0078,.0078,6)
      collars.cord(silver,pt(length),pt(length+.001),.0078,.0062,6)
      collars.cord(0x806e59,pt(length+.001),pt(length+.0011),.0062,0,6)
    }
    // Residual paint and growth splits along the grain.
    for(let i=0;i<24;i++){
      const a=i*2.4+k,sz=.018+.032*abs(sin(a*7))
      function sample(t,angle){
        const w=min(.05,r-.003+t*(k===0?.092:.067))
        return [sin(angle)*(w+.00065),y+t,cos(angle)*(w-.0034)]
      }
      if(k!==2)grip.patch(i%4?0x553620:0xc89261,[sample(.018,a),sample(.018,a+.044),sample(.018+sz,a-.042)])
    }
  }
  collars.loft(0x504a42,[[.495,.049,.046],[.496,.051,.048],[.505,.05,.047],[.515,.043,.04],[.515,.039,.036],[.511,.037,.033]],30)
  for(let i=0;i<6;i++){
    const y=.189+i*.006
    grip.loft(i===2?0x463d30:0xb4a477,[[y,.026+.00055*i,.023+.0006*i],[y+.003,.027+.00055*i,.024+.0006*i],[y+.006,.026+.00055*i,.023+.0006*i]],20,(p,a)=>{p.y+=.002*cos(a)})
  }
  club.add(finish(grip,'ash'),finish(collars,'iron'))
  club.binding=binding(true)
  club.add(club.binding)
  return club
}

function hatchet() {
  const axe=new T.Group(), haft=new Skin(), head=new Skin();
  const ash=0xb07949, scuff=0x725139;
  const handle=[
    [-.135,0,0,0,.024,.52],[-.133,.023,.029,0,.023,.67],
    [-.13,.025,.031,0,.023],[-.122,.025,.031,0,.022],
    [-.113,.022,.027,0,.019],[-.092,.019,.023,0,.013],
    [-.054,.018,.024,0,.006],[.012,.018,.025,0,.001],
    [.083,.018,.024,0,-.002],[.145,.017,.024,0,.002],
    [.192,.017,.025,0,.01],[.227,.019,.026,0,.013],
    [.257,.02,.026,0,.013],[.284,.02,.026,0,.013,.48],
    [.341,.019,.024,0,.009,.75],[.344,.017,.022,0,.009],
    [.344,0,0,0,.009,.9]
  ];
  haft.loft(ash,handle,40,(p,a,j)=>{
    p.f*=.87+.14*sin(13*a+j*.44)+.12*sin(29*a-j*.18);
    if(j<5||j===13) p.col=scuff;
  });
  for(let i=0;i<18;i++){
    const a=i*2.4;
    const start=.056+.046*abs(sin(14*a)),end=.123+.038*abs(cos(7*a));
    haft.cord(i%3 ? scuff:0xce9b60,[.0181*sin(a),start,-.002+.0244*cos(a)],
      [.0171*sin(a),end,.002+.0245*cos(a)],.0002,.00051,4);
  }
  for(let i=0;i<14;i++) {
    const y=.181+i*.0052;
    const z=i*.00031+.009;
    const w=.020+i*.00013, d=.026+i*.00013;
    haft.loft(i===2||i===3?0xbb823e:0x40362b,
      [[y,w,d,0,z,.53],[y+.002,w+.001,d+.001,0,z],[y+.0049,w,d,0,z,.67]],
      24,(p,a)=>{p.y+=.002*sin(a)-.001*cos(a);});
  }
  for(let i=0;i<3;i++) {
    haft.cord(i===1?trim:cuff,[-.016+i*.004,.239,.035],[.003+i*.004,.18,.035],.002,.002,6);
  }

  // A forged wedge, swept beard and offset grinding line, built as matching
  // stations on each cheek. Preserve a hard normal at the sharpened apex.
  const iron=0x616567, paint=0xad4626
  const stations=[
    [.075,.334,.075,.286,.021],[.072,.337,.072,.283,.023],
    [.063,.338,.062,.281,.023],[-.018,.339,-.019,.271,.024],
    [-.048,.341,-.046,.26,.018],[-.083,.348,-.070,.242,.012],
    [-.109,.353,-.083,.224,.008],[-.117,.354,-.09,.218,.0062],
    [-.133,.355,-.103,.21,.001],[-.136,.355,-.106,.208,.0002]
  ]
  const pt=(i,j,side)=>{
    const [zt,yt,zb,yb,w]=stations[i],f=j/8
    const z=mix(zt,zb,f)-sin(PI*f)*i*.00068
    return [side*w*(1+sin(PI*f)*.084),mix(yt,yb,f),z]
  }
  for(const side of [-1,1]){
    for(let i=0;i<stations.length-1;i++){
      for(let j=0;j<8;j++){
        const surface=i===0?0xbbb2a0:i===1?0x847e71:i===2?paint:
          i===8?0xebe4d2:i===7?0xc9c9bb:i===6?0x90948f:iron
        head.patch(surface,[pt(i,j,side),pt(i+1,j,side),pt(i+1,j+1,side),pt(i,j+1,side)],1.16-j*.045+.04*sin(j*3+i))
      }
      const a=pt(i,side===1?0:8,-1),b=pt(i+1,side===1?0:8,-1)
      head.patch(i>6?silver:iron,[a,b,[-b[0],b[1],b[2]],[-a[0],a[1],a[2]]])
    }
    for(let j=0;j<8;j++){
      const a=pt(side===1?0:9,j,-1),b=pt(side===1?0:9,j+1,-1)
      head.patch(side===1?0x887e73:silver,[a,b,[-b[0],b[1],b[2]],[-a[0],a[1],a[2]]])
    }
    // Brush chips follow the thickness of the convex enamel rather than a flat decal.
    const chip=(u,v)=>{
      const row=min(7,Math.floor(v)),t=v-row
      const a=pt(2,row,side),b=pt(3,row,side),c=pt(2,row+1,side),d=pt(3,row+1,side)
      return a.map((x,k)=>mix(mix(x,b[k],u),mix(c[k],d[k],u),t)+(k===0?.00025*side:0))
    }
    for(let i=1;i<=112;i++){
      const u=.02+.94*abs(sin(i*16.3)),v=.22+7.45*abs(cos(i*8.7))
      const size=.012+.048*abs(sin(i*2.1))
      head.patch(i%5?0x52514b:0xa09273,[chip(u,v),chip(u+size,v-.08),chip(u-size*.22,v+.22)])
    }
    // Parallel grind marks break up the polished lip, following the swept edge.
    for(let i=0;i<44;i++) {
      const j=i%8,t=abs(sin(i*1.881))*.88
      const onEdge=(station,v)=>{
        const a=pt(station,j,side),b=pt(station,j+1,side)
        return a.map((x,k)=>mix(x,b[k],v)+(k===0?side*.00012:0))
      }
      head.patch(i%3?0xd5ceb4:0x8b8d86,[onEdge(7,t),onEdge(8,t+.039),onEdge(7,t+.051)])
    }
    const x=side*.0255
    head.oval(0x292721,x,.305,.014,.001,.009,.009,14,6)
    head.oval(0x9a8d6d,x+side*.001,.305,.014,.001,.006,.006,14,6)
    head.cord(0x352d23,[side*.0275,.309,.011],[side*.0275,.301,.017],.00065,.00065,5)
    // Three narrow tooling strikes where the bevel starts.
    for(let j=0;j<3;j++){
      const y=.315-.009*j,z=-.059+.002*j
      head.cord(0x929385,[side*.0175,y,z],[side*.0163,y-.006,z-.009],.00088,.00045,5)
    }
  }
  head.cord(dark,[0,.345,-.01],[0,.345,.028],.003,.003)
  // Lacquer interrupted by a weathered strip on the shaft below the binding.
  for(const [y,h,c] of [[.128,.007,0x865525],[.135,.019,0xac4c20],[.154,.006,0xddae67]]) {
    haft.loft(c,[[y,.0176,.0249,0,.0003+(y-.13)*.114],[y+h,.0176,.0249,0,.0003+(y+h-.13)*.114]],
      36,(p,a)=>{p.y+=.00091*sin(5*a)+.00061*cos(7*a+y*114);p.f*=.93+.14*cos(9*a)})
  }
  axe.add(finish(haft,'ash'),finish(head,'iron'))
  axe.binding=binding(false)
  axe.add(axe.binding)
  return axe
}


// A second layer of tensile tape over the original grips. The bias of the
// weave and the frayed edge both follow the taper of the wooden handle.
function binding(club){
  const tape=new Skin()
  for(let i=0;i<9;i++){
    const y=.039+i*.0135,r=club?.028:.0208,d=club?.026:.0276
    const z=club?0:-.002+.005*(i/8)**2
    const tone=i===1||i===7?0xe59a46:i%2?0x488378:0x507069
    tape.loft(tone,[[y,r-.003,d-.003,0,z,.48],[y+.002,r,d,0,z],
      [y+.005,r+.0006,d+.0005,0,z],[y+.016,r,d,0,z],[y+.017,r-.002,d-.002,0,z,.53]],24,
      (p,a,j)=>{p.y+=.005*sin(a+i*.16)+.0008*cos(5*a);p.f*=.93+.13*cos(a*9+i);if(j===3&&i%3===2)p.col=0xc4bf92})
  }
  for(let i=0;i<7;i++){
    const x=-.013+.0028*i,z=(club?.023:.029)+.002*cos(i)
    tape.cord(i%2?0xb9ae7d:0x3e584f,[x,.152,z-.007],[x+.005,.121+.01*sin(i*72),z+.006],.0016,.0006,4)
  }
  const mesh=tape.finish('cloth')
  mesh.visible=false
  return mesh
}

// The frame-mounted brace clears the moving slide and magazine. The upper
// strut follows the back of the right hand, with a padded wooden shoulder.
function braceStock(){
  const bars=new Skin(),pad=new Skin()
  bars.profile(0x55554a,[[.02,.046],[.021,.031],[.049,.034],[.058,.044],[.042,.047]],.006,.019)
  bars.cord(0x776b54,[.011,.04,.039],[.03,.04,.039],.005,.005,12)
  bars.oval(brass,.011,.04,.039,.0019,.004,.004,10,5)
  bars.cord(0x433f35,[.018,.041,.047],[.073,.039,.117],.0088,.0067,10)
  bars.cord(0x898776,[.017,.047,.047],[.071,.045,.117],.0016,.0012,6)
  bars.cord(0x433f35,[.073,.039,.117],[.145,.017,.236],.0067,.0079,10)
  bars.cord(0x898776,[.071,.045,.117],[.143,.024,.236],.0012,.0011,6)
  bars.cord(0x48453d,[.072,.038,.116],[.145,-.052,.236],.005,.008,10)
  bars.cord(0x48453d,[.108,.026,.174],[.109,-.008,.176],.004,.004,8)
  bars.oval(0x696659,.073,.04,.117,.008,.008,.007,10,5)
  pad.profile(0x92603a,[[.223,.023],[.243,.026],[.248,-.068],[.226,-.061]],.014,.145)
  bars.profile(0x37352e,[[.243,.026],[.252,.022],[.254,-.067],[.248,-.068]],.015,.145)
  for(let i=0;i<7;i++){
    const t=i*.0042
    bars.cord(i===2?brass:0x605646,[.089+t*.6,.034-t*.18,.143+t],
      [.091+t*.6,.033-t*.18,.146+t],.0095,.0098,12)
  }
  const brace=finish(bars,'iron')
  brace.add(finish(pad,'ash'))
  brace.visible=false
  return brace
}

function brake(){
  const m=new Skin()
  const c=0x575750,edge=0xabab92
  // Side walls and separated ribs over the dark core leave three open ports.
  m.cord(dark,[0,.061,-.166],[0,.061,-.222],.011,.011,16)
  m.cord(0x141313,[0,.061,-.222],[0,.061,-.2222],.009,0,16)
  for(const s of [-1,1]){
    const x=.014*s
    m.profile(c,[[-.163,.075],[-.163,.043],[-.21,.043],[-.221,.055],[-.221,.075]],.004,x)
    m.cord(edge,[x,.075,-.165],[x,.075,-.221],.0009)
    for(let i=0;i<3;i++){
      const z=-.179-.014*i
      m.profile(dark,[[z,.067],[z-.004,.056],[z-.011,.056],[z-.007,.067]],.0005,.018*s)
    }
  }
  for(let i=0;i<4;i++){
    const z=-.171-i*.014
    m.profile(i===0?brass:c,[[z,.077],[z-.002,.067],[z-.008,.067],[z-.006,.077]],.015)
    m.cord(edge,[-.015,.077,z],[.015,.077,z],.00055)
  }
  const mesh=finish(m,'blued')
  mesh.visible=false
  return mesh
}

function pistol() {
  const root=new T.Group(), frame=new Skin(), upper=new Skin(), clip=new Skin();
  const blue=0x4d5258, wear=0x8b8d89;
  frame.profile(0x393b38,[[.032,.047],[.03,.034],[.017,.026],[.032,-.063],
    [.026,-.071],[-.02,-.069],[-.032,.024],[-.078,.029],[-.08,.048]],.018);
  frame.profile(0x35393b,[[-.067,.047],[-.069,.027],[-.146,.028],[-.154,.04],[-.154,.048]],.016);
  frame.profile(0x2f3434,[[-.061,.031],[-.068,.002],[-.062,-.004],[-.055,.03]],.008);
  frame.profile(0x2f3434,[[-.067,.001],[-.061,-.006],[-.024,-.007],[-.026,.001]],.008);
  frame.profile(wear,[[-.035,.028],[-.044,.016],[-.042,.006],[-.038,.005],[-.039,.014],[-.031,.027]],.004);
  for(const s of [-1,1]) {
    frame.profile(rubber,[[.021,.028],[.031,-.057],[.023,-.066],[-.017,-.061],[-.024,.024]],.002,s*.018);
    frame.profile(blue,[[.025,.044],[.026,.034],[-.025,.033],[-.025,.043]],.002,s*.018);
    for(let i=0;i<6;i++) frame.cord(dark,[s*.015,.028,-.088-i*.009],[s*.015,.039,-.088-i*.009],.0017);
    frame.oval(wear,s*.02,.039,.011,.0014,.003,.003,12,6);
    frame.oval(dark,s*.02,.039,-.016,.0014,.003,.003,12,6);
    upper.profile(0x444748,[[-.017,.071],[-.015,.062],[-.072,.061],[-.077,.07]],.001,s*.016);
    for(let i=0;i<9;i++){
      const z=.023-.0041*i;
      upper.cord(0x171a1d,[s*.0163,.051,z-.007],[s*.0163,.075,z],.00143);
      upper.cord(wear,[s*.017,.051,z-.0052],[s*.016,.075,z+.0018],.00042);
    }
    // Raised rear blades with an open notch and a pair of ceramic inlays.
    upper.profile(0x27282b,[[.023,.077],[.023,.086],[.021,.088],[.014,.088],[.011,.077]],.0049,s*.0083)
    upper.oval(0xe9e5ce,s*.008,.083,.0232,.00165,.00165,.0006,10,5)
    for(let i=0;i<3;i++)upper.cord(0x575a58,[s*.004,.079+i*.003,.0232],[s*.012,.079+i*.003,.0232],.00035,.00035,4)
    upper.cord(0xb8ad93,[s*.012,.078,.023],[s*.012,.078,-.165],.00045)
    upper.cord(0x22252a,[s*.015,.048,.025],[s*.015,.048,-.166],.001)
    // Finger grooves in the front serrations and exposed takedown tabs.
    for(let i=0;i<6;i++){
      const z=-.119-i*.0044
      upper.cord(0x202325,[s*.016,.052,z-.007],[s*.016,.072,z],.001,.001,5)
      upper.cord(wear,[s*.016,.052,z-.005],[s*.016,.072,z+.002],.00042,.00042,4)
    }
    frame.profile(0x696b68,[[-.045,.037],[-.049,.031],[-.056,.031],[-.056,.041],[-.047,.041]],.0017,s*.018)
    frame.profile(0x696b68,[[.013,.042],[.011,.038],[-.023,.037],[-.025,.041],[-.011,.044]],.0016,s*.019)
    for(let i=0;i<7;i++)frame.cord(dark,[s*.0206,.037,-.01-i*.002],[s*.0206,.042,-.01-i*.002],.0006,.0006,5)
    for(let i=0;i<8;i++){
      const y=-.049+.008*i,z=.027-i*.0009
      frame.cord(0x686864,[s*.0197,y,z],[s*.0197,y+.007,z-.03],.0009,.00075,4)
    }
  }
  // The longitudinal extrusions have planar bevels, not interpolated normals
  // across all the flats. The ejection window is an actual break in the slide.
  const ring=(z,w=1)=>[[.012,.078],[.016,.073],[.016,.05],[.014,.047],
    [-.014,.047],[-.016,.05],[-.016,.073],[-.012,.078]].map(([x,y])=>[x*w,y,z])
  const strip=(z0,z1,port=false)=>{
    const a=ring(z0),b=ring(z1)
    for(let i=0;i<a.length;i++){
      if(port&&(i===7||i===0))continue
      const n=(i+1)%a.length
      upper.patch(i===0||i===6?0x77797b:i===7?0x56595b:blue,[a[i],a[n],b[n],b[i]])
    }
    upper.patch(blue,a)
    upper.patch(blue,b)
  }
  strip(.026,-.035)
  strip(-.035,-.077,true)
  strip(-.077,-.166)
  upper.patch(blue,[[-.012,.078,-.035],[-.004,.078,-.035],[-.004,.078,-.077],[-.012,.078,-.077]])
  upper.patch(0x17191b,[[-.004,.078,-.035],[-.004,.067,-.035],[-.004,.067,-.077],[-.004,.078,-.077]])
  frame.profile(0x292a29,[[-.035,.075],[-.034,.064],[-.084,.064],[-.084,.075]],.0099,.006)
  frame.profile(0x959188,[[-.037,.0758],[-.037,.069],[-.075,.069],[-.075,.0758]],.0086,.006)
  for(let i=0;i<4;i++){
    const x=-.001+i*.004
    frame.cord(0xb8b2a7,[x,.0759,-.04],[x,.0759,-.073],.00031,.00017,4)
  }
  // Edge wear along the front and back, restrained highlights on the heel.
  for(let i=0;i<2;i++){
    const vertices=ring(i?-.166:.026)
    for(let j=0;j<8;j++)upper.cord(j===7?0xb4b6ae:wear,vertices[j],vertices[(j+1)%8],.00063,.00039,5)
  }
  upper.patch(0x222528,[[-.012,.051,.02615],[.012,.051,.02615],[.012,.072,.02615],
    [.01,.075,.02615],[-.01,.075,.02615],[-.012,.072,.02615]])
  upper.patch(0x454547,[[-.01,.052,.0264],[.01,.052,.0264],[.01,.072,.0264],[-.01,.072,.0264]])
  for(let i=0;i<8;i++)upper.cord(i===0?wear:0x202226,[-.009,.053+i*.0025,.02657],[.009,.053+i*.0025,.02657],.00072,.00072,6)
  upper.oval(0x363535,0,.063,.027,.006,.006,.0015,16,8)
  upper.oval(0x887e66,0,.063,.028,.0035,.0035,.00097,16,8)
  upper.oval(0x2c2925,0,.063,.0289,.0018,.0018,.00047,10,6)
  upper.profile(0x232425,[[-.145,.078],[-.15,.0865],[-.157,.0865],[-.159,.078]],.0022)
  upper.oval(0xff9f24,0,.0835,-.147,.0019,.0023,.0018,10,5)
  frame.cord(blue,[0,.061,-.092],[0,.061,-.169],.009,.009,18)
  frame.cord(wear,[0,.061,-.169],[0,.061,-.1696],.009,.0065,18)
  frame.cord(0x141512,[0,.061,-.1696],[0,.061,-.1698],.0065,0,18)
  // Magazine witness holes and rubber bumper move with the well.
  clip.profile(0x414343,[[.013,.019],[.033,-.073],[-.011,-.075],[-.024,.019]],.0127)
  clip.profile(dark,[[.034,-.068],[.036,-.076],[.032,-.08],[-.021,-.078],[-.021,-.067]],.018)
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const y=.009-.011*i,z=.004+.0023*i
      clip.oval(wear,side*.01282,y,z,.00037,.0033,.0033,10,4)
      clip.oval(0x151718,side*.01322,y,z,.00033,.0027,.0027,10,4)
    }
    clip.cord(0x666761,[side*.0126,.013,-.017],[side*.0126,-.068,.001],.0009,.00094,5)
    clip.cord(0x444746,[side*.018,-.07,.033],[side*.018,-.07,-.02],.001,.0008,5)
  }
  // The feed round followed by seven pairs of brass glints drawn only as
  // far down the witness holes as the magazine is actually filled.
  const load=new Skin(),endOfRound=[0]
  load.cord(0xd4a353,[0,.024,.009],[0,.024,-.011],.0051,.0051,14)
  load.cord(brass,[0,.024,.0091],[0,.024,.009],0,.0051,14)
  load.oval(0xb36539,0,.024,-.011,.0049,.0049,.008,12,7)
  endOfRound.push(load.indices.length)
  for(let i=0;i<7;i++){
    const y=.009-.011*i,z=.004+.0023*i
    for(const s of [-1,1])load.oval(0xd79e4b,s*.0135,y,z,.00029,.002,.002,10,4)
    endOfRound.push(load.indices.length)
  }
  const slide=finish(upper,'blued'),mag=finish(clip,'blued'),roundStack=finish(load,'iron')
  mag.add(roundStack)
  roundStack.visible=false
  const compensator=brake(),brace=braceStock()
  root.add(finish(frame,'blued'),slide,mag,compensator,brace)
  const advance=cycleEffects(root)
  function update(state){
    const {rounds=0,reserve=0,reload=0}=state
    const count=max(0,min(8,Math.floor(rounds+(reload>=.5?reserve:0))))
    roundStack.visible=reload>0&&count>0
    if(roundStack.visible)roundStack.geometry.setDrawRange(0,endOfRound[count])
    compensator.visible=brace.visible=!!state.stock
    advance(state)
  }
  return {root,slide,mag,update}
}


// The burst is a cluster of soft, tapered lobes along and across the barrel.
// All lobes share one geometry and a small procedural turbulence texture.
let vapour
function plumeMap(){
  if(vapour)return vapour
  const n=96,rgba=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/(n-1)*2-1,v=y/(n-1)*2-1
    const w=.11*sin(7*u+cos(8*v))+.08*cos(13*v+3*u)+.05*sin(29*(u-v))
      +.027*sin(52*v+cos(32*u))+.013*cos(x*4+y*7)
    const radius=Math.hypot(u,v)
    const alpha=smooth((1-radius)*6)*smooth((.88-radius+w)*1.35)
    rgba.set([255,255,255,Math.floor(255*alpha)],4*(y*n+x))
  }
  vapour=new T.DataTexture(rgba,n,n)
  vapour.magFilter=T.LinearFilter
  vapour.minFilter=T.LinearMipmapLinearFilter
  vapour.generateMipmaps=true
  vapour.needsUpdate=true
  return vapour
}

function flashMesh(){
  const pos=[],colors=[],uv=[],indices=[]
  function lobe(a,length,width,z,tint){
    const start=pos.length/3
    for(let j=0;j<4;j++) {
      const d=j<2?-.019:length,w=j===0||j===3?-width:width
      pos.push(cos(a)*d-sin(a)*w,sin(a)*d+cos(a)*w,j<2?0:z)
      colors.push(...tint)
    }
    uv.push(0,0,1,0,1,1,0,1)
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  for(let i=0;i<7;i++){
    const a=i*2.4
    lobe(a,.087+.033*sin(i*8.1),.036,-.065,[1,.30,.06])
    lobe(a,.078+.033*sin(i*8.1),.017,-.036,[1,.69,.25])
    lobe(a,.033,.028,-.18,[1,.55,.12])
  }
  const geom=new T.BufferGeometry()
  geom.setIndex(indices)
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(geom,new T.MeshBasicMaterial({
    map:plumeMap(),vertexColors:true,side:T.DoubleSide,transparent:true,forceSinglePass:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  }))
  mesh.visible=false
  mesh.position.set(0,.061,-.17)
  return mesh
}

function spentCase(){
  const m=new Skin()
  m.loft(0xd49d48,[[0,0],[.0001,.0048],[.0014,.0048],[.0016,.004],
    [.0022,.004],[.0028,.0047],[.017,.00455],[.0188,.00455],[.0188,.0041]],16,
    (p,a,j)=>{p.f=(j===4?.42:.9)+.48*cos(2*a+.35)+.17*cos(4*a)})
  m.loft(0x48301b,[[.0188,.0041],[.015,.004],[.004,.003],[.003,0]],14)
  m.oval(brass,0,0,0,.0027,.0003,.0027,12,3)
  const mesh=m.finish('steel')
  mesh.visible=false
  return mesh
}

function cycleEffects(root) {
  const casing=spentCase(), flash=flashMesh()
  const smoke=new T.Sprite(new T.SpriteMaterial({
    map:plumeMap(),color:0xc7c0b6,transparent:true,depthWrite:false
  }))
  smoke.visible=false
  root.add(casing,flash,smoke)
  const origin=V(),velocity=V(),q=new T.Quaternion(),drift=V(),muzzle=V()
  let age=1,previous=0,shot=0,scale=1
  return function update({dt=.016,recoil=0,stock=false}) {
    const fired=recoil>previous+.05
    previous=recoil
    if(fired){
      age=0
      shot=(shot+1)%64
      scale=root.getWorldScale(velocity).x
      root.getWorldQuaternion(q)
      flash.position.z=stock?-.222:-.17
      root.localToWorld(muzzle.set(0,.061,flash.position.z-.026))
      drift.set(-.062,.22,-.32).applyQuaternion(q).multiplyScalar(scale)
      root.localToWorld(origin.set(.019,.079,-.043))
      velocity.set(1.53+.23*sin(shot*2.13),1.03+.17*cos(shot*3),.1).applyQuaternion(q).multiplyScalar(scale)
      flash.rotation.z=shot*2.4
    }else age+=dt
    flash.visible=age<.047
    if(flash.visible){
      flash.scale.setScalar((.86+.13*cos(shot*1.7))*(1-.47*smooth(age/.05)))
      flash.material.opacity=1-smooth(age/.046)
    }
    smoke.visible=age<.41
    if(smoke.visible){
      smoke.position.copy(muzzle).addScaledVector(drift,age)
      smoke.position.y+=age*age*scale*.24
      root.worldToLocal(smoke.position)
      smoke.scale.setScalar(.074+age*.6)
      smoke.material.rotation=shot*.8-age*2.4
      smoke.material.opacity=.21*smooth(age/.064)*(1-smooth(age/.41))
    }
    // Transform the spent case back into hand space, so the camera's recoil
    // cannot drag the brass back towards the slide. Use the viewmodel scale
    // for both initial velocity and acceleration.
    casing.visible=age<.265
    if(casing.visible){
      const t=max(0,age-.012)
      casing.position.copy(origin).addScaledVector(velocity,t)
      casing.position.y-=4.905*scale*t*t
      root.worldToLocal(casing.position)
      casing.rotation.set(t*24+.33,t*18+shot,-.82-t*31)
    }
  }
}

export {cudgel,hatchet,pistol,finish,flashMesh,plumeMap}
