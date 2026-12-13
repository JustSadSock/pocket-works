function audioFactory(){
 let ctx,fx,music,ambient,noise,next=0,index=0,enabled=false,vol={music:.24,fx:.65,ambient:.18},windSource,windGain;
 const midi=n=>440*2**((n-69)/12);
 // Original composed 32-bar miniature in 3/4. Notes are MIDI, durations in beats.
 const melody=[
 [[69,1],[74,.5],[76,.5],[77,1]],[[76,1],[74,1],[69,1]],[[70,1],[72,.5],[74,.5],[76,1]],[[74,2],[69,1]],
 [[67,1],[72,1],[76,1]],[[77,1.5],[76,.5],[72,1]],[[74,1],[72,.5],[70,.5],[69,1]],[[69,2],[64,1]],
 [[65,1],[69,.5],[72,.5],[77,1]],[[76,1],[77,.5],[79,.5],[81,1]],[[79,1],[77,1],[76,1]],[[72,2],[69,1]],
 [[70,1],[74,1],[77,1]],[[76,1],[74,.5],[72,.5],[70,1]],[[69,1],[73,1],[76,1]],[[74,3]],
 [[74,.5],[77,.5],[81,1],[79,1]],[[77,1],[76,1],[74,1]],[[72,.5],[76,.5],[79,1],[77,1]],[[76,2],[72,1]],
 [[70,1],[74,.5],[77,.5],[82,1]],[[81,1],[79,1],[77,1]],[[76,.5],[74,.5],[73,1],[69,1]],[[74,3]],
 [[69,1],[74,.5],[77,.5],[81,1]],[[79,1],[77,1],[76,1]],[[74,1],[70,1],[67,1]],[[69,2],[64,1]],
 [[65,.5],[69,.5],[72,1],[74,1]],[[70,1],[69,1],[67,1]],[[69,1],[73,1],[76,1]],[[74,2],[0,1]]
 ];
 const harmony=[[50,57,65],[50,57,64],[46,53,62],[50,57,65],[48,55,64],[53,60,69],[46,53,62],[45,52,61],[53,60,65],[48,55,64],[48,55,64],[53,60,69],[46,53,62],[43,50,58],[45,52,61],[50,57,65],[50,57,65],[46,53,62],[48,55,64],[53,60,69],[46,53,62],[43,50,58],[45,52,61],[50,57,65],[50,57,65],[46,53,62],[43,50,58],[45,52,61],[53,60,65],[46,53,62],[45,52,61],[50,57,65]];
 function start(){
  if(ctx){ctx.resume().catch(()=>{});enabled=true;return}
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return;
  try{ctx=new AC();fx=ctx.createGain();music=ctx.createGain();ambient=ctx.createGain();const master=ctx.createDynamicsCompressor();master.threshold.value=-14;master.ratio.value=5;[fx,music,ambient].forEach(g=>g.connect(master));master.connect(ctx.destination);
   noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2),ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
   windSource=ctx.createBufferSource();windSource.buffer=noise;windSource.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=190;windGain=ctx.createGain();windGain.gain.value=.035;windSource.connect(filter).connect(windGain).connect(ambient);windSource.start();
   ctx.resume().catch(()=>{});enabled=true;setVolumes(vol);next=ctx.currentTime+.1;
  }catch{ctx=null}
 }
 function setVolumes(v){vol=v;if(!ctx)return;for(const [k,g] of [['fx',fx],['music',music],['ambient',ambient]])g.gain.setTargetAtTime(Number(v[k])||0,ctx.currentTime,.04)}
 function tone(n,t,d,gain,bus,kind='sine'){
  if(!ctx||!n)return;const o=ctx.createOscillator(),a=ctx.createGain();o.type=kind;o.frequency.setValueAtTime(n,t);a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t+.006);a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a).connect(bus);o.start(t);o.stop(t+d+.02);
 }
 function grain(t,d,freq,gain){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),a=ctx.createGain();s.buffer=noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=1.7;a.gain.setValueAtTime(gain,t);a.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(f).connect(a).connect(fx);s.start(t,Math.random()*.8,d+.01);
 }
 let lastFX=-1;
 function effect(kind,variant=0){if(!ctx||!enabled||ctx.state!=='running'||vol.fx===0)return;const t=ctx.currentTime;if(kind==='tick'&&t-lastFX<.042)return;lastFX=t;const jitter=.97+Math.random()*.06;
  if(kind==='tick'){grain(t,.022,variant?2850:3500,.075);tone((variant?1820:2450)*jitter,t,.043,.033,fx);tone(4200*jitter,t+.006,.018,.012,fx)}
  else if(kind==='wind'||kind==='screw'){for(let i=0;i<(kind==='wind'?5:3);i++){grain(t+i*.023,.033,kind==='wind'?3800:2100,.045);tone(1550*jitter,t+i*.023,.037,.013,fx,'triangle')}}
  else if(kind==='clean'||kind==='restore'||kind==='oil'){grain(t,.19,kind==='restore'?1700:3800,.075);grain(t+.06,.12,1100,.027)}
  else if(kind==='error'){grain(t,.09,420,.08);tone(172,t,.12,.038,fx,'triangle')}
  else if(kind==='success'){for(let i=0;i<3;i++){tone(midi([62,69,77][i]),t+i*.09,.45,.05,fx,'triangle')}}
  else{grain(t,.035,kind==='lift'?900:2800,.06);tone((kind==='lift'?620:1350)*jitter,t,.065,.035,fx,'triangle')}
 }
 function update(running){if(!ctx||!enabled||ctx.state!=='running')return;const t=ctx.currentTime;if(next<t-.2)next=t+.03;const beat=.77;
  if(next<t+.18){const bar=index%melody.length;let tt=next;for(const [n,d] of melody[bar]){if(n){tone(midi(n),tt,d*beat*.93,.032,music,'triangle');tone(midi(n)*2.003,tt,.11,.008,music)}tt+=d*beat}
   const [bass,a,b]=harmony[bar];tone(midi(bass),next,2.9*beat,.036,music,'triangle');tone(midi(a),next+beat,.9*beat,.016,music);tone(midi(b),next+2*beat,.8*beat,.022,music,'triangle');
   if(running&&bar%4===2)tone(midi(b+12),next+beat*.5,beat*1.3,.009,music);
   index++;next+=beat*3;
  }
 }
 function suspend(){if(ctx)ctx.suspend().catch(()=>{})}
 return {start,setVolumes,effect,update,suspend};
}
export const audio=audioFactory();
