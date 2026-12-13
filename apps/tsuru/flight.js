// Scroll distance uses seconds at cruise speed, independent of screen shape.
export const SEA=.758;
export const chapters=[
  {name:'Прилив',goal:5,tempo:1,gap:1.98,notes:[76,26,50,70,19,43,75,24,55,71,32,19]},
  {name:'Перелёт',goal:9,tempo:1.05,gap:1.72,notes:[61,35,75,18,58,26,70,46,21,74,24,57,33,72,18,42]},
  {name:'Встречный ветер',goal:13,tempo:1.12,gap:1.53,notes:[74,19,55,31,64,71,23,48,75,18,59,27,68,36,74,26,53,19,72,34]},
  {name:'Ветер дня',goal:16,tempo:1.14,gap:1.45}
];
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export function route(chapter,day){
  const c=chapters[chapter];
  let seed=day;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const notes=c.notes||Array.from({length:24},()=>[74,20,54,34,68,25,44][(rand()*7)|0]);
  let x=3.4;
  return notes.map((n,i)=>{
    if(i) x+=c.gap*(i===1&&chapter===0?.57:1+Math.sin(i*3.47)*.13);
    const fork=chapter>0&&n<=22;
    return {x,y:n/100,fork,gold:n<=22,amp:chapter&&n>25&&n<68?.045+chapter*.013:0,phase:rand()*6,hit:0};
  });
}
export const bellHeight=(b,t)=>b.y+b.amp*Math.sin(b.phase+t*2.1);
export class Flight{
  constructor(chapter,day,signal=()=>{}){
    this.chapter=chapter;this.day=day;this.level=chapters[chapter];
    this.trail=[];this.signal=signal;this.bells=route(chapter,day);
    this.time=this.x=this.v=this.dive=this.flash=this.power=this.wind=0;
    this.speed=1;this.y=.448;this.pitch=0;this.phase=.1;
    this.count=this.chain=this.bestChain=this.points=this.skims=this.next=0;
    this.held=this.wet=this.done=this.won=false;this.breach=-1;
  }
  press(on){
    if(this.done||on===this.held)return;
    this.held=on;
    if(on){
      this.dive=Math.max(.18,this.dive);
      this.v=Math.max(this.v*.36,.16);
      this.signal('fold');
    }else{
      const jump=this.wet?1.26:clamp(.23+.94*(this.y-.42)+this.dive*.22,.18,.78);
      this.v=-jump;
      this.wet=false;this.flash=jump*.48;this.phase=.18;
      this.signal('release');
    }
  }
  step(dt){
    if(this.done)return;
    const c=this.chapter;
    this.time+=dt;
    if(this.power>0||this.trail.length){
      if(this.power>.04)this.trail.push({x:this.x,y:this.y,t:this.time,p:this.power});
      while(this.trail.length&&this.trail[0].t<this.time-.73)this.trail.shift();
    }
    this.flash=Math.max(0,this.flash-dt*2.1);
    this.power=Math.max(0,this.power-dt*.54);
    this.wind=c>=2?.17*Math.sin(this.x*2.6)*Math.sin(this.x*.69):0;
    this.dive+=((this.held?1:0)-this.dive)*(1-Math.exp(-dt*10));
    if(this.held)this.v+=dt*(2.85-3.7*this.v+this.wind);
    else this.v+=dt*((.458-this.y)*7.3-1.55*this.v+this.wind);
    this.y+=this.v*dt;
    if(this.y>=SEA){
      this.y=SEA;this.v=0;
      if(!this.wet&&this.held){
        this.wet=true; this.skims++; this.signal('skim');
      }
      if(this.held)this.power=1;
    }
    if(this.y<.161){this.y=.161;this.v=Math.max(.012,this.v)}
    this.pitch+=(clamp(this.v*.89,-.69,.64)-this.pitch)*(1-Math.exp(-dt*9));
    this.speed+=(this.level.tempo+.14*this.power+.072*this.dive-this.speed)*dt*4;
    this.x+=dt*this.speed*(this.breach>=0?.76:1);
    const prev=this.phase;
    this.phase=(this.phase+dt*(this.held?2.45:5.38+this.power*1.5))%(2*Math.PI);
    if(prev<1.4&&this.phase>=1.4&&!this.held)this.signal('wing');
    if(this.breach>=0){
      this.breach+=dt;
      if(this.breach>=6.4){this.done=true;this.won=true;this.signal('finish');return}
    }
    const b=this.bells[this.next];if(!b)return;
    const dx=b.x-this.x,dy=bellHeight(b,this.time)-this.y;
    const radius=c===0?.115:.098;
    // The low gate saves the chain. The high one doubles the base award.
    const low=b.fork&&this.y>.4;
    if((dx/.205)**2+((low?this.y-.62:dy)/radius)**2<=1){
      b.low=low;
      b.hit=1;b.at=this.time;this.next++;this.chain++;
      this.bestChain=Math.max(this.bestChain,this.chain);
      this.points+=(b.gold&&!low?2:1)*100+25*Math.min(this.chain-1,8)+(this.power>0?50:0);
      if(!b.bonus)this.count++;
      this.signal('bell',b);
    }else if(dx<-.21){
      b.hit=-1;this.next++;b.at=this.time;
      if(!b.bonus){this.chain=0;this.signal('miss',b)}
    }
    if(!b.bonus&&this.next===this.bells.length){
      if(this.count>=this.level.goal){
        this.breach=0;
        this.bells.push(...[.74,.22,.52].map((y,i)=>({y,x:this.x+1.38+i*1.44,amp:0,phase:0,bonus:true,hit:0,gold:true})));
        this.signal('breach');
      }else{this.done=true;this.signal('loss')}
    }
  }
}
