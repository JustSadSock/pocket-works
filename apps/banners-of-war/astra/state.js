// The actor index never changes within a battle. Save a dense checkpoint,
// not a transcript of the 300 movement samples that led to it.
export const HZ=10, DT=1/HZ, TAU=2*Math.PI;
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const fields=['x','y','a','vx','vy','hp','nerve','ammo','cool','target','act','age','lock','stride','panic','shock','impact','mark','pose','progress','duel','quarry','runout','guard','reaction'];
export const mountedPhase=(stride,progress)=>(Math.floor(stride*256)*256+Math.round(progress*255))/65535;
export function drawSample(b,trace,tick){
 const data=trace.data;
 for(let i=0,j=tick*b.count*5;i<b.count;i++){
  data[j++]=Math.round(b.x[i]*20);
  data[j++]=Math.round(b.y[i]*20);
  data[j++]=Math.round(b.a[i]*65536/TAU);
  data[j++]=b.pose[i];
  data[j++]=Math.round(b.progress[i]*65535);
 }
}
export function checkpoint(b,random,air){
 let value='';
 const bytes=new Uint8Array(b.buffer);
 for(let i=0;i<bytes.length;i+=8192)value+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {version:2,random,air,packed:btoa(value)};
}
export function layout(g,b){
 const {u,start,end,t}=g, cols=Math.max(1,Math.min(u.cols,u.n)),gap=g.F.forms[u.form].gap*(t.horse?1.75:1);
 // Rear files inherit vacancies in front of them. Keep lateral assignments
 // stable on losses, even while the regiment's centre of mass drifts.
 const wedge=u.form==='wedge',files=g.files;
 files.fill(0);
 let sx=0,sy=0;
 for(let i=start;i<end;i++){
  if(!b.hp[i])continue;
  const c=(i-start)%cols,row=files[c]++,lane=c-(cols-1)*.5;
  const back=wedge?row*1.16+Math.abs(lane)*.8:row;
  sx+=b.forward[i]=-gap*back*(t.horse?1.16:1);
  sy+=b.lateral[i]=gap*lane;
 }
 for(let i=start;i<end;i++){
  b.forward[i]-=sx/Math.max(1,u.n);
  b.lateral[i]-=sy/Math.max(1,u.n);
 }
 g.form=u.form;g.cols=u.cols;g.number=u.n;
}
export function muster(s,F){
 const count=s.units.reduce((a,u)=>a+u.initial,0);
 const buffer=new ArrayBuffer(count*fields.length*4),groups=[],actors=[];
 const b={buffer,count,groups,actors,group:[],forward:new Float32Array(count),lateral:new Float32Array(count)};
 fields.forEach((name,k)=>b[name]=new Float32Array(buffer,k*count*4,count));
 const saved=s.astra?.packed;
 if(saved){
  const str=atob(saved);
  const expected=s.astra.version===1?count*20*4:s.astra.version===2?buffer.byteLength:-1;
  if(str.length!==expected)throw Error('Несовместимый раунд Astra');
  const a=new Uint8Array(buffer);
  for(let i=0;i<str.length;i++)a[i]=str.charCodeAt(i);
 }
 for(const u of s.units){
  const t=F.spec(u), start=actors.length,end=start+u.initial;
  const g={u,F,start,end,t,r:t.horse?1.04:.47,files:new Int32Array(u.initial),pole:u.type==='spear'||u.type==='pike'};
  groups.push(g);
  for(let i=start;i<end;i++){
   b.group[i]=g;actors.push({id:u.id,side:u.side,type:u.type});
   if(saved){
    if(s.astra.version===1&&t.horse&&[2,3,5,9].includes(b.pose[i]))b.progress[i]=mountedPhase(b.stride[i],b.progress[i]);
    continue;
   }
   const f=((i+1)*.61803398875)%1;
   b.hp[i]=i-start<u.n?1:0;b.nerve[i]=u.morale;
   b.target[i]=b.mark[i]=-1;b.a[i]=u.a;b.ammo[i]=u.ammo;
   b.cool[i]=u.shot+f*1.8;b.stride[i]=b.progress[i]=f;
   b.pose[i]=!b.hp[i]?6:u.rout?7:0;
  }
  layout(g,b);
  if(!saved)for(let i=start;i<end;i++){
   b.x[i]=clamp(u.x+b.forward[i]*Math.cos(u.a)-b.lateral[i]*Math.sin(u.a),1,F.W-1);
   b.y[i]=clamp(u.y+b.forward[i]*Math.sin(u.a)+b.lateral[i]*Math.cos(u.a),1,F.H-1);
  }
 }
 return b;
}
export function standing(s,F){
 const b=muster(s,F);
 const trace={start:s.time,hz:HZ,actors:b.actors,data:new Uint16Array(b.count*5),shots:s.astra?.air||[]};
 drawSample(b,trace,0);
 return trace;
}
