// Original skinned models. Distances, bone pivots and the length of each stride are in metres.
import * as T from './three.js';

const { sin, cos, abs, PI, max, min } = Math;
const tau = 2 * PI;
const clamp = x => max(0, min(1, x));
const smooth = x => (x = clamp(x), x*x*(3-2*x));
const mix = (a,b,w) => a + (b-a)*w;
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const dark = 0x202122, rubber = 0x34322f, silver = 0x999b8c, brass = 0xbda671;
const leather = 0x534a3d, cloth = 0x49473c, trim = 0x272923, cuff = 0x71624a;
const dried = 0x521f17;
const mats = new Map();
let grain;
function surface(kind) {
  if (mats.has(kind)) return mats.get(kind);
  if (!grain) {
    const bytes = new Uint8Array(256*256*4);
    let state=82;
    for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const v = min(255, 184 + (state>>>26) + 4*sin((x-y)*PI*.5)
        + 3*cos(tau*(x+y)/16) + 7*cos(y*tau/64+sin(x*tau/16)));
      const i=(y*256+x)*4;
      bytes.set([v,v,v,255],i);
    }
    grain = new T.DataTexture(bytes,256,256);
    grain.wrapS=grain.wrapT=T.RepeatWrapping;
    grain.generateMipmaps=true;
    grain.minFilter=T.LinearMipMapLinearFilter;
    grain.magFilter=T.LinearFilter;
    grain.needsUpdate=true;
  }
  const steel = kind==='steel';
  const mat = new T.MeshStandardMaterial({
    vertexColors:true, map:grain, roughness:steel ? .48 : .9,
    metalness:steel ? .36 : .015, side:T.DoubleSide,
    bumpMap: kind==='person' ? null : grain, bumpScale: steel ? .00022 : .00045,
    shadowSide:T.FrontSide
  });
  mats.set(kind,mat);
  return mat;
}

// The same lofting tool fits skin, clothing folds, turned handles and panels.
// Each vertex can follow two joints, allowing a continuous surface across a joint.
class Skin {
  p=[]; c=[]; uv=[]; indices=[]; joints=[]; weights=[]; bones=[]; pivots=[];
  joint=0; other=0; blend=0;

  bone(name, parent, x,y,z) {
    const bone = new T.Bone();
    bone.name=name;
    bone.idInRig=this.bones.length;
    const pivot=V(x,y,z);
    bone.position.copy(pivot);
    if (parent) {
      bone.position.sub(this.pivots[parent.idInRig]);
      parent.add(bone);
    }
    this.bones.push(bone);
    this.pivots.push(pivot);
    this.bind(bone);
    return bone;
  }

  bind(a,b=a,w=0) {
    this.joint=a.idInRig;
    this.other=b.idInRig;
    this.blend=clamp(w);
  }

  point(x,y,z,col,f=1,u=x+z,v=y) {
    this.p.push(x,y,z);
    const {r,g,b}=new T.Color(col);
    this.c.push(r*f,g*f,b*f);
    this.uv.push(u*3.8,v*3.8);
    if (this.bones.length) {
      this.joints.push(this.joint,this.other,0,0);
      this.weights.push(1-this.blend,this.blend,0,0);
    }
    return this.p.length/3-1;
  }

  stitch(start,n,rows) {
    for(let j=0;j<rows-1;j++) for(let i=0;i<n;i++) {
      const a=start+j*n+i,b=start+j*n+(i+1)%n;
      this.indices.push(a,b,b+n, a,b+n,a+n);
    }
  }

  // Ring data: height, radius X, radius Z, centre X and Z, local exposure.
  loft(col,rows,n=14,deform=null) {
    const start=this.p.length/3;
    for(let j=0;j<rows.length;j++) {
      const [y,w,d=w,x=0,z=0,f=1]=rows[j];
      for(let i=0;i<n;i++) {
        const a=tau*i/n;
        const p={ x:x+sin(a)*w,y,z:z+cos(a)*d,col,f };
        if (deform) deform(p,a,j);
        this.point(p.x,p.y,p.z,p.col,p.f, p.x+p.z*.74, p.y+p.z*.31);
      }
    }
    this.stitch(start,n,rows.length);
  }

  oval(col,x,y,z,w,h,d,n=12,m=7,roll=0) {
    const rows=[];
    for(let i=0;i<=m;i++) {
      const a=(i/m-.5)*PI;
      rows.push([y+h*sin(a),w*cos(a),d*cos(a),x,z,.94+.15*sin(a)]);
    }
    this.loft(col,rows,n,roll ? p=>{
      const dx=p.x-x,dy=p.y-y;
      p.x=x+dx*cos(roll)-dy*sin(roll);
      p.y=y+dy*cos(roll)+dx*sin(roll);
    } : null);
  }

  cord(col,a,b,r,tip=r,n=7) {
    const u=V(...a), v=V(...b), direction=v.clone().sub(u).normalize();
    const t=V(0,1,0);
    if(abs(direction.y)>.85) t.set(0,0,1);
    const ex=t.cross(direction).normalize(),ey=direction.clone().cross(ex);
    const start=this.p.length/3;
    for(const [p,rad] of [[u,r],[v,tip]]) for(let i=0;i<n;i++) {
      const angle=tau*i/n;
      const pt=p.clone().addScaledVector(ex,rad*cos(angle)).addScaledVector(ey,rad*sin(angle));
      this.point(pt.x,pt.y,pt.z,col,1,pt.x+pt.z,pt.y+pt.x*.7);
    }
    this.stitch(start,n,2);
  }

  patch(col,points,light=1) {
    const start=this.p.length/3;
    for(const [x,y,z,f=light] of points) this.point(x,y,z,col,f,x+.81*z,y+.23*z);
    for (let i=2;i<points.length;i++) this.indices.push(start,start+i-1,start+i);
  }

  // Convex chamfered profile in the YZ plane. Allows independent widths per station.
  profile(col,points,width,x=0) {
    const side=sign=>points.map(([z,y,w=width])=>[x+sign*w,y,z]);
    const a=side(1),b=side(-1);
    this.patch(col,a);
    this.patch(col,b.slice().reverse());
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      this.patch(col,[a[j],a[i],b[i],b[j]],i===0?1.18:.93);
    }
  }

  finish(kind='person') {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mat=surface(kind);
    let mesh;
    if (this.bones.length) {
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weights,4));
      mesh=new T.SkinnedMesh(g,mat);
      mesh.add(this.bones[0]);
      mesh.updateMatrixWorld(true);
      mesh.bind(new T.Skeleton(this.bones));
      mesh.boundingSphere=new T.Sphere(V(0,.85,0),2.1);
    } else mesh=new T.Mesh(g,mat);
    mesh.castShadow=kind==='person';
    mesh.receiveShadow=true;
    return mesh;
  }
}

function boot(m,x,y,dir=1) {
  const rows=[
    [0,.05,.143,x,.043,.42],[.015,.058,.149,x,.043,.65],
    [.034,.059,.148,x,.043],[.041,.058,.146,x,.044,.4],
    [.045,.055,.14,x,.045],[.079,.055,.137,x,.04],
    [.096,.052,.107,x,.016],[.122,.047,.077,x,.002],
    [.176,.048,.067,x,0,.63],[.184,.052,.067,x,0],[.189,.052,.065,x,0,.5]
  ];
  m.loft(0x45382c,rows,14,(p,a,j)=>{
    if(j<4) p.col=dark;
    p.z*=dir;
    p.y+=y;
    p.x+=(p.x-x)*cos(a)*.1;
  });
  // Solid sole, heel and tread visible on fallen characters.
  m.oval(dark,x,y+.006,.043*dir,.054,.009,.145,12,4);
  for(let i=0;i<8;i++){
    const half=.033+.015*sin(i*.53);
    const z=(.148-i*.031)*dir;
    m.cord(rubber,[x-half,y+.002,z],[x+half,y+.002,z],.005,.005,5);
  }
  for(let i=0;i<4;i++){
    const z=(.113-i*.012)*dir;
    const h=y+.099+i*.009;
    m.cord(trim,[x-.032,h,z],[x+.032,h,z],.003,.003,5);
  }
}

function face(m,v) {
  const skin=[0xb0a396,0xb49d87,0xaba797][v];
  const bruise=0x66443f;
  const profile=[
    [1.510,.002,.002, .003,.059],[1.519,.034,.044, .003,.057],
    [1.529,.047,.054,-.003,.05],[1.541,.055,.06,-.004,.043],
    [1.551,.061,.066,-.003,.034],[1.56,.064,.072,-.002,.029],
    [1.574,.065,.08,-.001,.025],[1.58,.066,.083,0,.024],
    [1.589,.067,.087,0,.019],[1.599,.069,.089,0,.016],
    [1.604,.071,.091,0,.015],[1.61,.073,.094,0,.014],
    [1.617,.077,.095,0,.011],[1.622,.08,.096,0,.008],
    [1.629,.08,.096,0,.006],[1.634,.08,.095,0,.005],
    [1.639,.08,.094,0,.004],[1.644,.08,.095,0,.004],
    [1.649,.08,.097,0,.005],[1.654,.081,.098,0,.006],
    [1.66,.082,.101,0,.006],[1.669,.082,.102,0,.006],
    [1.682,.083,.101,0,.005],[1.697,.082,.099,0,.003],
    [1.715,.079,.094,0,.002],[1.736,.069,.081,0,0],
    [1.755,.052,.063,0,0],[1.767,.028,.037,0,0],[1.77,0,0]
  ];
  const bell=(n,r)=>Math.exp(-(n*n)/(r*r));
  m.loft(skin,profile,44,(p,a,j)=>{
    const x=abs(p.x), y=p.y;
    if (cos(a)>.02) {
      const cheek=bell(x-.044,.023);
      const hollow=bell(x-.032,.021)*bell(y-1.639,.013);
      const ridge=bell(x-.032,.025)*bell(y-1.657-x*.096,.006);
      const temple=bell(x-.068,.012)*bell(y-1.648,.033);
      const bridge=bell(x,.009+bell(y-1.606,.014)*.007);
      const nostril=bell(x-.014,.005)*bell(y-1.601,.006);
      const smear=bell(p.x+.011-.004*sin(y*93),.02)*bell(y-1.537,.024);
      const split=bell(x-.017-(1.605-y)*.43,.005)*bell(y-1.588,.021);
      const mouth=bell(x,.027)*bell(y-1.563,.016);
      p.z+=cheek*(.009*bell(y-1.617,.011)-.015*bell(y-1.576,.029))
        -.008*hollow+.005*ridge-.009*temple-.004*split-.008*mouth
        +bridge*(.022*bell(y-1.608,.013)+.013*bell(y-1.631,.023))+.009*nostril;
      p.f*=1-.19*temple-.72*hollow+.07*ridge-.25*split-.4*mouth;
      if (hollow>.24||split>.57) p.col=bruise;
      if (ridge>.29&&x>.018&&x<.058&&y<1.666) p.col=0x49392d;
      if (smear>.27+.16*cos(a*27) || mouth>.29) p.col=dried;
      if (v===2 && p.x<0 && x>.04+.007*cos(j*2.2) && y<1.651 && y>1.552) p.col=bruise;
      if (v===0 && y<1.583+.014*sin(a*9+.3*j) && abs(p.x)>.021) p.f*=.44;
      if (v===1 && y<1.643 && y>1.593 && p.x>.02 && p.x<.035+.005*sin(j)) p.col=dried;
    }
    p.f*=.99+.043*sin(7*a+j*1.37)+.079*cos(a*11-j*.72);
  });
  for(const s of [-1,1]){
    m.oval(skin,.08*s,1.616,-.001,.014,.031,.018,10,7,-s*.14);
    m.oval(bruise,.087*s,1.617,.008,.007,.018,.009,8,5);
    m.oval(0x2e2120,.032*s,1.639,.084,.019,.008,.006,14,7,s*.12);
    m.oval(0xbfb99d,.032*s,1.639,.088,.011,s<0?.0044:.003,.005,12,6,s*.12);
    m.oval(0x615548,.032*s,1.639,.092,.0038,.0035,.002,9,5);
    m.oval(0x282220,.032*s,1.639,.093,.002,.002,.0014,8,4);
    m.oval(skin,.014*s,1.601,.113,.007,.006,.006,9,5);
    m.oval(0x301d18,.013*s,1.598,.117,.004,.0026,.003,8,5);
  }
  m.oval(0x351c1a,-.002,1.563,.098,.028,.018,.01,19,7,-.16);
  m.oval(0x180e10,-.003,1.563,.101,.024,.014,.009,19,7,-.16);
  for(let i=-3;i<4;i++) {
    if(i===2&&v!==0) continue;
    m.oval(0x928669,.0052*i,1.573-i*.0007,.107-.00032*i*i,.003,.0035,.0027,7,4);
  }

  if(v===1) {
    m.loft(0x3c433f,[[1.651,.09,.109,0,.001,.6],[1.655,.092,.111],
      [1.691,.093,.113],[1.694,.088,.109,0,0,.52],[1.728,.085,.103],
      [1.771,.064,.08,0,-.017],[1.786,0,0,0,-.029]],32,(p,a)=>{p.y+=.018*cos(a)*clamp((1.78-p.y)/.104); p.f*=.93+.1*cos(16*a);});
  } else {
    const hair=v===0?0x47392e:0x676255;
    m.loft(hair,[[1.646,.086,.103],[1.669,.088,.104],[1.717,.086,.102],
      [1.754,.07,.085],[1.771,.048,.058],[1.778,0,0]],24,(p,a,j)=>{
      p.y+=max(0,1-j*.27)*(.077*cos(a)+.01*sin(5*a+v));
      p.f*=.8+.28*cos(a*7+j);
    });
  }
}


// Folds are cut into each cross section, so highlights move as the sleeves bend.
function pleats(p,a,j,seed,amount=1) {
  const wave=sin(4*a+j*.61+seed), cross=sin(7*a-j*.34+seed);
  p.y+=(.009*wave+.004*cross)*amount;
  p.z+=.005*cross*amount;
  p.f*=.94+.15*wave+.1*cross;
}

function trousers(m,hips,v,side,player=false) {
  const x=.102*side;
  const thigh=m.bone('Thigh'+side,hips,x,.89,0);
  const knee=m.bone('Knee'+side,thigh,x,.485,.015);
  const ankle=m.bone('Ankle'+side,knee,x,.098,.001);
  const col=[0x35454a,0x504b3f,0x38403e][v];
  const rows=[
    [.135,.068,.071,x,0,.58],[.155,.071,.082,x,0,.87],
    [.171,.059,.073,x,.009,.63],[.197,.076,.087,x,0],
    [.238,.069,.076,x,0,.68],[.264,.074,.087,x,-.007],
    [.352,.077,.085,x,-.011],[.398,.063,.068,x,0,.82],
    [.427,.07,.086,x,.005],[.45,.065,.074,x,.013,.74],
    [.479,.072,.085,x,.016],[.541,.077,.083,x,.015],
    [.626,.083,.086,x,.01],[.729,.094,.104,x,.004],
    [.843,.104,.127,x*.9,0],[.96,.086,.11,x*.77,0,.65]
  ];
  m.loft(col,rows,player?18:12,(p,a,j)=>{
    m.bind(knee,thigh,smooth((p.y-.39)/.18));
    pleats(p,a,j,side);
    if(!player && ((j===10 && sin(a*3+v)>.1&&cos(a)>.3) || (side<0&&j<5&&sin(a*2+j)>0))) p.col=0x352a27;
  });
  m.bind(ankle);
  boot(m,x,0);
  m.bind(thigh);
  for(const z of [-1,1]) {
    m.patch(trim,[[x+side*.044,.738,z*.061],[x+side*.09,.738,z*.061],
      [x+side*.084,.57,z*.056],[x+side*.045,.57,z*.056]]);
  }
  m.patch(trim,[[x+side*.077,.761,.064],[x+side*.091,.734,-.063],[x+side*.085,.56,-.062],[x+side*.077,.559,.06]]);
  m.patch(col,[[x+side*.084,.747,.065],[x+side*.099,.728,-.062],[x+side*.089,.578,-.056],[x+side*.084,.575,.056]]);
  m.patch(col,[[x+side*.095,.746,.065],[x+side*.105,.732,-.062],[x+side*.105,.677,-.054],[x+side*.095,.654,.06]],.7);
  return {thigh,knee,ankle};
}

function arm(m,spine,v,s,coat) {
  const shoulder=m.bone('Shoulder'+s,spine,.189*s,1.408,0);
  const elbow=m.bone('Elbow'+s,shoulder,.261*s,1.099,-.029);
  const hand=m.bone('Wrist'+s,elbow,.266*s,.838,.009);
  const rows=[
    [.805,.05,.053,s*.268,.017,.43],[.852,.052,.056,s*.265,.013,.73],
    [.868,.063,.066,s*.265,.005],[.911,.06,.063,s*.266,.004,.77],
    [.94,.069,.071,s*.266,0],[1.027,.065,.069,s*.265,-.016],
    [1.077,.071,.076,s*.264,-.021],[1.095,.059,.064,s*.261,-.026,.72],
    [1.122,.076,.075,s*.26,-.029],[1.146,.067,.073,s*.257,-.023,.7],
    [1.174,.076,.081,s*.251,-.025],[1.292,.074,.081,s*.231,-.009],
    [1.392,.085,.099,s*.21,0],[1.439,.075,.081,s*.195,0],
    [1.476,.057,.064,s*.181,0],[1.483,0,0,s*.165,0]
  ];
  m.loft(coat,rows,12,(p,a,j)=>{
    m.bind(elbow,shoulder,smooth((p.y-1.044)/.13));
    pleats(p,a,j,s,1.16);
    if(j<2) p.col=trim;
    if(v===2 && (j===10||j===11)) p.col=0x95876b;
    if((s<0&&j<=5&&cos(a*3-j*.47)>.15)||(s>0&&j<2)) p.col=dried;
  });
  m.bind(hand);
  const skin=s===1?0x8c7565:0x764735;
  m.loft(skin,[[.721,.022,.033,.268*s,.026,.63],[.751,.024,.044,.267*s,.025],
    [.791,.021,.04,.265*s,.022],[.82,.024,.033,.265*s,.014],[.854,.029,.034,.265*s,.01]],9);
  for(let i=0;i<4;i++) {
    const x=s*(.269+.01*sin(i*1.4)), z=.061-.022*i;
    m.cord(i===2?dried:skin,[x,.754,z],[x-.003*s,.698,z+.005],.012,.009);
    m.cord(skin,[x-.003*s,.698,z+.005],[x-.02*s,.658+.015*abs(i-1),z+.013],.009,.006);
  }
  m.cord(skin,[s*.254,.787,.047],[s*.232,.723,.084],.017,.01);
  return {shoulder,elbow,hand};
}

function buildInfected(v) {
  const m=new Skin();
  const coat=[0x785640,0x515a42,0x39555c][v];
  const hips=m.bone('Pelvis',null,0,.898,0);
  const spine=m.bone('Spine',hips,0,1.085,0);
  const head=m.bone('Head',spine,0,1.525,.004);
  face(m,v);
  m.bind(spine,head,.4);
  m.loft(0x705348,[[1.396,.089,.072],[1.529,.055,.062],[1.607,.05,.054]],12);
  // Coat hem, pockets, blood-dark bib, collar and zip welt.
  m.loft(coat,[
    [.838,.204,.143,0,.003,.48],[.86,.213,.146],[.888,.213,.148,0,0,.76],
    [.935,.191,.136],[.975,.199,.144],[1.064,.183,.139,0,0,.7],
    [1.091,.186,.146],[1.134,.17,.124,0,0,.78],[1.168,.183,.141],
    [1.245,.19,.146],[1.323,.206,.148],[1.401,.224,.132],
    [1.46,.191,.108],[1.492,.09,.084,0,0,.76],[1.5,.065,.077,0,0,.5]
  ],20,(p,a,j)=>{
    m.bind(hips,spine,smooth((p.y-.94)/.24));
    pleats(p,a,j,v,1.23);
    const stain=sin(a*4+v)*.09+sin(a*9-v)*.08;
    if(p.z>0 && p.y>1.22+stain+abs(p.x+.029)*1.36) p.col=dried;
    if(v===2 && (j===9||j===10)) p.col=0xb8ad91;
  });
  m.bind(spine);
  m.loft(coat,[[1.42,.142,.101],[1.469,.16,.12],[1.521,.132,.112],
    [1.544,.125,.106],[1.541,.097,.089,0,0,.2],[1.47,.077,.077,0,0,.28]],20,(p,a,j)=>{
    p.y-=max(0,cos(a))*.09;
    pleats(p,a,j,v,.7);
    if(j===3) p.f*=1.2;
  });
  m.cord(trim,[0,1.091,.145],[0,1.41,.146],.008,.009,6);
  m.cord(silver,[0,1.098,.153],[0,1.4,.155],.0025,.0025,5);
  m.patch(brass,[[-.006,1.4,.157],[.006,1.4,.157],[.012,1.366,.16],[.003,1.363,.16]]);
  for(const s of [-1,1]) {
    m.patch(trim,[[.046*s,1.368,.154],[.151*s,1.36,.112],[.151*s,1.221,.112],[.046*s,1.236,.154]]);
    m.patch(s===-1?0x4e3024:coat,[[.05*s,1.365,.159],[.147*s,1.36,.117],[.147*s,1.229,.117],[.05*s,1.236,.16]]);
    m.patch(coat,[[.046*s,1.374,.164],[.15*s,1.367,.12],[.151*s,1.332,.12],[.096*s,1.315,.144],[.046*s,1.338,.165]],.77);
    m.oval(brass,.097*s,1.335,.145,.006,.006,.004,7,4);
    m.bind(hips);
    m.cord(trim,[.074*s,.903,.142],[.145*s,1.025,.103],.009,.007,6);
    m.cord(coat,[.072*s,.904,.152],[.143*s,1.024,.114],.005,.005,6);
    m.bind(spine);
  }
  for(const s of [-1,1]) {
    trousers(m,hips,v,s);
    arm(m,spine,v,s,coat);
  }
  if (v===0) {
    // Canvas radio bag with a stitched webbing strap.
    m.bind(spine);
    const laces=[[.154,1.445,.101],[.098,1.356,.16],[.016,1.24,.165],
      [-.057,1.135,.15],[-.139,1.026,.124],[-.178,.969,.077]];
    for(let i=0;i<laces.length-1;i++) {
      const [x,y,z]=laces[i], [a,b,c]=laces[i+1];
      m.patch(leather,[[x-.023,y,z],[x+.023,y,z],[a+.023,b,c],[a-.023,b,c]]);
      m.cord(cuff,[x-.018,y,z+.001],[a-.018,b,c+.001],.0014,.0014,5);
      m.cord(cuff,[x+.018,y,z+.001],[a+.018,b,c+.001],.0014,.0014,5);
    }
    m.patch(brass,[[.116,1.344,.166],[.069,1.344,.166],[.053,1.322,.167],[.099,1.322,.167]]);
    m.bind(hips);
    m.loft(0x5c4f35,[[.73,.04,.07,-.201,.04,.56],[.761,.066,.098,-.204,.041],
      [.939,.058,.093,-.19,.051],[.955,.063,.097,-.186,.056,.62],
      [.987,.069,.094,-.18,.056],[1,.026,.067,-.17,.052],[1,0,0,-.17,.052]],12);
    m.cord(trim,[-.197,.96,.15],[-.215,.803,.142],.013,.011,6);
    m.oval(brass,-.209,.849,.148,.01,.016,.007,8,5);
  } else if(v===2) {
    m.bind(spine);
    // Tear and loose threads on the retroreflective vest.
    m.patch(0x301a16,[[.089,1.395,.138],[.106,1.378,.128],[.099,1.359,.136],
      [.09,1.331,.148],[.08,1.298,.158],[.076,1.342,.157],[.063,1.365,.168]]);
    for(let i=0;i<5;i++) m.cord(i===4?cuff:trim,[.056,1.327+.01*i,.168],
      [.089+.003*i,1.346+.008*i,.16],.0012,.001,5);
  }
  return m.finish();
}

// Weld vertices within one dominant joint for distant silhouettes. Both
// levels share the same bone palette, so crossing the threshold keeps a pose.
function simplify(g) {
  const far=new T.BufferGeometry(), bucket=new Map(), remap=[];
  const {position,skinIndex,skinWeight}=g.attributes;
  const data={};
  for(const key of Object.keys(g.attributes)) data[key]=[];
  for(let i=0;i<position.count;i++){
    const joint=skinWeight.getX(i)>=.5?skinIndex.getX(i):skinIndex.getY(i);
    const stride=position.getY(i)>1.49?.024:.043;
    const key=[joint,Math.round(position.getX(i)/stride),Math.round(position.getY(i)/stride),
      Math.round(position.getZ(i)/stride)].join(':');
    let entry=bucket.get(key);
    if(!entry) {
      entry={idx:bucket.size,n:0};
      bucket.set(key,entry);
      data.skinIndex.push(joint,0,0,0);
      data.skinWeight.push(1,0,0,0);
    }
    remap.push(entry.idx);
    entry.n++;
    for(const name of ['position','color','uv']) {
      const src=g.attributes[name], dst=data[name];
      for(let k=0;k<src.itemSize;k++) {
        const j=entry.idx*src.itemSize+k;
        dst[j]=mix(dst[j]??0,src.array[i*src.itemSize+k],1/entry.n);
      }
    }
  }
  const index=[];
  for(let i=0;i<g.index.count;i+=3){
    const a=remap[g.index.array[i]],b=remap[g.index.array[i+1]],c=remap[g.index.array[i+2]];
    if(a!==b&&b!==c&&a!==c) index.push(a,b,c);
  }
  for (const key of ['position','color','uv','skinIndex','skinWeight']){
    const Attribute=key==='skinIndex'?T.Uint16BufferAttribute:T.Float32BufferAttribute;
    far.setAttribute(key,new Attribute(data[key],g.attributes[key].itemSize));
  }
  far.setIndex(index);
  far.computeVertexNormals();
  return far;
}

const silhouettes=[], distant=[];
function rigInstance(v) {
  // Share vertex data across the crowd. Each actor keeps a private skeleton.
  const template=silhouettes[v] ??= buildInfected(v);
  const mesh=new T.SkinnedMesh(template.geometry,template.material);
  const skeleton=template.skeleton.bones.map(b=>b.clone(false));
  template.skeleton.bones.forEach((b,i)=>{
    if(!i) mesh.add(skeleton[i]);
    else skeleton[b.parent.idInRig].add(skeleton[i]);
  });
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(skeleton));
  mesh.boundingSphere=template.boundingSphere.clone();
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  const joint = name => mesh.skeleton.getBoneByName(name);
  const sides=[-1,1].map(s=>({
    s,thigh:joint('Thigh'+s),knee:joint('Knee'+s),ankle:joint('Ankle'+s),
    shoulder:joint('Shoulder'+s),elbow:joint('Elbow'+s),hand:joint('Wrist'+s)
  }));
  const low=new T.SkinnedMesh(distant[v]??=simplify(mesh.geometry),mesh.material);
  low.bind(mesh.skeleton,mesh.bindMatrix);
  low.boundingSphere=mesh.boundingSphere.clone();
  low.receiveShadow=true;
  const levels=new T.LOD();
  levels.addLevel(mesh,0);
  levels.addLevel(low,16,.13);
  return {mesh:levels,sides,hips:joint('Pelvis'),spine:joint('Spine'),head:joint('Head')};
}

function gait({thigh,knee,ankle},phase,motion,stride,bend) {
  // Ankle trajectory has a near-linear support phase followed by a lifted return.
  const swing=sin(phase);
  const up=max(0,-cos(phase))*motion;
  const flexion=.11+.28*motion+.66*up*stride+bend;
  thigh.rotation.x=-.48*flexion-stride*motion*.48*swing;
  knee.rotation.x=flexion;
  ankle.rotation.x=-(thigh.rotation.x+flexion)*.86+.18*up;
}

export function createInfected(variant=0) {
  const v=abs(Math.trunc(variant))%3;
  const root=new T.Group();
  const {mesh,sides,hips,spine,head}=rigInstance(v);
  root.add(mesh);
  mesh.scale.set([1,.95,1.095][v],[1,.983,1.04][v],1);
  let phase=variant*2.3, motion=0, lastYaw=0;
  function update({dt=.016,time=0,speed=0,attack=0,hit=0,dead=0}) {
    const speedMix=clamp(speed/2.7);
    const stride=.48+.84*speedMix;
    const fall=smooth(dead), strike=smooth((attack-.14)/.36)-smooth((attack-.56)/.44);
    const wind=sin(PI*clamp(attack/.42));
    const t=time+variant*11.74;
    motion=mix(motion,clamp(speed*2),1-Math.exp(-dt*10));
    phase+=dt*max(.58,speed)*PI/(stride*.75);
    const walk=motion*(1-fall);
    const lean=.13+.09*v+speedMix*.23;
    const turn=T.MathUtils.clamp((root.rotation.y-lastYaw)*12,-.46,.46);
    lastYaw=root.rotation.y;
    mesh.rotation.x=-fall*PI*.5;
    mesh.position.y=fall*.154;
    hips.position.y=.902-.041*walk*abs(cos(phase))-.05*strike-.083*sin(fall*PI);
    hips.position.x=.037*sin(phase)*walk;
    hips.rotation.set(.07*(1-fall),.112*sin(phase)*walk,.046*sin(phase+.61)*walk-.04*(1-fall));
    spine.rotation.set((lean+.033*sin(2.08*t)+.32*strike-.13*wind)*(1-fall)-.32*hit,
      -.24*walk*sin(phase)+.22*hit+.12*wind+.37*strike,
      .072*walk*cos(phase)+.115*sin(t*.81)*(1-fall)+.04*fall);
    head.rotation.set((-lean*.46+.07*sin(t*3.51)-.34*hit-.22*strike+.16*(1-walk))*(1-fall)+.34*fall,
      turn+.145*sin(t*1.55)*(1-fall)+.18*hit,
      (.19-.19*v+.065*sin(t*2.3))*(1-fall)+fall*.37);
    for(const leg of sides) {
      const {s,shoulder,elbow,hand}=leg;
      const p=phase+(s===1?PI:0);
      gait(leg,p,walk,stride*(s===1&&v===1?.54:1),.2*strike+sin(fall*PI)*.69+fall*(.15+.19*s));
      leg.thigh.rotation.z=s*(.059+.18*fall);
      shoulder.rotation.set((-.16-lean+s*.16+.34*walk*sin(p)-.48*speedMix*(1-strike)-.13*sin(t*2+s)
        +s*.63*wind-(s===-1?1.36:.38)*strike+.45*hit)*(1-fall)-.15*fall,0,
        s*(.01+.069*(1+sin(t+s))+.62*wind+.17*hit+(.43+.17*s)*fall-.108*strike));
      elbow.rotation.x=(-.24-.15*cos(t*2.7+s)-.5*wind+.14*strike)*(1-fall)-.13*fall;
      hand.rotation.set(.31+.21*sin(t*2+s),s*.14,.19*s);
    }
  }
  update({});
  return {root,update};
}


// The hatchet uses tapered cheeks, a separate cutting bevel, battered poll,
// exposed end grain and tarred whipping below the eye.
function cudgel(){
  const grip=new Skin(), collars=new Skin(), club=new T.Group()
  grip.loft(0xbb8d62,[[-.15,0,0],[-.144,.026,.025],[-.126,.024,.024],[-.1,.019,.019],[.136,.022,.02],[.26,.037,.03],[.45,.051,.043],[.509,.05,.043],[.52,0,0]],20,(p,a,j)=>{p.f*=.85+.18*sin(14*a+j*.23)})
  for(let i=0;i<9;i++){
    const y=.046+.013*i
    grip.loft(i%3?0x383633:0x514431,[[y,.023,.022],[y+.01,.024,.023],[y+.013,.023,.022]],12)
  }
  for(const y of [.27,.37,.47]){
    const r=.04+(y-.27)*.088
    collars.loft(0x71675b,[[y-.011,r-.004,r-.009],[y-.01,r,r-.004],[y+.016,r,r-.004],[y+.019,r-.005,r-.009]],20)
    for(let j=0;j<4;j++){
      const u=cos(j*PI/2+y*9),v=sin(j*PI/2+y*9)
      collars.cord(0xada99a,[u*r*.87,y,v*r*.87],[u*r*1.16,y+.002,v*r*1.16],.007,.007,6)
    }
  }
  club.add(grip.finish('cloth'),collars.finish('steel'))
  return club
}
function hatchet() {
  const axe=new T.Group(), haft=new Skin(), head=new Skin();
  const ash=0xb98958, scuff=0x725139;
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
    haft.loft(i===2||i===3?cuff:0x40362b,
      [[y,w,d,0,z,.53],[y+.002,w+.001,d+.001,0,z],[y+.0049,w,d,0,z,.67]],
      24,(p,a)=>{p.y+=.002*sin(a)-.001*cos(a);});
  }
  for(let i=0;i<3;i++) {
    haft.cord(i===1?trim:cuff,[-.016+i*.004,.239,.035],[.003+i*.004,.18,.035],.002,.002,6);
  }
  const iron=0x4b4b44, paint=0x9e4926;
  head.profile(iron,[[.071,.338,.023],[.066,.281,.022],[.014,.276,.024],
    [-.021,.269,.022],[-.052,.257,.017],[-.089,.23,.01],
    [-.104,.274,.01],[-.114,.31,.01],[-.113,.35,.01],[-.026,.339,.023]],.024);
  head.profile(0x6a6960,[[.074,.336],[.072,.284],[.066,.28],[.064,.337]],.0234);
  head.profile(0x888881,[[.075,.334],[.074,.285],[.072,.284],[.073,.336]],.0222);
  const edge=[[-.113,.35,-.134,.355],[-.114,.31,-.134,.315],
              [-.104,.274,-.126,.27],[-.089,.23,-.104,.216]];
  for(const side of [-1,1]){
    for(let i=0;i<edge.length-1;i++) {
      const [z,y,ze,ye]=edge[i], [z2,y2,ze2,ye2]=edge[i+1];
      head.patch(0x9e9f98,[[side*.01,y,z],[side*.01,y2,z2],[0,ye2,ze2],[0,ye,ze]],1-i*.14);
      head.cord(0xddd9bd,[0,ye,ze],[0,ye2,ze2],.00095,.00071,5);
    }
    head.profile(paint,[[.064,.337],[.062,.283],[.043,.281],[.026,.278],[.018,.282],
      [-.018,.273],[-.017,.303],[-.02,.338],[.028,.337]],.001,side*.0234);
    for (let i=0;i<90;i++) {
      const y=.285+.05*abs(sin(i*13.94));
      const z=-.011+.07*abs(cos(i*38.11));
      const x=side*.02448, w=.001+.004*abs(cos(i*.3));
      head.patch(i%4?iron:silver,[[x,y,z],[x,y+w,z-w],[x,y+w,z-.32*w]]);
    }
    head.oval(0x383a33,side*.024,.302,.009,.0014,.008,.008,14,6);
    head.oval(0x858070,side*.025,.302,.009,.0013,.006,.006,12,5);
    head.cord(0x433831,[side*.026,.306,.006],[side*.026,.298,.012],.00065,.00065,4);
  }
  head.cord(iron,[0,.345,-.01],[0,.345,.028],.003,.003);
  axe.add(haft.finish('cloth'),head.finish('steel'));
  return axe;
}

function pistol() {
  const root=new T.Group(), frame=new Skin(), upper=new Skin(), clip=new Skin();
  const blue=0x40444a, wear=0x737472;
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
      upper.cord(0x202326,[s*.016,.051,z-.007],[s*.016,.075,z],.00143);
      upper.cord(wear,[s*.016,.051,z-.0052],[s*.016,.075,z+.0018],.00042);
    }
    upper.profile(dark,[[.023,.077],[.023,.088],[.014,.087],[.011,.077]],.0054,s*.008);
    upper.oval(0xf0edc6,s*.008,.083,.023,.0016,.0016,.0008,9,5);
    upper.cord(wear,[s*.012,.078,.023],[s*.012,.078,-.165],.00055);
    upper.cord(0x22252a,[s*.015,.048,.025],[s*.015,.048,-.166],.001);
  }
  // Slab sides with continuous chamfers, exposed barrel and rear slide plate.
  upper.loft(blue,[[.047,.016,.096,0,-.07,.66],[.051,.016,.096,0,-.07],
    [.073,.016,.096,0,-.07],[.078,.012,.096,0,-.07]],4,
    (p,a,j)=>{
      const x=sin(a+PI/4)>0?1:-1,z=cos(a+PI/4)>0?1:-1;
      p.x=x*(j===3?.012:.016);
      p.z=z*.096-.07;
    });
  upper.patch(blue,[[-.012,.078,.026],[.012,.078,.026],[.012,.078,-.166],[-.012,.078,-.166]]);
  upper.patch(0x212320,[[-.011,.05,.0261],[.011,.05,.0261],[.011,.073,.0261],[-.011,.073,.0261]]);
  for(let i=0;i<4;i++) upper.cord(wear,[-.009,.052+i*.003,.0264],[.009,.052+i*.003,.0264],.00052);
  upper.profile(0x24272b,[[-.145,.078],[-.15,.086],[-.157,.086],[-.159,.078]],.0022);
  upper.oval(0xe9b75e,0,.083,-.147,.0013,.002,.0016,8,5);
  upper.profile(wear,[[-.038,.0781],[-.039,.079],[-.076,.079],[-.076,.0781]],.009);
  frame.cord(blue,[0,.061,-.092],[0,.061,-.169],.009,.009,18);
  clip.profile(0x313634,[[.013,.019],[.033,-.073],[-.011,-.075],[-.024,.019]],.0127);
  clip.profile(dark,[[.034,-.068],[.036,-.076],[.032,-.08],[-.021,-.078],[-.021,-.067]],.018);
  const slide=upper.finish('steel'),mag=clip.finish('steel');
  root.add(frame.finish('steel'),slide,mag);
  return {root,slide,mag};
}

// A closed right hand or an open left hand. The thumb crosses the haft,
// each finger has distinct knuckle and distal pads.
function glove(open=false) {
  const m=new Skin(), hide=0x504538;
  m.loft(leather,[[-.06,.026,.027,.023,.026,.6],[-.046,.032,.039,.022,.024],
    [-.022,.032,.046,.025,.018],[.006,.03,.051,.028,.007],
    [.027,.028,.047,.032,.004],[.04,.023,.034,.032,.003],[.046,0,0,.03,0]],18,
    (p,a,j)=>{p.f*=.93+.13*sin(a*6+j);});
  for(let i=0;i<4;i++){
    const y=.029-i*.021;
    const z=-.037+.005*abs(1-i);
    m.oval(hide,.031,y,z,.027,.013,.016,12,8);
    m.oval(0x342e25,.045,y,z+.019,.013,.011,.019,12,6);
    const x=open?.03:-.023;
    const tip=open?-.115:.005;
    m.cord(leather,[.032,y,z],[x,y,open?-.083:z+.001],.013,.011,10);
    m.oval(hide,x,y,open?-.083:z,.013,.011,.012,12,6);
    m.cord(hide,[x,y,open?-.084:z],[open?x-.005:-.03,y,tip],.011,.01,10);
    m.oval(hide,open?x-.005:-.03,y,tip,.011,.011,.014,11,6);
    if(!open) m.cord(trim,[.035,y-.01,z],[.006,y-.01,open?-.07:z],.00092);
  }
  m.oval(hide,.007,.006,.04,.036,.027,.024,14,8,.26);
  m.cord(hide,[.005,.014,.048],[-.025,.033,.024],.022,.014,12);
  m.oval(hide,-.023,.032,.024,.017,.014,.017,12,6);
  m.cord(hide,[-.024,.033,.026],[-.031,.02,-.009],.014,.012,11);
  m.oval(hide,-.031,.02,-.008,.012,.013,.014,11,6);
  for(let i=0;i<5;i++) {
    m.cord(i===3?trim:cuff,[.016-i*.006,.031,.061-i*.003],
      [.014-i*.006,.032,.06-i*.003],.00083,.00074);
  }
  const mesh=m.finish('cloth');
  if(open) mesh.scale.x=-1;
  return mesh;
}

function sleeve() {
  const m=new Skin();
  const rows=[
    [-.017,.033,.031,0,0,.44],[.004,.038,.033],[.024,.04,.035],
    [.026,.043,.037,0,0,.62],[.048,.043,.038],[.052,.054,.056],
    [.068,.06,.062],[.081,.061,.064,0,0,.6],[.09,.065,.071],
    [.116,.067,.068],[.138,.062,.064,0,0,.64],[.167,.067,.069],
    [.221,.076,.073],[.249,.07,.074,0,0,.76],[.266,.072,.08],
    [.302,.083,.081],[.346,.086,.09],[.39,.087,.094]
  ];
  m.loft(cloth,rows,28,(p,a,j)=>{
    if(j<3) p.col=leather;
    if(j===3||j===4) p.col=trim;
    if(j===6) p.col=cuff;
    if(j>4) pleats(p,a,j,1,.48);
    if(j>5&&abs(sin(a-.21))<.08) p.f*=.5;
  });
  for(let i=0;i<26;i++) {
    const a=tau*i/26;
    m.cord(cuff,[.043*sin(a),.04,.038*cos(a)],[.043*sin(a+.12),.04,.038*cos(a+.12)],.00056,.00056,4);
  }
  return m.finish('cloth');
}


// Rubber-sealed field watch. The LCD and a pencil ammunition tally share one
// texture updated only while inspecting the wrist, never once per frame.
function watch() {
  const root=new T.Group();
  const m=new Skin();
  const band=(color,w,h,z,bevel=.008) => {
    const a=[[-w+bevel,h],[w-bevel,h],[w,h-bevel],[w,-h+bevel],
      [w-bevel,-h],[-w+bevel,-h],[-w,-h+bevel],[-w,h-bevel]];
    m.patch(color,a.map(([x,y])=>[x,y,z]));
    for(let i=0;i<8;i++){
      const [x,y]=a[i], [x1,y1]=a[(i+1)%8];
      m.patch(color,[[x,y,z],[x1,y1,z],[x1,y1,z-.024],[x,y,z-.024]],.65);
    }
  };
  band(dark,.023,.052,-.008);
  band(0x292a26,.043,.034,.011);
  band(0x626463,.041,.032,.013);
  band(0x191c19,.039,.03,.015);
  for(const s of [-1,1]) for(const t of [-1,1]){
    m.oval(0x909086,.033*s,.024*t,.015,.002,.002,.001,10,5);
    m.cord(dark,[.033*s-.0012,.024*t-.0012,.016],[.033*s+.0012,.024*t+.0012,.016],.00041);
    m.cord(silver,[.043*s,.015*t,.003],[.045*s,.015*t,.003],.003,.003,10);
  }
  const canvas=document.createElement('canvas');
  canvas.width=320; canvas.height=192;
  const ctx=canvas.getContext('2d'), tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(.064,.0384),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  face.position.z=.0152;
  root.add(m.finish('steel'),face);
  let old='';
  function paint(minutes,rounds,reserve) {
    const t=Math.floor(minutes);
    const signature=[t,rounds,reserve].join('/');
    if(signature===old) return;
    old=signature;
    const digits=n=>String(n).padStart(2,'0');
    ctx.fillStyle='#c9d4ad'; ctx.fillRect(0,0,320,192);
    ctx.fillStyle='#172421'; ctx.textAlign='center';
    ctx.font='bold 94px monospace';
    ctx.fillText(digits(Math.floor(t/60)%24)+':'+digits(t%60),160,91);
    ctx.fillRect(14,107,292,4);
    ctx.font='bold 56px monospace';
    ctx.fillText(digits(rounds)+' / '+digits(reserve),178,170);
    ctx.fillRect(20,141,18,27); ctx.fillRect(18,171,22,5);
    ctx.beginPath(); ctx.arc(29,137,8,PI,2*PI); ctx.fill();
  }
  return {root,paint(...args){const last=old;paint(...args);if(last!==old)tex.needsUpdate=true;}};
}

function lowerBody() {
  const m=new Skin(), hips=m.bone('Pelvis',null,0,.89,0);
  const legs=[-1,1].map(s=>trousers(m,hips,1,s,true));
  m.bind(hips);
  m.loft(cloth,[[.852,.196,.157],[.876,.213,.158],[.923,.193,.144],
    [1.047,.185,.151],[1.132,.169,.142],[1.184,.183,.152,.002,0,.77],[1.255,.188,.149],[1.26,0,0]],20,
    (p,a,j)=>pleats(p,a,j,0));
  m.loft(trim,[[.946,.201,.156],[.952,.204,.159],[1,.204,.157],[1.004,.191,.152]],20);
  m.patch(brass,[[-.031,.995,.162],[.031,.995,.162],[.031,.951,.162],[-.031,.951,.162]]);
  const mesh=m.finish('cloth');
  mesh.rotation.y=PI;
  return {mesh,legs};
}

const right=V(1,0,0),up=V(0,1,0),wrist=V(),elbow=V(),grip=V(.023,-.029,.052);
function fitSleeve(sleeve,hand,x,y,z) {
  wrist.copy(grip).multiply(hand.scale).applyQuaternion(hand.quaternion).add(hand.position);
  sleeve.position.copy(wrist);
  elbow.set(x,y,z).sub(wrist);
  sleeve.scale.y=elbow.length()/.36;
  sleeve.quaternion.setFromUnitVectors(up,elbow.normalize());
}

export function createBody(camera) {
  const body=new T.Group(), hand=new T.Group(), left=new T.Group();
  const axe=hatchet(), club=cudgel(), gun=pistol(), rightCoat=sleeve(), leftCoat=sleeve();
  const dial=watch(), lower=lowerBody(), offhand=glove(true);
  hand.add(axe,club,gun.root,glove());
  left.add(offhand);
  // Keep the equipment clear of near walls while preserving its angular size.
  const viewModel=new T.Group();
  viewModel.scale.setScalar(.43);
  viewModel.add(hand,left,rightCoat,leftCoat,dial.root);
  body.add(viewModel,lower.mesh);
  camera.add(body);

  let beforeYaw=0, beforePitch=0, swayX=0, swayY=0, cycle=0, walk=0;
  let lastWeapon='', swap=0;
  function update({
    dt=.016,time=0,speed=0,attack=0,reload=0,aim=0,weapon='axe',
    interact=0,pitch=0,yaw=0,eye=1.63,recoil=0,inspect=0,minutes=0,
    rounds=0,reserve=0,hidden=false,empty=false
  }) {
    body.visible=!hidden;
    hand.visible=rightCoat.visible=!empty;
    if(hidden) return;
    const gunOut=weapon==='gun';
    if(lastWeapon && lastWeapon!==weapon) swap=.15;
    lastWeapon=weapon;
    swap=max(0,swap-dt);
    const step=1-Math.exp(-dt*9);
    walk=mix(walk,clamp(speed/1.8),step);
    cycle+=dt*speed*PI/.78;
    swayX=mix(swayX,T.MathUtils.clamp((yaw-beforeYaw)/max(dt,.002),-4,4)*.006,step);
    swayY=mix(swayY,T.MathUtils.clamp((pitch-beforePitch)/max(dt,.002),-4,4)*.005,step);
    beforeYaw=yaw;
    beforePitch=pitch;
    const run=clamp((speed-2.1)/2.9), breathing=sin(time*2.27)*.003;
    const touch=sin(PI*interact), rack=sin(PI*reload);
    const cock=gunOut?0:smooth(attack/.21)-smooth((attack-.19)/.25);
    const cut=gunOut?0:smooth((attack-.22)/.34)-smooth((attack-.56)/.44);
    const footprint=min(1,camera.aspect/.95);
    const ready=gunOut?aim*(1-rack):0;
    const bounce=sin(cycle)*walk;
    const strafe=(swayX+.013*bounce)*(1-.95*ready);
    const bob=(breathing-.009*abs(bounce)-swayY)*(1-.95*ready);
    const lift=inspect*.56+touch*.09+swap*1.8;
    const distance=.433+max(0,.92-camera.aspect)*.18;
    const x=(gunOut?.17:.287)*footprint+(gunOut?0:.065*(1-footprint));
    hand.position.set(
      mix(x,0,ready)+strafe+footprint*(cock*.09-cut*.16-rack*.10),
      mix(gunOut?-.192:-.357-.13*(1-footprint)*(1-cut),-.084,ready)+bob-lift-.047*run+.16*cock+.179*cut+.115*rack+.017*recoil,
      -distance+.079*run+.083*cock-.19*cut+.05*rack+.067*recoil
    );
    hand.rotation.set(
      (gunOut?.06*(1-ready):-.27)+.028*walk*cos(cycle)+.31*recoil-.52*run+.31*rack+.84*cock-.81*cut,
      (gunOut?.132*(1-ready):.78)+strafe*2+.67*rack-.63*cut,
      (gunOut?-.045*(1-ready):-.1)+.06*bounce-.37*run+.73*rack-.47*cock+.26*cut,'YXZ'
    );
    axe.visible=weapon==='axe';
    club.visible=weapon==='club';
    gun.root.visible=gunOut;
    gun.slide.position.z=.055*recoil;
    gun.mag.position.y=-.107*sin(reload*PI)**4;
    gun.mag.position.z=-gun.mag.position.y*.16;
    fitSleeve(rightCoat,hand,.241,-.43,.054);

    const hold=inspect;
    left.visible=leftCoat.visible=hold>0||rack>0||touch>0;
    dial.root.visible=hold>0;
    if(left.visible) {
      const reach=max(hold,rack,touch);
      left.position.set(
        -.151+.249*hold+.242*rack+.085*touch,
        -.485+.457*hold+.294*rack+.39*touch,
        -.35+.091*hold-.055*rack-.262*touch
      );
      left.rotation.set(-.4+hold*.5,-1.35*hold-.33*touch,-.28*hold+.93*rack);
      fitSleeve(leftCoat,left,-.309,-.298+.176*hold,-.054-.206*hold);
      if(hold>0) {
        dial.root.position.set(-.164+.158*hold,-.462+.414*hold,-.286+.101*hold);
        dial.root.rotation.set(-.23,.04,.22);
        dial.paint(minutes,rounds,reserve);
      }
      leftCoat.visible=reach>.03;
    }

    // Remove pitch only from the legs. Their soles stay on the ground while
    // the torso compresses for a crouch and the view tilts independently.
    lower.mesh.visible=pitch<-.33;
    if(lower.mesh.visible) {
      lower.mesh.rotation.set(-pitch,PI,0,'XYZ');
      lower.mesh.position.set(0,-eye,.268).applyAxisAngle(right,-pitch);
      const bend=clamp((1.59-eye)/.52);
      lower.mesh.scale.y=1-.23*bend;
      lower.legs.forEach((leg,i)=>gait(leg,cycle+PI*i,walk,.9,bend*1.16));
    }
  }
  update({});
  return {update};
}
