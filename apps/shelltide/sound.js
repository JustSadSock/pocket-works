import {stageAudio} from './soundstage.js'
// Bus levels are interpolated, so speech ducks an existing cue without rewinding it.
const bank=['quay','under','storm','dawn','bazaar','ice','lamps','molt']
export function sound(settings){
  let ac,master,noise,fxBus,track=-1,paused=true,started=false,delay=0,speaking=false,prior=-1,variation=0
  const stream=url=>{const a=new Audio();a.preload='none';a.volume=0;if(url)a.src='assets/'+url+'.mp3';return a}
  const waves=stream('sea'),songs=bank.map(stream)
  let actor=stream(),buffer=stream()
  function prepare(url){if(!buffer.src.endsWith(url)){buffer.preload='auto';buffer.src=url}}
  waves.loop=true
  const play=a=>{if(a.paused)a.play().catch(()=>{})}
  function start(){
    if(!ac&&window.AudioContext){
      ac=new AudioContext()
      const comp=ac.createDynamicsCompressor()
      comp.threshold.value=-12;comp.knee.value=9;comp.ratio.value=7
      comp.attack.value=.004;comp.release.value=.146
      master=ac.createGain();master.gain.value=.61
      master.connect(comp);comp.connect(ac.destination)
      noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
      const data=noise.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      fxBus=stageAudio(ac,master,noise,settings)
    }
    started=true;ac?.resume().catch(()=>{})
  }
  let release
  function pause(flag){
    clearTimeout(release)
    paused=flag
    if(flag){
      fxBus?.clear()
      for(const a of [waves,...songs,actor])a.pause()
      ac?.suspend().catch(()=>{})
    }else{
      start()
      if(speaking&&settings.voice)play(actor)
      if(settings.music&&track>=0)play(songs[track])
      if(settings.fx)play(waves)
    }
  }
  let currentLine
  function voice(line,cast){
    currentLine=line
    actor.pause();actor.onended=null
    speaking=!!line
    if(line&&settings.voice){
      if(buffer.src.endsWith(line.src)){[buffer,actor]=[actor,buffer];actor.currentTime=0}
      else actor.src=line.src
      actor.volume=.79
      play(actor)
    }else if(line&&settings.fx&&settings.chatter&&(cast==='0'||cast==='1')){
      const tone=/\?/u.test(line.text)?'ask':/[!]/u.test(line.text)?'joy':/…/u.test(line.text)?'worry':'answer'
      fxBus?.ready.then(ok=>{
        if(ok&&!paused&&currentLine===line&&settings.fx&&settings.chatter&&!settings.voice)
          fxBus.sound('chat',Number(cast),tone)
      })
    }
  }
  function cue(index,danger=false){
    const next=index>=96?3:danger?2:[0,4,2,5,1,6,7,3][Math.floor(index/12)]
    if(next!==prior){track=prior=next;delay=variation=0}
  }
  function mix(dt){
    if(!started||paused)return
    const duck=speaking&&settings.voice
    if(duck&&actor.ended)speaking=false
    if(!settings.voice)actor.pause()
    if(track>=0&&songs[track].ended&&!delay){delay=8+Math.random()*11;songs[track].currentTime=0
      variation=(variation+1)%3
      track=[prior,[4,5,7,0,0,1,3,2][prior],[6,6,4,6,6,3,5,1][prior]][variation]}
    delay=Math.max(0,delay-dt)
    for(let i=-1;i<songs.length;i++){
      const a=i<0?waves:songs[i],soft=fxBus?.duck()
      const target=(i<0?(settings.fx?.118:0):(settings.music&&track===i&&!delay?.294:0))*(duck?.35:soft?.68:1)
      if(target>0&&!a.error&&a.paused)play(a)
      const v=a.volume+(target-a.volume)*Math.min(1,dt*(duck||soft?9:2.6))
      if(!target&&v<.005)a.pause()
      a.volume=Math.min(1,Math.max(0,v))
    }
  }
  function finish(){
    if(!ac||!settings.fx||!paused)return
    ac.resume().catch(()=>{})
    fxBus.sound('win',0)
    release=setTimeout(()=>{if(paused)ac.suspend().catch(()=>{})},1650)
  }
  function fx(event,i,material,intensity,note){
    if(!settings.fx||!fxBus||paused||ac.state==='closed')return
    fxBus.sound(event,i,material,intensity,note,speaking&&settings.voice)
  }
  return {start,pause,finish,cue,mix,voice,fx,prepare,calling:i=>fxBus?.calling(i),get actor(){return actor}}
}
