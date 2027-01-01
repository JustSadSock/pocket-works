import * as T from './three.js'
import {opening,behindShell,reach,flankAngle,pinTime,beakTime,tautAt,taut,tracking} from './brine.js'

const {PI,min,max,cos,sin,hypot,ceil}=Math
const tau=2*PI
const trim=new T.Color(0xfff2bd),ink=new T.Color(0x331e40),gold=new T.Color(0xffb73e)
const shine=new T.Color(0xe2fffd),storm=new T.Color(0x19f7e5),coral=new T.Color(0xff482e)
const shells=[new T.Color(0xff4a29),new T.Color(0x238aff)]
const density=72
const range=(a,b)=>hypot(a.x-b.x,a.z-b.z)

// Ink the exact danger area and the exposed side of a defence on the
// deck. One dynamic draw, shared by all arenas in the expedition.
export function brineView(scene){
  const vertices=new T.BufferAttribute(new Float32Array(3*6144),3).setUsage(T.DynamicDrawUsage)
  const colours=new T.BufferAttribute(new Float32Array(4*6144),4).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry(),material=new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,side:T.DoubleSide
  })
  geometry.setAttribute('position',vertices)
  geometry.setAttribute('color',colours)
  material.forceSinglePass=true
  const strokes=new T.Mesh(geometry,material)
  strokes.renderOrder=7;strokes.frustumCulled=false;strokes.visible=false
  scene.add(strokes)
  let n=0,x=0,y=0,z=0
  function dot(dx,h,dz,c,alpha){
    vertices.setXYZ(n,x+dx,y+h,z+dz)
    colours.setXYZW(n++,c.r,c.g,c.b,alpha)
  }
  function arc(r,w,c,opacity=1,from=0,length=tau,fade=opacity){
    const count=ceil(density*length/tau),inner=max(0,r-w)
    let u=sin(from),v=cos(from)
    for(let j=1;j<=count;j++){
      const a=from+j*length/count,p=sin(a),q=cos(a)
      dot(p*r,0,q*r,c,opacity);dot(u*r,0,v*r,c,opacity);dot(u*inner,0,v*inner,c,fade)
      dot(u*inner,0,v*inner,c,fade);dot(p*inner,0,q*inner,c,fade);dot(p*r,0,q*r,c,opacity)
      u=p;v=q
    }
  }
  function tooth(a,r,span,depth,c){
    const u=sin(a),v=cos(a)
    dot(u*r+span*v,0,v*r-span*u,c,1)
    dot(u*(r-depth),0,v*(r-depth),c,1)
    dot(u*r-span*v,0,v*r+span*u,c,1)
  }
  function sparks(r,h,time,c){
    for(let j=0;j<7;j++){
      const phase=(time*.85+j*.37)%1,a=j*2.4+time*.82
      const u=sin(a)*r,v=cos(a)*r,b=h+.34*phase,w=.068*sin(phase*PI)
      for(const d of [-1,1]){
        dot(u-w,b,v,c,.91);dot(u+w,b,v,c,.91);dot(u,b+2.45*d*w,v,c,.96)
      }
    }
  }
  function line(p,col,time,electric){
    const dx=p.x-x,dz=p.z-z,dist=max(.001,hypot(dx,dz))
    let u=0,v=0,h=.57
    for(let j=1;j<=16;j++){
      const f=j/16
      const bend=sin(PI*f)
      const jitter=electric?.13*sin(time*19+2.24*j)*bend:0
      const a=f*dx+dz/dist*jitter,b=f*dz-dx/dist*jitter
      const k=.57-.22*f-(electric?.05:.2)*bend+jitter
      const w=electric?.045:.037
      for(const [w1,c] of [[w*1.85,col],[w,trim]]){
        dot(u,h-w1,v,c,.89);dot(a,k+w1,b,c,.89);dot(a,k-w1,b,c,.89)
        dot(u,h-w1,v,c,.89);dot(u,h+w1,v,c,.89);dot(a,k+w1,b,c,.89)
      }
      u=a;v=b;h=k
    }
  }
  function alert(r,charge){
    arc(r,r,coral,.3+.34*charge,0,tau,.06)
    arc(r+.036,.125,ink,.81)
    arc(r,.062,trim)
    arc(r*charge,.085,gold,.91)
  }
  function update(sim,t,reduced){
    n=0
    let threat
    let nearest=8.5
    for(const o of sim.things){
      if(o.kind!=='enemy'||o.done||!['gull','urchin','eel'].includes(o.enemy))continue
      const d=min(range(sim.players[0],o),range(sim.players[1],o))
      if(d<nearest){threat=o;nearest=d}
    }
    strokes.visible=!!threat
    if(!threat)return
    const o=threat,bird=o.enemy==='gull',eel=o.enemy==='eel'
    x=o.x;y=sim.land[o.base].y+.086;z=o.z
    arc(.71,.71,ink,.02,0,tau,.6)
    if(o.bait>=0){
      x=o.lure.x;z=o.lure.z
      if(tracking(sim,o)){
        for(let j=0;j<4;j++)arc(1.29,.105,gold,.91,j*PI/2+t*4,1.02)
      }else alert(1.29,o.charge)
      for(let j=0;j<4;j++){
        const a=j*PI*.5+(tracking(sim,o)?t*4:0)
        tooth(a,1.55,.212,.34,ink)
        tooth(a,1.52,.147,.227,o.dodged?storm:gold)
      }
      if(!reduced)sparks(1.29,.18,t,gold)
    }else if(o.window>0){
      const pin=sim.players[o.marked],side=shells[1-o.marked]
      const color=bird?gold:eel?storm:trim
      if(!bird)line(pin,eel?storm:shells[o.marked],t,eel)
      if(eel&&o.wave){
        arc(o.wave,.38,storm,.73,0,tau,.12)
        arc(o.wave,.093,shine)
      }
      if(!bird&&!eel&&!taut(sim,o)){
        const a=opening(sim,o)+PI
        arc(tautAt,.116,ink,.7,a-1.36,2.72)
        arc(tautAt-.03,.06,gold,1,a-1.36,2.72)
        for(const r of [2.34,2.75]){
          tooth(a,r,.29,-.44,ink)
          tooth(a,r+.05,.193,-.28,gold)
        }
      }else if(!bird&&!eel){
        const a=opening(sim,o),start=a-flankAngle,len=2*flankAngle
        const ready=behindShell(sim,o)&&range(sim.players[1-o.marked],o)<=reach
        arc(reach,reach-.45,side,.63,start,len,.11)
        arc(reach,.152,ink,.76,start,len)
        arc(reach-.045,.067,ready?storm:trim,1,start,len)
        for(let i=-1;i<=1;i++){
          const b=a+i*.51,r=1.79+.13*sin(t*5)
          tooth(b,r,.31,.55,ink);tooth(b,r-.044,.215,.36,trim)
        }
      }else{
        arc(eel?1.05:1.32,.56,side,.59,0,tau,.02)
        arc(eel?1.06:1.33,.09,color)
        if(!reduced)sparks(.75,bird?1.06:.65,t,color)
      }
      arc(.83,.11,ink)
      arc(.8,.053,color,1,PI,tau*o.window/(bird?beakTime:pinTime))
    }else if(eel){
      if(o.wave){
        arc(o.wave,.62,storm,.62,0,tau,0)
        arc(o.wave,.115,shine)
        if(!reduced)sparks(o.wave,.08,t,storm)
      }else if(o.charge>0){
        const r=.74+.45*o.charge
        arc(r,.32,storm,.84,0,tau,.05)
        arc(r,.058,shine)
        if(!reduced)sparks(.58,.46,t,storm)
      }
    }else if(o.charge){
      const r=bird?.95:1.96
      alert(r,o.charge)
      if(!bird)for(let j=0;j<12;j++)tooth(j*PI/6,r-.22,.145,-.14-.28*o.charge,trim)
    }
    geometry.setDrawRange(0,n)
    for(const attr of [vertices,colours]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,n*attr.itemSize)
      attr.needsUpdate=true
    }
  }
  function dispose(){
    strokes.removeFromParent()
    geometry.dispose();material.dispose()
  }
  // The beak is the bird's pivot when she is caught. Let her kick and
  // turn, keeping the tip planted instead of rotating through the deck.
  const tip=new T.Vector3()
  function pose(body,o,time,reduced){
    if(o.enemy==='urchin'||o.enemy==='eel'){
      // The gripped creature faces the hand holding it; the unprotected
      // side still corresponds to the wedge on the tiles.
      if(o.window>0)body.rotation.y=o.facing
      return
    }
    if(o.enemy!=='gull')return
    const diving=o.bait>=0,stuck=o.window>0&&!o.done
    const depth=stuck?1:diving?min(1,max(0,(o.charge-.43)*2.08)):0
    const jam=stuck?1:max(0,(depth-.83)/.17)
    body.rotation.order='YXZ'
    body.rotation.x=depth*1.09
    if(stuck||diving)body.rotation.y=o.facing
    body.rotation.z=reduced?0:jam*.13*sin(21*time)
    if(jam>0){
      const bill=body.getObjectByName('Chatter')
      bill.localToWorld(tip.set(0,-.027,.17))
      body.parent.worldToLocal(tip)
      body.position.x+=(o.x-tip.x)*jam
      body.position.z+=(o.z-tip.z)*jam
      body.position.y+=(o.y-.043-tip.y)*jam
    }
  }
  return {update,pose,dispose}
}
