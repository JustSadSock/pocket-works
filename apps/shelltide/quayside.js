// Scenic masonry and copper mechanisms share the island atlas.
// The bearing of each footbridge agrees with the slope used for support.
const {PI,sin,cos,abs}=Math
const gold=0xf5a31e,light=0xffeeaf,sea=0x066574,red=0xdb3223,dark=0x153444,oak=0x723222
const ivory=0xfff4d6
export function promenade(k,a){
  const side=!!a.roll,span=side?a.w:a.d,width=side?a.d:a.w
  const pitch=side?a.roll:-a.pitch
  const place=(shape,c,u,v,h,w,d,y,cell=4)=>{
    const x=side?u:v,z=side?v:u
    k.put(shape,c,x,h+pitch*u,z,side?w:d,y,side?d:w,cell)
  }
  const count=Math.ceil(span/.37)
  for(let i=0;i<count;i++){
    const u=((i+.5)/count-.5)*span
    place('plank',[0xb96639,0xe59850,0xc57940,0xd48745][i%4],u,0,-.105,span/count-.012,width,.205,10)
    for(const d of [-1,1]){
      place('plank',i%3===0?ivory:sea,u,d*(width*.5-.29),.008,span/count-.016,.22,.022)
      place('bar',gold,u,d*(width*.5-.52),.014,.046,.046,.035)
    }
  }
  const point=(u,v,y)=>[side?u:v,y+pitch*u,side?v:u]
  for(const d of [-1,1]){
    const v=d*(width*.5-.1)
    for(const u of [span*-.48,span*.48]){
      place('bar',oak,u,v,-.12,.105,.105,1.83)
      place('bar',gold,u,v,.74,.14,.14,.17)
      place('bead',ivory,u,v,.865,.115,.115,.102)
    }
    for(const height of [-.35,.52]){
      k.line([point(-span*.48,v,height),point(0,v,height-.26),point(span*.48,v,height)],height>0?.045:.12,height>0?light:oak)
    }
  }
}
function arch(k,c,x,y,z,s){
  k.put('plank',c,x,y-.5*s,z,1.48*s,s,.33*s)
  k.put('disc',c,x,y,z,.74*s,.33*s,.74*s,4,PI/2)
}
// A self-contained silhouette grows out of the water past the outer
// shore. Its machinery moves when the harbour opens.
export function skyline(map,root,Kiln,material){
  const machines=[]
  const ice=map.chapter===3,chap=map.index
  const blue=chap===72?0x702529:chap===60?0x27447f:sea
  const stone=ice?0xc3e5ed:chap===72?0xbd6641:0xf5c372
  for(const sign of [-1,1]){
    const sky=new Kiln(material,121+sign),rotor=new Kiln(material,321)
    const x=sign*(chap===44||chap===67?22:20)
    const z=-map.length+(sign===1?7:4)
    const h=(sign===1?7:5)+(chap===72?3:0)
    const tower=sign>0||chap===60
    const paint=sign>0?blue:red
    const y0=h-3.8
    sky.put('disc',dark,0,-2.19,0,5.32,1.36,5.32)
    sky.put('disc',stone,0,(h-2)*.5,0,3.73,h+2,3.73,5)
    for(let j=0;j<16;j++){
      const u=j*PI/8,X=sin(u),Z=cos(u)
      sky.put('bar',ivory,3.73*X,(h-1.2)/2,3.73*Z,.1,h+1.2,.1)
      sky.put('plank',paint,3.7*X,h-1,3.7*Z,1.29,1.67,.13,4,0,u)
      sky.put('plank',dark,3.76*X,h-1,3.76*Z,.97,1.39,.11,4,0,u)
      for(const y of [h-1.07,h-1.54,h-.61])
        sky.put('plank',light,3.83*X,y,3.83*Z,.79,.34,.056,4,0,u)
      sky.put('bar',paint,4.1*X,h+.48,4.1*Z,.09,1.2,.09)
      sky.put('bead',gold,4.1*X,h+1.09,4.1*Z,.15)
      const u2=u+PI/8
      sky.line([[4.1*X,h+.88,4.1*Z],[4.1*sin(u+.196),h+.63,4.1*cos(u+.196)],[4.1*sin(u2),h+.88,4.1*cos(u2)]],.048,dark,4)
    }
    for(const [v,r,c] of [[-2.15,3.98,paint],[-2,4.14,ivory],[-.18,4.32,dark],[0,4.27,gold],[.12,4.28,ivory]]){
      sky.put('disc',c,0,h+v,0,r,.18,r)
    }
    for(const j of [-1,0,1]){
      const w=j*1.94
      arch(sky,paint,w,y0,3.64-abs(j)*.46,.96)
      arch(sky,dark,w,y0,3.69-abs(j)*.46,.75)
      arch(sky,light,w,y0,3.74-abs(j)*.46,.59)
      sky.put('bar',paint,w,y0-.04,3.93-abs(j)*.46,.063,1.34,.063)
    }
    const lens=chap===37||chap===60
    if(lens&&tower){
      sky.put('disc',dark,0,h+.43,0,2.84,.45,2.84)
      for(const rx of [-.8,0,.8])rotor.put('loop',gold,0,0,0,3,3,1.44,4,rx,.25)
      for(const ry of [-1,1])rotor.put('loop',paint,0,0,0,2.71,2.71,1.56,4,0,ry)
      rotor.put('cabochon',gold,0,0,0,1.36)
      rotor.put('cabochon',light,0,.17,.48,1.09)
      for(let j=0;j<8;j++)rotor.put('bead',j%2?ivory:red,3*sin(j*.7854),3*cos(j*.7854),0,.219)
    }else{
      sky.put('cone',paint,0,h+1.68,0,3.83,3.3,3.83)
      sky.put('disc',gold,0,h+3.3,0,1.64,.25,1.64)
      sky.put('cabochon',paint,0,h+3.3,0,1.59,1.59,1.59)
      sky.put('bar',gold,0,h+5.01,0,.079,2,.079)
      sky.put('bead',light,0,h+6,0,.249)
      for(let i=0;i<14;i++){
        const u=i*PI/7
        sky.put('plank',ivory,2.68*sin(u),h+1.72,2.68*cos(u),.13,3.93,.13,4,-.606,u)
      }
      if(chap===72){
        sky.put('disc',gold,0,h-1,4,3.68,.38,3.68,4,PI/2)
        sky.put('disc',blue,0,h-1,4.22,3.42,.21,3.42,4,PI/2)
        for(let j=0;j<12;j++){
          const u=j*PI/6
          sky.put('plank',light,2.94*sin(u),h-1+2.94*cos(u),4.38,.15,j%3?.39:.72,.157,4,0,0,-u)
        }
        rotor.put('plank',gold,0,1.26,.4,.21,2.68,.26)
        rotor.put('plank',ivory,-.83,0,.24,2.03,.25,.28)
      }else{
        const water=chap===44||chap===18
        for(let j=0;j<(water?12:5);j++){
          const u=j*2*PI/(water?12:5)
          rotor.put('plank',dark,2.53*sin(u),2.53*cos(u),0,.18,5,.29,10,0,0,-u)
          rotor.put('plank',water?oak:ivory,3.62*sin(u),3.62*cos(u),.19,water?.37:1.31,water?2.1:3.13,water?1.45:.15,4,.15,0,-u)
          if(!water)rotor.put('plank',paint,4.7*sin(u),4.7*cos(u),.445,1.33,.5,.08,4,.15,0,-u)
        }
        if(water)for(const z of [-.6,.6])rotor.put('loop',gold,0,0,z,4.6,4.6,2)
      }
      rotor.put('bead',gold,0,0,.34,.58)
    }
    const towerMesh=sky.make(root),machine=rotor.make(root)
    towerMesh.position.set(x,0,z)
    const front=!(lens&&tower)
    machine.position.set(x,front?(chap===44||chap===18?2.04:h-1):h+3.63,z+(front?4.7:0))
    machines.push({machine,axis:front?'z':'y',sign})
  }
  return (s,t)=>{
    for(const {machine,axis,sign} of machines)machine.rotation[axis]=sign*(t*.28+2.6*(s.land.at(-2).phase||0))
  }
}
