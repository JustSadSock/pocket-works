// Display-only motion samples. One position per physics tick or received snapshot.
// All actors, ghosts and previews use the same clock. History never enters a replay.
const history=new WeakMap()
const span=[14,17,24,11,12,22,34]
const project=(o,t)=>({x:o.x,y:o.y-(o.z||0),t})
const lerp=(x,y,u)=>x+(y-x)*u
function between(p,q,u){
 const o={...q}
 for(const k of ['x','y','z','r','age','v'])if(Number.isFinite(p[k])&&Number.isFinite(q[k]))o[k]=lerp(p[k],q[k],u)
 if(p.th!=null)o.th=p.th+Math.atan2(Math.sin(q.th-p.th),Math.cos(q.th-p.th))*u
 if(p.cast>=q.cast)o.cast=lerp(p.cast,q.cast,u)
 return o
}
export function sampleFlight(w,previous=w){
 let h=history.get(previous)
 const now=w.ticks
 if(!h||now<h.now||now-h.now>18){
  h={now,then:now,paths:new Map(),actors:[]}
 }
 history.set(w,h)
 if(h.now===now&&h.actors.length)return
 h.then=h.now;h.now=now
 h.last=h.actors;h.actors=w.actors.map(a=>({...a}))
 for(const o of w.shots){
  let path=h.paths.get(o.uid)
  if(!path){
   const birth=now-o.age,origin={...o,age:0,x:o.sx??o.x,y:o.sy??o.y,z:0,r:o.slot===-1?o.r:1}
   path={body:origin,points:[project(origin,birth)]}
   h.paths.set(o.uid,path)
  }
  path.last=path.body;path.body={...o};path.seen=now
  path.points.push(project(o,now))
  while(path.points.length>1&&path.points[1].t<now-span[o.k]-9)path.points.shift()
 }
 for(const [id,path] of h.paths){
  if(path.seen===now)continue
  if(path.end==null){
   const event=w.fx.find(e=>e.uid===id&&e.t>h.then&&['hit','blast','absorb','block'].includes(e.type))
   path.end=event?.t??now
   path.last=path.body
   if(event){
    path.body={...path.body,x:event.x,y:event.y,z:0,age:path.body.age+event.t-path.seen}
    path.points.push(project(path.body,event.t))
   }
  }
  if(now-path.end>20)h.paths.delete(id)
 }
}
export function flightFrame(w,blend=1){
 const h=history.get(w)
 if(!h||h.now!==w.ticks)return w
 const ticks=lerp(h.then,h.now,blend),shots=[],wakes=[]
 for(const path of h.paths.values()){
  const body=path.body,until=path.end??h.now
  const u=until<=h.then?1:Math.min(1,(ticks-h.then)/(until-h.then))
  const o=u===1?{...body}:between(path.last,body,u)
  o.sampleTime=ticks
  const life=span[o.k],tail=[]
  for(const p of path.points){
   if(p.t>=ticks||ticks-p.t>life)continue
   if(!tail.length||Math.hypot(tail.at(-1).x-p.x,tail.at(-1).y-p.y)>.25)tail.push(p)
  }
  if(path.end==null||ticks<path.end){
   shots.push({...o,tail})
  }else if(ticks-path.end<12&&tail.length>1&&wakes.length<36&&[0,5,6,7].includes(o.f)){
   wakes.push({...o,tail,fade:1-(ticks-path.end)/12})
  }
 }
 const actors=w.actors.map((a,i)=>blend<1&&h.last?.[i]?between(h.last[i],a,blend):a)
 return {...w,ticks,actors,shots,wakes}
}
