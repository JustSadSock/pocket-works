import {create,step} from './scenes.mjs'
import {flow} from './confluence.mjs'
const {evolve}=flow
import {sampleFlight,flightFrame} from './tide-traces.mjs'
const pickAt=90,end=330,waits=[113,83,83],traits=['feed','bind','link']
export const forkLength=pickAt+waits.reduce((a,b)=>a+b)+3*(end-pickAt)
export function makeFork(){
 let w=create(4),choice=0,clock=0,checkpoint=null,films=[],cards=[],pending=-1,selected=-1
 function play(k,copy=w){
  copy.phase='fight'
  const a=copy.actors[0]
  a.spells[0]=evolve(a.spells[0],traits[k])
  return copy
 }
 function compare(){
  w=structuredClone(checkpoint)
  w.phase='pick'
  clock=0;pending=-1;selected=-1
  films=traits.map((_,k)=>{
   const copy=play(k,structuredClone(checkpoint))
   for(let j=0;j<65;j++){step(copy);sampleFlight(copy)}
   return copy
  })
  cards=films.map(f=>({sp:f.actors[0].spells[0],slot:0}))
 }
 function choose(k){
  if(w.phase==='pick'&&selected<0&&traits[k]){
   selected=k;pending=k;clock=0
  }
 }
 function tick(auto,control){
  if(w.phase==='pick'){
   clock++
   if(auto&&clock===waits[choice]-20)pending=choice
   const finish=auto?clock===waits[choice]:selected!==-1&&clock>=12
   if(finish){play(auto?choice:selected);return null}
   for(let i=0;i<3;i++){
    let f=films[i]
    if(f.lab.t>303){f=films[i]=play(i,structuredClone(checkpoint))}
    step(f);sampleFlight(f)
   }
   return null
  }
  const keys=step(w,control)
  if(w.lab.t===pickAt){
   checkpoint=structuredClone(w);compare()
  }else if(w.lab.t===end&&auto&&choice<2){
   choice++;compare()
  }
  return keys[0]
 }
 return {tick,choose,get w(){return w},get draft(){
  return w.phase==='pick'?{pending,choices:cards,slot:0,previews:films.map(f=>flightFrame(f,1))}:{}
 }}
}
