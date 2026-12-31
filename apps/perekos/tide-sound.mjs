function synth(type){
 let len=[.11,.33,.45,.46,.68,.87,.47,.8,1.5,.16][type],a=new Float32Array(floor(24000*len)),f=[830,380,160,715,116,260,92,421,224,500][type],lo=0,b=0,p=0,m=3741
 for(let j=0;j<a.length;j++){
  let t=j/24000,u=t/len,n=((m=Math.imul(m,16807)>>>0)/2147483648-1)
  lo+=.094*(n-lo);b+=.5*(n-b)
  p+=U*f/24000*(type===7?(.32+u*.93):(.33+.99*Math.exp(-9*u)))
  let x=[.6*sin(p)+.3*sin(p*2.54),lo*1.5+.34*sin(p)+.14*b,lo*2+.23*sin(p)+.4*b,.32*b+.32*Math.sign(sin(825*t+sin(t*23)))*abs(sin(t*113))+.13*sin(p),lo*1.3+.46*sin(p)*sin(t*34),lo*1.9+.36*b+.17*sin(p),lo*2.3+.59*sin(p)+.51*b,.38*sin(p)+.17*sin(p*2.2)+.18*b,.42*sin(p)+.23*sin(p*2.16)+lo,.37*sin(p)][type]
  a[j]=Math.tanh(x)*min(1,t*480)*(1-u)**(type===7?1:2.6)
 }return a
}
const {sin,min,floor,abs}=Math,U=2*Math.PI
let ac,buffers=[],throttle=[],serial=0
export function unlock(){
 if(!window.AudioContext)return
 try{ac??=new AudioContext();if(ac.state==='suspended')void ac.resume()}catch{}
}
export function sound(k,x=180){
 if(!ac||ac.currentTime<(throttle[k]||0))return
 throttle[k]=ac.currentTime+.078
 if(!buffers[k]){
  let a=synth(k),b=ac.createBuffer(1,a.length,24000);b.copyToChannel(a,0);buffers[k]=b
 }
 let s=ac.createBufferSource(),g=ac.createGain(),eq=ac.createBiquadFilter()
 s.buffer=buffers[k];s.playbackRate.value=.92+(++serial%7)*.027;g.gain.value=.23
 eq.type='lowpass';eq.frequency.value=([7100,2200,3200,5600,1560,2400,1000,7200,3600,2300])[k]
 s.connect(eq);eq.connect(g)
 if(ac.createStereoPanner){let p=ac.createStereoPanner();p.pan.value=(x-180)/420;g.connect(p);p.connect(ac.destination)}else g.connect(ac.destination)
 s.start()
}
