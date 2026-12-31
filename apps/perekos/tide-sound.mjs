// The Web Audio clock is independent of requestAnimationFrame. Batch consecutive
// simulation ticks in one buffer, with a small queue and no accumulating delay.
import {SoundField,sample} from './soundfield.mjs'
const Context=window.AudioContext||window.webkitAudioContext
export const supported=typeof Context==='function'
let ac,master,next=0,mix=null,queue=[],nodes=new Set()
export function unlock(){
 if(!supported)return
 try{
  ac??=new Context({latencyHint:'interactive'})
  if(!master){master=ac.createGain();master.connect(ac.destination)}
  if(ac.state!=='running')void ac.resume()?.catch(()=>{})
 }catch{}
}
export function silence(){
 next=0;queue=[]
 if(!ac)return
 const t=ac.currentTime
 for(const s of nodes){
  s.gain.gain.cancelScheduledValues(t)
  s.gain.gain.setTargetAtTime(0,t,.004)
  s.src.stop(t+.021)
 }
 nodes.clear()
}
export function beginSound(seed){
 silence()
 mix=seed==null?null:new SoundField(seed)
}
export function emitSounds(w){
 if(!ac||!mix||ac.state!=='running')return
 if(queue.length>=7||w.phase==='result'&&mix.tail>=51)return
 queue.push(mix.tick(w))
}
export function flush(){
 if(!queue.length||!ac)return
 const t=ac.currentTime
 if(next<t+.002)next=t+.038
 if(next-t>.105){queue=[];return}
 const b=ac.createBuffer(2,queue.length*400,24000),l=b.getChannelData(0),r=b.getChannelData(1)
 let z=0
 for(const part of queue)for(let i=0;i<800;i+=2){
  l[z]=part[i];r[z++]=part[i+1]
 }
 queue=[]
 const src=ac.createBufferSource(),gain=ac.createGain(),entry={src,gain}
 nodes.add(entry)
 src.buffer=b;src.connect(gain);gain.connect(master)
 src.onended=()=>{nodes.delete(entry);src.disconnect();gain.disconnect()}
 src.start(next);next+=b.duration
}
export function audioStats(){return {state:ac?.state||'idle',voices:mix?.list.length??0,buffers:nodes.size,queued:queue.length}}

export function sound(k){
 if(!ac||!master)return
 const data=sample(k===9?'flint':'catch')
 const b=ac.createBuffer(1,data.length,24000)
 b.getChannelData(0).set(data)
 const src=ac.createBufferSource(),gain=ac.createGain(),entry={src,gain}
 nodes.add(entry)
 src.buffer=b;src.playbackRate.value=1.1;gain.gain.value=.22
 src.connect(gain);gain.connect(master)
 src.onended=()=>{nodes.delete(entry);src.disconnect();gain.disconnect()}
 src.start()
}
