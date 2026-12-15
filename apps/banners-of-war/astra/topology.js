// V4 experimental topology. Uses the existing sensing grid, not another
// grid construction. Components are sampled at 1 Hz, including isolated
// regiments; terrain walls may block an otherwise short adjacency link.
import {croftBlocked} from '../croft-layout.js';
export function createTopology(n){
 return {parent:new Int32Array(n),size:new Int32Array(n),
  x:new Float32Array(n),y:new Float32Array(n),count:new Uint16Array(n),
  split:new Uint8Array(n),samples:0,splitSamples:0,mergedSamples:0,
  maxComponents:0,active:0,ms:0};
}
function find(p,i){while(p[i]!==i){p[i]=p[p[i]];i=p[i]}return i}
export function updateTopology(w){
 const {b,grid,s}=w,t=b.topology,{parent:p,size,x,y,count,split}=t;
 p.fill(-1);size.fill(0);x.fill(0);y.fill(0);count.fill(0);split.fill(0);
 const eligible=g=>!g.t.horse&&!g.u.rout&&!g.u.escaped&&!g.u.pendingArrival&&
  !g.u.contact&&g.u.order.kind!=='brace'&&!g.intent?.engage&&!g.intent?.withdraw;
 for(const g of b.groups){
  if(!eligible(g)){g.topologyWasSplit=false;continue}
  for(let i=g.start;i<g.end;i++)if(b.hp[i]&&b.panic[i]<=0){p[i]=i;size[i]=1}
 }
 const from={x:0,y:0},to={x:0,y:0};
 for(let q=0;q<grid.n;q++){
  const i=grid.live[q];if(i>=b.count||p[i]<0)continue;
  const g=b.group[i],cell=grid.bins[i],ix=b.x[i],iy=b.y[i];
  const reach=Math.min(4.75,g.F.forms[g.u.form].gap*1.8),r2=reach*reach;
  for(let k=0;k<9;k++)for(let j=grid.head[cell+grid.offsets[k]];j!==-1;j=grid.next[j]){
   if(j<=i||j>=b.count||p[j]<0||b.group[j]!==g)continue;
   const dx=b.x[j]-ix,dy=b.y[j]-iy;if(dx*dx+dy*dy>r2)continue;
   let a=find(p,i),d=find(p,j);if(a===d)continue;
   if(grid.houses&&(grid.houses[cell]||grid.houses[grid.bins[j]])){
    from.x=ix;from.y=iy;to.x=b.x[j];to.y=b.y[j];
    if(croftBlocked(s.terrain,from,to))continue;
   }
   if(size[a]<size[d]){const tmp=a;a=d;d=tmp}
   p[d]=a;size[a]+=size[d];
  }
 }
 for(const g of b.groups){
  if(!eligible(g))continue;
  const {u,ca,sa}=g;let components=0,largest=0,live=0;
  for(let i=g.start;i<g.end;i++)if(p[i]>=0){
   const r=find(p,i);p[i]=r;
   if(r===i){components++;largest=Math.max(largest,size[r])}
   live++;
   x[r]+=u.x+b.forward[i]*ca-b.lateral[i]*sa-b.x[i];
   y[r]+=u.y+b.forward[i]*sa+b.lateral[i]*ca-b.y[i];
   count[r]++;
  }
  if(!live)continue;
  t.samples++;
  t.maxComponents=Math.max(t.maxComponents,components);
  // Ignore isolated stragglers; a real fragment has >= 4 members
  // and at least 10% of the surviving eligible formation.
  const fragmented=live-largest>=Math.max(4,Math.ceil(live*.1));
  if(fragmented)t.splitSamples++;
  if(g.topologyWasSplit&&!fragmented)t.mergedSamples++;
  g.topologyWasSplit=fragmented;
  if(!fragmented)continue;
  for(let i=g.start;i<g.end;i++)if(p[i]===i&&count[i]>=Math.max(4,Math.ceil(live*.1))){
   // Remove at most 2m of the component-wide restoration demand.
   // Global attraction remains nonzero, so components can reunite.
   const dx=x[i]/count[i],dy=y[i]/count[i],factor=Math.min(.55,2/Math.max(.001,Math.hypot(dx,dy)));
   x[i]=dx*factor;y[i]=dy*factor;split[i]=1;
  }
 }
}
