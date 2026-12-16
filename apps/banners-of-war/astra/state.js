import {repairAuthoredDeployment} from './alder-deployment.js';
// The actor index never changes within a battle. Save a dense checkpoint,
// not a transcript of the 300 movement samples that led to it.
export const HZ=10, DT=1/HZ, TAU=2*Math.PI;
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
// Replay presentation, not physics. Keep the normal 10 Hz trail at typical
// army sizes; exceptionally large editor rosters must not allocate hundreds
// of MiB just to draw the same trajectories.
export const TRACE_BUDGET=32*1024*1024;
export function traceCadence(count,seats,steps=300){
 const bytesPerFrame=(count+seats)*5*Uint16Array.BYTES_PER_ELEMENT;
 const every=[1,2,5,10,20,30,50,100,150,300].find(n=>(Math.ceil(steps/n)+1)*bytesPerFrame<=TRACE_BUDGET)??steps;
 return {every,frames:Math.ceil(steps/every)+1};
}
const fields=['x','y','a','vx','vy','hp','nerve','ammo','cool','target','act','age','lock','stride','panic','shock','impact','mark','pose','progress','duel','quarry','runout','guard','reaction'];
export const mountedPhase=(stride,progress)=>(Math.floor(stride*256)*256+Math.round(progress*255))/65535;
export function drawSample(b,trace,tick){
 const data=trace.data;
 if(b.seats){
  const n=b.seats;
  trace.horses??={count:n,data:new Uint16Array(trace.data.length/b.count*n)};
  const h=trace.horses.data;
  for(let k=0,j=tick*n*5;k<n;k++){
   const i=b.rider[k],horse=b.count+k;
   const src=b.owner[k]>=0?b.owner[k]:horse;
   h[j++]=Math.round(b.x[src]*20);h[j++]=Math.round(b.y[src]*20);
   h[j++]=Math.round(b.a[src]*65536/TAU);
   // Higher bits encode the reaching direction and progress for the
   // ORIGINAL rider, regardless of which animal is being approached.
   let flags=b.group[i].u.pendingArrival?4:b.mode[k]+(!b.mount[i]?8:0);
   if(b.climb[k]>0&&b.claim[k]>=b.count&&b.hp[i]){
    const target=b.claim[k];
    const angle=Math.atan2(b.y[target]-b.y[i],b.x[target]-b.x[i])-b.a[i];
    flags|=16|(Math.min(8,b.climb[k])<<5)|((Math.round(angle*128/TAU)&127)<<9);
   }
   h[j++]=flags;
   h[j++]=Math.round(b.stride[src]*65535);
  }
 }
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
 return {version:3,random,air,packed:btoa(value)};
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
// V3: reform a depleted non-mounted formation from actual spatial rank
// order. This changes desired offsets only, never the packed actor state.
// Sort front-to-rear, then left-to-right within each resulting row.
// Stable index tie-breaks make repeated native checkpoints reproducible.
export function reformLayout(g,b){
 const {u,start,end,t}=g;
 const cols=Math.max(1,Math.min(u.cols,u.n)),gap=g.F.forms[u.form].gap;
 const ca=Math.cos(u.a),sa=Math.sin(u.a),live=[];
 for(let i=start;i<end;i++)if(b.hp[i]){
  const dx=b.x[i]-u.x,dy=b.y[i]-u.y;
  live.push({i,f:dx*ca+dy*sa,l:-dx*sa+dy*ca});
 }
 if(!live.length||t.horse||u.form==='wedge')return false;
 live.sort((a,b)=>b.f-a.f||a.i-b.i);
 let sf=0,sl=0;
 for(let start=0;start<live.length;start+=cols){
  const row=live.slice(start,start+cols).sort((a,b)=>a.l-b.l||a.i-b.i);
  const forward=-gap*Math.floor(start/cols);
  for(let c=0;c<row.length;c++){
   const i=row[c].i,lateral=gap*(c-(row.length-1)*.5);
   sf+=b.forward[i]=forward;sl+=b.lateral[i]=lateral;
  }
 }
 for(const {i} of live){
  b.forward[i]-=sf/live.length;b.lateral[i]-=sl/live.length;
 }
 return true;
}
// A half turn changes the frame of reference, not the location of
// a soldier. Both axes reverse: old front becomes rear and left
// becomes right *in the new frame*, without crossing the formation.
export function reverseSlots(g,b){
 for(let i=g.start;i<g.end;i++)if(b.hp[i]){
  b.forward[i]=-b.forward[i];b.lateral[i]=-b.lateral[i];
 }
}
export function placeGroup(g,b){
 const {u,F,start,end}=g, c=Math.cos(u.a), si=Math.sin(u.a);
 for(let i=start;i<end;i++){
  b.x[i]=clamp(u.x+b.forward[i]*c-b.lateral[i]*si,1,F.W-1);
  b.y[i]=clamp(u.y+b.forward[i]*si+b.lateral[i]*c,1,F.H-1);
 }
}
export function muster(s,F){
 const count=s.units.reduce((a,u)=>a+u.initial,0);
 const seats=s.units.reduce((n,u)=>n+(F.spec(u).horse?u.initial:0),0);
 const capacity=count+seats,groups=[],actors=[];
 // Only physical coordinates, HP and gait extend into the horse slots.
 // No extra soldiers in the roster, victory counts or selection system.
 const physical=new Set(['x','y','a','vx','vy','hp','stride']);
 const equine=['owner','mode','timer','helm','climb','claim','pass','commitTurn','escape'];
 const buffer=new ArrayBuffer(4*(fields.length*count+(physical.size+equine.length)*seats));
 const b={buffer,count,seats,capacity,groups,actors,group:[],forward:new Float32Array(count),lateral:new Float32Array(count),
  mount:new Int32Array(count),seat:new Int32Array(count).fill(-1),rider:new Int32Array(seats)};
 let offset=0;
 for(const key of [...fields,...equine]){
  const length=physical.has(key)?capacity:equine.includes(key)?seats:count;
  b[key]=new Float32Array(buffer,offset,length);offset+=length*4;
 }
 const saved=s.astra?.packed,legacy=saved&&s.astra.version<3;
 if(saved){
  const str=atob(saved),v=s.astra.version;
  const expected=v===1?count*20*4:v===2?count*25*4:v===3?buffer.byteLength:-1;
  if(str.length!==expected)throw Error('Несовместимый раунд Astra');
  const bytes=legacy?new Uint8Array(expected):new Uint8Array(buffer);
  for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
  if(legacy)for(let k=0;k<expected/(count*4);k++){
   new Uint8Array(buffer,b[fields[k]].byteOffset,count*4).set(bytes.subarray(k*count*4,(k+1)*count*4));
  }
 }
 let slot=0;
 for(const u of s.units){
  const t=F.spec(u), start=actors.length,end=start+u.initial;
  const g={u,F,start,end,t,r:t.horse?1.04:.47,files:new Int32Array(u.initial),pole:u.type==='spear'||u.type==='pike'};
  groups.push(g);
  for(let i=start;i<end;i++){
   b.group[i]=g;actors.push({id:u.id,side:u.side,type:u.type});
   if(t.horse){
    const k=slot++,h=count+k;
    b.rider[k]=i;b.seat[i]=k;actors[i].seat=k;b.group[h]=g;
    if(!saved||legacy){
     const alive=saved?b.hp[i]>0:i-start<u.n;
     b.owner[k]=alive?i:-1;b.mode[k]=alive?0:4;
     b.hp[h]=alive?1:0;b.claim[k]=-1;
    }
   }
   if(saved){
    if(s.astra.version===1&&t.horse&&[2,3,5,9].includes(b.pose[i]))b.progress[i]=mountedPhase(b.stride[i],b.progress[i]);
    continue;
   }
   const f=((i+1)*.61803398875)%1;
   b.hp[i]=i-start<u.n?1:0;b.nerve[i]=u.morale;
   b.target[i]=b.mark[i]=-1;b.a[i]=u.a;b.ammo[i]=u.ammo;
   b.cool[i]=u.shot+f*1.8;b.stride[i]=b.progress[i]=f;
   b.pose[i]=!b.hp[i]?6:u.pendingArrival?11:u.rout?7:0;
  }
  layout(g,b);
  if(!saved)placeGroup(g,b);
 }
 for(let k=0;k<seats;k++){
  const i=b.owner[k],h=count+k,mode=b.mode[k];
  if(!Number.isInteger(mode)||mode<0||mode>4||
    (mode===0?(!Number.isInteger(i)||i<0||i>=count||b.seat[i]<0||!b.hp[i]||b.mount[i]||
     b.group[i].u.side!==b.group[h].u.side):i!==-1)||
    (mode<3&&!(b.hp[h]>0)))throw Error('Повреждена связь всадника и лошади');
  if(mode===0)b.mount[i]=h;
 }
 return b;
}
export function standing(s,F,physicalSnapshot=null){
 const b=muster(s,F);
 if(!s.astra?.packed&&[2,3].includes(physicalSnapshot?.schema))repairAuthoredDeployment(b,F,physicalSnapshot);
 const trace={start:s.time,hz:HZ,actors:b.actors,data:new Uint16Array(b.count*5),shots:s.astra?.air||[]};
 drawSample(b,trace,0);
 return trace;
}
