import test from 'node:test'
import assert from 'node:assert/strict'
import { freedom } from '../freedom.js'
import { voyage } from '../voyages.js'
import { guideFreedom } from './pilot.mjs'

const nearly=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,`${a} should be within ${eps} of ${b}`)
const pad=(x,y,z,w,d,kind,extra)=>({x,y,z,w,d,kind,...extra})
const object=(kind,who,x,z,extra)=>({kind,who,x,y:0,z,link:1,...extra})
function course(things=[],start={},land=[]){
  return {index:0,chapter:0,things,land:[
    pad(0,0,0,24,24,'start',start),...land,pad(0,0,-32,9,6,'finish')
  ]}
}
const advance=(s,n,inputs=[],dt=1/60)=>{
  const events=[]
  for(let i=0;i<n;i++)events.push(...s.tick(dt,inputs))
  return events.map(e=>e.type)
}
const pair=(kind,duet)=>[0,1].map(i=>object(kind,i,i?1.15:-1.15,0,{duet}))
const twins=input=>[input,input]
const press={act:true}
const forward={z:-1}
const leap={jump:true}

test('physics | two sticks and button intervals produce identical 30, 60 and 120 Hz motion',()=>{
  const replay=hz=>{
    const s=freedom(course())
    for(const frame of [
      [{x:.65,z:-.21},{x:-.5,z:.8}],
      [{...leap,z:-.8},{...leap,x:-1}],
      [{x:.42,z:.63,dash:true},{x:-.13,z:-.62}],[],[]
    ])advance(s,hz*.4,frame,1/hz)
    return s.players
  }
  assert.deepEqual(replay(30),replay(120))
  assert.deepEqual(replay(60),replay(120))
})

test('physics | sticks are proportional, diagonals capped, braking gradual and a dash needs a release',()=>{
  const s=freedom(course())
  const [p,q]=s.players
  advance(s,12,[{x:.5},{x:1,z:-1}])
  nearly(p.vx,3.25)
  nearly(Math.hypot(q.vx,q.vz),6.5)
  const x=p.x
  advance(s,1)
  assert.ok(p.x>x&&p.vx<3.25)
  advance(s,10)
  assert.equal(p.vx,0)
  const events=advance(s,44,[{z:-1,dash:true}])
  assert.equal(events.filter(e=>e==='dash').length,1)
  advance(s,1)
  assert.ok(advance(s,1,[{x:1,dash:true}]).includes('dash'))
})

test('physics | jump grace after leaving the edge and buffering before touchdown',()=>{
  const s=freedom(course([],{d:6}))
  const p=s.players[0]
  for(let i=0;p.grounded&&i<40;i++)advance(s,1,[forward])
  assert.ok(!p.grounded)
  advance(s,4)
  assert.ok(advance(s,1,[leap]).includes('jump'))
  assert.ok(p.vy>9)
  const b=freedom(course())
  advance(b,44,[leap])
  advance(b,1)
  assert.ok(advance(b,12,[leap]).includes('jump'))
  assert.ok(b.players[0].vy>5)
  assert.ok(!advance(b,65,[leap]).includes('jump'))
  assert.equal(b.players[0].ground,0)
})

test('physics | walking onto a touching boardwalk steps up but cannot climb from the air',()=>{
  const s=freedom(voyage(0))
  const steps=advance(s,52,twins(forward))
  assert.equal(s.players[0].ground,1)
  assert.equal(s.players[1].ground,1)
  nearly(s.players[0].y,.18)
  assert.ok(!steps.includes('jump')&&!steps.includes('land'))
  const wall=pad(0,.18,-6.22,9,6,'wood')
  const b=freedom(course([],{d:6},[wall]))
  advance(b,52,twins(forward))
  assert.ok(b.players.every(p=>!p.grounded&&p.y<0))
})

test('physics | partner boost, trampoline and single air dash',()=>{
  const s=freedom(course())
  advance(s,8,[{x:1},{x:-1}])
  advance(s,8)
  advance(s,1,[press])
  assert.ok(s.players[1].boost>0&&!s.players[0].boost)
  advance(s,25,twins(leap))
  nearly(s.players[0].y,2.15,.01)
  assert.ok(s.players[1].y>2.8)
  const b=freedom(course([],{kind:'bounce'}))
  assert.ok(advance(b,1,[leap]).includes('bounce'))
  advance(b,34)
  nearly(b.players[0].y,4.3,.01)
  const d=freedom(course())
  advance(d,1,[{jump:true,dash:true,x:1}])
  advance(d,34)
  assert.ok(!advance(d,1,[{dash:true}]).includes('dash'))
})

test('physics | a shared sail opens once after the apex, brakes the fall, saves and folds on landing',()=>{
  const map=course(),s=freedom(map)
  const together=twins(leap)
  const first=advance(s,24,together)
  assert.ok(!first.includes('sail')&&!s.sailing)
  assert.ok(s.players[0].vy>0)
  const next=advance(s,31,together)
  assert.equal(next.filter(e=>e==='sail').length,1)
  assert.ok(s.sailing&&!s.players[0].grounded)
  nearly(s.players[0].vy,-2.3,.02)
  const resumed=freedom(map,s.save())
  assert.ok(resumed.sailing)
  const last=advance(s,60,together)
  advance(resumed,60,together)
  assert.deepEqual(s.save(),resumed.save())
  assert.ok(!s.sailing&&s.players.every(p=>p.grounded))
  assert.ok(!last.includes('sail'))
})

test('physics | a released, trailing or distant partner cannot sustain the sail',()=>{
  const solo=freedom(course())
  advance(solo,40,[leap])
  assert.ok(!solo.sailing)
  const stagger=freedom(course())
  advance(stagger,3,[leap])
  assert.ok(advance(stagger,26,twins(leap)).includes('sail'))
  advance(stagger,1,[null,leap])
  assert.ok(!stagger.sailing)
  advance(stagger,10,twins(leap))
  assert.ok(!stagger.sailing)
  advance(stagger,3,twins(leap))
  assert.ok(stagger.sailing)
  const far=freedom(course())
  advance(far,39,[{x:-1},{x:1}])
  advance(far,10)
  assert.ok(!advance(far,45,twins(leap)).includes('sail'))
  const close=freedom(course())
  advance(close,20,[{x:-1},{x:1}])
  advance(close,10)
  const gap=close.players[1].x-close.players[0].x
  advance(close,42,twins(leap))
  assert.ok(close.sailing&&close.players[1].x-close.players[0].x<gap)
})

test('physics | the first climber can return the boost by pulling their friend up the ledge',()=>{
  const high=pad(0,2.47,-6,9,4,'rock')
  const s=freedom(course([],{d:6},[high]))
  advance(s,6,[{x:1},{x:-1}])
  advance(s,12)
  advance(s,1,[null,press])
  advance(s,27,[{...forward,...leap},forward])
  advance(s,20,[forward])
  advance(s,16)
  assert.equal(s.players[0].ground,1)
  assert.equal(s.players[1].ground,0)
  assert.equal(s.actions(0).act,'Подтянуть')
  assert.ok(advance(s,30,[press]).includes('rescue'))
  assert.equal(s.players[1].ground,1)
})

test('physics | the camera tether arrests an advancing crab without dragging an idle companion',()=>{
  const s=freedom(course([],{d:80}))
  const [p,q]=s.players
  advance(s,210,[forward])
  assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<14.21)
  assert.equal(q.z,0)
  assert.equal(p.ground,0)
  advance(s,12,[{z:1}])
  assert.ok(p.z>-14&&p.vz>0)
})

test('physics | a friend can reel in a fallen courier and the parcel survives both kinds of recovery',()=>{
  const map=course([object('cargo',0,-1.15,0),object('socket',1,1.15,0)],{d:6})
  const s=freedom(map)
  advance(s,1,[press])
  assert.ok(advance(s,68,[forward]).includes('fall'))
  const p=s.players[0]
  assert.ok(p.fallen)
  const backup=freedom(map,s.save())
  assert.ok(advance(s,1,[null,press]).includes('rescue'))
  assert.ok(p.reel)
  advance(s,32)
  assert.ok(p.grounded&&p.cargo)
  assert.ok(Math.abs(p.z)<.1)
  advance(backup,85)
  assert.ok(backup.players[0].grounded&&backup.players[0].cargo)
  assert.ok(backup.players[0].z<-2)
})

test('physics | duet lift needs two passengers, carries them and pauses for staggered disembarkation',()=>{
  const lift=pad(0,0,-7,9,6,'lift',{dy:3.6,duet:true})
  const s=freedom(course([],{d:6},[lift]))
  const jump={...forward,...leap}
  advance(s,54,[jump])
  assert.equal(s.players[0].ground,1)
  assert.equal(s.land[1].phase,0)
  advance(s,54,[null,jump])
  advance(s,132)
  nearly(s.players[0].y,3.6)
  nearly(s.players[1].y,3.6)
  advance(s,30,[leap])
  nearly(s.players[1].y,3.6)
  assert.ok(s.players[0].y>5)
})

test('physics | the joint ferry waits on the far shore and offers a trip back to missed objectives',()=>{
  const ferry=pad(0,0,-7,9,6,'ferry',{dz:-8,duet:true})
  const far=pad(0,0,-22,9,6,'garden')
  const s=freedom(course([],{d:6},[ferry,far]))
  const hop=z=>{
    advance(s,1,twins({z,jump:true}))
    advance(s,53,twins({z}))
  }
  hop(-1)
  advance(s,164)
  assert.equal(s.land[1].phase,1)
  advance(s,13,twins(forward))
  hop(-1)
  advance(s,192)
  assert.ok(s.players.every(p=>p.ground===2))
  assert.ok(s.land[1].unloaded&&s.land[1].phase===1)
  hop(1)
  advance(s,182)
  assert.ok(s.players.every(p=>p.ground===1))
  assert.equal(s.land[1].phase,0)
})

test('physics | crosswind, slippery ice and sinking islands affect movement',()=>{
  const wind=freedom(course([],{kind:'wind',dx:1.8,dz:-.5}))
  advance(wind,60)
  nearly(wind.players[0].x,-1.15+1.8)
  nearly(wind.players[0].z,-.5)
  const ice=freedom(course([],{kind:'ice'}))
  advance(ice,42,[forward])
  advance(ice,10)
  assert.ok(ice.players[0].vz<-4)
  const sink=freedom(course([],{kind:'sink'}))
  advance(sink,230)
  assert.equal(sink.land[0].active,false)
  advance(sink,100)
  assert.equal(sink.land[0].active,true)
})

test('co-op | a parcel has to change hands before delivery',()=>{
  const s=freedom(course([object('cargo',0,-1.15,0),object('socket',1,1.15,0)]))
  advance(s,1,twins(press))
  assert.ok(s.players[0].cargo&&!s.links[1])
  advance(s,14,[{x:.4}])
  assert.ok(advance(s,1,[press]).includes('swap'))
  assert.ok(s.players[1].cargo&&!s.players[0].cargo)
  advance(s,22)
  assert.ok(advance(s,1,[null,press]).includes('drop'))
  assert.ok(s.links[1]&&!s.players[1].cargo)
})

test('co-op | simultaneous pressure, delayed bridge rise and pair lever timeout',()=>{
  const s=freedom(course(pair('pad'),{},[pad(0,.55,-19,7,6,'bridge',{link:1})]))
  advance(s,1)
  assert.ok(s.links[1]&&!s.land[1].active)
  advance(s,27)
  assert.ok(s.land[1].active)
  nearly(s.land[1].y,.55)
  const b=freedom(course(pair('lever',true)))
  advance(b,1,[press])
  advance(b,151)
  advance(b,1,[null,press])
  assert.ok(!b.links[1])
  advance(b,10)
  advance(b,1,[press])
  assert.ok(b.links[1])
})

test('co-op | echo listens for three alternating strikes and resets a missed response',()=>{
  const s=freedom(course(pair('lever','echo')))
  advance(s,1,[null,press])
  assert.equal(s.things[0].notes,0)
  advance(s,20)
  advance(s,1,twins(press))
  assert.ok(!s.links[1])
  advance(s,126)
  assert.ok(s.things[0].next&&!s.things[1].next)
  for(const hand of [[press],[null,press],[press]]){
    assert.ok(!s.links[1])
    advance(s,15,hand)
  }
  assert.ok(s.links[1])
})

test('co-op | mirrors need continuous light from both hands',()=>{
  const s=freedom(course(pair('pad','light')))
  advance(s,72,[press])
  assert.ok(!s.links[1]&&!s.things[0].charge)
  advance(s,30,twins(press))
  nearly(s.things[0].charge,.5)
  advance(s,20)
  assert.equal(s.things[0].charge,0)
  advance(s,61,twins(press))
  assert.ok(s.links[1])
})

test('co-op | each boss repels solo attacks and opens a window for the other crab',()=>{
  for(const enemy of ['bell','collector','seal']){
    const s=freedom(course([object('enemy',-1,0,0,{enemy})]))
    advance(s,1,[press])
    assert.equal(s.things[0].marked,0)
    advance(s,18)
    advance(s,1,[press])
    assert.ok(!s.links[1])
    assert.ok(advance(s,1,[null,press]).includes('fight'))
    assert.ok(s.links[1])
  }
})

test('co-op | the bell delays the reply and the collector guards attacks from a single flank',()=>{
  const bell=freedom(course([object('enemy',-1,0,0,{enemy:'bell'})]))
  advance(bell,1,twins(press))
  assert.ok(!bell.links[1])
  advance(bell,20)
  advance(bell,1,[null,press])
  assert.ok(bell.links[1])
  const collector=freedom(course([object('enemy',-1,0,-1.7,{enemy:'collector'})]))
  advance(collector,1,twins(press))
  assert.ok(!collector.links[1])
  advance(collector,20,twins(forward))
  advance(collector,1,[null,press])
  assert.ok(collector.links[1])
})

test('saves | serialize in flight, resume deterministically, reject corrupt or unrelated data',()=>{
  const m=voyage(0),s=freedom(m)
  advance(s,13,[{...leap,...forward},{x:-.7}])
  const data=s.save()
  const b=freedom(m,JSON.parse(JSON.stringify(data)))
  advance(s,17)
  advance(b,17)
  assert.deepEqual(s.save(),b.save())
  assert.equal(freedom(voyage(1),data).time,0)
  for(const malformed of [{links:null},{residual:1e10},{residual:NaN}]){
    assert.equal(freedom(m,{...data,...malformed}).time,0)
  }
  const old=s.save()
  old.land[2].oz-=2
  assert.equal(freedom(m,old).time,0)
  data.players[0].x=Number.NaN
  assert.equal(freedom(m,data).time,0)
})

function reachYard(index,condition){
  const map=voyage(index)
  const s=freedom(map)
  let n=0
  for(let frame=0;frame<7200;frame++){
    const plan=guideFreedom(s,map.route[n])
    if(plan.arrived&&n+1<map.route.length){n++;continue}
    s.tick(1/60,plan.inputs)
    if(condition(s))return {s,map}
  }
  assert.fail('Unreached courtyard '+index)
}

test('locks | a short pressure pulse cannot secure a span, no respawn anchor on a draining bridge',()=>{
  const {s}=reachYard(10,s=>s.land.some(a=>a.pressure!=null&&a.active))
  const a=s.land.find(a=>a.pressure!=null&&a.active)
  const feed=s.things[a.pressure]
  const hold=s.players[feed.who]
  assert.ok(feed.active&&!feed.done&&!s.links[a.link])
  advance(s,23,[{x:1},{}])
  assert.ok(!feed.active&&a.active)
  assert.equal(hold.ground,feed.base)
  advance(s,79)
  assert.ok(!a.active&&a.phase===0&&!feed.done&&!s.links[a.link])
  for(const player of s.players)assert.notEqual(player.safe.ground,a.id)
})

test('locks | the load catches the winding pawl and a running partner lifts the deck',()=>{
  const {s,map}=reachYard(32,s=>s.land.some(a=>a.armed&&a.crank>.24))
  const deck=s.land.find(a=>a.armed),height=deck.y
  const {who}=s.things[deck.pressure]
  assert.equal(s.players[1-who].ground,deck.id)
  assert.ok(deck.crank<.5&&!s.links[deck.link])
  const restored=freedom(map,s.save())
  for(const test of [s,restored]){
    advance(test,28,[{},{x:-1}])
    advance(test,25)
  }
  assert.deepEqual(s.save(),restored.save())
  assert.ok(deck.y>height+1.36)
  nearly(s.players[1-who].y,deck.y)
})

test('postal counter | trading two packages is atomic and a single chute cannot consume one',()=>{
  const {s,map}=reachYard(19,s=>s.players.every((p,i)=>p.cargo?.who===1-i))
  assert.equal(s.things[s.players[0].cargo.id].twin,s.players[1].cargo.link)
  const chutes=s.things.filter(t=>t.kind==='socket'&&t.twin!=null)
  const addresses=chutes.map(t=>({land:t.base,x:t.x,z:t.z,thing:t.id}))
  for(let f=0;f<460&&!chutes[0].window;f++){
    const input=guideFreedom(s,addresses).inputs
    input[1].act=false
    s.tick(1/60,input)
  }
  assert.ok(chutes[0].window>0&&!chutes[1].window)
  const reload=freedom(map,s.save())
  for(const model of [s,reload])advance(model,122)
  assert.deepEqual(reload.save(),s.save())
  assert.ok(!chutes[0].window&&chutes.every(t=>!t.done&&!s.links[t.link]))
  assert.ok(s.players.every(p=>p.cargo))
})

test('printing press | a wrong pair smudges one impression and waits for a changed footprint',()=>{
  const {s}=reachYard(49,s=>s.things.some(t=>t.lock==='press'&&t.notes===1))
  const impressions=s.things.filter(t=>t.lock==='press')
  assert.ok(impressions.every(t=>t.window>0&&!t.done))
  const events=advance(s,260)
  assert.equal(events.filter(e=>e==='smudge').length,1)
  assert.ok(impressions.every(t=>t.notes===0&&!t.done))
})

test('courtyards | saved passengers and parcels from the old finish keep their position',()=>{
  const map=voyage(19),old=structuredClone(map)
  old.things.length=map.annex.things
  old.land.length=map.annex.first+1
  old.land.at(-1).kind='finish'
  delete old.annex
  const s=freedom(old)
  let n=0
  for(let i=0;i<1800&&!s.players[1].cargo;i++){
    const plan=guideFreedom(s,old.route[n])
    if(plan.arrived){n++;continue}
    s.tick(1/60,plan.inputs)
  }
  assert.ok(s.players[1].cargo)
  const data=s.save()
  const resumed=freedom(map,data)
  assert.deepEqual(resumed.players,s.players)
  assert.deepEqual(resumed.things.slice(0,old.things.length),s.things)
  assert.equal(resumed.time,s.time)
  assert.equal(resumed.land[map.annex.first].kind,'wood')
  assert.equal(resumed.land.length,map.land.length)
  assert.equal(data.land.at(-1).kind,'finish')
})

// Full authored paths including optional side visits. No teleportation,
// state edits, dropped hazards or alternative controls for simulation.
for(let chapter=0;chapter<8;chapter++){
  test('chapter '+(chapter+1)+' | twelve voyages with both sticks, real actions and one serialized restart per path',t=>{
    let frames=0,stars=0,falls=0
    for(let i=chapter*12;i<(chapter+1)*12;i++){
      const m=voyage(i),pristine=JSON.stringify(m)
      let s=freedom(m),way=0,since=0,resumed=false
      while(!s.won&&way<m.route.length){
        const {inputs,arrived}=guideFreedom(s,m.route[way])
        if(arrived){way++;since=0;continue}
        if(++since>720)assert.fail('stalled on voyage '+(i+1)+' at waypoint '+way+' · '+s.goal)
        const events=s.tick(1/60,inputs)
        if(!m.route[way][0]?.sail)assert.ok(!s.sailing&&!events.some(e=>e.type==='sail'),'pilot used sail outside a gliding passage')
        falls+=events.filter(e=>e.type==='fall').length
        frames++
        if(!resumed&&way>=m.route.length/2){
          s=freedom(m,s.save())
          resumed=true
        }
      }
      assert.ok(resumed,'no checkpoint on '+(i+1))
      assert.ok(s.won&&s.players.every(p=>p.ground===s.land.length-1),'finish '+(i+1))
      assert.ok(s.things.every(o=>!o.link||o.done),'objective '+(i+1))
      assert.equal(s.star,m.things.some(o=>o.kind==='star'),'secret '+(i+1))
      if(s.star)stars++
      assert.equal(JSON.stringify(m),pristine,'mutated terrain '+(i+1))
      assert.deepEqual(s.tick(1/60,twins(leap)),[])
    }
    t.diagnostic(frames+' frames at 60 Hz, '+stars+' side visits, '+falls+' falls')
  })
}

test('a held direction cannot immediately repeat a fall after returning to shore',()=>{
  const s=freedom(course([],{d:6}))
  const events=advance(s,240,[forward])
  assert.equal(events.filter(e=>e==='fall').length,1)
  const player=s.players[0]
  assert.ok(player.grounded&&player.recover)
  advance(s,1,[])
  assert.ok(!player.recover)
  advance(s,7,[{z:1}])
  assert.ok(player.vz>0)
})

const lighthouse=signal=>course(pair('pad','light').map(p=>({...p,signal})))

test('lighthouse | the takeoff must come from each deck within the same flash',()=>{
  const s=freedom(lighthouse('jump'))
  advance(s,75,twins(press))
  assert.ok(!s.links[1])
  advance(s,1,[leap])
  assert.ok(s.things[0].window>1)
  advance(s,75)
  assert.equal(s.things[0].window,0)
  advance(s,1,[null,leap])
  assert.ok(!s.links[1])
  advance(s,14)
  assert.ok(advance(s,1,[leap]).includes('switch'))
  assert.ok(s.links[1])
})

test('lighthouse | the second lens reverses after alignment and remembers the first pass',()=>{
  const map=lighthouse('sweep')
  let s=freedom(map)
  advance(s,71,twins(press))
  assert.equal(s.things[0].charge,0)
  const targets=s.things.map(t=>t.spot)
  const move=()=>advance(s,15,s.things.map(t=>({z:Math.sign(t.spot)})))
  move()
  advance(s,28)
  assert.ok(!s.links[1])
  assert.equal(s.things[0].charge,.5)
  s=freedom(map,s.save())
  assert.deepEqual(s.things.map(t=>t.spot),targets.map(z=>-z))
  move()
  move()
  advance(s,30)
  assert.ok(s.links[1])
})

test('lighthouse | the landing stays put through the toss, reload, late catch and answer',()=>{
  const map=lighthouse('return')
  const s=freedom(map)
  const spots=s.things.map(t=>t.spot)
  assert.ok(s.things[1].next)
  advance(s,4,[press])
  assert.equal(s.things[1].window,0)
  advance(s,23,[null,press])
  assert.deepEqual(s.things.map(t=>t.spot),spots)
  assert.ok(s.things[0].window>0)
  const resumed=freedom(map,s.save())
  advance(s,100)
  advance(resumed,100)
  assert.deepEqual(s.save(),resumed.save())
  assert.ok(!s.links[1])
  advance(s,14,[{z:Math.sign(spots[0])}])
  assert.ok(s.things[0].next&&!s.things[1].next)
  advance(s,20,[{z:-Math.sign(spots[0]),act:true}])
  assert.equal(s.things[0].notes,3)
  advance(s,15,[null,{z:Math.sign(s.things[1].spot)}])
  advance(s,60)
  assert.ok(s.links[1])
})

test('lighthouse | a well-timed jump intercepts the moving spark before touchdown',()=>{
  const s=freedom(lighthouse('relay'))
  advance(s,10,[{z:Math.sign(s.things[0].spot)},press])
  advance(s,27)
  advance(s,1,[leap])
  advance(s,9)
  assert.ok(!s.players[0].grounded&&s.time<.8)
  assert.ok(s.links[1])
})

test('lighthouse | old version 1 hold saves retain the journey and the raised bridges',()=>{
  const old=course(pair('pad','light')),map=lighthouse('relay')
  const s=freedom(old)
  advance(s,27,twins(press))
  const resumed=freedom(map,s.save())
  nearly(resumed.time,s.time)
  assert.equal(resumed.things[0].charge,0)
  assert.equal(resumed.things[1].signal,'relay')
  assert.ok(resumed.things[1].next)
  advance(s,41,twins(press))
  const crossed=freedom(map,s.save())
  nearly(crossed.time,s.time)
  assert.ok(crossed.links[1]&&crossed.things.every(t=>t.done&&!t.next))
})

function berth(map){
  const s=freedom(map)
  let way=0
  for(let n=0;n<720;n++){
    const {arrived,inputs}=guideFreedom(s,map.route[way])
    if(arrived){
      way++
      if(map.route[way]?.[0]?.thing!=null)return {s,way}
    }else s.tick(1/60,inputs)
  }
  assert.fail('boats not reached')
}

test('lighthouse | a moving catch can miss, return, be aimed at either end and launch again',()=>{
  const map=voyage(68),{s,way}=berth(map)
  const [a,b]=s.things.filter(t=>t.boat)
  const width=b.x-a.x
  assert.ok(b.next)
  advance(s,30,[null,press])
  assert.equal(a.notes,1)
  assert.ok(b.x-a.x>width)
  const restored=freedom(map,s.save())
  const events=advance(s,35,[null,press])
  advance(restored,35,[null,press])
  assert.deepEqual(restored.save(),s.save())
  assert.ok(events.includes('bounce')&&a.hit>0&&!s.links[a.link])
  advance(s,45,[null,press])
  assert.equal(a.notes,0,'holding the launch button does not fire another shot')
  assert.ok(a.spot<a.z)
  advance(s,8,[null,{z:1}])
  assert.ok(a.spot>a.z)
  advance(s,1,[null,press])
  assert.ok(a.notes===1&&b.toss)
  const landing=b.toss.to.spot
  for(let n=0;n<240&&!a.done;n++){
    const {inputs}=guideFreedom(s,map.route[way])
    s.tick(1/60,inputs)
    if(a.notes===1)nearly(b.toss.to.spot,landing)
  }
  assert.ok(a.done&&b.done&&s.links[a.link])
  advance(s,40)
  for(const t of [a,b]){
    nearly(t.x,s.land[t.base].x)
    nearly(t.z,s.land[t.base].z)
  }
})

test('lighthouse | old static shores migrate with both passengers, including completed version 1 holds',()=>{
  const map=voyage(68)
  const old=structuredClone(map)
  for(const deck of old.land)if(deck.formerShore){
    deck.kind=deck.formerShore
    for(const key of ['formerShore','dx','dy','dz','period'])delete deck[key]
  }
  for(const t of old.things)if(t.signal==='return')delete t.signal
  const {s}=berth(old)
  for(const done of [false,true]){
    advance(s,32,twins(press))
    const checkpoint=s.save(),resumed=freedom(map,checkpoint)
    nearly(resumed.time,s.time)
    assert.equal(resumed.things.filter(t=>t.boat).length,2)
    assert.equal(resumed.things[0].done,done)
    advance(resumed,60)
    for(const p of resumed.players)assert.equal(resumed.land[p.ground].kind,'ferry')
    assert.deepEqual(checkpoint,s.save())
  }
})
