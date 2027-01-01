// West-to-east and south-to-north survey distances, followed by the
// individual roof footprints and offsets in metres. Empty water is left
// between the piers, except for the permanently walkable sloping alleys.
const surveys={
  18:[[-23,-11,0,14,26],[0,10,23,35],
    [[14,11],[6,7,-.3,-1],[10,13,0,1],[8,12],[9,9,0,-1],[6,10],[12,13,1,1],[11,9],[9,10,-1,1],[12,8]]],
  37:[[-24,-11,0,12,24],[0,10,22,35],
    [[10,11],[8,6,0,1],[9,11],[12,13,-1,0],[10,9,-.5,1],[7,6,-1,-1],[12,9,1,-1],[9,11,-1,0],[7,8],[9,10,0,2],[10,11,0,-1],[8,8],[10,9]]],
  40:[[-24,-10,0,11,22],[0,10,22,33],
    [[9,11],[8,9],[13,13,-1,1],[8,10],[10,12],[11,9,0,-1],[10,9,0,-1],[8,10,-1,0],[9,8],[10,8],[9,10],[10,10,0,-1],[8,10]]],
  44:[[-24,-12,0,12,24],[0,9,21,33,45],
    [[11,9],[7,6],[12,10,-1,0],[8,8],[10,10],[8,9],[12,10,1,1],[11,11],[9,10],[8,8,-1,1],[9,9],[10,9],[11,10],[8,9],[11,10],[9,10]]],
  60:[[-25,-13,0,12,25],[0,10,23,36],
    [[12,11],[6,8,1,1],[8,12],[10,10],[11,13,0,2],[11,9,0,-1],[10,8],[8,10],[10,8],[12,9,-.5,-1],[9,8,0,1],[9,10]]],
  67:[[-25,-13,0,12,24],[0,10,22,34,46],
    [[12,11],[6,8],[6,7],[10,9,-1,1],[11,10],[9,11],[9,10],[10,10],[11,11],[8,7],[7,9],[11,11,-1,0],[9,10],[9,11],[10,10],[10,8,-1,0],[12,10]]],
  72:[[-22,-11,0,13,26],[0,10,22,34,46],
    [[10,11],[8,9],[10,10],[8,11],[12,10],[7,7],[10,9],[11,13],[8,9],[11,11],[10,9],[9,10],[8,8],[10,8],[10,12],[9,9]]]
}

export function survey(index,i,u,v){
  const [xs,zs,footprints]=surveys[index]
  const [w,d,dx=0,dz=0]=footprints[i-1]
  return {x:xs[2+u]+dx,z:-zs[v]+dz,w,d}
}

export function alleys(land){
  const count=land.length
  for(let i=1;i<count;i++)for(let j=i+1;j<count;j++){
    const a=land[i],b=land[j],dx=b.x-a.x,dz=b.z-a.z
    const lateral=Math.abs(dx)>Math.abs(dz)
    const range=Math.abs(lateral?dx:dz)
    const overlap=Math.abs(lateral?dz:dx)
    if(overlap>3.2||range>15.5||Math.abs(a.y-b.y)>1.6)continue
    if([a,b].some(c=>['lift','bridge','sink'].includes(c.kind)))continue
    const run=range-((lateral?a.w:a.d)+(lateral?b.w:b.d))/2
    if(run<2.08)continue
    const dir=Math.sign(lateral?dx:dz)
    const slope=dir*(b.y-a.y)/run
    const centre=(lateral?a.x:a.z)+dir*((lateral?a.w:a.d)+run)/2
    const width=Math.min(5.4,Math.max(3.65,run*.92))
    land.push({kind:'wood',alley:[i,j],
      x:lateral?centre:(a.x+b.x)/2,z:lateral?(a.z+b.z)/2:centre,
      w:lateral?run+.04:width,d:lateral?width:run+.04,y:(a.y+b.y)/2,
      roll:lateral?slope:0,pitch:lateral?0:-slope})
  }
}
