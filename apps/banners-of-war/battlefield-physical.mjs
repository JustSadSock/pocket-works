import {getBattlefieldRegistry} from './battlefield-registry.mjs';
import {trunkRadius} from './battlefield-alder-physical.mjs';
export const ATLAS_PROFILE='astra-vii-atlas-v1';
const certified=new WeakSet(),cached=new WeakMap();
// Build in each realm from the same painter registry. Saved coordinates and
// worker messages cannot inject arbitrary colliders into a native map.
export function atlasSnapshot(s,F){
 const r=getBattlefieldRegistry(s,F);
 if(r.source!=='native-atlas')throw Error('Expected native battlefield');
 if(cached.has(r))return cached.get(r);
 const objects=r.trees.map(t=>Object.freeze({id:t.id,kind:'tree',x:t.x,y:t.y,shape:'circle',radius:trunkRadius(t.canopyRadius),authority:'atlas-trunk-v1'}));
 for(const h of r.houses)objects.push(Object.freeze({id:h.id,kind:'house',x:h.x,y:h.y,shape:'rect',length:h.length,width:h.width,angle:h.angle,authority:'atlas-wall-v1'}));
 const snapshot=Object.freeze({schema:3,source:r.source,units:'metres',seed:r.seed,bounds:r.bounds,objects:Object.freeze(objects)});
 certified.add(snapshot);cached.set(r,snapshot);return snapshot;
}
// Immutable broad-phase snapshot contract for Astra. Only existing authoritative
// croft footprints enter the physical channel; art-only trees/houses do not.
import {ObjectIndex,object} from './battlefield-components.mjs';
export function physicalSnapshot(registry){
 if(registry.schema!==2)throw Error('Expected component registry v2');
 const rows=registry.objects.filter(o=>o.components.physical?.authority==='existing-croft').map(o=>{
  const p=o.components.physical;
  return {id:o.id,kind:o.kind,x:o.x,y:o.y,shape:p.shape,length:p.length,width:p.width,angle:p.angle,authority:p.authority};
 });
 return {schema:1,source:registry.source,seed:registry.seed??null,units:'metres',bounds:registry.bounds??null,objects:rows};
}
function segmentRect(a,b,o,padding){
 const c=Math.cos(o.angle),s=Math.sin(o.angle);
 const local=p=>[(p.x-o.x)*c+(p.y-o.y)*s,-(p.x-o.x)*s+(p.y-o.y)*c];
 const u=local(a),v=local(b),half=[o.length/2+padding,o.width/2+padding];
 let lo=0,hi=1;
 for(let i=0;i<2;i++){
  const delta=v[i]-u[i];
  if(Math.abs(delta)<1e-12){if(Math.abs(u[i])>half[i])return null;continue}
  let x=(-half[i]-u[i])/delta,y=(half[i]-u[i])/delta;if(x>y)[x,y]=[y,x];
  lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return null;
 }
 return lo;
}
function segmentCircle(a,b,o,padding){
 const x=a.x-o.x,y=a.y-o.y,dx=b.x-a.x,dy=b.y-a.y,r=o.radius+padding;
 const C=x*x+y*y-r*r;if(C<=0)return 0;
 const A=dx*dx+dy*dy;if(A===0)return null;
 const B=x*dx+y*dy,D=B*B-A*C;if(D<0||B>=0)return null;
 const t=C/(-B+Math.sqrt(D));return t>=0&&t<=1?t:null;
}
export function createPhysicalQuery(snapshot){
 const native=certified.has(snapshot);
 const authored=native||snapshot?.schema===2&&snapshot.source==='approved-alder-authored'&&snapshot.seed==='alder-season-15'&&snapshot.model==='alder-trunk-wall-v1'&&snapshot.geometrySha256==='e1ac2d25fe368f68e2675e427b9bb5e2f625b247bbfd92185cfcdba92fe4f9d8'&&snapshot.terrainSignature==='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b'&&snapshot.bounds?.width===1200&&snapshot.bounds?.height===900;
 if((snapshot?.schema!==1&&!authored)||snapshot.units!=='metres'||!Array.isArray(snapshot.objects)||snapshot.objects.length>20000)throw Error('Unsupported physical snapshot');

 const index=new ObjectIndex(snapshot.objects.map(o=>{
  if(authored&&o.shape==='circle'&&o.kind==='tree'&&o.authority===(native?'atlas-trunk-v1':'authored-trunk-v1')&&o.radius>=.12&&o.radius<=.34)return object(o.id,o.kind,o.x,o.y,{physical:{shape:'circle',radius:o.radius}});
  if(o.shape!=='rect'||(authored?(o.kind!=='house'||o.authority!==(native?'atlas-wall-v1':'authored-wall-v1')):o.authority!=='existing-croft'))throw Error('Unqualified contour');
  return object(o.id,o.kind,o.x,o.y,{physical:{shape:'rect',length:o.length,width:o.width,angle:o.angle}});
 // Dense authored trunks benefit from a finer broad-phase grid.
 // Candidate ordering and the exact expanded-contour tests do not change.
 }),{cell:authored?8:32});
 const {rows,boxes,cell}=index.physicalRows(),objects=snapshot.objects;
 // Visibility probes only need a boolean. Index ordinary maps directly,
 // keeping sparse lookup for unusually wide extents and full hit lists.
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(const [y,row] of rows){
  ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
  for(const x of row.keys()){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x)}
 }
 const stride=xmax-xmin+1,size=stride*(ymax-ymin+1);
 const bins=authored&&size>0&&size<=131072?new Array(size):null;
 if(bins)for(const [y,row] of rows)for(const [x,bin] of row)bins[(y-ymin)*stride+x-xmin]=bin;
 function obstructed(a,b,padding){
  if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||!Number.isFinite(b.x)||!Number.isFinite(b.y)||!Number.isFinite(padding)||padding<0)throw Error('Invalid segment');
  const pad=padding*Math.SQRT2;
  const left=Math.min(a.x,b.x)-pad,top=Math.min(a.y,b.y)-pad,right=Math.max(a.x,b.x)+pad,bottom=Math.max(a.y,b.y)+pad;
  const x0=Math.max(xmin,Math.floor(left/cell)),x1=Math.min(xmax,Math.floor(right/cell));
  const y0=Math.max(ymin,Math.floor(top/cell)),y1=Math.min(ymax,Math.floor(bottom/cell));
  if((x1-x0+1)*(y1-y0+1)>Math.max(256,objects.length))return trace(a,b,padding,null);
  for(let y=y0;y<=y1;y++){
   const offset=(y-ymin)*stride-xmin;
   for(let x=x0;x<=x1;x++){
    const bin=bins[offset+x];if(!bin)continue;
    for(let j=0;j<bin.length;j++){
     const i=bin[j],box=boxes[i];
     if(box[0]>right||box[1]>bottom||box[2]<left||box[3]<top)continue;
     const o=objects[i];
     if((o.shape==='circle'?segmentCircle(a,b,o,padding):segmentRect(a,b,o,padding))!==null)return true;
    }
   }
  }
  return false;
 }
 const visited=new Uint32Array(objects.length);
 let serial=0;
 function trace(a,b,padding,hits){
  if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||!Number.isFinite(b.x)||!Number.isFinite(b.y)||!Number.isFinite(padding)||padding<0)throw Error('Invalid segment');
  const pad=padding*Math.SQRT2;
  const left=Math.min(a.x,b.x)-pad,top=Math.min(a.y,b.y)-pad,right=Math.max(a.x,b.x)+pad,bottom=Math.max(a.y,b.y)+pad;
  const x0=Math.floor(left/cell),x1=Math.floor(right/cell),y0=Math.floor(top/cell),y1=Math.floor(bottom/cell);
  if(++serial===4294967296){visited.fill(0);serial=1}
  // Very long or off-map paths must not walk an unbounded grid.
  const scan=(x1-x0+1)*(y1-y0+1)>Math.max(256,objects.length)||![x0,x1,y0,y1].every(Number.isSafeInteger);
  const test=i=>{
   const box=boxes[i];
   if(box[0]>right||box[1]>bottom||box[2]<left||box[3]<top)return false;
   const o=objects[i],t=o.shape==='circle'?segmentCircle(a,b,o,padding):segmentRect(a,b,o,padding);
   if(t===null)return false;
   if(!hits)return true;
   hits.push({id:o.id,t});return false;
  };
  if(scan){
   for(let i=0;i<objects.length;i++)if(test(i))return true;
  }else for(let y=y0;y<=y1;y++){
   const row=rows.get(y);if(!row)continue;
   for(let x=x0;x<=x1;x++){
    const bin=row.get(x);if(!bin)continue;
    for(let k=0;k<bin.length;k++){
     const i=bin[k];if(visited[i]===serial)continue;
     visited[i]=serial;if(test(i))return true;
    }
   }
  }
  return false;
 }
 return {
  blocked(a,b,padding=0){return bins?obstructed(a,b,padding):trace(a,b,padding,null)},
  segment(a,b,padding=0){
   const hits=[];trace(a,b,padding,hits);
   return hits.sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id));
  }
 };
}
