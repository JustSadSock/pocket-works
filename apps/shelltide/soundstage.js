import {cues} from './foley.js'

// The pack stores PCM offsets. Decode into the device sample rate once,
// then schedule in seconds even on 44.1 kHz mobile hardware.
const {min,max,random}=Math
const take=(list,n)=>list[n%list.length]
const wobble=()=>1+.072*(random()-.5)
const wood=new Set(['wood','ferry','float','start','finish','lift','sink','bridge'])
const tin=['toeA','toeB','toeC','toeE'],stone=['toeD','toeC','toeB','toeA']
const voices=[
  {leap:['high','pipB','pipA','reply'],joy:['flutter','giggle'],worry:['reply','pipC'],ask:'pipB',answer:'flutter',find:'wonder'},
  {leap:['bob','startle','pop','yelp'],joy:['laugh','purr'],worry:['yelp','double'],ask:'bob',answer:'chirrup',find:'purr'}
]
export function stageAudio(ac,out,noise,settings){
  let samples,duckUntil=0
  const throttle=new Map(),count=new Map(),lastVoice=[-1,-1],onset=[0,0],feet=[0,0],live=new Set()
  const channels=[-.33,.33,0].map(pan=>{
    if(!ac.createStereoPanner)return out
    const node=ac.createStereoPanner()
    node.pan.value=pan;node.connect(out)
    return node
  })
  const ready=fetch('./assets/foley.wav').then(r=>{
    if(!r.ok)throw Error('foley')
    return r.arrayBuffer()
  }).then(b=>ac.decodeAudioData(b)).then(b=>{samples=b;return true},()=>false)
  function clear(){
    for(const node of live)try{node.stop()}catch{}
    live.clear();throttle.clear();lastVoice.fill(-1);duckUntil=0
  }
  function sound(event,seat=0,material,intensity=.72,note=0,speaking=false){
    const now=ac.currentTime
    const i=seat===1?1:0,q=1-i
    const step=event==='foot',jump=event==='jump'||event==='bounce'
    const force=min(1,max(.12,Number.isFinite(intensity)?intensity:.72))
    const low=['wind','flap','bubble','stroke'].includes(event)
    const key=event+seat
    const cooldown=step?.107:low?.24:jump?.136:event==='signal'?.06:.091
    if((throttle.get(key)??-1)>now||live.size>=(step||low?24:38))return
    throttle.set(key,now+cooldown)
    const n=count.get(key)||0
    count.set(key,n+1)
    const master=i?.888:1.056
    const base=now+.012+(step||jump||event==='land'?i*.034:0)
    const weight=.55+.45*force
    const level=(step?.398:event==='land'?.676:jump?.91:event==='ratchet'?.58:1)*(speaking?.64:1)
    function route(node,dest,env,player){
      dest.connect(env);env.connect(channels[player]||out)
      live.add(node)
      node.onended=()=>{live.delete(node);node.disconnect();dest.disconnect();env.disconnect()}
    }
    function source(node,dest,start,duration,gain,player,attack=.004,body=.29){
      if(live.size>=45)return
      const env=ac.createGain(),v=env.gain,end=start+duration
      const volume=max(.0002,gain*level*(.959+.082*random()))
      v.setValueAtTime(.00001,start)
      v.linearRampToValueAtTime(volume,start+min(attack,duration*.22))
      v.exponentialRampToValueAtTime(volume*.54,start+duration*body)
      v.exponentialRampToValueAtTime(.00001,end)
      route(node,dest,env,player)
      node.start(start);node.stop(end+.006)
    }
    function play(name,gain=1,rate=1,after=0,player=i){
      if(!samples||!cues[name]||live.size>=45)return
      const [start,len]=cues[name]
      const node=ac.createBufferSource(),env=ac.createGain()
      node.buffer=samples;node.playbackRate.value=rate*wobble()
      env.gain.value=gain*level*(.946+.108*random())
      if((step||event==='land')&&(name==='scruff'||name==='dust'||wood.has(material))){
        const filter=ac.createBiquadFilter()
        filter.type='lowpass';filter.frequency.value=wood.has(material)?3900:4800
        node.connect(filter);route(node,filter,env,player)
      }else route(node,node,env,player)
      node.start(base+after,start/24000,len/24000)
    }
    function body(freq,dur,amp,ratio=.77,after=0,player=i){
      const o=ac.createOscillator(),start=base+after,hz=freq*wobble()
      o.frequency.setValueAtTime(hz,start)
      o.frequency.exponentialRampToValueAtTime(hz*ratio,start+dur*.72)
      source(o,o,start,dur,amp,player)
    }
    function rub(freq,dur,amp,ratio=.78,after=0,player=i){
      const node=ac.createBufferSource(),f=ac.createBiquadFilter(),start=base+after
      node.buffer=noise;node.playbackRate.value=wobble()
      f.type='bandpass';f.Q.value=1.08+random()*.39
      f.frequency.setValueAtTime(freq,start);f.frequency.exponentialRampToValueAtTime(freq*ratio,start+dur)
      node.connect(f);source(node,f,start,dur,amp,player,min(.046,dur*.26),.45)
    }
    function emote(role,after=0,player=i,gain=1){
      if(!settings.chatter||lastVoice[player]>base+after)return
      const call=voices[player][role],name=Array.isArray(call)?take(call,n+player):call
      const rate=(player?1.12:.67)*(role==='worry'?.91:1)
      onset[player]=base+after
      lastVoice[player]=base+after+cues[name][1]/24000/rate+.17
      play(name,gain*(player?.99:.71),rate,after,player)
    }
    function ring(hz,after=0,gain=1,player=i){
      for(const [mult,time,amp] of [[1,.81,.16],[2.67,.56,.068],[4.14,.32,.036]])
        body(hz*mult,time,amp*gain,.996,after,player)
      play('bolt',gain*.35,1.05,after,player)
    }

    function sole(isLand){
      const timber=wood.has(material),ice=material==='ice'
      const sand=material==='sand'||material==='garden'
      const stride=feet[i]++,pitch=master*(stride%2?1.056:.973)
      const v=weight*(isLand?1.18:1)
      if(ice){
        play('skid',.99*v,pitch*.83);rub(4770,.164,.21*v,.48)
        body(1810*pitch,.145,.084*v,.89)
      }else if(sand){
        play(stride%2?'scruff':'dust',1.14*v,.89*pitch)
        rub(1430,.135,.274*v,.52)
        body(248*pitch,.106,.137*v,.46)
      }else{
        play(take(timber?tin:stone,stride+i),(timber?.87:1.12)*v,pitch*(timber?.77:1))
        body((timber?225:426)*pitch,.092,.13*v,.89)
        rub(timber?1170:2800,.085,.168*v)
      }
      if(!isLand){
        play(take(tin,stride+2+i),(sand?.42:.62)*v,pitch*1.09,.051)
        if(!samples||stride%3===1)body((timber?352:552)*pitch,.078,.079*v,.72,.049)
      }else{
        play('knock',(sand?.55:.91)*weight,pitch*(ice?1.32:1))
        body(191*pitch,.224,.31*weight,.39)
        play('toeD',.61*weight,pitch,.082)
      }
    }
    if(!step&&!low)duckUntil=max(duckUntil,now+(event==='toll'?.55:.26))
    switch(event){
      case 'chat':
        emote(material==='answer'&&n%2?'find':material,.015,i,.76)
        break
      case 'foot':sole(false);break
      case 'land':sole(true);break
      case 'jump':case 'bounce':
        play('spring',1.05,master*1.18)
        play('snap',.82,master)
        rub(631,.234,.41,3.1)
        body(261*master,.19,.178,event==='bounce'?2.68:1.95)
        if(event==='bounce'||n%4===2)play('slide',.42,master*1.69,.021)
        emote('leap',.051+i*.064)
        break
      case 'sail':play('page',1.05,1.21,0,2);play('flap',.57,1.18,.09,2);rub(380,.65,.39,2.76,.03,2);break
      case 'dash':case 'slide':
        play('wing',.92,1.27*master);rub(2150,.26,.46,.21);play('pip',.44,.73*master,.08);break
      case 'fall':
        play('bubble',1.29,master);rub(1430,.57,.46,.34)
        body(165,.18,.28,1.7);emote('worry',.125)
        break
      case 'rescue':case 'pull':
        play('clatter',.68,2.3);rub(860,.42,.38,2.42)
        play('catch',.83,1.14,.31,q);emote('answer',.396,q);break
      case 'swap':play('page',.91,1.37);play('catch',.84,1,.245,q);emote('ask',.01);emote('leap',.284,q);break
      case 'drop':case 'pickup':case 'take':
        play(event==='drop'?'knock':'page',.84,1.29*master)
        play('catch',.77,master,.066);body(315,.155,.124,1.27);break
      case 'bubble':case 'stroke':
        play('bubble',.52,master*(event==='stroke'?1.49:.75))
        rub(650,.34,.29,1.68);break
      case 'wind':case 'flap':
        if(event==='flap')play('wing',.5*weight,.78*master)
        rub(332,.71,.45*weight,2.16);break

      case 'latch':case 'switch':case 'gate':case 'mirror':
        play('bolt',1.24,1.04*master)
        play('catch',.78,master,.055);body(225,.16,.17,.52)
        if(event==='gate'||event==='latch')ring(631,.11,.74)
        break
      case 'ratchet':case 'unwind':
        play('clatter',.81,event==='ratchet'?2.23:1.35)
        body(124,.37,.18,1.46);play('bolt',.78,.81,.28);break
      case 'chime':case 'toll':
        if(event==='chime')ring(i?492:663,0,.89)
        else{
          const hit=seat===2
          play('bell',hit?.99:.77,hit?.69:.55,0,2)
          ring(hit?622:386,.007,hit?1.09:.92,2)
          body(154,.75,.164,.98,.01,2)
        }
        break
      case 'signal':
        play('knock',.88,1.37);play('bolt',.71,.93,.024)
        body(note?890:517,.21,.17,.95);break
      case 'attack':case 'fight':case 'hit':
        play('wing',.66,1.5);play('knock',1.04,.79,.042)
        body(171,.24,.32,.32,.035)
        if(event==='hit'){emote('worry',.12);play('clatter',.51,1.87,.04)}
        else if(event==='fight')emote('leap',.14)
        else if(!material&&n%3===0)emote('ask',.083)
        if(material==='eel')rub(3050,.38,.4,.53)
        if(material==='gull')play('flick',.68,1.1,.1)
        if(material==='urchin')rub(1270,.27,.52)
        break
      case 'secret':case 'pearl':case 'win':
        ring(693,.018,.84)
        if(event!=='pearl')play('bell',.67,.95,.09,2)
        if(event==='win'){emote('joy',.13,0);emote('joy',.424,1)}
        else if(event==='secret')emote('find',.094,i,.71)
        else emote('leap',.069)
        break
      case 'smudge':case 'no':case 'bump':case 'brush':
        play(event==='brush'?'toeB':'knock',.85*weight,.85*master)
        rub(721,.166,.28);body(284,.15,.16,.48)
        if(event==='smudge'||event==='bump')emote('worry',.073)
        break
      case 'brake':case 'skate':play('skid',.97*weight,.62);rub(3170,.28,.26*weight,.48);break
      case 'undo':case 'mark':play('pip',.71,master);body(474,.13,.11,1.53);break
      default:play('toeE',.89,master);body(371,.094,.138,.68)
    }
  }
  return {sound,clear,ready,calling:i=>!!samples&&ac.currentTime>onset[i]&&ac.currentTime<lastVoice[i]-.17,duck:()=>ac.currentTime<duckUntil}
}
