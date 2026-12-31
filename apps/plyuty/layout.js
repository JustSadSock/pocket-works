import {placeBlocks} from './places.js'
import {addWickets} from './wickets.js'
import {extend} from './perimeter.js'
import {stand} from './forest.js'
import {wicket,span,streetPlan,yards} from './street.js'
import {yardPlan} from './yards.js'
export {yards} from './street.js'
import {extraWalls} from './architecture.js'
import {Space,box,segment,turn} from './physics.js'
import {houses,roadX,fenceX,height,trees,crossingZ,waterY} from './terrain.js'
export const front=z=>11.446-.09183*z
export const inside=(x,z)=>x>front(z)&&x<19.4&&Math.abs(z)<5
export const van={x:-2.85,z:35}, engine={x:roadX(-67)-3.3,z:-67}
export const items=[
 ['radio',12.42,-1.75,1.04,'Магнитофон'],['can',-2.7,37.72,.47,'Канистра'],['engine',engine.x,engine.z,.76,'Генератор'],
 ['nails',14.25,4.44,.69,'Доски и гвозди'],['med',17.65,-4.5,1.04,'Аптечка'],['ammo',18.84,.4,1.08,'Патроны'],
 ['water',12.49,-2.65,.97,'Питьевая вода'],['food',18.81,-.23,1,'Консервы'],['log',-1.78,34.4,1.2,'Путевой лист'],
 ['pack',-3.4,37.78,.58,'Сумка фельдшера'],['tools',engine.x+1.5,-67,.32,'Ящик плотника'],
 ['letter',8.24,3.3,.85,'Открытка'],['cache',-24,17,.5,'Полевой запас'],['bank',72,17,.75,'Сухой мешок']
].map(([id,x,z,h,name])=>({id,x,z,y:h+height(x,z),name}))
export function plan(walk=false){
 const space=new Space(),parts=[],barriers=[],walls=[]
 const add=b=>space.add(b)
 function panel(b,kind,hp,id) {
  Object.assign(b,{kind,id:id||kind+parts.length,hp,max:hp})
  parts.push(b);return add(b)
 }
 function door(x,z,w,yaw,id,side) {
  const hinge={x:x-w/2*Math.cos(yaw),z:z+w/2*Math.sin(yaw)}
  const b=panel(box(x,z,w,.11,yaw,{hinge,angle:yaw,side,open:false,boards:0,hi:2.33}),'door',id==='gate'?125:100,id)
  turn(b,yaw);return b
 }
 door(front(0),0,1.46,-1.479,'entry',-1)
 const gate=door(fenceX(wicket),wicket,span,-1.564,'gate',-1)
 Object.assign(gate,{key:'home',label:yards.home.name,hint:yards.home.hint,material:'wood',ground:0,gateStyle:'wicket',hi:2.01})
 const wall=(a,b,d=.27)=>{const part=segment(a,b,d,{wall:true});walls.push(part);add(part)}
 const f=z=>[front(z),z]
 const home=houses[0]
 for(const [a,b] of [[-16.05,-3.75],[-1.48,-.73],[.73,1.68],[4.02,8.67]])wall(f(a),f(b))
 for(const [a,b] of [[-3.75,-1.48],[1.68,4.02]]){
  const s=segment(f(a),f(b),.14,{lo:.91,hi:2.4,boards:0})
  panel(s,'glass',1)
  add(segment(f(a),f(b),.24,{hi:.91,pass:true,sill:true}))
 }
 for(let i=1;i<home.length-1;i++)wall(home[i],home[i+1])
 for(const z of [-5,5])wall(f(z),[19.4,z],.19)
 wall([19.4,5],[19.4,-5],.19)
 for(const a of houses.slice(1))for(let i=1;i<a.length;i++)add(segment(a[i-1],a[i],.24))
 for(const [x,z,h] of stand)if(h>=4)add(box(x,z,.23+h*.014,.23+h*.014))
 for(const params of extraWalls){
  const [x,z]=params
  add(box(...params,params===extraWalls[7]?{hi:height(x,z)+2.88}:{}))
 }
 const infill=streetPlan(add,panel,barriers)
 if(!walk)for(const s of [-1,1]){
  const a=s*(s<0?.27:.978)
  add(box(van.x+s*(.853-.42*Math.cos(a)),van.z+2.34+s*.42*Math.sin(a),.838,.075,a,{lo:.14,hi:1.79}))
 }
 if(!walk)add(box(van.x,van.z,2.08,5,0,{hi:2.55}))
 if(!walk)add(box(engine.x,engine.z,1.18,.74,0,{hi:height(engine.x,engine.z)+.96}))
 for(const [x,z,w,d,h] of [[12.28,-2.23,.86,2.3,.83],[18.83,.3,.85,3.2,.94],[16,4.48,3.3,.91,.94],[17.55,-4.45,2.85,.82,.9],[8.24,3.3,1.4,.58,.8]])add(box(x,z,w,d,0,{hi:h}))
 panel(box(13.8,-3.2,.57,.57,.28,{hi:1,movable:true}),'chair',42)
 for(const args of infill)panel(...args)
 yardPlan(panel,add,walk)
 for(const side of [-1,1])add(segment([75.6,crossingZ(75.6)+side*.84],[112.6,crossingZ(112.6)+side*.84],.066,{lo:waterY+.63,hi:waterY+2.1}))
 extend(space)
 addWickets(panel,walk)
 placeBlocks(space)
 return {walk,space,parts,barriers,walls}
}
