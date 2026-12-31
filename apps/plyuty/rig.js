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

function gait({thigh,knee,ankle},phase,motion,stride,bend) {
  // Ankle trajectory has a near-linear support phase followed by a lifted return.
  const swing=sin(phase);
  const up=max(0,-cos(phase))*motion;
  const flexion=.11+.28*motion+.66*up*stride+bend;
  thigh.rotation.x=-.48*flexion-stride*motion*.48*swing;
  knee.rotation.x=flexion;
  ankle.rotation.x=-(thigh.rotation.x+flexion)*.86+.18*up;
}

export {tau,clamp,smooth,mix,V,dark,rubber,silver,brass,leather,cloth,trim,cuff,dried,surface,Skin,boot,pleats,trousers,gait}
