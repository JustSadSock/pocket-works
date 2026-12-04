// One spatially authored Ashford surface, using the existing projected tile cache.
// No changes to terrain data, pathing, formations, or camera. No repeated image
// texture: vector shore/road/wood geometry + continuous light bake + local
// material marks in world metres. All input is the authoritative geography.
const S=Math.sin(Math.PI/3),T=.5,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const yieldFrame=()=>new Promise(ok=>setTimeout(ok,0));
function rand(x,y,s){let n=Math.imul(x+Math.imul(s,104729),374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
function canvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
function polygon(ctx,ps){if(!ps.length)return;ctx.moveTo(ps[0].x,ps[0].y);for(let i=1;i<ps.length;i++)ctx.lineTo(ps[i].x,ps[i].y);ctx.closePath()}
function cutTriangle(points){let out=[];for(let i=0;i<3;i++){const a=points[i],b=points[(i+1)%3];if(a.v>=0)out.push(a);if((a.v>=0)!==(b.v>=0)){const t=a.v/(a.v-b.v);out.push({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})}}return out}
const ink={
 meadow:['#8b8658','#b3a778','#5f6843'],wood:['#716747','#a19665','#47563a'],
 verge:['#998461','#c1ad83','#746347'],gravel:['#a59a80','#d5c7a7','#71695b'],
 water:['#75958b','#a7b9a5','#4c7776']
};
// Export the physical site so the existing native capture uses the same ford.
export function authoredSite(F,t){
 const y=t.ford,x=F.riverX(t,y);let nearest=null;
 for(let u=Math.max(0,x-220);u<=Math.min(F.W,x+220);u+=10)for(let v=Math.max(0,y-220);v<=Math.min(F.H,y+220);v+=10){const q=F.sample(t,u,v),d=Math.hypot(u-x,v-y);if(q.wood&&(!nearest||d<nearest.d))nearest={x:u,y:v,d}}
 return {ford:{x,y},wood:nearest,center:nearest?{x:mix(x,nearest.x,.33),y:mix(y,nearest.y,.33)}:{x,y}};
}
export class AuthoredSurface{
 constructor(F,t,height,fieldAt,roadDist){this.F=F;this.t=t;this.height=height;this.fieldAt=fieldAt;this.roadDist=roadDist;this.axes=new Map();this.pending=new Map();this.disposed=false;this.site=authoredSite(F,t)}
 project(axis,x,y){return axis==='wide'?{x,y}:axis==='tall'?{x:-y,y:x}:{x:-y,y:x*S-this.height(this.F,this.t,x,y)*T}}
 inverse(axis,u,v){if(axis==='wide')return {x:u,y:v};if(axis==='tall')return {x:v,y:-u};let y=-u,x=v/S;for(let i=0;i<4;i++)x=(v+this.height(this.F,this.t,x,y)*T)/S;return {x,y}}
 async prepare(axis,fields){
  if(this.axes.has(axis))return this.axes.get(axis);if(this.pending.has(axis))return this.pending.get(axis);
  const promise=this.bake(axis,fields);this.pending.set(axis,promise);
  try{const a=await promise;if(!this.disposed)this.axes.set(axis,a);return a}finally{this.pending.delete(axis)}
 }
 async bake(axis,fields){
  const F=this.F,t=this.t,started=performance.now(),scale=2,P=(x,y)=>this.project(axis,x,y);
  const edge=[];for(let x=0;x<=F.W;x+=4)edge.push(P(x,0));for(let y=4;y<=F.H;y+=4)edge.push(P(F.W,y));for(let x=F.W-4;x>=0;x-=4)edge.push(P(x,F.H));for(let y=F.H-4;y>=0;y-=4)edge.push(P(0,y));
  let minX=Math.min(...edge.map(p=>p.x)),maxX=Math.max(...edge.map(p=>p.x)),minY=Math.min(...edge.map(p=>p.y)),maxY=Math.max(...edge.map(p=>p.y));
  const u=Math.floor(minX)-2,v=Math.floor(minY)-2,r=Math.ceil(maxX)+2,b=Math.ceil(maxY)+2,c=canvas((r-u)*scale,(b-v)*scale),g=c.getContext('2d');
  const result={canvas:c,u,v,r:u+c.width/scale,b:v+c.height/scale,scale,bytes:c.width*c.height*4,bins:new Map(),axis,site:this.site,marks:0,woods:0,roadSegments:0};
  g.fillStyle='#2c322d';g.fillRect(0,0,c.width,c.height);g.setTransform(scale,0,0,scale,-u*scale,-v*scale);g.save();g.beginPath();polygon(g,edge);g.clip();
  // Continuous low-frequency material and light field. This is a baked
  // irradiance/albedo foundation, not a repeated grass tile.
  const resolution=.35,l=canvas((r-u)*resolution,(b-v)*resolution),lc=l.getContext('2d'),im=lc.createImageData(l.width,l.height),shade=lc.createImageData(l.width,l.height),water=lc.createImageData(l.width,l.height);
  let last=performance.now();
  for(let j=0;j<l.height;j++){for(let i=0;i<l.width;i++){
   const pos=this.inverse(axis,u+(i+.5)/resolution,v+(j+.5)/resolution),x=clamp(pos.x,0,F.W),y=clamp(pos.y,0,F.H),q=F.sample(t,x,y),wet=smooth(.16,.78,q.wet||0),nx=this.fieldAt(fields,x,y,0),ny=this.fieldAt(fields,x,y,1),slope=smooth(.13,.55,Math.hypot(nx,ny)),a=(j*l.width+i)*4;
   const dry=[157,151,103],moist=[116,132,84],rock=[145,132,110];
   const dist=Math.abs(x-F.riverX(t,y)),nearBank=1-smooth(11,21,dist),ford=Math.abs(y-t.ford)<42,bank=[166,153,121],deep=[65,103,109],shallow=[139,164,143];
   for(let k=0;k<3;k++){im.data[a+k]=mix(mix(mix(dry[k],moist[k],wet),rock[k],slope*.32),bank[k],nearBank*(ford?.84:.6));water.data[a+k]=mix(deep[k],shallow[k],smooth(2,11,dist));}im.data[a+3]=water.data[a+3]=255;
   const light=clamp(this.fieldAt(fields,x,y,2)*1.35,-66,52);shade.data[a]=shade.data[a+1]=shade.data[a+2]=light<0?32:255;shade.data[a+3]=Math.abs(light)*1.9;
  }if(performance.now()-last>8){await yieldFrame();last=performance.now()}}
  lc.putImageData(im,0,0);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(l,u,v,r-u,b-v);
  // Forest soil is cut from the continuous authoritative canopy threshold and
  // river exclusion, using shared triangle edges rather than stamp ellipses.
  const step=10,cols=Math.ceil(F.W/step)+1,rows=Math.ceil(F.H/step)+1,grid=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const x=Math.min(F.W,i*step),y=Math.min(F.H,j*step),q=F.sample(t,x,y),d=Math.abs(x-F.riverX(t,y));grid.push({x,y,v:Math.min(((q.canopy||0)-.61)*100,(d-25))})}
  for(const offset of [-8,-4,0,5,10,15]){
   g.beginPath();let count=0;
   for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){let k=j*cols+i;for(const tri of [[grid[k],grid[k+1],grid[k+cols+1]],[grid[k],grid[k+cols+1],grid[k+cols]]]){
    const cut=cutTriangle(tri.map(a=>({...a,v:a.v-offset})));if(cut.length>=3){polygon(g,cut.map(a=>P(a.x,a.y)));count++}
   }}
   g.fillStyle=offset<0?'#697b4b':'#4e633c';g.globalAlpha=offset<0?.13:offset===0?.28:.11;g.fill();g.globalAlpha=1;if(offset===0)result.woods=count;
  }
  // Curved world-space ribbons, sampled from the physical river polyline.
  // The actual 84-metre ford interrupts the water; no invented water/obstacle.
  const ribbon=(lo,hi,left,right,color,paint=null)=>{if(hi<=lo)return;const a=[],z=[];for(let y=lo;y<hi;y+=3){const x=F.riverX(t,y);a.push(P(x+left,y));z.push(P(x+right,y))}const x=F.riverX(t,hi);a.push(P(x+left,hi));z.push(P(x+right,hi));g.beginPath();polygon(g,a.concat(z.reverse()));if(paint){g.save();g.clip();paint();g.restore()}else{g.fillStyle=color;g.fill()}};
  if(t.hasRiver!==false){
   lc.putImageData(water,0,0);
   for(const [lo,hi] of [[0,Math.max(0,t.ford-42)],[Math.min(F.H,t.ford+42),F.H]]){
    ribbon(lo,hi,-11,11,'#75958c',()=>g.drawImage(l,u,v,r-u,b-v));
   }
  }
  // Road follows the actual engine polyline. Rounded shoulders and two
  // wheel tracks follow that same geometry, including the real ford.
  const road=t.road||[];
  const roadLine=(offset,width,color)=>{g.beginPath();let open=false;for(let i=0;i<road.length;i++){
   const a=road[i],before=road[Math.max(0,i-1)],after=road[Math.min(road.length-1,i+1)],dx=after.x-before.x,dy=after.y-before.y,d=Math.max(.01,Math.hypot(dx,dy)),q=P(a.x-dy/d*offset,a.y+dx/d*offset);
   if(!open||Math.hypot(a.x-before.x,a.y-before.y)>40){g.moveTo(q.x,q.y);open=true}else g.lineTo(q.x,q.y)
  }g.lineCap='round';g.lineJoin='round';g.lineWidth=width;g.strokeStyle=color;g.stroke()};
  roadLine(0,11,'#aaa07c');roadLine(0,8.6,'#c1ae88');roadLine(-1.9,.8,'#9a8666');roadLine(1.9,.8,'#9a8666');result.roadSegments=Math.max(0,road.length-1);
  // Authored material strokes are spatial objects, not a raster noise layer.
  // Jittered metre-space placements do not repeat a source image or grid stripe.
  // Store the close detail in 64-m projected bins, render only visible bins.
  const add=(x,y,kind,size,angle,tone,coarse)=>{const q=P(x,y),m={x:q.x,y:q.y,kind,size,angle,tone,coarse},key=Math.floor(q.x/64)+':'+Math.floor(q.y/64),bin=result.bins.get(key)||[];bin.push(m);result.bins.set(key,bin);result.marks++};
  for(const spacing of [7,2.4]){
   const coarse=spacing===7;
   for(let j=0;j<Math.ceil(F.H/spacing);j++){for(let i=0;i<Math.ceil(F.W/spacing);i++){
    const salt=coarse?3:17,x=(i+.12+.76*rand(i,j,salt))*spacing,y=(j+.12+.76*rand(i,j,salt+1))*spacing;if(x>=F.W||y>=F.H)continue;
    const q=F.sample(t,x,y),d=Math.abs(x-F.riverX(t,y)),ford=Math.abs(y-t.ford)<42,roadD=this.roadDist(x,y);
    const kind=q.water?'water':d<15||ford&&d<20?'gravel':roadD<5?'verge':q.wood?'wood':'meadow',density=kind==='water'?.24:kind==='verge'?.44:kind==='gravel'?.83:kind==='wood'?.76:.64;
    if(rand(i,j,salt+2)>density)continue;
    const size=(coarse?1.05:.26)*( .65+1.25*rand(i,j,salt+3)),angle=kind==='water'?(axis==='wide'?Math.PI/2:0):rand(i,j,salt+4)*Math.PI*2;
    add(x,y,kind,size,angle,Math.floor(rand(i,j,salt+5)*3),coarse);
   }if(performance.now()-last>8){await yieldFrame();last=performance.now()}}
  }
  this.paintMarks(g,result,u,v,r,b,true);
  // Illumination is shared across every material and geographic boundary.
  lc.putImageData(shade,0,0);g.drawImage(l,u,v,r-u,b-v);g.restore();
  result.ms=performance.now()-started;return result
 }
 paintMarks(g,a,u,v,r,b,coarse){
  const groups=new Map();
  for(let j=Math.floor((v-4)/64);j<=Math.floor((b+4)/64);j++)for(let i=Math.floor((u-4)/64);i<=Math.floor((r+4)/64);i++)for(const m of a.bins.get(i+':'+j)||[]){
   if(m.coarse!==coarse||m.x<u-4||m.y<v-4||m.x>r+4||m.y>b+4)continue;const key=m.kind+':'+m.tone,ls=groups.get(key)||[];ls.push(m);groups.set(key,ls)
  }
  g.lineCap='round';g.lineJoin='round';
  for(const [key,items] of groups){const [kind,tone]=key.split(':');g.beginPath();
   for(const m of items){const {x,y,size:s,angle:ang}=m,c=Math.cos(ang),d=Math.sin(ang);
    if(kind==='meadow'||kind==='wood'){
     g.moveTo(x-c*s*.6,y-d*s*.6);g.quadraticCurveTo(x-d*s*.38,y+c*s*.38,x+c*s,y+d*s);
     if(!coarse){g.moveTo(x,y);g.lineTo(x-d*s*.65+c*s*.4,y+c*s*.65+d*s*.4)}
    }else if(kind==='water'){g.moveTo(x-c*s,y-d*s);g.lineTo(x+c*s,y+d*s)}
    else{g.moveTo(x-c*s*.48,y-d*s*.48);g.lineTo(x+c*s*.48,y+d*s*.48)}
   }
   g.strokeStyle=ink[kind][Number(tone)];g.globalAlpha=coarse?.25:.45;g.lineWidth=coarse?(kind==='wood'?.9:.48):kind==='gravel'?.24:.16;g.stroke()
  }g.globalAlpha=1
 }
 tile(g,a,U,V,l,size){
  const span=size/l;g.fillStyle='#2c322d';g.fillRect(0,0,size,size);g.setTransform(l,0,0,l,-U*l,-V*l);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  // Source cropping avoids resampling an entire map for each cached tile.
  const x=Math.max(U,a.u),y=Math.max(V,a.v),r=Math.min(U+span,a.r),b=Math.min(V+span,a.b);
  if(r>x&&b>y)g.drawImage(a.canvas,(x-a.u)*a.scale,(y-a.v)*a.scale,(r-x)*a.scale,(b-y)*a.scale,x,y,r-x,b-y);
  if(l>=2)this.paintMarks(g,a,U,V,U+span,V+span,false);
  g.setTransform(1,0,0,1,0,0)
 }
 dispose(){this.disposed=true;this.axes.clear();this.pending.clear()}
}
