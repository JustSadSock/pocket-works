// Нить над водой · 6/8. Bass, open strings and flute (offset, pitch,
// duration, in eighths). A rising fourth against a descending bass.
const song=[
  [38,[45,53,57,64],[2,69,.82,3,74,3.88]],
  [36,[43,52,57,62],[1,76,.9,2,77,1.7,4,76,.9,5,72,.85]],
  [34,[41,50,57,62],[0,74,3.9,4,69,1]],
  [33,[41,48,55,60],[]],
  [31,[43,50,53,58],[0,67,.86,1,72,1.76,3,74,2.5]],
  [41,[45,50,57,62],[0,69,3.3,4,65,.9,5,67,.82]],
  [34,[41,50,53,57],[0,69,3.8]],
  [33,[40,50,52,57],[3,64,1.4,5,69,.84]],
  [38,[45,53,57,64],[0,74,2.8,3,76,.8,4,77,1.8]],
  [40,[43,48,55,60],[0,79,2.2,2.5,77,.44,3,76,2.4]],
  [41,[48,50,57,60],[0,72,3.8,4,69,1.8]],
  [43,[46,50,57,62],[0,67,2.5]],
  [34,[41,50,57,62],[2,69,.8,3,74,1.5,5,77,.83]],
  [33,[45,53,57,62],[0,76,1.7,2,74,.85,3,69,2.6]],
  [31,[43,50,53,58],[0,67,1.8,2,65,.9,3,62,2.2]],
  [33,[40,50,52,57],[]],
  [38,[45,50,53,64],[]],
  [41,[48,53,57,64],[4,65,1.72]],
  [43,[47,50,57,62],[0,67,3.3,4,71,.92,5,74,2.9]],
  [36,[43,52,55,62],[3,72,2.3]],
  [34,[41,50,57,62],[0,69,2.2,3,65,1,4,62,2.7]],
  [33,[41,48,55,60],[2,60,.87,3,65,1.8]],
  [43,[46,50,53,58],[0,67,3.75]],
  [33,[40,47,50,52],[3,69,1.6,5,72,.82]],
  [38,[45,53,57,64],[0,74,2.8,3,81,3.6]],
  [36,[43,52,57,62],[1,79,.82,2,77,1.8,4,76,1.7]],
  [34,[41,50,57,62],[0,74,2.8,3,69,1.8,5,72,.82]],
  [33,[41,48,55,60],[0,77,3.8]],
  [31,[43,50,53,58],[1,74,.8,2,72,.85,3,67,1.8,5,65,1]],
  [33,[40,50,52,57],[0,69,3.3,4,64,1.8]],
  [38,[45,53,57,64],[0,62,5]],
  [38,[45,52,57,62],[]]
];
const patterns=[
  [[0,0,1],[1,2,.64],[2,3,.7],[4,1,.6],[5,2,.52]],
  [[0,0,.9],[.58,1,.5],[1,2,.66],[3,3,.95],[5,2,.56]],
  [[0,1,.8],[1,2,.62],[3,0,.72],[4,2,.6],[4.52,3,.5]],
  [[0,0,.75],[.11,1,.58],[.21,2,.64],[.34,3,.74]]
];
const step=.31;
const unit=n=>Math.min(1,Math.max(0,Number(n)||0));
const hz=n=>440*2**((n-69)/12);
const vary=r=>1+r*(Math.random()*2-1);
const follow=(p,v,t,lag=.04)=>p.setTargetAtTime(v,t,lag);
function bus(out,v=1) {
  const g=out.context.createGain();
  g.gain.value=v;
  g.connect(out);
  return g;
}
function filter(out,kind,freq,q=.6) {
  const f=out.context.createBiquadFilter();
  f.type=kind;
  f.frequency.value=freq;
  f.Q.value=q;
  f.connect(out);
  return f;
}
function panNode(out,x) {
  if (!out.context.createStereoPanner || !x) return out;
  const p=out.context.createStereoPanner();
  p.pan.value=Math.min(1,Math.max(-1,x));
  p.connect(out);
  return p;
}
// Modal synthesis. Ratios, amplitudes and independent decays. Bronze
// vibrates in split pairs. Higher string modes travel faster.
const modes={
  bronze:[[.5,.18,1],[1,.54,.78],[1.0035,.27,1.1],[2.02,.22,.55],
    [2.71,.1,.14],[3.036,.13,.34],[4.18,.046,.2],[5.5,.085,.07],[7.11,.05,.04]],
  wood:[[1,.43,.085],[1.52,.32,.046],[2.58,.2,.035],[4.13,.17,.018],[6.22,.14,.014]],
  silk:[1,.52,.31,.12,.04,.12,.17,.097,.048,.013,.05,.036,.023]
    .map((amp,i)=>[(i+1)*Math.sqrt(1+.00019*i*i),amp*.56,.59/(1+i*.42)])
    .concat([[1.006,.17,.38],[2.008,.09,.28],[3.85,.16,.015]])
};
function render(ctx,kind,pitch) {
  const rate=24000,len={bronze:4.8,wood:.48,silk:2.8}[kind];
  const buf=ctx.createBuffer(1,len*rate,rate),a=buf.getChannelData(0);
  for (const [ratio,vol,tau] of modes[kind]) {
    const phase=2*Math.PI*hz(pitch)*ratio/rate;
    if (phase>2.92) continue;
    const r=Math.exp(-1/(tau*rate)),b=2*r*Math.cos(phase),c=r*r;
    let x=vol*Math.sin(phase),y=0;
    const end=Math.min(a.length,Math.ceil(8*rate*tau));
    for(let i=0;i<end;i++) {
      a[i]+=x;
      const z=b*x-c*y;
      y=x; x=z;
    }
  }
  for(let i=0;i<a.length;i++) a[i]*=Math.min(1,i/65,(a.length-i)/1800);
  return buf;
}
function room(out) {
  const ctx=out.context,conv=ctx.createConvolver(),rate=ctx.sampleRate;
  const ir=ctx.createBuffer(2,Math.floor(1.96*rate),rate);
  for(let ch=0;ch<2;ch++) {
    const d=ir.getChannelData(ch);
    let s=0;
    for(let i=Math.floor(rate*.032);i<d.length;i++) {
      s+=.27*(Math.random()*2-1-s);
      d[i]=s*Math.exp(-3.56*i/rate);
    }
    for (const [t,v] of [[.019,6],[.038,-4],[.062,3],[.109,-2]]) {
      d[Math.floor(rate*t*vary(.09))]=v;
    }
  }
  conv.buffer=ir;
  conv.connect(filter(out,'highpass',145));
  return conv;
}
export class Score {
  constructor() {
    this.mode='menu';
    this.music=this.effects=.85;
    this.speed=this.depth=this.dive=this.progress=0;
    this.last={};
    this.entry=0;
  }
  unlock() {
    const Context=window.AudioContext||window.webkitAudioContext;
    if (!Context || this.failed) return;
    try {
      if (!this.ctx) {
        this.ctx=new Context({latencyHint:'interactive'});
        this.ctx.resume().catch(()=>{});
        this.build();
      } else if (this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
      this.schedule();
    } catch {
      this.failed=true;
      this.ctx?.close().catch(()=>{});
      this.ctx=null;
    }
  }
  build() {
    const ctx=this.ctx;
    this.master=ctx.createDynamicsCompressor();
    this.master.threshold.value=-13;
    this.master.knee.value=10;
    this.master.ratio.value=5;
    this.master.attack.value=.006;
    this.master.release.value=.25;
    this.master.connect(ctx.destination);
    const hall=room(this.master);
    this.notes=bus(this.master,this.music);
    this.fx=bus(this.master,this.effects);
    this.notes.connect(bus(hall,.54));
    this.fx.connect(bus(hall,.36));
    this.stage=bus(this.notes);
    this.band=bus(this.stage);
    this.air=bus(this.fx,0);
    this.samples=new Map();
    this.noise=ctx.createBuffer(1,24000*5,24000);
    const data=this.noise.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    this.bow=ctx.createPeriodicWave(new Float32Array(15),
      Float32Array.from([0,1,.71,.36,.48,.33,.19,.11,.17,.13,.04,.07,.03,.05,.025]));
    this.pipe=ctx.createPeriodicWave(new Float32Array(8),
      Float32Array.from([0,1,.21,.145,.025,.055,.024,.012]));
    this.wind=this.breeze(-.42,285,.96);
    this.surf=this.breeze(.54,1180,.84);
    this.feathers=this.breeze(-.06,530,2.6);
    this.next=ctx.currentTime+.14;
    this.tick=this.entry;
    this.setLevels();
  }
  breeze(pan,frequency,Q) {
    const ctx=this.ctx,gain=bus(panNode(this.air,pan),0);
    const tone=filter(gain,'bandpass',frequency,Q);
    const src=ctx.createBufferSource();
    src.buffer=this.noise;
    src.loop=true;
    src.playbackRate.value=vary(.15);
    src.connect(tone);
    src.start(0,Math.random()*4);
    return {gain:gain.gain,frequency:tone.frequency};
  }
  mix(music,effects) {
    this.music=unit(music);
    this.effects=unit(effects);
    if (!this.ctx) return;
    const t=this.ctx.currentTime;
    follow(this.notes.gain,this.music,t,.014);
    follow(this.fx.gain,this.effects,t,.014);
  }
  setLevels() {
    const t=this.ctx.currentTime,live=this.flying();
    follow(this.stage.gain,live?1:this.mode==='menu'?.48:0,t,.12);
    follow(this.air.gain,live?.71:this.mode==='pause'?0:.28,t,.15);
    this.lastMod=-1;
    this.update(this.speed,this.depth,this.dive,this.progress);
  }
  flying() { return this.mode==='flight' || this.mode==='breach'; }
  scene(name,chapter=0) {
    if (this.mode===name) return;
    const prev=this.mode;
    this.mode=name;
    const fresh=this.flying() && ['menu','loss','win'].includes(prev);
    if (fresh) this.entry=(chapter&3)*48;
    if (!this.ctx) return;
    this.setLevels();
    const t=this.ctx.currentTime;
    if (fresh) {
      this.tick=this.entry; this.next=t+.05;
    }
    if (name==='loss') {
      this.string(62,t,.16,-.13,this.notes);
      this.string(57,t+.36,.105,.16,this.notes);
      this.sustain(50,t+.8,2,.125,0,true,this.notes);
    }
    this.schedule();
  }
  suspend() {
    clearInterval(this.timer);
    this.timer=0;
    this.ctx?.suspend().catch(()=>{});
  }
  update(speed,depth,dive,progress) {
    this.speed=unit(speed); this.depth=unit(depth);
    this.dive=unit(dive); this.progress=unit(progress);
    if (!this.ctx) return;
    const t=this.ctx.currentTime;
    if (t-this.lastMod<.03) return;
    this.lastMod=t;
    const s=this.speed,d=this.depth,v=this.dive;
    follow(this.wind.gain,.083+.137*s+.025*Math.sin(t*1.63),t,.16);
    follow(this.wind.frequency,215+s*340,t,.12);
    follow(this.surf.gain,.016+d*d*d*(.12+.033*Math.cos(t*3)),t,.08);
    follow(this.feathers.gain,s*(.044+.18*v),t,.06);
    follow(this.feathers.frequency,410+530*s+915*v,t,.075);
    follow(this.band.gain,(1-.22*v)*(this.mode==='breach'?.38:1),t,.14);
  }
  schedule() {
    clearInterval(this.timer);
    this.timer=0;
    if (!this.flying() && this.mode!=='menu') return;
    const pulse=()=>{
      const t=this.ctx.currentTime;
      if (this.next<t) this.next=t+.012;
      if (this.next<t+.125) {
        this.playStep(this.next,this.tick++);
        this.next+=step;
      }
    };
    pulse();
    this.timer=setInterval(pulse,45);
  }

  playStep(t,tick) {
    const bar=Math.floor(tick/6)%song.length, beat=tick%6;
    const [bass,strings,melody]=song[this.mode==='breach'?30:bar];
    this.chord=strings;
    const menu=this.mode==='menu', bright=this.mode==='breach';
    const lift=unit(.27*this.speed+.73*this.progress);
    const sway=(beat%3===2?.012:0)+.008*(vary(1)-1);
    if (!beat && !menu && !bright) {
      this.sustain(bass,t,step*5.6,.19,-.28,true);
      if (lift>.52 || (bar>=8 && bar<16)) {
        this.sustain(strings[1],t+.05,step*5,.074,.38,true);
      }
    }
    if (!menu && !bright) {
      for (let i=0;i<melody.length;i+=3) {
        const [start,n,length]=melody.slice(i,i+3);
        if (Math.floor(start)!==beat) continue;
        const amp=(.081+.017*Math.min(1,length/2))*vary(.06);
        this.sustain(n,t+sway+.01+(start-beat)*step,length*step,amp,.14,false);
      }
    }
    const pattern=patterns[(bar+(tick>=192?1:0))%4];
    for (const [offset,index,weight] of pattern) {
      if (Math.floor(offset)!==beat || (menu && beat%2) || (bright && beat)) continue;
      const n=strings[index]+(menu || (index===3 && lift>.65 && beat===3)?12:0);
      const when=t+sway+.01+(offset-beat)*step;
      this.string(n,when,weight*(menu?.143:.126)*vary(.08),-.48+.26*index,this.band);
    }
    if (!menu && !bright && bar%8!==7 && (beat===0 || (lift>.36 && beat===3))) {
      this.strike('wood',beat?53:44,t,.046+lift*.043,-.18,this.band,vary(.036));
      this.hush(t,170,80,.015,.24,.18,.05,this.band);
    }
  }
  strike(kind,n,t,volume,pan,out,ratio=1) {
    const ctx=this.ctx;
    const base=kind==='wood'?50:kind==='bronze'?69:Math.round(n/6)*6;
    const key=kind+base;
    if (!this.samples.has(key)) this.samples.set(key,render(ctx,kind,base));
    const src=ctx.createBufferSource();
    src.buffer=this.samples.get(key);
    src.playbackRate.value=ratio*2**((n-base)/12);
    src.connect(bus(panNode(out,pan),volume));
    src.start(t);
  }
  string(n,t,amp,pan,out) {
    this.strike('silk',n,t,amp,pan,out,vary(.0018));
    this.hush(t,1800,420,.002,.046,.2*amp,pan,out,1.9);
  }
  // Coupled oscillators with unequal bow pressure, or flute with a lip
  // attack and delayed vibrato. Air and pitch decay separately.
  sustain(n,t,duration,volume,pan,bowed,out=this.band) {
    const ctx=this.ctx, f=hz(n);
    const stereo=panNode(out,pan);
    const attack=Math.min(duration*.36,bowed?.29:.085)*vary(.1);
    const release=bowed?.47:.19;
    const env=bus(stereo,0);
    const low=filter(env,'lowpass',bowed?1480:2640);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(volume,t+attack);
    env.gain.linearRampToValueAtTime(volume*.75,t+duration*.85);
    env.gain.exponentialRampToValueAtTime(.00001,t+duration+release);
    const vib=ctx.createOscillator(), width=ctx.createGain();
    vib.frequency.value=(bowed?4.7:5.25)*vary(.08);
    width.gain.setValueAtTime(0,t);
    width.gain.linearRampToValueAtTime(bowed?7.5:13,t+Math.min(duration,.48));
    vib.connect(width);
    vib.start(t);
    vib.stop(t+duration+release);
    for (const cents of bowed?[-4.8,5.5]:[0]) {
      const oscillator=ctx.createOscillator();
      oscillator.setPeriodicWave(bowed?this.bow:this.pipe);
      oscillator.frequency.value=f;
      oscillator.detune.setValueAtTime(cents-(bowed?12:33)*vary(.2),t);
      oscillator.detune.linearRampToValueAtTime(cents,t+attack);
      oscillator.detune.linearRampToValueAtTime(cents-5,t+duration);
      width.connect(oscillator.detune);
      oscillator.connect(bus(low,bowed?.65:1));
      oscillator.start(t);
      oscillator.stop(t+duration+release);
    }
    this.hush(t,bowed?880:f*4,bowed?460:f*2.4,attack*.53,duration+.12,
      volume*(bowed?.14:.32),pan,out,1.55);
  }
  hush(t,from,to,attack,len,level,pan,out=this.fx,q=.84) {
    const ctx=this.ctx, env=bus(panNode(out,pan),0);
    const tone=filter(env,'bandpass',from,q);
    tone.frequency.setValueAtTime(from,t);
    tone.frequency.exponentialRampToValueAtTime(to,t+len);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(level,t+attack);
    env.gain.exponentialRampToValueAtTime(.00001,t+len);
    const src=ctx.createBufferSource();
    src.buffer=this.noise;
    src.connect(tone);
    src.start(t,Math.random()*(5-len),len);
  }
  hit(name,pan=0,degree=0) {
    const ctx=this.ctx;
    if (!ctx) return;
    const t=ctx.currentTime+.004;
    const cooldown={fold:.12,ui:.09,release:.13,skim:.19,wing:.23,bell:.14,storm:.34,
      miss:.2,breach:1.5,finish:1.5};
    if (!(name in cooldown) || t-this.last[name]<cooldown[name]) return;
    this.last[name]=t;
    const r=vary(.038), len=vary(.085), chord=this.chord || song[0][1];
    const noise=(delay,a,b,attack,duration,amp,x=pan,q)=>
      this.hush(t+delay,a*r,b*r,attack,duration*len,amp,x,this.fx,q);
    const wood=(n,amp)=>this.strike('wood',n,t,amp,pan,this.fx,r);
    const bell=(n,amp,dt=0,x=pan)=>this.strike('bronze',n,t+dt,amp,x,this.fx,vary(.002));
    switch(name) {
      case 'ui':
        noise(0,3500,1050,.004,.092,.088);
        wood(57,.102);
        break;
      case 'fold':
        noise(0,3100,560,.014,.18,.088,pan-.14);
        noise(.027,860,290,.033,.24,.157,pan);
        break;
      case 'release':
        noise(0,720,2200,.047,.43,.125,pan,1.42);
        this.string(chord[2]+12,t+.042,.062,pan,this.fx);
        break;
      case 'wing':
        noise(0,470,120,.095,.54,.23);
        noise(.044,1860,620,.064,.29,.049,pan-.14);
        break;
      case 'skim':
        noise(0,1250,270,.033,.61,.25);
        noise(.022,5000,2000,.057,.36,.083,pan-.23);
        for (let i=0;i<4;i++) {
          const when=t+.035+i*.039*vary(.18);
          const drop=chord[(i+Math.floor(degree))&3]+25;
          this.strike('wood',drop,when,.053,pan-i*.13,this.fx,vary(.035));
        }
        break;
      case 'bell': {
        const voice=[0,1,2,3,2,1][Math.abs(Math.floor(degree))%6];
        bell(chord[voice]+(voice<2?24:12),.19);
        wood(64,.078);
        if (degree>2) this.string(chord[0]+12,t+.118,.076,-pan,this.fx);
        break;
      }
      case 'miss':
        wood(46,.16);
        noise(0,930,240,.022,.28,.113);
        break;
      case 'storm':
        noise(0,290,95,.043,1.46,.57,pan);
        noise(.105,2100,430,.07,.81,.147,pan+.23);
        noise(.28,160,90,.14,1.2,.31,pan-.26);
        break;
      case 'breach':
        noise(0,105,260,.064,1.85,.54);
        noise(.085,590,2100,.21,2.4,.225,pan-.27);
        noise(.17,3700,410,.32,2.6,.14,pan+.34);
        // Hold the sea on a D pedal for the entire arc. The ninth
        // in the flute leaves the resolution to the player's last bell.
        this.chord=song[30][1];
        bell(62,.159);
        this.sustain(38,t,3.53,.194,-.28,true,this.stage);
        this.sustain(45,t+.33,2.41,.122,.37,true,this.stage);
        this.sustain(69,t+.46,1.76,.102,.1,false,this.stage);
        this.sustain(74,t+2.29,1.49,.098,.22,false,this.stage);
        this.sustain(53,t+3.43,2.36,.119,.33,true,this.stage);
        this.sustain(77,t+3.91,.49,.086,.09,false,this.stage);
        this.sustain(76,t+4.44,1.56,.075,-.11,false,this.stage);
        break;
      case 'finish':
        bell(74,.137);
        this.sustain(38,t,2.63,.18,-.15,true,this.notes);
        [50,57,65,69,74].forEach((n,i)=>
          this.string(n,t+.07+i*.125,.11,-.56+i*.26,this.notes));
        this.sustain(69,t+.19,.5,.09,.14,false,this.notes);
        this.sustain(74,t+.75,1.8,.1,.21,false,this.notes);
        break;
    }
  }
}

