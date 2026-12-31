// Bus levels are interpolated, so speech ducks an existing cue without rewinding it.
const bank=['quay','under','storm','dawn','bazaar','ice','lamps','molt']
export function sound(settings){
  let ac,master,noise,track=-1,paused=true,started=false,delay=0,speaking=false,prior=-1,variation=0
  const stream=url=>{const a=new Audio();a.preload='none';a.volume=0;if(url)a.src='assets/'+url+'.mp3';return a}
  const waves=stream('sea'),songs=bank.map(stream)
  let actor=stream(),buffer=stream()
  function prepare(url){if(!buffer.src.endsWith(url)){buffer.preload='auto';buffer.src=url}}
  waves.loop=true
  const play=a=>{if(a.paused)a.play().catch(()=>{})}
  function start(){
    if(!ac&&window.AudioContext){
      ac=new AudioContext()
      master=ac.createGain();master.gain.value=.43;master.connect(ac.destination)
      noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
      const data=noise.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    }
    started=true;ac?.resume().catch(()=>{})
  }
  function pause(flag){
    paused=flag
    if(flag){
      for(const a of [waves,...songs,actor])a.pause()
      ac?.suspend().catch(()=>{})
    }else{
      start()
      if(speaking&&settings.voice)play(actor)
      if(settings.music&&track>=0)play(songs[track])
      if(settings.fx)play(waves)
    }
  }
  function voice(line){
    actor.pause();actor.onended=null
    speaking=!!line
    if(line&&settings.voice){
      if(buffer.src.endsWith(line.src)){[buffer,actor]=[actor,buffer];actor.currentTime=0}
      else actor.src=line.src
      actor.volume=.96
      play(actor)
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
      const a=i<0?waves:songs[i],target=(i<0?(settings.fx?.132:0):(settings.music&&track===i&&!delay?.33:0))*(duck?.26:1)
      if(target>0&&!a.error&&a.paused)play(a)
      const v=a.volume+(target-a.volume)*Math.min(1,dt*(duck?6:2.1))
      if(!target&&v<.005)a.pause()
      a.volume=Math.min(1,Math.max(0,v))
    }
  }
  function shape(hz,len,gain,noiseLayer=false,ratio=.72,after=0){
    const at=ac.currentTime+after,node=noiseLayer?ac.createBufferSource():ac.createOscillator()
    const env=ac.createGain()
    if(noiseLayer){
      node.buffer=noise
      const f=ac.createBiquadFilter()
      f.type='bandpass';f.frequency.value=hz;f.Q.value=2.8
      node.connect(f);f.connect(env)
    }else{
      node.frequency.setValueAtTime(hz,at)
      node.frequency.exponentialRampToValueAtTime(hz*ratio,at+len)
      node.connect(env)
    }
    env.gain.setValueAtTime(.00001,at);env.gain.exponentialRampToValueAtTime(gain,at+.004)
    env.gain.exponentialRampToValueAtTime(.00001,at+len)
    env.connect(master);node.start(at);node.stop(at+len)
  }
  function fx(event,i=0,enemy,intensity=.7){
    if(!settings.fx||!ac||ac.state==='closed')return
    const p=.963+Math.random()*.074
    const click=(f,t,v,a=0)=>{shape(f*p,t,v,false,.97,a);shape(f*p*2.64,t*.58,v*.38,false,.94,a);shape(f*1.6,.062,v*.72,true,1,a)}
    const timber=['wood','bridge','lift','float','ferry','sink'].includes(enemy)
    const wet=enemy==='sand'||enemy==='garden',ice=enemy==='ice'
    const weight=.21+.79*Math.min(1,Math.max(0,intensity))
    const shell=i?.89:1.14
    switch(event){
      case 'foot':
        if(ice||enemy==='wind')shape(2750*p,.14,.068*weight,true)
        else if(wet)shape(1360*p,.11,.086*weight,true)
        else {
          click((timber?284:530)*shell,.064,.069*weight)
          click((timber?331:682)*shell,.048,.033*weight,.032)
        }
        break
      case 'bump':case 'brush':
        click((event==='brush'?480:239)*shell,.13,.19*weight)
        shape(680,.13,.129*weight,true);break
      case 'jump':case 'bounce':shape(355,.145,.19,false,event==='bounce'?3.1:1.87);shape(910,.129,.21,true);break
      case 'sail':shape(630,.6,.22,true);shape(1310,.3,.23,true,1,.07);click(732,.22,.16,.06);break
      case 'dash':shape(1440,.23,.39,true);shape(430,.22,.15,false,.41);break
      case 'land':
        shape((timber?152:204)*shell*p,.11+.12*weight,.28*weight,false,.38)
        shape((ice?3100:wet?1280:854)*p,.09+.086*weight,.2*weight,true)
        if(!wet)click((ice?1358:timber?292:468)*shell,.16,.098*weight,.026)
        if(timber)shape(89*p,.27,.15*weight,false,.76,.04)
        break
      case 'fall':shape(875,.44,.46,true);shape(245,.24,.27,false,.52);break
      case 'move':click(i?464:761,.074,.18);shape(i?3200:1420,.088,.16,true,1,.038);break
      case 'slide':shape(1765,.4,.4,true);shape(540*p,.19,.18,false,1.63);break
      case 'attack':case 'hit':case 'fight':
        shape(120,.4,.6,false,.45);shape(690,.42,.56,true)
        if(enemy==='eel')shape(4300,.42,.58,true)
        else if(enemy==='gull')shape(962,.33,.24,false,1.67)
        else for(let k=0;k<4;k++)click((enemy==='urchin'?736:201)+k*80,.117,.19,k*.04)
        break
      case 'switch':case 'gate':case 'mirror':case 'swap':
        click(315,.28,.42);click(690,.23,.31,.098);shape(1550,.32,.43,true);break
      case 'pearl':case 'secret':case 'rescue':case 'win':
        click(825,.42,.31);click(1235,.45,.24,.095);shape(360,.37,.25,true);break
      case 'drop':shape(410,.35,.67,true);click(i?209:342,.33,.47);break
      case 'take':click(i?365:756,.155,.35);shape(450*p,.13,.28,false,1.48);break
      case 'no':shape(154,.12,.4,false,.42);shape(840,.11,.19,true);break
      default:click(501,.104,.21)
    }
  }
  return {start,pause,cue,mix,voice,fx,prepare,get actor(){return actor}}
}
