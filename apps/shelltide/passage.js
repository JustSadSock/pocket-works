import {powered} from './sluices.js'

// Translate the old garden and everything downstream as one unit,
// including saved feet and an in-flight rescue.
export function widenInlet(map,data){
  if(map.index!==0||map.land[2]?.z!==-24.13||data?.land?.[2]?.oz!==-14.68||
    !['land','things','players'].every(k=>Array.isArray(data[k])))return data
  const moved=(o,beyond)=>!o||!beyond?o:{...o,z:o.z-9.45}
  const bank=o=>moved(o,o?.ground>=2)
  const old=JSON.parse(JSON.stringify(data))
  for(const key of ['land','things']){
    for(const [i,o] of old[key].entries()){
      if(!o||!map[key][i]||key==='land'&&i<2)continue
      o.z=map[key][i].z+(o.z-o.oz)
      o.oz=map[key][i].z
    }
  }
  old.players=old.players.map(p=>{
    if(!p)return p
    const past=p.ground>=2||p.safe?.ground>=2
    const q=moved(p,past)
    q.safe=bank(p.safe)
    if(p.reel){q.to=bank(p.to);q.from=moved(p.from,past)}
    return q
  })
  return old
}

export function crossingsFor(map,s,data){
  return (map.crossings||[]).filter(c=>s.land[c.to]&&s.land[c.from]).map(c=>{
    const source=s.land[c.from]
    const stored=Array.isArray(data?.crossings)&&data.crossings.find(r=>r?.kind===c.kind&&r.from===c.from)
    const oldBank=!data?.crossings&&s.players.some(p=>p.safe.ground>=c.to)
    const open=c.kind==='bridge'?!!s.links[source.link]:c.kind==='sluice'?!!s.things[source.pressure].done:
      !!(oldBank||stored?.open===true||!stored&&source.crossed)
    if(c.kind==='boost'||c.kind==='bounce')return {...c,open,flying:(stored?.flying||0)&3}
    return c.kind==='sail'?{...c,open,flight:Math.min(.32,Math.max(0,Number(stored?.flight)||0))}:{...c,open}
  })
}

export function advanceCrossings(s,dt){
  for(const c of s.crossings){
    if(c.kind==='sail'&&c.open&&s.players.every(p=>p.ground===c.from)){
      c.open=false;c.flight=0
    }
    if(c.open)continue
    const deck=s.land[c.from]
    switch(c.kind){
      case 'bridge':c.open=!!s.links[deck.link];break
      case 'sluice':c.open=s.things[deck.pressure].done;break
      case 'boost':case 'bounce':
        // Only a real ascent counts. A boosted jump back onto the same
        // board cannot prepay a later jump from a neighbouring island.
        for(let i=0;i<2&&c.flying;i++){
          const p=s.players[i],mask=1<<i
          if(!(c.flying&mask))continue
          if(p.ground===c.to)c.open=true
          if(p.grounded||p.reel||p.fallen)c.flying&=~mask
        }
        if(c.open)c.flying=0
        break
      case 'lift':case 'ferry':
        if(deck.riding===2&&deck.phase>=.24)c.open=true
        break
      case 'sail':
        // Jumping at the start flag cannot bank credit for a later dash.
        if(s.sailing&&s.players.every(p=>p.z<deck.z-deck.d/2&&p.y>.88)){
          c.flight=Math.min(.32,c.flight+dt)
          if(c.flight>=.32&&s.players.every(p=>p.z<(deck.z-deck.d/2+c.edge)/2))c.open=true
        }else c.flight=0
        break
    }
  }
}

export function launch(s,p,deck,spring){
  if(!spring&&!p.boost)return
  for(const c of s.crossings)if(!c.open&&c.from===(deck?.id??p.safe.ground)&&
    c.kind===(spring?'bounce':'boost'))c.flying|=1<<s.players.indexOf(p)
}

function allowed(s,c,i){
  if(c.open||c.flying&(1<<i))return true
  if(c.kind!=='sluice')return false
  const a=s.land[c.from],bank=s.things[a.pressure+1]
  return i===bank.who&&bank.marked===i&&a.active&&powered(a,s)
}

// A raised mooring line blocks forward travel, including dashes. It never
// bars the way back. Each half of a pressure lock has its own operator.
export function mooring(s,p,i,start){
  for(const c of s.crossings){
    if(c.open||p.z>c.edge+.65||start<c.edge+.65-1e-6)continue
    if(c.kind==='sluice'&&(s.land[c.from].x<0)!==(i===0))continue
    if(allowed(s,c,i))continue
    p.z=c.edge+.65
    p.vz=Math.max(0,p.vz);p.carryZ=Math.max(0,p.carryZ);p.dash=0
  }
}
export function canReel(s,i,to){
  return s.crossings.every(c=>c.kind!=='sluice'||(s.land[c.from].x<0)!==(i===0)||
    to.z>c.edge+.65||allowed(s,c,i))
}

export function inWind(s,p){
  const c=s.crossings[0]
  return c?.kind==='sail'&&s.sailing&&p.y>.9&&p.z<s.land[c.from].z+1.55&&p.z>c.edge-.6
}

// The far side of the shared landing is closed until both couriers arrive.
// The knots on the rendered line mark the same limit for jumps and dashes.
export function farLine(a){
  return a.z-a.d*.5+.68
}
export function arrived(p,a){
  if(p.fallen||p.reel)return false
  if(p.grounded)return p.ground===a.id
  // A jump FROM the flags keeps the signal on. Flying over them, or
  // jumping back to a missed objective, does not complete the crossing.
  return p.safe.ground===a.id&&p.y>=a.y&&
    Math.abs(p.z-a.z)<=a.d*.5&&Math.abs(p.x-a.x)<=a.w*.5-.12
}
export function checkLine(s,p,i,emit){
  const a=s.land.at(-1)
  if(a.kind!=='finish'||p.z>=farLine(a)||p.y<a.y-.12)return
  const speed=-p.vz-p.carryZ
  p.z=farLine(a)
  p.dash=0;p.carryZ=0;p.vz=Math.max(0,p.vz)
  if(speed>3.1){
    p.vz=Math.min(2.55,speed*.26)
    emit('bump',i,null,{platform:a.id,material:'wood',intensity:Math.min(.69,speed/18)})
  }
}
