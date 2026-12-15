// Exact, immutable world-space drawing geometry. No cached terrain or
// authorization results; project and slope remain live at presentation time.
export function unifiedFieldGeometry(f,i,includeRows=true){
 const center=f.poly.reduce((a,p)=>[a[0]+p[0]/f.poly.length,a[1]+p[1]/f.poly.length],[0,0]);
 const inset=(p,t)=>[center[0]+(p[0]-center[0])*t,center[1]+(p[1]-center[1])*t];
 const edge=f.poly.flatMap((p,k)=>{const q=f.poly[(k+1)%f.poly.length];return [inset(p,.98),...[.25,.5,.75].map((t,j)=>inset([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],.94-.045*Math.sin(i*1.7+k*2.3+j*1.4)**2))];});
 const rows=includeRows?f.rows.map(row=>{const a=inset(row[0],.91),b=inset(row[1],.91),mid=[(a[0]+b[0])*.5,(a[1]+b[1])*.5],bend=inset(mid,.91+.04*Math.sin(i+row[0][0]*13));return [a,bend,b];}):[];
 return {center,edge,inner:edge.map(p=>inset(p,.93)),fill:edge.map(p=>inset(p,.82)),rows};
}
export class FieldRenderBank{
 constructor(){this.entries=new WeakMap();this.hits=0;this.misses=0;}
 get(f,i){const prior=this.entries.get(f);if(prior?.i===i){this.hits++;return prior.geometry;}this.misses++;const geometry=unifiedFieldGeometry(f,i);this.entries.set(f,{i,geometry});return geometry;}
 report(){return {hits:this.hits,misses:this.misses};}
}
