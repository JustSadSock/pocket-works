// The ceramic company. Each moving part is a little hand-painted sculpture on
// a pivot. The parametric patterns are also the source for the baked meshes:
// no downloaded textures, no per-frame tessellation, one batch per joint.
import * as T from './three.js';

const {PI, sin, cos, pow, sqrt, max, min, abs} = Math;
const tau=PI*2, sides=[-1,1], V=T.Vector3;
const clay=0xe3a252, cream=0xffefcc, chalk=0xfff9ea, cobalt=0x173696,
  red=0xed3620, blue=0x1271c7, ink=0x231327, brass=0xffb21a, copper=0xa34514;
// A single tile of scattered iron flecks and cloudy slip, shared by the cast.
function salts() {
  const n=128, a=new Uint8Array(n*n*4);
  let seed=715;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const id=(x+n*y)*4;
    const v=225+random()*17+sin(x*tau*7/n+cos(y*3*tau/n))*8+sin(y*tau*4/n)*5;
    a.set([v,v,v,255],id);
  }
  for(let i=0;i<260;i++) {
    const x=random()*n,y=random()*n,r=.32+1.4*random()**6;
    for(let j=Math.floor(y-r);j<=y+r;j++) for(let k=Math.floor(x-r);k<=x+r;k++) {
      if((k-x)**2+(j-y)**2>r*r) continue;
      a.set([168,114,76,255],((k+n)%n+(j+n)%n*n)*4);
    }
  }
  const tex=new T.DataTexture(a,n,n,T.RGBAFormat);
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.needsUpdate=true;
  return tex;
}
const glaze = new T.MeshStandardMaterial({vertexColors:true, map:salts(),roughness:.29, metalness:.04});
glaze.name='Salt glaze';
const cache=new Map(), colors=new Map();
function color(hex) {
  if(!colors.has(hex)) colors.set(hex, new T.Color(hex));
  return colors.get(hex);
}

// Poles are joined. A few slight variations in the slip keep the large smooth
// highlights intact while giving the recesses a darker kiln-fired edge.
class Workshop {
  positions=[]; tint=[]; faces=[];
  seed=131;
  random() {
    this.seed=Math.imul(this.seed,1664525)+1013904223|0;
    return (this.seed>>>0)/4294967296;
  }
  surface(w,h,tint,shape,closed=true,flip=false) {
    const id=this.positions.length/3, n=closed?w:w+1;
    for(let j=0;j<=h;j++) {
      const v=j/h;
      for(let i=0;i<n;i++) {
        const u=i/w,[x,y,z,s=1]=shape(u,v);
        this.positions.push(x,y,z);
        const c=color(typeof tint==='function'?tint(u,v):tint);
        const value=s*(.96+.19*this.random());
        this.tint.push(c.r*value,c.g*value,c.b*value);
        if(j<h && i<w) {
          const a=id+i+j*n, b=id+(i+1)%n+j*n;
          if(flip) this.faces.push(a,b,a+n,b,b+n,a+n);
          else this.faces.push(a,a+n,b,b,a+n,b+n);
        }
      }
    }
  }
  drop(c,x,y,z,rx,ry,rz,w=12,h=8,taper=0,tilt=0) {
    this.surface(w,h,c,(u,v)=>{
      const t=u*tau, f=PI*(v-.5), k=sin(f), r=cos(f)*(1+taper*k);
      const a=rx*r*cos(t), b=ry*k;
      return [x+a*cos(tilt)-b*sin(tilt), y+b*cos(tilt)+a*sin(tilt), z+rz*r*sin(t), .87+.23*k];
    });
  }
  // Thrown pottery, rings described from foot to lip, each with a wash value.
  wheel(c,x,z,rings,w=28) {
    this.surface(w,rings.length-1,c,(u,v)=>{
      const [y,r,s=1]=rings[Math.round(v*(rings.length-1))];
      return [x+r*cos(tau*u),y,z+r*sin(tau*u),s];
    });
  }
  // Parallel transport frame along a curved stroke. A fourth control value
  // specifies the radius at a point, so a stroke can taper to a sharp tip.
  sweep(c,knots,w=9,steps=knots.length*2,flat=1) {
    const path=new T.CatmullRomCurve3(knots.map(p=>new V(p[0],p[1],p[2])));
    let n=new V(1,0,0), centre,b,r,s;
    this.surface(w,steps,c,(u,v)=>{
      if(u===0) {
        const t=path.getTangent(v);
        if(Math.abs(n.dot(t))>.96) n.set(0,1,0);
        if(Math.abs(n.dot(t))>.96) n.set(0,0,1);
        b=new V().crossVectors(n,t).normalize();
        n.crossVectors(t,b);
        centre=path.getPoint(v);
        const f=v*(knots.length-1), i=Math.floor(f), a=knots[i],d=knots[min(i+1,knots.length-1)];
        r=a[3]+(d[3]-a[3])*(f-i);
        s=(a[4]??1)+((d[4]??1)-(a[4]??1))*(f-i);
      }
      const a=cos(u*tau)*r,l=sin(u*tau)*r*flat;
      return [centre.x+a*n.x+l*b.x,centre.y+a*n.y+l*b.y,centre.z+a*n.z+l*b.z,s*(.94+.18*(cos(tau*u)*n.y+sin(tau*u)*b.y))];
    });
  }
  bake() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.tint,3));
    g.setIndex(this.faces);
    const uv=[];
    for(let i=0;i<this.positions.length;i+=3){
      const x=this.positions[i],y=this.positions[i+1],z=this.positions[i+2];
      uv.push(2.3*x+1.33*z,2.3*y-.72*z);
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

function joint(parent,name,x=0,y=0,z=0) {
  const j=new T.Bone();
  j.name=name;
  j.position.set(x,y,z);
  parent.add(j);
  return j;
}
function batch(parent,id,build) {
  if(!cache.has(id)) {
    const mold=new Workshop();
    build(mold);
    const g=mold.bake();
    g.name=id;
    cache.set(id,g);
  }
  const m=new T.Mesh(cache.get(id),glaze);
  m.castShadow=m.receiveShadow=true;
  m.name=id;
  parent.add(m);
}

// Every actor keeps its own weights. A quick answer can interrupt a previous
// gesture; the brows lead, while the carapace settles behind the dialogue.
const moods=['sad','angry','shock','calm'];
function expression() {
  const face={sad:0,angry:0,shock:0,calm:0,lean:0};
  let last;
  return (mood,t)=>{
    const dt=t-last;
    last=t;
    // The reduced-motion clock is stationary, so snap to the requested pose.
    const smooth=dt>0&&dt<.25&&mood;
    const weight=smooth?1-Math.exp(-dt*22):1;
    for(const k of moods) face[k]+=((mood===k?1:0)-face[k])*weight;
    const lean=face.sad*.145+face.angry*.046-face.shock*.123;
    face.lean+=(lean-face.lean)*(smooth?1-Math.exp(-dt*14):1);
    return face;
  };
}

function eye(parent,x,y,z,r,coat,side,arch) {
  const eye=joint(parent,'Glance',x,y,z);
  batch(eye,'Eye '+coat,g=>{
    // Porcelain eyelid, ivory sclera, dark wide iris with two kiln glints.
    g.drop(coat,0,0,-.07,1.06,1.12,.95,16,10);
    g.drop(chalk,0,0,.271,1,1.07,.94,24,14);
    g.drop(ink,0,.03,1.02,.625,.705,.28,18,12);
    g.drop(0xffffff,-.185,.32,1.27,.167,.174,.054,8,5);
    g.drop(cream,.26,-.18,1.27,.065,.07,.046,7,4);
  });
  // The lid sweeps over the iris instead of flattening the entire eye.
  const shutter=joint(eye,'Lid',0,0,.209);
  batch(shutter,'Lid '+coat,g=>{
    g.surface(18,8,coat,(u,v)=>{
      const a=u*tau,p=v*PI/2,r=1.233*cos(p);
      return [r*sin(a),1.233*sin(p),r*cos(a)];
    },true,true);
  });
  const brow=joint(eye,'Brow');
  batch(brow,'Brow '+(arch??ink),g=>{
    g.sweep(arch??ink,[[-.92,-.051,-.36,.027],[-.53,.092,-.081,.132],
      [0,.152,.018,.154],[.55,.102,-.081,.127],[.932,-.062,-.381,.018]],8,12);
  });
  return (yaw,pitch,lid,{sad,angry,shock,calm})=>{
    const squint=.068*sad+.25*angry-.118*shock;
    const roll=side*(.425*angry-.213*sad);
    eye.rotation.set(-pitch+.27*sad+.18*angry-.086*shock,yaw,roll,'YXZ');
    eye.scale.set(r,r*(1-squint)*(1-.155*lid),r);
    shutter.visible=lid>.028;
    shutter.rotation.x=PI*(lid-.5);
    const heavy=arch===cream;
    brow.visible=!!arch||sad+angry+shock+calm>.025;
    brow.position.set(0,.764-.41*angry+.139*shock-.066*sad,.783+.25*angry-.17*shock+.224*lid);
    brow.rotation.z=side*(-.33*sad+.18*angry+.024*calm);
    const pressure=min(1,3*(sad+angry+shock)+.46*calm);
    brow.scale.set(heavy?1.23:.94,heavy?1.88:arch?1:pressure,heavy?1.22:1);
  };
}

function smile(parent,w) {
  const s=joint(parent,'Smile');
  batch(s,'Smile',g=>{
    const lip=(u,v,d)=>{
      const a=u*2-1;
      return [a,.48*a*a-.04-(1-v)*.94*pow(max(0,1-a*a),.63),d-.22*a*a];
    };
    g.surface(16,4,0x391123,(u,v)=>lip(u,v,0),false,true);
    g.surface(11,4,0xf16a57,(u,v)=>{
      const x=u*2-1;
      return lip(.425+x*.25,v*.32*sqrt(max(0,1-x*x)),.023);
    },false,true);
  });
  // Project each viseme back onto the curved shell of the head. This keeps
  // the corners of a wide smile glued to the cheeks in profile.
  const mesh=s.children[0], base=mesh.geometry.attributes.position.array;
  mesh.geometry=mesh.geometry.clone();
  const pos=mesh.geometry.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  mesh.castShadow=false;
  mesh.receiveShadow=false;
  return (t,a,hit,talk,{sad,angry,shock,calm})=>{
    const joy=1-sad-angry-shock-calm;
    const syllable=talk*(.78+.61*sin(t*26));
    const open=joy*(.65+.08*sin(t*2.5)+.15*a)+.24*sad+.33*angry+.86*shock+.14*calm+.37*syllable;
    const breadth=(1-.143*sad-.057*angry-.52*shock-.182*calm)*(1-.38*hit);
    const corner=.48*open*joy-.412*sad-.212*angry+.014*calm;
    const lift=.067*sad-.112*angry-.16*calm-.19*shock;
    for(let i=0;i<base.length;i+=3){
      const u=base[i],x=u*w*breadth;
      const row=base[i+1]-.48*u*u+.04;
      const y=.012+w*(row*open+corner*u*u+lift+.466*shock*sqrt(max(0,1-u*u)));
      const lip=base[i+2]+.22*base[i]*base[i];
      pos.setXYZ(i/3,x,y,.21*sqrt(max(.04,1-(x/.251)**2-(y/.195)**2))+.006+lip*.13);
    }
    pos.needsUpdate=true;
  };
}

// The same arched cross-window follows the curvature of both houses.
function windowPane(g,place) {
  const arch=(u,v)=>{
    const x=u*2-1;
    return [x,-1+v*(1.36+.81*sqrt(max(0,1-x*x)))];
  };
  for(const [c,r,d] of [[0x693112,1.18,.001],[0xffc53e,.95,.004]]) {
    g.surface(20,6,c,(u,v)=>{
      const [x,y]=arch(u,v);
      return [...place(x*r,y*r,d),.59+.64*sin(v*PI)];
    },false,true);
  }
  const line=(p,q,r,c=0x693112)=>{
    const knots=[];
    for(let i=0;i<=8;i++) knots.push([...place(p[0]+(q[0]-p[0])*i/8,p[1]+(q[1]-p[1])*i/8,.007),r]);
    g.sweep(c,knots,6,8);
  };
  line([0,-1],[0,1.3],.011);
  line([-1,.15],[1,.15],.012);
  line([-1.21,-1],[1.21,-1],.015);
}

// Raised cobalt brush strokes around the earthenware shell.
function flowers(g,point,t,s,scale=1,petals=6) {
  for(let j=0;j<petals;j++) {
    const a=j*tau/petals;
    const coords=(x,y,d)=>point(t+scale*(x*cos(a)-y*sin(a)),s+scale*(y*cos(a)+x*sin(a)),d);
    g.surface(5,6,cobalt,(u,v)=>[...coords(.05+.31*v,(u-.5)*.17*pow(sin(v*PI),.6),.004),.84+.26*sin(v*PI)],false);
  }
  g.drop(brass,...point(t,s,.004),.02,.021,.02,8,5);
}

function snail(g) {
  const point=(t,s,d=0)=>{
    const r=(1+.025*sin(8*t+.6*s))*cos(s);
    return [(.332+d)*r*sin(t),.327+(.327+d)*sin(s),(.342+d)*r*cos(t)];
  };
  g.surface(56,28,cream,(u,v)=>[...point(u*tau,(v-.5)*PI),.73+.42*v+.056*sin(u*8*tau)],true,true);
  for(const sign of sides) {
    // The visible coils increase both in throw and relief.
    const coil=[];
    for(let i=0;i<=60;i++) {
      const f=i/60,a=f*2.05*tau-1.2,r=.282*pow(f,1.24);
      coil.push([sign*(.364-.188*f*f),.325+r*sin(a)*.804,r*cos(a)-.01,.022+.088*f,.9+.11*sin(a)]);
    }
    coil[0][3]=0;
    coil[coil.length-1][3]=0;
    g.sweep(clay,coil.map(([x,y,z,r])=>[x-.035*sign,y,z,r*1.12]),9,65);
    g.sweep(cream,coil,14,80);
    for(let j=0;j<2;j++) {
      const theta=(j?PI:0)+sign*.62;
      flowers(g,point,theta,.53,.99);
      flowers(g,point,theta-sign*.19,-.23,.67,5);
      g.sweep(cobalt,[ [...point(theta-sign*.25,-.24,.003),.003],[...point(theta-sign*.18,.03,.003),.008],[...point(theta,.29,.003),.004]],5,10);
    }
  }
  flowers(g,point,.03,1.05,1.15);
  for(const t of [0,PI]) windowPane(g,(x,y,d)=>point(t+x*.27,.13+y*.3,d));
  g.wheel(copper,0,0,[[.001,0,.3],[.002,.171,.61],[.036,.183],[.061,.171,.7]],24);
  g.wheel(copper,0,-.112,[[.56,.077,.51],[.68,.055],[.72,.077],[.745,.062],[.745,0,.33]],16);
  g.wheel(cream,0,-.112,[[.572,.074,.6],[.67,.064],[.69,.057,.75]],16);
  g.wheel(cobalt,0,-.112,[[.678,.062],[.688,.08],[.7,.078],[.71,.063]],16);
}

function mailbox(g) {
  g.wheel(0xf8ab14,0,0,[
    [.004,0,.51],[.004,.28,.52],[.027,.313,.79],[.052,.32],[.077,.31,.8],
    [.081,.296,.7],[.11,.304],[.39,.31],[.432,.31,.65],[.45,.31,.74],
    [.468,.355],[.484,.36],[.507,.354],[.517,.337],[.558,.31],
    [.613,.216],[.642,.131],[.647,.047,.69],[.668,.048,.73],
    [.68,.075],[.697,.095],[.734,.088],[.762,.064],[.774,0]
  ],36);
  g.wheel(copper,0,0,[[.424,.31],[.439,.33],[.456,.33],[.463,.31]],36);
  g.wheel(cream,0,0,[[.468,.353],[.472,.358],[.478,.358]],36);
  g.wheel(copper,0,0,[[.636,.143],[.649,.132],[.653,.061]],24);
  g.wheel(cream,0,0,[[.565,.303],[.575,.289],[.582,.273]],36);
  for(let i=0;i<14;i++){
    const t=i*tau/14;
    g.drop(cream,.222*cos(t),.609,.222*sin(t),.015,.01,.015,7,4);
  }
  for(const t of [0,PI,PI/2,-PI/2]) {
    const place=(x,y,d)=>[(.306+d+.019*y)*sin(t+x),y,(.306+d+.019*y)*cos(t+x)];
    if(t===0||t===PI) {
      const panel=(c,r,lo,hi,d)=>g.surface(18,3,c,(u,v)=>[...place(r*(2*u-1),lo+v*(hi-lo),d),.7+.28*v],false,true);
      panel(copper,.62,.296,.404,.003);
      panel(brass,.605,.3,.4,.006);
      panel(ink,.54,.312,.38,.009);
      panel(copper,.54,.08,.264,.005);
      panel(chalk,.518,.091,.26,.01);
      for(const side of sides) {
        const line=[];
        for(let j=0;j<=8;j++) line.push([...place(side*j/16,.161+j*.012,.015),.007]);
        g.sweep(0xc3792c,line,6,9);
      }
      g.drop(red,...place(0,.16,.022),.025,.022,.016,10,6);
    } else windowPane(g,(x,y,d)=>place(x*.33,.243+y*.119,d+.002));
  }
}

export function house(i) {
  const h=new T.Group();
  h.name=i?'Post office':'Delft shell';
  batch(h,h.name,i?mailbox:snail);
  return h;
}


// On the claws, two distinct jaw arcs close around a hollow centre. The
// moving finger pivots from the palm rather than sliding across the wrist.
function pincer(parent,side,c,x,y,z,scale=1) {
  const arm=joint(parent,'Reach',x,y,z);
  arm.scale.set(side*scale,scale,scale);
  const finger=joint(arm,'Pinch',.127,.008,.122);
  batch(arm,'Palm '+c,g=>{
    g.sweep(c,[[0,0,0,.032,.4],[.102,-.028,.022,.046,.66],[.145,-.01,.075,.041]],10,6);
    g.sweep(c,[[.122,-.015,.043,.009,.5],[.15,.004,.084,.065,.81],
      [.164,.019,.152,.095],[.181,.037,.202,.076],[.175,.04,.259,.046],
      [.139,.039,.302,.019],[.114,.03,.316,0,1.62]],14,17);
    g.drop(cream,.256,.031,.167,.003,.012,.012,7,4);
    g.drop(cream,.247,.049,.192,.004,.007,.007,7,4);
  });
  batch(finger,'Grip '+c,g=>{
    g.sweep(c,[[.018,0,0,.035,.6],[-.015,-.011,.042,.052,.92],
      [-.039,-.018,.089,.042],[-.055,-.007,.137,.023],[-.046,.002,.167,0,1.55]],10,10);
  });
  return (time,drive,raise,pinch,fold=0)=>{
    arm.rotation.set(.13-.12*drive-.89*raise,side*(.065+.16*drive-.33*raise-fold),side*(.13+.17*raise));
    arm.position.y=y+.012*sin(time*3.9+side)+raise*.041;
    finger.rotation.y=-.51+.08*drive+.62*pinch;
  };
}

function feet(parent,c,x,y,z) {
  const legs=[];
  for(const side of sides) for(let k=0;k<3;k++) {
    const hip=joint(parent,'Scuttle',side*x,y,z+.126*k);
    hip.scale.set(side,1,1);
    const foot=joint(hip,'Tarsus',.134,-.011,0);
    batch(hip,'Leg '+c,g=>{
      g.sweep(c,[[-.05,0,0,.031,.48],[.012,-.022,0,.048,.62],[.106,.002,0,.045],[.147,-.021,0,.031]],8,6);
    });
    batch(foot,'Toe '+c,g=>{
      g.sweep(c,[[-.028,.007,0,.018],[0,0,0,.048],[.041,-.045,0,.046],
        [.066,-.103,0,.036],[.086,-.17,0,.017],[.113,-.198,0,0,1.39]],8,10);
    });
    legs.push({hip,foot,side,k});
  }
  return (phase,speed,slump)=>{
    for(const {hip,foot,side,k} of legs) {
      const a=phase+side*PI*.5+k*2.82;
      const lift=max(0,cos(a))*speed;
      hip.rotation.y=side*((1-k)*.51+sin(a)*.5*speed);
      hip.rotation.z=side*.29*lift;
      foot.rotation.z=.31*lift+.26*slump;
      hip.position.y=y-.041*slump;
    }
  };
}

export function crab(i) {
  const actor=new T.Group();
  actor.name=i?'Тюк':'Луша';
  const c=i?blue:red, cheek=i?0xc796bb:0xff9986;
  const walk=feet(actor,c,.098,.21,-.12);
  const body=joint(actor,'Carapace',0,.282,.075);
  const head=joint(body,'Nod',0,.043,.116);
  const mouth=smile(head,.113);
  const claws=sides.map(sign=>pincer(body,sign,c,sign*.174,-.051,.137,sign===1-i*2?1.01:.89));
  const stalks=sides.map(sign=>{
    const stem=joint(head,'Stalk',sign*.077,.134,.077);
    batch(stem,'Stalk '+c,g=>{
      g.sweep(c,[[0,-.034,0,.047,.54],[0,.071,.012,.038,.8],[0,.173,.028,.039],[0,.223,.027,.046,.64]],12,9);
    });
    return {stem,sign,look:eye(stem,0,.219,.029,i?.103:.1,c,sign)};
  });
  batch(body,'Abdomen '+i,g=>{
    // Segmented curled tail visible after the house has been passed along.
    g.drop(c,0,-.02,-.109,.203,.145,.239,18,10);
    for(let j=0;j<4;j++) {
      const a=.177-.026*j;
      g.drop(i?0x76bbe0:0xff8b54,.01*j*j,-.013+.004*j*j,-.227-.087*j+.015*j*j,a,a*.77,.111-.012*j,14,9);
    }
  });
  batch(head,'Face '+i,g=>{
    g.drop(c,0,0,0,.251,.195,.21,24,14);
    for(const sign of sides) {
      g.drop(cheek,sign*.147,.012,.166,.037,.028,.011,12,6);
      g.drop(cream,sign*.181,.033,.144,.009,.009,.007,7,5);
      g.drop(cream,sign*.167,.05,.151,.007,.007,.007,7,5);
    }
  });
  const socket=joint(body,'Pack',0,-.096,-.216);
  const homes=[house(0),house(1)];
  homes[1].rotation.y=PI/2;
  socket.add(...homes);
  socket.scale.setScalar(.965);
  // Drive a coordinated tripod gait. Only the stance feet remain planted;
  // the carapace leads the load, eyes soften before a pinch closes.
  const feel=expression();
  actor.userData.pose=({time:t=0,speed:v=0,house:h=i,action:a=0,hit:r=0,talk:l=0,mood}={})=>{
    const face=feel(mood,t),{sad,angry,shock,calm,lean}=face;
    const phase=t*19+i*4.3, breath=sin(t*3.84+i*1.78);
    const bounce=.022*v*abs(sin(phase));
    const recoil=.105*r;
    const blink=pow(max(0,cos(t*1.78+i*2.65+PI)),480)*(1-shock);
    const interest=sin(t*1.42+i*.93)*(.11-.087*angry-.067*shock);
    walk(phase,v,r);
    body.position.y=.282+.006*breath+bounce+.024*a-.044*r-.023*sad+.022*shock;
    body.position.z=.075-recoil+.031*angry-.038*shock;
    body.rotation.set(.073*v-.18*r-.089*a,cos(phase)*v*.074,sin(phase)*v*.063+.094*r);
    head.rotation.set(-.14-.073*l*sin(t*13)-.112*a+.27*r+lean,interest*(1-v),.036*breath+.076*l-.09*sad);
    for(const {stem,sign,look} of stalks) {
      stem.rotation.set(.14+.026*breath-.21*r-.025*a+.17*sad+.143*angry-.113*shock,0,-sign*(.214+.024*breath+.18*r-.04*a+.106*sad+.124*shock));
      look(-sign*.19+interest,.20-.09*a,max(blink,r*.78),face);
    }
    for(let n=0;n<2;n++) {
      const g=n?1:-1;
      const gesture=(a*(n===i?1:.81)+.17*r+max(0,g*sin(t*5))*l*.39)*(1-.78*sad-.63*shock-.4*angry-.39*calm);
      const lift=-.176*sad+.39*shock+.325*angry-.067*calm;
      claws[n](t,g*sin(phase)*v,gesture+lift,max(a,.91*angry+.37*sad),.29*sad+.19*angry-.314*shock);
      homes[n].visible=h===n;
    }
    socket.rotation.set(-.135+.021*breath+.058*v*cos(phase-.62)-.17*a,0,.057*v*sin(phase-.9));
    socket.position.y=-.096+.019*abs(sin(phase-.63))*v+.026*a;
    mouth(t,a,r,l,face);
  };
  actor.userData.pose();
  return actor;
}

// Street inhabitants. Eyes lead the body; external motion (tile, heading,
// hit displacement) is left to the scene, so a cutaway can reuse every pose.
function gaze(head,x,y,z,r,c,arch) {
  const eyes=sides.map(d=>eye(head,d*x,y,z,r,c,d,arch));
  return (t,hit,face,lift=.22)=>{
    const blink=max(pow(max(0,cos(t*2.03+1.67)),363)*(1-face.shock),hit*.86);
    const yaw=.16*sin(t*1.62)-.09*sin(t*3.2);
    eyes[0](yaw+.15,lift,blink,face);
    eyes[1](yaw-.15,lift,blink,face);
  };
}
function lips(head,x,y,z,w,c=0xf07250) {
  const jaw=joint(head,'Jaw',x,y,z);
  batch(jaw,'Jaw '+c,g=>{
    g.drop(c,0,0,0,.095,.074,.044,13,8);
    g.drop(ink,0,.004,.02,.078,.055,.039,13,8);
    g.drop(0xf07171,0,-.021,.054,.044,.023,.009,9,6);
  });
  return (t,a,l,{sad,angry,shock,calm})=>{
    const aperture=.57+a*.55+l*(.46+.42*sin(t*23));
    jaw.scale.set(w*(1-.214*shock+.108*angry),w*(aperture-.213*sad+.526*shock-.163*angry-.238*calm),w);
    jaw.position.y=y-.018*sad+.014*shock;
  };
}

function urchin(root) {
  const ball=joint(root,'Spindle',0,.379,0);
  const spines=joint(ball,'Bristle');
  const look=gaze(ball,.097,.081,.223,.088,0xb25074);
  const speak=lips(ball,0,-.046,.273,.73);
  batch(ball,'Шпиль',g=>{
    g.drop(0x50204d,0,0,0,.294,.287,.29,24,14);
    for(let k=0;k<13;k++) {
      const a=k*.49;
      g.drop(0x98536a,.251*sin(a),-.121,.251*cos(a),.034,.025,.037,8,5);
    }
  });
  batch(spines,'Thorns',g=>{
    for(let row=0;row<5;row++) {
      const n=[9,12,13,10,6][row];
      for(let k=0;k<n;k++) {
        const a=k*tau/n+.227*row,phi=(row-2)*.505;
        const x=sin(a)*cos(phi),y=sin(phi)*(row===0?.94:1),z=cos(a)*cos(phi);
        if(z>.66&&abs(y)<.59) continue;
        const dist=.40+.063*sin(k*2+row);
        const point=(d,r)=>[x*d,y*d,z*d,r];
        g.sweep(0x83285b,[point(.227,.054),point(.269,.065),point(.325,.04),point(dist,.002)],7,4);
        g.sweep(0xffba62,[point(dist-.043,.023),point(dist-.024,.015),point(dist+.008,.0)],7,3);
      }
    }
    g.sweep(0xff8f43,[[0,.218,0,.08],[0,.32,0,.052],[0,.456,0,0]],10,7);
  });
  return (t,a,h,l,e)=>{
    ball.rotation.x=e.lean;
    ball.rotation.z=.074*sin(2.5*t)+h*.45;
    ball.position.y=.387+.014*sin(4*t)+.065*a;
    spines.scale.setScalar(1+.031*sin(4*t)+.17*a-.19*h+.09*e.angry-.06*e.sad);
    look(t,h,e);
    speak(t,a,l,e);
  };
}

function eel(root) {
  const sea=0x127669;
  const head=joint(root,'Sway',.039,.544,.122);
  const tail=joint(root,'Whip',0,.105,-.18);
  const look=gaze(head,.114,.095,.113,.068,sea);
  const speak=lips(head,0,-.036,.255,.97,0xc28d49);
  batch(root,'Мотя',g=>{
    g.sweep(sea,[[-.10,.09,-.23,.061],[-.278,.091,-.14,.074],[-.29,.095,.061,.088],
      [-.124,.112,.206,.096],[.132,.119,.132,.11],[.219,.212,-.084,.116],
      [.128,.325,-.13,.119],[.005,.411,-.06,.122],[.018,.52,.062,.127]],14,27);
    g.sweep(0xf9c751,[[.01,.075,.28,0],[.18,.107,.185,.033],[.285,.225,-.185,.044],
      [.15,.327,-.243,.054],[.01,.424,-.19,.045],[-.004,.55,-.055,0]],7,16);
    for(let j=0;j<5;j++) g.drop(0xfeb642,-.227+j*.069,.184,.211-.021*(j-2)**2,.021,.022,.019,8,4);
  });
  batch(head,'Muzzle',g=>{
    g.drop(sea,0,.012,.041,.177,.143,.224,18,10,-.23);
    g.drop(0xf5d280,0,-.058,.122,.141,.076,.133,15,8);
    for(const d of sides) {
      g.sweep(brass,[[d*.114,.06,-.066,.029],[d*.194,.148,-.147,.047],[d*.144,.149,-.17,.028],[d*.186,.226,-.201,0]],8,8);
      g.drop(ink,d*.043,.024,.256,.015,.012,.011,7,4);
      g.sweep(0x74cc9c,[[d*.152,-.003,-.036,.036],[d*.202,.008,-.073,.06],[d*.249,.031,-.135,0]],9,7,.45);
    }
  });
  batch(tail,'Fork',g=>{
    g.sweep(sea,[[-.136,0,-.066,.059],[.085,-.016,-.114,.063],[.276,.021,-.063,.037],[.358,.069,.061,.026]],9,9);
    for(const d of sides) g.sweep(0xe5a92e,[[.324,.052,.025,.026],[.357+d*.031,.105,.078,.046],[.363+d*.067,.168,.13,0]],8,6,.47);
  });
  return (t,a,h,l,e)=>{
    tail.rotation.y=.31*sin(t*5+.23)+a*.48;
    head.position.set(.042+.036*sin(t*3),.54+.021*cos(t*3)-h*.058,.125+a*.069);
    head.rotation.set(-.15+.088*cos(t*3)-a*.23+e.lean,.27*sin(t*2.6),.12*sin(t*2.82)+h*.52);
    look(t,h,e,.16);
    speak(t,a,l,e);
  };
}

function gull(root) {
  const bird=joint(root,'Dip',0,.397,0), beak=joint(bird,'Chatter',0,.105,.262);
  const look=gaze(bird,.116,.206,.225,.057,cobalt);
  const wings=sides.map(d=>{
    const wing=joint(bird,'Wing',d*.133,.007,-.013);
    wing.scale.x=d;
    batch(wing,'Flight',g=>{
      g.sweep(chalk,[[0,-.018,.046,.077],[.129,.009,0,.115],[.207,.03,-.084,.076],[.306,.089,-.176,0]],12,12,.51);
      for(let j=0;j<4;j++) {
        const x=.225-.041*j;
        g.sweep(j===0?ink:cobalt,[[x-.037,.049-.02*j,-.064,.032],[x+.052,.076-.021*j,-.142,.035],[x+.138,.141-.029*j,-.24-.021*j,0]],9,6,.51);
      }
    });
    return {wing,d};
  });
  batch(bird,'Фая',g=>{
    g.drop(chalk,0,-.058,-.031,.175,.204,.249,16,11);
    g.drop(cream,0,.153,.119,.194,.178,.185,19,12);
    g.sweep(brass,[[0,.143,.233,.062],[0,.141,.34,.067],[0,.128,.413,.045],[0,.084,.466,0]],11,10,.74);
    for(const d of sides){
      g.drop(ink,d*.039,.17,.363,.008,.009,.012,7,5);
      g.sweep(brass,[[d*.071,-.174,.006,.031],[d*.079,-.282,-.059,.017],[d*.086,-.308,-.116,.034]],8,6);
      g.drop(0xeb8123,d*.089,-.315,-.146,.052,.028,.099,9,6);
      g.sweep(chalk,[[d*.062,-.05,-.17,.059],[d*.076,-.05,-.32,.046],[d*.112,.019,-.436,0]],9,8,.62);
    }
    g.drop(red,0,.037,.083,.193,.052,.173,18,7);
    g.sweep(red,[[.092,.058,-.04,.028],[.177,.104,-.128,.041],[.245,.064,-.177,0]],9,7,.61);
    for(const d of [-1,0,1]) g.sweep(chalk,[[d*.042,.241,.093,.037],[d*.061,.322,.036,.049],[d*.081,.367-.021*d,-.049,0]],8,7);
  });
  batch(beak,'Bill',g=>g.sweep(0xe28220,[[0,0,0,.045],[0,-.01,.061,.062],[0,-.027,.172,0]],9,8,.73));
  return (t,a,h,l,e)=>{
    bird.rotation.set(.15*a-.055*cos(t*6)+e.lean,.13*sin(t*3),h*.76+.079*sin(t*5));
    bird.position.y=.414+.031*sin(t*8.1-.6)+a*.069-h*.049;
    for(const {wing,d} of wings) wing.rotation.z=d*(.22+.65*sin(t*8.1)+.56*a-.19*h+.27*e.shock-.25*e.sad)+.05;
    beak.rotation.x=.08+.43*a+(.239+.18*sin(t*24))*l+.36*e.shock;
    look(t,h,e);
  };
}

function seal(root) {
  const fur=0x7689a1, navy=0x182d51;
  const body=joint(root,'Breath',0,.253,-.063);
  const head=joint(body,'Salute',0,.291,.115);
  const look=gaze(head,.123,.049,.139,.061,ink,ink);
  const speak=lips(head,0,-.114,.188,.76,fur);
  batch(body,'Палыч',g=>{
    g.drop(fur,0,0,0,.254,.251,.289,22,12,-.12);
    g.drop(0xdde3d8,0,.012,.114,.22,.224,.209,20,12,-.08);
    for(const d of sides) {
      g.sweep(fur,[[d*.09,-.123,-.06,.091],[d*.082,-.152,-.22,.092],[d*.174,-.113,-.35,.061],[d*.227,-.055,-.426,0]],9,10,.7);
    }
    g.drop(navy,0,.166,.07,.243,.088,.248,20,8);
    g.drop(brass,0,.117,.308,.042,.047,.014,12,6);
    g.drop(red,0,.118,.32,.021,.024,.008,10,6);
  });
  batch(head,'Inspector',g=>{
    g.drop(fur,0,0,0,.231,.194,.214,24,13);
    for(const d of sides) {
      g.drop(cream,d*.069,-.061,.188,.088,.061,.063,13,8);
      for(let j=0;j<3;j++){
        g.sweep(chalk,[[d*.074,-.054-j*.011,.249,.01],[d*.155,-.059-j*.012,.249,.009],[d*.264,-.039-j*.044,.227,.002]],6,5);
      }
    }
    g.drop(ink,0,-.013,.24,.054,.029,.039,12,6);
    // Lacquered customs cap with a brass badge and navy peak.
    g.drop(navy,0,.148,.072,.234,.033,.201,22,7);
    g.wheel(brass,0,0,[[.143,.198],[.168,.211],[.177,.208]],24);
    g.wheel(navy,0,0,[[.175,.183],[.206,.25],[.247,.263],[.268,.219],[.283,0]],24);
    g.drop(brass,0,.22,.255,.044,.047,.011,12,7);
    g.drop(red,0,.22,.259,.021,.024,.011,9,6);
  });
  const fins=sides.map(d=>{
    const wing=joint(body,'Flipper',.194*d,.05,.018);
    wing.scale.x=d;
    batch(wing,'Flipper',g=>{
      g.sweep(fur,[[-.03,.036,0,.039],[.058,.038,.036,.077],[.138,-.041,.133,.07],[.17,-.165,.213,.04],[.149,-.204,.257,0]],12,11,.76);
      for(let i=0;i<3;i++) g.drop(0x98aebe,.16,-.172+.007*i,.19+.026*i,.036,.077,.029,9,6,.25,.4);
    });
    return wing;
  });
  return (t,a,h,l,e)=>{
    body.scale.y=1+.025*sin(t*2.77);
    head.rotation.set(-.085-.17*a-.066*l*sin(t*11)+e.lean,.27*sin(1.66*t),.09*cos(t*3.88)+.23*h);
    fins[0].rotation.x=.15*sin(t*3)-a*1.25;
    fins[1].rotation.x=-.15*sin(t*3)-l*.91;
    speak(t,a,l,e); look(t,h,e);
  };
}

// A travelling post office. The arches are built right into Donna's bell.
// Each streamer hinges from the scalloped lip after the dome contracts.
function bell(root) {
  const ruby=0xcd3872, rose=0xfb85a6, wine=0x842652;
  const dome=joint(root,'Ding',0,.335,0);
  const look=gaze(dome,.106,.202,.237,.069,wine,wine);
  const speak=lips(dome,0,.122,.335,.58,wine);
  batch(dome,'Донна',g=>{
    g.wheel(ruby,0,0,[[0,0,.43],[.034,.335,.53],[.061,.381],[.092,.354],[.139,.324],
      [.24,.277],[.32,.241],[.385,.179],[.416,.091],[.423,0]],42);
    g.wheel(brass,0,0,[[.036,.362],[.046,.388],[.068,.38],[.077,.36]],40);
    g.wheel(wine,0,0,[[.085,.356],[.099,.35],[.107,.334]],40);
    g.wheel(rose,0,0,[[.378,.181],[.407,.172],[.429,.143],[.435,0]],32);
    for(let i=0;i<8;i++) {
      const theta=i*tau/8;
      const pt=(t,s,d=0)=>{
        const r=.391-.458*s+d;
        return [r*sin(t),s,r*cos(t)];
      };
      const stroke=[];
      for(let j=0;j<=7;j++) stroke.push([...pt(theta+.392,.102+.035*j,.001),j===7?.003:.012]);
      g.sweep(rose,stroke,7,7);
      if(i) windowPane(g,(x,y,d)=>pt(theta+x*.204,.194+.064*y,d+.005));
      g.drop(0xfca7b6,.31*sin(theta),.041,.31*cos(theta),.072,.063,.071,10,7);
      g.drop(brass,.372*sin(theta),.028,.372*cos(theta),.022,.023,.022,7,5);
    }
    const arch=[];
    for(let j=0;j<=16;j++) arch.push([.077*cos(j*PI/16),.414+.096*sin(j*PI/16),0,.023]);
    g.sweep(brass,arch,9,16);
    g.drop(cream,0,.483,0,.048,.039,.034,12,6);
    g.sweep(copper,[[0,.044,0,.028],[0,-.119,0,.026],[0,-.169,0,.039]],9,6);
    g.drop(brass,0,-.159,0,.069,.079,.068,12,7);
  });
  const streamers=Array.from({length:8},(_,i)=>{
    const angle=i*tau/8, t=joint(dome,'Fringe',.239*sin(angle),.016,.239*cos(angle));
    batch(t,'Streamer '+(i%2),g=>{
      const len=.283-(i%2)*.061;
      g.sweep(i%2?rose:ruby,[[0,.022,0,.045],[-.037,-.07,.036,.041],
        [.022,-.155,.051,.029],[.011,-len+.036,.079,.017],[-.03,-len,.114,.004]],9,13);
      g.drop(brass,-.026,-len,.115,.019,.019,.019,8,4);
    });
    return {t,angle};
  });
  return (t,a,h,l,e)=>{
    const beat=sin(t*3.5);
    dome.scale.set(1+.056*beat-.09*h,1-.097*beat+.11*a,1+.056*beat-.09*h);
    dome.position.y=.364+.051*sin(t*3.5-.76)+.095*a;
    dome.rotation.x=e.lean;
    dome.rotation.z=.063*sin(t*2)+.34*h;
    for(const {t:k,angle} of streamers) k.rotation.set(.25*sin(t*3.5+angle-.15)-.49*a,angle,.14*cos(t*4+angle),'YXZ');
    look(t,h,e); speak(t,a,l,e);
  };
}

function collector(root) {
  const shell=0x832c23, coat=0x303f4a;
  const walk=feet(root,shell,.123,.21,-.126);
  const body=joint(root,'Shoulders',0,.312,0);
  const face=joint(body,'Frown',0,.058,.161);
  const look=gaze(face,.121,.091,.119,.074,coat,cream);
  const speak=lips(face,0,-.062,.165,.88,copper);
  const claws=sides.map(d=>pincer(body,d,shell,d*.137,.015,.127,d<0?1.41:1.14));
  const drum=joint(body,'Capstan',0,.22,-.112);
  batch(body,'Семён',g=>{
    g.drop(shell,0,-.018,.012,.317,.178,.283,24,11);
    g.drop(coat,0,.062,-.038,.343,.177,.316,20,12);
    for(let i=0;i<12;i++) {
      const t=i*tau/12;
      g.drop(brass,.33*sin(t),.077,.305*cos(t)-.04,.025,.027,.024,9,6);
    }
    g.wheel(copper,0,-.111,[[.152,.196,.5],[.192,.256],[.21,.224],[.221,.216]],20);
  });
  batch(face,'Foreman',g=>{
    g.drop(shell,0,0,.006,.244,.152,.183,20,10);
    for(const d of sides) {
      g.sweep(0xfad8ae,[[d*.019,-.011,.195,.024],[d*.089,-.029,.199,.038],
        [d*.17,-.033,.174,.027],[d*.232,-.007,.138,.018],[d*.242,.031,.11,0]],9,10);
      g.drop(0x3c2427,d*.124,.076,.107,.094,.098,.06,12,6);
    }
  });
  batch(drum,'Winch',g=>{
    g.wheel(coat,0,0,[[0,.191],[.025,.17],[.182,.153],[.194,.208],[.229,.208],[.241,.187],[.241,0]],22);
    g.wheel(brass,0,0,[[.025,.173],[.039,.169],[.046,.164]],22);
    g.wheel(copper,0,0,[[.236,.13],[.264,.138],[.282,.121],[.282,0]],18);
    for(let j=0;j<2;j++) for(let i=0;i<12;i++) {
      const angle=i*tau/12+j*.26;
      const link=[];
      for(let k=0;k<=12;k++){
        const a=tau*k/12, t=angle+.328*cos(a), r=.165+.012*sin(a)*(i%2?1:-1);
        link.push([r*sin(t),.073+j*.066+.026*sin(a),r*cos(t),.011]);
      }
      g.sweep(j?0xae7350:0xd8a95f,link,6,12);
      if(j)g.drop(brass,.169*sin(angle),.238,.169*cos(angle),.018,.018,.018,8,5);
    }
    g.wheel(brass,0,0,[[.277,.071],[.299,.064],[.322,.08],[.332,.072],[.332,0]],14);
  });
  return (t,a,h,l,e)=>{
    body.rotation.set(.031*sin(t*2.88)-.183*a,.085*sin(t*2),.08*h);
    body.position.y=.314+.012*sin(t*3)-.06*h;
    walk(t*7,.065,h);
    face.rotation.set(-.084-.16*l*sin(t*7)+e.lean,-.12*sin(t*2),.06*cos(t*2.22)+h*.22);
    drum.rotation.y=.13*sin(t*3)+a*PI;
    claws[0](t,-.3,a+.13*l-e.lean,.23+.63*a+.25*e.angry,.24*e.sad);
    claws[1](t,.19,.21+.53*l-.15*a-e.lean,.16+.44*l,.22*e.sad);
    look(t,h,e); speak(t,a,l,e);
  };
}

const company={urchin,eel,gull,seal,bell,collector};
export function foe(kind) {
  const actor=new T.Group();
  actor.name=kind;
  const animate=company[kind](actor);
  const feel=expression();
  actor.userData.pose=({time=0,action=0,hit=0,talk=0,mood}={})=>animate(time,action,hit,talk,feel(mood,time));
  actor.userData.pose();
  return actor;
}

// Warm the shared molds once. No renderer, files, or network needed.
let ready=false;
export async function loadCast() {
  if(ready) return;
  crab(0); crab(1);
  for(const kind of Object.keys(company)) foe(kind);
  ready=true;
}
