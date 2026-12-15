// Full physical-pixel density sprites for authorized moving-camera field
// passes only. Authorization and slope remain live inputs at each invocation.
// Geometry is immutable and the projection scope includes terrain identity,
// mesh LOD, tilt, style and faction. Canonical pixel origin differs from the
// current subpixel origin by at most half a physical pixel on each axis.
export function fieldSpritePose(t,anchor){
 if(t.b!==0||t.c!==0||!(t.a>0&&t.d>0)||![t.a,t.d,t.e,t.f,...anchor].every(Number.isFinite))return null;
 const x=t.e+t.a*anchor[0],y=t.f+t.d*anchor[1];
 return {a:t.a,d:t.d,x:Math.round(x),y:Math.round(y),error:Math.max(Math.abs(Math.round(x)-x),Math.abs(Math.round(y)-y))};
}
export class FieldSpriteBank{
 constructor(limit=12*1024*1024,maxEntries=1024){this.limit=limit;this.maxEntries=maxEntries;this.entries=new Map();this.ids=new WeakMap();this.next=1;this.bytes=0;this.peakBytes=0;this.hits=0;this.misses=0;this.evictions=0;this.rejects=0;this.drawMs=0;this.buildMs=0;this.maxOffset=0;this.terrain=null;this.identity=null;}
 scope(terrain,identity){if(this.terrain!==terrain||this.identity!==identity){this.entries.clear();this.bytes=0;this.ids=new WeakMap();this.next=1;this.terrain=terrain;this.identity=identity;}}
 draw(c,{plan,style,anchor,points,paint}){
  const at=performance.now(),t=c.getTransform(),pose=fieldSpritePose(t,anchor);
  if(!pose||c.globalAlpha!==1||c.globalCompositeOperation!=='source-over'){this.rejects++;return false;}
  if(!this.ids.has(plan))this.ids.set(plan,this.next++);
  const key=JSON.stringify([this.ids.get(plan),style,pose.a,pose.d]);
  let e=this.entries.get(key);
  if(e){this.hits++;this.entries.delete(key);this.entries.set(key,e);}
  else{
   this.misses++;const start=performance.now(),p=points();
   if(!p.length||!p.every(v=>v.every(Number.isFinite))){this.rejects++;return false;}
   const xs=p.map(v=>(v[0]-anchor[0])*pose.a),ys=p.map(v=>(v[1]-anchor[1])*pose.d),pad=Math.max(4,Math.ceil(Math.max(pose.a,pose.d)*.014)+2),left=Math.floor(Math.min(...xs))-pad,top=Math.floor(Math.min(...ys))-pad,width=Math.ceil(Math.max(...xs))+pad-left,height=Math.ceil(Math.max(...ys))+pad-top,bytes=width*height*4;
   if(width<=0||height<=0||width>1024||height>1024||bytes>this.limit){this.rejects++;return false;}
   while(this.entries.size&&(this.bytes+bytes>this.limit||this.entries.size>=this.maxEntries)){const [k,old]=this.entries.entries().next().value;this.entries.delete(k);this.bytes-=old.bytes;this.evictions++;}
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const q=canvas.getContext('2d');
   q.setTransform(pose.a,0,0,pose.d,-left-pose.a*anchor[0],-top-pose.d*anchor[1]);paint(q);
   e={canvas,left,top,bytes};this.entries.set(key,e);this.bytes+=bytes;this.peakBytes=Math.max(this.peakBytes,this.bytes);this.buildMs+=performance.now()-start;
  }
  c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(e.canvas,pose.x+e.left,pose.y+e.top);c.restore();this.maxOffset=Math.max(this.maxOffset,pose.error);this.drawMs+=performance.now()-at;return true;
 }
 report(){return {hits:this.hits,misses:this.misses,entries:this.entries.size,bytes:this.bytes,peakBytes:this.peakBytes,limit:this.limit,evictions:this.evictions,rejects:this.rejects,drawMs:this.drawMs,buildMs:this.buildMs,maxOffset:this.maxOffset};}
}
