import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.js'
import {items,engine} from '../layout.js'
import {dist,clamp} from '../physics.js'
import {height} from '../terrain.js'
test('From touchdown through the locked yard and broadcast to post-story survival',()=>{
const rate=60,dt=1/rate,log=[],steps=[]
const game=new Game((event,data)=>{
 if(event==='sound'&&data.name==='hurt') print('hit')
 if(event==='notice'||event==='read'||event==='end') print(event,data)
})
game.land()
const s=game.s,p=s.p
const roster=s.infected.map(e=>e.id)
assert.equal(roster.length,60)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const angle=(x,z)=>Math.atan2(p.x-x,p.z-z)
const player=()=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2),health:+p.health.toFixed(2),stamina:+p.stamina.toFixed(2)})
function print(...args){
 const {x,z,health,stamina}=player()

 log.push({t:s.time,...player(),event:args})
}
function frame(i={},yaw=p.yaw,pitch=p.pitch,command=null) {
 if(s.end)return
 const dyaw=+clamp(wrap(yaw-p.yaw),-.052,.052).toFixed(8),dpitch=+clamp(pitch-p.pitch,-.043,.043).toFixed(8)
 p.yaw+=dyaw;p.pitch+=dpitch
 const step={x:i.x||0,z:i.z||0,run:!!i.run,aim:!!i.aim,dyaw,dpitch,command}
 const last=steps.at(-1)
 if (!command && last && Object.keys(step).every(k=>step[k]===last[k]))last.frames++
 else steps.push({...step,frames:1})
 if(command)game.command(command)
 if(!s.end)game.tick(dt,i)
 if (s.end && s.end!=='full') throw Error('Lost')
}
const rest=(time=.5,i={})=>{for(let f=0;f<Math.ceil(time*rate);f++)frame(i)}
function look(x,z,h=1.44) {
 for(let f=0;f<85;f++){
  const yaw=angle(x,z)
  const pitch=Math.atan2(height(x,z)+h-height(p.x,p.z)-p.eye,Math.hypot(p.x-x,p.z-z))
  frame({},yaw,pitch)
  if(Math.abs(wrap(yaw-p.yaw))<.01&&Math.abs(pitch-p.pitch)<.01)return
 }
 throw Error('turn failed')
}
function go(x,z,run=false,r=.42) {
 const goal={x,z}
 const frames=Math.ceil((dist(p,goal)/2+3)*rate)
 for(let f=0;f<frames && dist(p,goal)>r;f++){
  const yaw=angle(x,z)
  const moving=Math.abs(wrap(yaw-p.yaw))<.28
  frame({z:moving?1:0,run:run&&moving&&dist(p,goal)>.96},yaw,-.064)
 }
 if(dist(p,goal)>r)throw Error('blocked '+x+','+z+' at '+JSON.stringify(player()))
}
function act(id,code='use',wait=.45) {
 const target=[...items,...game.loot,...game.layout.parts].find(b=>b.id===id)
 look(target.x,target.z,target.y!=null?target.y-height(target.x,target.z):1.17)
 if(game.focus()?.id!==id) throw Error('focus '+id+' got '+game.focus()?.id+' at '+JSON.stringify(player()))
 print(code,id)
 frame({},p.yaw,p.pitch,code);rest(wait)
}
const cmd=code=>frame({},p.yaw,p.pitch,code)
function shoot(n=1,limit=24){
 for(let k=0;k<n;k++){
  if(!p.ammo){cmd('reload');rest(1.7)}
  if(!p.ammo||s.end) return
  const target=s.infected.filter(a=>a.hp>0&&dist(a,p)<limit&&!game.layout.space.blocked(p,a,height(p.x,p.z)+1.51)).sort((a,b)=>dist(a,p)-dist(b,p))[0]
  if(!target)return
  let lock=0
  for(let f=0;f<90;f++){
   const yaw=angle(target.x,target.z)
   const pitch=Math.atan2(height(target.x,target.z)+1.66-height(p.x,p.z)-p.eye,dist(p,target))
   lock=Math.abs(wrap(yaw-p.yaw))<.046&&Math.abs(pitch-p.pitch)<.036 ? lock+1 : 0
   const fire=lock>=10 && !game.hand.attack && game.hand.aim>.97
   frame({aim:true},yaw,pitch,fire?'attack':null)
   if (fire) {print('shot',target.id,target.hp,dist(p,target).toFixed(1));rest(.35,{aim:true});break}
  }
 }
}
function triage() {if(p.health<.73 && p.meds)cmd('heal')}

assert.equal(p.ammo,4)
assert.equal(p.reserve,0)
go(3.55,7.46)
act('gate')
const gate=game.layout.parts.find(b=>b.id==='gate')
assert.equal(gate.open,false)
go(2.33,2.77)
act('key_home')
go(3.27,7.46)
act('gate')
assert.equal(gate.locked,false)
go(6.33,7.46)
go(8.96,7.42)
act('supply_home')
assert.equal(p.weapon,'axe')
go(5.76,7.56)
act('gate')
go(6.68,.14)
go(10.02,.04)
act('entry')
go(14.29,0)
go(17.41,.46)
act('ammo')
assert.equal(p.reserve,4)
go(14.04,-1.29)
rest(.42)
act('radio')
go(14.52,3.14)
act('nails')
go(13.13,0)
go(6.63,.15,true)
go(6.54,7.55)
act('gate','use',0)
rest(.35,{z:-1})
rest(.29)
go(.37,7.54)
cmd('gun')
go(.39,8.6)
shoot(2,22)
go(.37,29,true)
shoot(3,18)
go(.37,38.79,true)
go(-2.24,38.84)
act('can')
act('pack')
triage()
go(.72,38.88)
cmd('reload')
go(.75,12,true)
shoot(3,23)
go(.77,-24,true)
shoot(3,22)
triage()
go(.75,-55,true)
shoot(2,22)
go(engine.x+1.22,-65.93,true)
act('engine')
triage()
go(.6,-53,true)
go(.4,7.45,true)
go(6.16,7.49,true)
act('gate')
go(6.68,7.48)
act('gate','brace')
go(6.72,.05)
go(12.96,.07,true)
act('entry')
act('entry','brace')
act('entry','brace')
act('entry','brace')
triage()
act('radio')
go(16.4,.18)
look(11.45,0)
cmd('reload')
// Guard the transmitter with the remaining cartridges. When the last
// magazine runs dry the player must switch to the axe recovered on arrival.
for(let i=0;i<rate*38&&!s.end;i++){
 if(i%30===0)triage()
 if(p.ammo+p.reserve){
  if(i%18===0)shoot(1,12)
  frame({aim:true})
 }else{
  if(p.weapon!=='axe'&&!game.hand.attack)cmd('axe')
  const close=s.infected.filter(a=>a.hp>0).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  if(!close){frame();continue}
  const yaw=angle(close.x,close.z)
  const strike=dist(p,close)<1.67&&Math.abs(wrap(yaw-p.yaw))<.25&&!game.hand.attack
  frame({},yaw,-.08,strike?'attack':null)
 }
}
assert.equal(s.end,"full")
assert.ok(s.tape && s.power && s.taken.can && s.broadcast)
assert.deepEqual(s.infected.map(e=>e.id),roster)
assert.ok(s.p.health>0)
assert.ok(game.continueSurvival())
assert.equal(s.outcome,'full')
assert.equal(s.broadcast,false)
const live=new Game(undefined,game.save())
live.tick(dt,{})
assert.ok(live.s.time>s.time)
assert.equal(live.s.taken.supply_home,true)
assert.equal(live.s.end,undefined)
})
