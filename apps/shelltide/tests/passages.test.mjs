import test from 'node:test'
import assert from 'node:assert/strict'
import {voyage} from '../voyages.js'
import {freedom} from '../freedom.js'
import {guideFreedom} from './pilot.mjs'

function cross({frame=76,start=0,method='hold',hz=60,reload=false,delay=0}={}){
  const map=voyage(0)
  let s=freedom(map),left=0,arrivals=0,falls=0,flight=0
  for(let tick=0;tick<5*hz;tick++){
    const n=tick*60/hz
    const keys=s.players.map((p,i)=>{
      const press=n-frame-i*delay
      const boost=method==='boost'
      const hold=method==='hold'||method==='solo'&&i===start
      const jump=press>=0&&(hold||press<(method==='fold'?31:9))
      const dash=(method==='dash'||boost)&&((press>=-4&&press<0)||(press>=31&&press<36))
      return {z:p.ground===2?0:-1,x:boost&&n>15&&n<20?(i?-1:1):0,jump,dash,act:boost&&n>37&&n<41}
    })
    const events=s.tick(1/hz,keys)
    if(events.some(e=>e.type==='bounce'&&e.gesture==='boost'))left++
    if(events.some(e=>e.type==='fall'))falls++
    if(s.sailing){
      flight++
      if(flight===Math.round(.38*hz)&&reload)s=freedom(map,JSON.parse(JSON.stringify(s.save())))
    }
    for(const e of events)if(e.type==='land'&&e.platform>=2)arrivals++
    if(s.players.every(p=>p.ground===2))break
  }
  return {s,arrivals,falls,flight,boost:left}
}

test('inlet | short jumps, a single held key, early fold and two dashes cannot clear the original lesson',()=>{
  for(const method of ['tap','solo','dash','boost','fold']){
    for(const frame of [57,76,89,94,99]){
      for(const start of method==='solo'?[0,1]:[0]){
        const {s,arrivals,falls,boost}=cross({frame,method,start})
        assert.equal(arrivals,0,method+' at '+frame)
        assert.equal(s.crossings[0].open,false)
        assert.ok(falls>0)
        assert.ok(s.players.every(p=>p.safe.ground<2))
        if(method==='boost')assert.ok(boost>0)
      }
    }
  }
})

test('inlet | both hold, including staggered starts and a save in flight',()=>{
  for(const hz of [30,60,120])for(const delay of [0,7,12]){
    const {s,falls,flight}=cross({hz,reload:true,delay})
    assert.ok(s.players.every(p=>p.ground===2))
    assert.ok(flight>hz*.65)
    assert.equal(falls,0)
    assert.equal(s.crossings[0].open,true)
  }
})

test('inlet | a short jump can be retried in place and the next two plates still matter',()=>{
  const {s}=cross({method:'tap'})
  for(let j=0;j<30;j++)s.tick(1/60)
  assert.ok(s.players.every(p=>p.ground===1&&!p.recover))
  for(let j=0;j<170&&!s.players.every(p=>p.ground===2);j++)
    s.tick(1/60,[0,1].map(()=>({z:-1,jump:true})))
  assert.ok(s.players.every(p=>p.ground===2))
  assert.deepEqual(s.crossings.map(c=>c.open),[true,false])
  assert.equal(s.land[6].active,false)
})

test('inlet | older garden checkpoints move together with the bank, without losing the first plate',()=>{
  const previous=voyage(0)
  for(const p of [...previous.land.slice(2),...previous.things])p.z=Math.round((p.z+9.45)*100)/100
  delete previous.crossings
  const s=freedom(previous)
  for(let j=0;j<125;j++)s.tick(1/60,[0,1].map(()=>({z:-1,jump:j===77})))
  assert.ok(s.players.every(p=>p.ground===2))
  const data=s.save()
  delete data.crossings
  const r=freedom(voyage(0),data)
  assert.equal(r.time,s.time)
  for(const p of r.players){
    assert.equal(p.ground,2)
    assert.ok(Math.abs(p.safe.z-s.players[0].safe.z+9.45)<.001)
  }
  assert.deepEqual(r.crossings.map(c=>c.open),[true,false])
  assert.equal(r.things[0].z,voyage(0).things[0].z)
})

test('passages | the complete campaign uses its marked crossings before reaching the flag',()=>{
  const seen={}
  for(let i=0;i<96;i++){
    const map=voyage(i)
    // Drive the two normal sticks to each departure. Check state as soon
    // as the first player secures the landing, before the other catches up.
    let s=freedom(map),next=0
    for(let j=0;j<9500&&!s.won;j++){
      const plan=guideFreedom(s,map.route[next])
      if(plan.arrived&&next<map.route.length-1){next++;continue}
      s.tick(1/60,plan.inputs)
      for(const c of s.crossings){
        const a=s.land[c.from]
        if(c.kind==='bridge')assert.ok(!c.open||s.links[a.link])
        if(c.kind==='sluice')assert.ok(!c.open||s.things[a.pressure].done)
        if(c.kind==='ferry'||c.kind==='lift')assert.ok(!c.open||a.phase>=.24||a.crossed)
        if(c.kind!=='sluice')for(const p of s.players){
          if(p.ground===c.to)assert.ok(c.open||c.flying,i+': '+c.kind+' '+c.from)
        }
      }
    }
    assert.ok(s.won,'stuck at '+i+' '+next)
    for(const c of s.crossings){
      assert.ok(c.open)
      seen[c.kind]=(seen[c.kind]||0)+1
    }
  }
  assert.deepEqual(seen,{sail:1,bridge:116,lift:13,ferry:8,sluice:36,bounce:16,boost:10})
})
