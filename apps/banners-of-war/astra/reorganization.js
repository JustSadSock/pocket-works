// V14: event-driven reorganization after actual cross-regiment mixing.
// Native actor identities, coordinates, momentum and casualties are untouched.
import {reformLayout} from './state.js';
export function createReorganization(b,early=false,extraction=false){
 for(const g of b.groups)g.reorg={mix:0,clear:0,pending:false,layout:false,earlyDone:false,extractX:0,extractY:0,extractPeer:null,peers:extraction?new Set():null};
 return {early,extraction,extractTicks:0,extractSamples:0,cleared:0,pendingGroups:0,earlyAttempts:0,earlyReforms:0,separationYields:0,samples:0,mixedSamples:0,armed:0,attempts:0,reforms:0,rejected:0,errorBefore:0,errorAfter:0,restored:0};
}
export function resetMix(b){
 for(const g of b.groups){g.mixActors=g.enemyActors=0;g.reorg.peers?.clear()}
}
function slotCost(b,g){
 let cost=0,n=0;
 const ca=Math.cos(g.u.a),sa=Math.sin(g.u.a);
 for(let i=g.start;i<g.end;i++)if(b.hp[i]){
  const dx=g.u.x+b.forward[i]*ca-b.lateral[i]*sa-b.x[i];
  const dy=g.u.y+b.forward[i]*sa+b.lateral[i]*ca-b.y[i];
  cost+=dx*dx+dy*dy;n++;
 }
 return cost/Math.max(1,n);
}
// Never swap coordinates. Only change the destination slots if spatial
// reassignment materially lowers the squared restoration distance.
export function reassignIfBetter(b,g){
 const before=slotCost(b,g),start=g.start,end=g.end;
 if(before<.25)return {before,after:before,accepted:false};
 const f=b.forward.slice(start,end),l=b.lateral.slice(start,end);
 const changed=reformLayout(g,b),after=slotCost(b,g);
 if(!changed||after>before*.85){
  b.forward.set(f,start);b.lateral.set(l,start);
  return {before,after,accepted:false};
 }
 return {before,after,accepted:true};
}
export function updateReorganization(b){
 const r=b.reorganization;
 for(const g of b.groups){
  const {u,t,intent,reorg:z}=g;
  if(t.horse||u.form==='wedge'||u.rout||u.escaped||u.pendingArrival||!u.n){
   z.mix=z.clear=0;z.pending=z.earlyDone=false;continue;
  }
  r.samples++;
  // Require sustained close contact with another friendly regiment,
  // rather than proximity of two intact neighbouring formations.
  const mixed=g.mixActors>=Math.max(4,Math.ceil(u.n*.10));
  if(mixed){
   z.mix=Math.min(5,z.mix+1);z.clear=0;r.mixedSamples++;
   if(z.mix>=5&&!z.pending){z.pending=true;r.armed++}
  }else{
   z.mix=0;
   z.clear=g.mixActors<=Math.floor(u.n*.02)?Math.min(8,z.clear+1):0;
  }
  if(!z.pending||g.enemyActors||u.contact||intent?.engage||intent?.withdraw||
   u.order?.kind==='brace'||Number.isFinite(g.crossingCap))continue;
  // Try once during the mixing event, then once after clearance.
  const early=r.early&&mixed&&z.mix>=5&&!z.earlyDone;
  if(!early&&z.clear<8)continue;
  if(early){z.earlyDone=true;r.earlyAttempts++}
  else{z.pending=false;z.clear=0;z.earlyDone=false;r.cleared++}
  r.attempts++;
  const q=reassignIfBetter(b,g);
  if(q.accepted){
   z.layout=true;r.reforms++;if(early)r.earlyReforms++;r.errorBefore+=q.before;r.errorAfter+=q.after;
  }else r.rejected++;
 }
 if(r.extraction)updateExtraction(b);
 r.pendingGroups=b.groups.reduce((n,g)=>n+(g.reorg.pending?1:0),0);
}
// Extraction is derived from current contacts and original move goals,
// not from a synthetic waypoint or a change of regiment identity.
function extractionEligible(g){
 const {u,t,intent,reorg:z}=g;
 return z.pending&&!t.horse&&!u.rout&&!u.escaped&&!u.pendingArrival&&!u.contact&&!g.enemyActors&&
  !intent?.hold&&!intent?.withdraw&&!intent?.engage&&!Number.isFinite(g.crossingCap)&&
  ['move','run','advance'].includes(u.order?.kind)&&u.order.path?.length;
}
export function extractionDirection(g,h){
 const a=g.u.order.path[0],d=h.u.order.path[0];
 const ax=a.x-g.u.x,ay=a.y-g.u.y,bx=d.x-h.u.x,by=d.y-h.u.y;
 const al=Math.hypot(ax,ay),bl=Math.hypot(bx,by);
 if(al<2.5||bl<2.5)return null;
 const ux=ax/al,uy=ay/al,vx=bx/bl,vy=by/bl;
 const dx=ux-vx,dy=uy-vy,span=Math.hypot(dx,dy);
 // Parallel destinations are not a separation order. Do not extract
 // through a group which must first converge to reach its destination.
 if(span<.35||(g.u.x-h.u.x)*dx+(g.u.y-h.u.y)*dy<-.5)return null;
 const x=.65*ux+.85*dx/span,y=.65*uy+.85*dy/span,len=Math.hypot(x,y);
 return {x:x/len,y:y/len,span};
}
function updateExtraction(b){
 const r=b.reorganization;
 for(const g of b.groups){
  const z=g.reorg;z.extractX=z.extractY=0;z.extractPeer=null;
  if(!extractionEligible(g)||g.mixActors<=Math.floor(g.u.n*.02))continue;
  let best=null,peer=null;
  for(const h of z.peers){
   if(!extractionEligible(h))continue;
   const q=extractionDirection(g,h);
   if(q&&(!best||q.span>best.span||(q.span===best.span&&h.u.id<peer.u.id))){best=q;peer=h}
  }
  if(!best)continue;
  const pace=Math.hypot(g.intent.vx,g.intent.vy);
  if(pace<.1)continue;
  z.extractX=best.x*pace;z.extractY=best.y*pace;z.extractPeer=peer.u.id;r.extractSamples++;
 }
}
// Optional checkpoint sidecar: only groups with an armed mixing event or
// a changed layout. Float32 offsets are encoded exactly in base64.
export function saveReorganization(b){
 if(!b.reorganization)return null;
 const groups=[];
 for(const g of b.groups){
  const z=g.reorg;if(!z.pending&&!z.layout&&!z.mix)continue;
  const n=g.end-g.start,record={id:g.u.id,n:g.u.n,form:g.u.form,cols:g.u.cols,mix:z.mix,clear:z.clear,pending:z.pending,earlyDone:z.earlyDone};
  if(z.layout){
   const values=new Float32Array(n*2);
   values.set(b.forward.subarray(g.start,g.end));values.set(b.lateral.subarray(g.start,g.end),n);
   const bytes=new Uint8Array(values.buffer);let raw='';
   for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
   record.packed=btoa(raw);
  }
  groups.push(record);
 }
 return groups.length?{version:1,groups}:null;
}
export function restoreReorganization(b,record){
 if(!record)return;
 if(record.version!==1||!Array.isArray(record.groups))throw Error('Invalid reorganization checkpoint');
 const seen=new Set();
 for(const row of record.groups){
  const g=b.groups.find(g=>g.u.id===row.id);
  if(!g||seen.has(row.id))throw Error('Invalid reorganization regiment');
  seen.add(row.id);
  if(!Number.isInteger(row.mix)||row.mix<0||row.mix>5||!Number.isInteger(row.clear)||row.clear<0||row.clear>8||typeof row.pending!=='boolean')throw Error('Invalid mixing state');
  if(row.n!==g.u.n||row.form!==g.u.form||row.cols!==g.u.cols)continue;
  const z=g.reorg;z.mix=row.mix;z.clear=row.clear;z.pending=row.pending;z.earlyDone=row.earlyDone===true;
  if(row.packed!==undefined){
   const n=g.end-g.start,raw=atob(row.packed);
   if(raw.length!==n*8)throw Error('Invalid reorganization layout size');
   const bytes=new Uint8Array(n*8);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   const v=new Float32Array(bytes.buffer);
   if(v.some(x=>!Number.isFinite(x)||Math.abs(x)>1000))throw Error('Invalid reorganization offset');
   b.forward.set(v.subarray(0,n),g.start);b.lateral.set(v.subarray(n),g.start);
   z.layout=true;g.reformPending=false;b.reorganization.restored++;
  }
 }
}
