import {materialSampler,supportsSurface} from "./surface-material.mjs";
import {cropPalette} from "../../croft-layout.js";
import {alderForestCrowns,crc32,noise as sourceNoise} from "../../landscape-forest.js";
// Cartographic painting only: does not own geometry, passability, units, effects, labels or saves.
// Native world metres and an optional crop make the same renderer reusable for presets and seeds.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,k)=>a+(b-a)*k;
const ease=(a,b,v)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)};
const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
const hash=(x,y,seed)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^seed;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
const seedFrom=s=>String(s).split('').reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261);
function noise(x,y,seed){const i=Math.floor(x),j=Math.floor(y),u=ease(0,1,x-i),v=ease(0,1,y-j);return lerp(lerp(hash(i,j,seed),hash(i+1,j,seed),u),lerp(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v)}
// Approved Alder material and lighting palette, adapted to native historic samples.
const palette={hay:[164,151,98],grass:[124,133,83],moor:[85,112,74],forest:[66,87,58],sand:[128,113,82],shallows:[119,149,131],water:[58,104,109]};
export function paintAtlasLandscape(state,{width,height,sample,riverX,box=[0,0,width,height],ratio=1,editorMasks=false,micro=false,atlas=false,surface=false,createCanvas=()=>document.createElement('canvas')}){
 const [ox,oy,bw,bh]=box,canvas=createCanvas(),t=state.terrain,seed=seedFrom(state.seed),hasRiver=t.hasRiver!==false&&typeof riverX==='function';
 const useSurface=surface&&supportsSurface(t);
 const W=canvas.width=Math.round(bw*ratio),H=canvas.height=Math.round(bh*ratio);
 const g=canvas.getContext('2d'),step=Math.max(1,Math.round(4*Math.min(ratio,3))),cell=step/ratio;
 const gx0=Math.floor(ox/cell)*cell,gy0=Math.floor(oy/cell)*cell,offx=(ox-gx0)*ratio,offy=(oy-gy0)*ratio;
 const cols=Math.ceil((W+offx)/step)+1,rows=Math.ceil((H+offy)/step)+1,grid=new Float32Array(rows*cols*3);
 const heightAt=(x,y)=>{if(!t.height||t.historical||t.lab)return sample(t,x,y).h;const xx=clamp(x/t.cell,0,t.cols-1),yy=clamp(y/t.cell,0,t.rows-1),i=Math.min(t.cols-2,Math.floor(xx)),j=Math.min(t.rows-2,Math.floor(yy)),a=xx-i,b=yy-j,q=t.height,k=j*t.cols+i;const h=q[k]*(1-a)*(1-b)+q[k+1]*a*(1-b)+q[k+t.cols]*(1-a)*b+q[k+t.cols+1]*a*b;const d=t.hasRiver===false?Infinity:Math.abs(x-riverX(t,y)),channel=clamp(d/33,0,1);return (t.channelBase+t.channelGrade*(height-clamp(y,0,height)))*(1-channel)+h*channel;};
 const labMask=(field,x,y)=>{
  const q=t[field];if(!q?.length)return 0;
  const fx=clamp(x/t.cell,0,t.cols-1),fy=clamp(y/t.cell,0,t.rows-1),i=Math.min(t.cols-2,Math.floor(fx)),j=Math.min(t.rows-2,Math.floor(fy));
  const a=j*t.cols+i;return lerp(lerp(q[a],q[a+1],fx-i),lerp(q[a+t.cols],q[a+t.cols+1],fx-i),fy-j);
 };
 const fordWidth=t.fordWidth??42;
 const plots=t.crofts?.plots.filter(p=>p.x+p.l+p.w>ox&&p.x-p.l-p.w<ox+bw&&p.y+p.l+p.w>oy&&p.y-p.l-p.w<oy+bh)??[];
 const sourceSeed=plots.length?crc32(state.seed):0;
 function crop(x,y,base,rowPlots){
  for(const p of rowPlots){
   const dx=x-p.x,dy=y-p.y;if(Math.abs(dx)>p.l||Math.abs(dy)>p.l)continue;
   const u=dx*p.c+dy*p.s,v=-dx*p.s+dy*p.c,m=Math.max(Math.abs(u)-p.l/2,Math.abs(v)-p.w/2);
   if(m>1.8)continue;
   const f2=sourceNoise(x,y,21,sourceSeed+4),margin=m+(sourceNoise(x,y,4.8,sourceSeed+144)-.5)*1.36;
   const fill=1-ease(-1.1,1.1,margin),rim=(1-ease(.09,1.35,Math.abs(margin)))*3.3;
   const line=(Math.cos(v*(2.3+p.crop*.32)+2*(f2-.5))+.4*Math.cos(v*1.12))*(ratio>1.1?2.7:1.9);
   const streak=(sourceNoise(x,y,5.4,sourceSeed+8)-.5)*11+(sourceNoise(x,y,.66,sourceSeed+9)-.5)*Math.min(9,ratio*2.5)+(sourceNoise(x,y,2.6,sourceSeed+14)-.5)*8;
   const dxh=heightAt(Math.min(x+.5,width),y)-heightAt(Math.max(x-.5,0),y),dyh=heightAt(x,Math.min(y+.5,height))-heightAt(x,Math.max(y-.5,0));
   const tint=line+streak*.66+(f2-.5)*8+clamp((dxh*.68+dyh*.57)*97,-22,25)*.6;
   return base.map((c,i)=>lerp(c,cropPalette[p.crop][i]+tint,fill*.94)+rim);
  }
  return base;
 }
 for(let j=0;j<rows;j++){
  const y=clamp(gy0+j*cell,0,height),channel=hasRiver?riverX(t,y):Infinity;
  for(let i=0;i<cols;i++){
   const x=clamp(gx0+i*cell,0,width),q=sample(t,x,y),wet=q.wet??(q.marsh?.85:.26),forest=q.canopy??(q.wood?1:0),d=Math.abs(x-channel);
   const broad=noise(x/63,y/63,seed+1),fine=noise(x/21,y/21,seed+4),patch=ease(.22,.73,.5*broad+.25*fine+.31-wet*.49);
   let v=mix(palette.grass,palette.hay,patch);v=mix(v,palette.moor,ease(.31,.81,wet)*.62);
   v=mix(v,palette.forest,ease(.35,.94,forest)*.48);
   const dx=sample(t,Math.min(width,x+7),y).h-q.h,dy=sample(t,x,Math.min(height,y+7)).h-q.h;
   const lit=clamp((dx*.68+dy*.57)*97/7,-22,25)+(broad-.5)*11+(fine-.5)*5;
   v=v.map((c,k)=>c+lit*(k===2?.8:1));
   if(d<20){
    v=mix(v,palette.sand,(1-ease(10,18,d))*.55);
    const ford=t.roadCrossing?t.roadCrossing.kind==='ford'?1-ease(.5,t.roadCrossing.lateral,Math.abs(y-t.ford)):0:Number.isFinite(t.ford)?1-ease(fordWidth*.46,fordWidth+8,Math.abs(y-t.ford)):0;
    // A ford stops being impassable, not being a river. Keep shallow moving water
    // painted through the native crossing and retain the original collision mask.
    if(!useSurface&&(q.water||((t.roadCrossing?Math.abs(y-t.roadCrossing.y)<t.roadCrossing.lateral:ford>.01)&&d<11))){
     const current=noise(x/8,y/27,seed),shore=ease(3,10,d),deep=mix(palette.water,palette.shallows,shore*.78);
     const shallow=mix(palette.shallows,palette.sand,.18+.24*shore+.10*current);
     v=mix(deep,shallow,ford*.82).map(c=>c+(current-.5)*11);
    }
   }
   if(editorMasks&&t.lab){
    const water=labMask("waterMask",x,y),cross=labMask("crossingMask",x,y),road=labMask("roadMask",x,y);
    v=mix(v,palette.sand,ease(.13,.43,water)*.42);
    const shallow=(1-ease(.45,.92,water))*.67+ease(.30,.72,cross)*.38;
    const river=mix(palette.water,palette.shallows,clamp(shallow)).map(c=>c+(broad-.5)*7);
    v=mix(v,river,ease(.31,.66,water));
    v=mix(v,[163,139,99],ease(.32,.76,road)*.77*(1-ease(.25,.56,water)*.9));
    if(q.village)v=mix(v,[152,123,87],.66);
    if(q.stakes)v=mix(v,[117,92,64],.65);
   }
   grid.set(v,(j*cols+i)*3);
  }
 }
 const pixels=g.createImageData(W,H),r=pixels.data;
 const mat=useSurface?materialSampler(seed,ratio,t,riverX):null;
 const microAtlas=!mat&&micro&&atlas?makeMicroAtlas(seed):null;
 for(let j=0;j<H;j++){const yy=Math.floor((j+offy)/step),v=(j+offy)/step-yy,y=oy+j/ratio,rowPlots=plots.filter(p=>Math.abs(y-p.y)<=p.l),channel=micro&&hasRiver?riverX(t,y):Infinity;mat?.row(y);
  for(let i=0;i<W;i++){
   const xx=Math.floor((i+offx)/step),u=(i+offx)/step-xx,a=(yy*cols+xx)*3,b=a+cols*3,k=(j*W+i)*4;
   const x=ox+i/ratio,wx=Math.floor(x),wy=Math.floor(y);let grain=(hash(wx,wy,seed)-.5)*12+(hash(Math.round(ox*ratio)+i,Math.round(oy*ratio)+j,seed^74821)-.5)*4;
   if(mat){grain=mat.grain(x);}
   else if(microAtlas){grain=microAtlas.sample(x,y,Math.abs(x-channel));}
   else if(micro){const land=(noise(x/2.2,y/2.2,seed+54)-.5)*13+(noise(x/.65,y/.65,seed+55)-.5)*7+(noise(x/.23,y/.23,seed+56)-.5)*3;const water=(noise(x/.8,y/5.2,seed+58)-.5)*7+Math.sin(y*5.3+x*.24+noise(x/3,y/6,seed+59)*7)*1.7;grain=lerp(water,land,ease(9,14,Math.abs(x-channel)));}
   if(rowPlots.length&&rowPlots.some(p=>Math.abs(x-p.x)<=p.l)){
    const colors=crop(x,y,[0,1,2].map(c=>lerp(lerp(grid[a+c],grid[a+c+3],u),lerp(grid[b+c],grid[b+c+3],u),v)+grain),rowPlots);
    for(let c=0;c<3;c++)r[k+c]=colors[c];
   }else for(let c=0;c<3;c++)r[k+c]=lerp(lerp(grid[a+c],grid[a+c+3],u),lerp(grid[b+c],grid[b+c+3],u),v)+grain;
   mat?.water(x,r,k);r[k+3]=255;
  }
 }
 g.putImageData(pixels,0,0);g.setTransform(ratio,0,0,ratio,-ox*ratio,-oy*ratio);
 if(micro)microFeatures(g,state,{width,height,sample,riverX,box,ratio,seed,hasRiver});
 const drawLine=(points,style,w)=>{
  if(points.length<2)return;g.beginPath();g.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length-1;i++){
   const a=points[i-1],b=points[i],c=points[i+1],ab=Math.hypot(a.x-b.x,a.y-b.y),bc=Math.hypot(c.x-b.x,c.y-b.y);
   if(ab<.01||bc<.01){g.lineTo(b.x,b.y);continue;}
   const radius=Math.min(5,ab*.18,bc*.18),u=radius/ab,v=radius/bc;
   g.lineTo(lerp(b.x,a.x,u),lerp(b.y,a.y,u));g.quadraticCurveTo(b.x,b.y,lerp(b.x,c.x,v),lerp(b.y,c.y,v));
  }
  g.lineTo(points.at(-1).x,points.at(-1).y);g.strokeStyle=style;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.stroke();
 };
 for(const f of (t.crofts?[]:t.fields??[])){
  if(!Number.isFinite(f.w)||!Number.isFinite(f.h))continue;
  g.save();g.translate(f.x,f.y);g.rotate(.11);for(let j=0;j<3;j++){g.fillStyle=['#af9c61b0','#9d925cb0','#b09f67a8'][j];g.fillRect(-f.w/2,-f.h/2+j*f.h/3,f.w,f.h/3-1)}
  g.lineWidth=.46;g.strokeStyle='#786f4f47';for(let x=-f.w/2+3;x<f.w/2;x+=3){g.beginPath();g.moveTo(x,-f.h/2);g.lineTo(x,f.h/2);g.stroke()}g.restore();
 }
 if(t.road?.length&&!t.alderRoadV1){
  const b=t.roadCrossing;
  if(b?.kind==='ford'){
   const left=t.road.filter(p=>p.x<b.x-25),right=t.road.filter(p=>p.x>b.x+25);
   for(const pts of [left,right]){drawLine(pts,'#76644c53',7);drawLine(pts,'#a38b62',4);}
   drawLine([{x:b.x-36,y:b.y},{x:b.x+36,y:b.y}],'#9983649f',1.25);
  }else{drawLine(t.road,'#76644c53',7);drawLine(t.road,'#a38b62',4);drawLine(t.road,'#b09b7138',1.25);}
 }
 const x0=Math.floor((ox-12)/5)*5,y0=Math.floor((oy-12)/5)*5;
 const fresh=alderForestCrowns(state,{sample,riverX,W:width,H:height});
 const trees=fresh?.filter(([x,y,r])=>x+r*2>ox&&x-r*2<ox+bw&&y+r*2>oy&&y-r*2<oy+bh+10)??[];
 if(!fresh)for(let y=y0;y<oy+bh+10;y+=5)for(let x=x0;x<ox+bw+10;x+=5){
  const h=hash(x,y,seed^23562),xx=x+(h-.5)*6,yy=y+(hash(y,x,seed^1791)-.5)*6;
  if(xx<2||xx>width-2||yy<2||yy>height-2)continue;
  const q=sample(t,xx,yy),cover=q.canopy??(q.wood?.9:0);
  if(q.water||q.road||q.village||q.stakes||!q.wood||h>ease(.59,.93,cover)*(.43+.36*noise(xx/37,yy/37,seed+32)))continue;
  const radius=1.34+hash(x,y,seed^909)*2.53;
  trees.push([xx,yy,radius,h,x,y]);
 }
 for(const tree of trees){
  const [xx,yy,radius,h,x,y]=tree;
  g.beginPath();g.ellipse(xx+radius*.58,yy+radius*.71,radius*1.22,radius*.81,.15,0,Math.PI*2);g.fillStyle='#252c1a47';g.fill();
  const kind=fresh?y:(hash(x,y,seed^813)*3)|0;
  const crown=()=>{g.beginPath();for(let j=0;j<=16;j++){
    const a=j/16*Math.PI*2,lobe=.53*Math.cos((4+kind)*a+h*5)+.31*Math.cos((6+kind)*a-h*5)+.16*Math.sin((3+kind)*a+h*3);
    const r=radius*(.91+(.16+kind*.016)*lobe+.073*Math.cos(a-h*5));const x=xx+r*Math.cos(a),y=yy+r*.875*Math.sin(a);
    if(j)g.lineTo(x,y);else g.moveTo(x,y);
  }g.closePath();};
  crown();const light=g.createRadialGradient(xx-radius*.21,yy-radius*.35,radius*.09,xx,yy,radius*1.03);
  light.addColorStop(0,['#879757','#82945c','#7d9350'][kind]);light.addColorStop(.52,['#546e3b','#547442','#4b6539'][kind]);light.addColorStop(1,['#2e4128','#2b4128','#2a3b23'][kind]);g.fillStyle=light;g.fill();
  g.save();g.clip();for(let j=0;j<3;j++){const a=hash(x+j,y,seed^2241)*Math.PI*2,rr=radius*(.19+hash(y+j,x,seed^6661)*.28);g.beginPath();g.ellipse(xx+Math.cos(a)*radius*.48,yy+Math.sin(a)*radius*.45,rr,rr*.62,a,0,Math.PI*2);g.fillStyle=j%2?'#b1bb751d':'#192d2922';g.fill()}g.restore();
 }
 for(const v of (t.crofts?[]:t.settlements??[]))for(let i=0;i<4;i++){
   const x=v.x+(i%2)*10-6,y=v.y+Math.floor(i/2)*9-4;g.fillStyle='#423e3357';g.fillRect(x+1.5,y+2,7,4);g.fillStyle='#a59a72';g.fillRect(x,y,7,4);g.fillStyle=i%2?'#89674d':'#776a50';g.fillRect(x-.6,y-.6,8.2,2.2);
 }
 g.resetTransform();return canvas;
}

function microFeatures(g,state,{width,height,sample,riverX,box,ratio,seed,hasRiver}){
 const t=state.terrain,[ox,oy,bw,bh]=box,stride=1.3,strength=ease(2.5,6,ratio);
 if(!strength)return;
 const road=t.road??[];
 const nearRoad=(x,y)=>road.some((a,i)=>{const b=road[i+1];if(!b)return false;const dx=b.x-a.x,dy=b.y-a.y,u=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1));return (x-a.x-u*dx)**2+(y-a.y-u*dy)**2<16});
 const inCroft=(x,y)=>[...(t.crofts?.plots??[]),...(t.crofts?.homes??[])].some(p=>{const dx=x-p.x,dy=y-p.y;return Math.abs(dx*p.c+dy*p.s)<p.l/2+1&&Math.abs(-dx*p.s+dy*p.c)<p.w/2+1});
 for(let iy=Math.floor((oy-2)/stride);iy<Math.ceil((oy+bh+2)/stride);iy++)for(let ix=Math.floor((ox-2)/stride);ix<Math.ceil((ox+bw+2)/stride);ix++){
  const h=hash(ix,iy,seed^42875),x=(ix+hash(ix,iy,seed^34))*stride,y=(iy+hash(ix,iy,seed^827))*stride;
  if(x<0||y<0||x>width||y>height||h>.15+.45*noise(x/5,y/5,seed+99))continue;
  const q=sample(t,x,y);
  if(q.water||q.road||q.village||q.wood||q.marsh||q.house||(hasRiver&&Math.abs(x-riverX(t,y))<13)||nearRoad(x,y)||inCroft(x,y))continue;
  if(h<.037){
   g.fillStyle=`rgba(65,63,42,${.22*strength})`;g.beginPath();g.ellipse(x+.09,y+.08,.22,.13,.3,0,Math.PI*2);g.fill();
   g.fillStyle=`rgba(183,174,127,${.55*strength})`;g.beginPath();g.ellipse(x,y,.18,.12,.3,0,Math.PI*2);g.fill();
  }else{
   const a=hash(ix,iy,seed^35)*Math.PI*2;g.lineWidth=.10;g.lineCap='round';g.strokeStyle=`rgba(64,87,48,${.58*strength})`;g.beginPath();
   for(let j=-1;j<=1;j++){g.moveTo(x+j*.075,y);g.lineTo(x+j*.17+Math.cos(a)*.13,y-.32-Math.sin(a)*.11+Math.abs(j)*.07)}g.stroke();
   g.strokeStyle=`rgba(179,177,99,${.4*strength})`;g.beginPath();g.moveTo(x-.015,y-.04);g.lineTo(x+.04,y-.19);g.stroke();
  }
 }
}

let lastAtlas=null,lastAtlasSeed=null;
// Experimental material only: two coprime world periods, ~1.45 MiB.
function makeMicroAtlas(seed){
 if(lastAtlas&&lastAtlasSeed===seed)return lastAtlas;
 const mod=(x,m)=>((x%m)+m)%m;
 const tileNoise=(x,y,n,s)=>{const i=Math.floor(x),j=Math.floor(y),u=ease(0,1,x-i),v=ease(0,1,y-j),h=(a,b)=>hash(mod(a,n),mod(b,n),s);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v)};
 function layer(period,terms){const size=period*8,data=new Float32Array(size*size);for(let j=0;j<size;j++)for(let i=0;i<size;i++){let sum=0;for(const [cells,amp,s] of terms)sum+=(tileNoise(i/size*cells,j/size*cells,cells,seed+s)-.5)*amp;data[j*size+i]=sum}return {size,data}}
 const a=layer(61,[[28,13,54]]),b=layer(47,[[72,7,55],[204,3,56]]);
 const sample=(t,x,y)=>{const u=mod(x*8,t.size),v=mod(y*8,t.size),i=Math.floor(u),j=Math.floor(v),k=(i+1)%t.size,l=(j+1)%t.size;return lerp(lerp(t.data[j*t.size+i],t.data[j*t.size+k],u-i),lerp(t.data[l*t.size+i],t.data[l*t.size+k],u-i),v-j)};
 const out={sample:(x,y,d)=>{const m=ease(9,14,d);let land=0,water=0;if(m>0)land=sample(a,x,y)+sample(b,x,y);if(m<1)water=sample(a,x*2.75,y*.42)*.48+sample(b,x*1.3,y*.2)*.3;return lerp(water,land,m)},bytes:a.data.byteLength+b.data.byteLength};lastAtlasSeed=seed;lastAtlas=out;return out;
}
