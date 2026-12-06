/** The Ridge — authored dry battlefield, Decision #066. No runtime integration. */
export function theRidge(){
 const W=1200,H=900,cell=20,cols=W/cell+1,rows=H/cell+1;
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const smooth=(a,b,v)=>{const q=clamp((v-a)/(b-a));return q*q*(3-2*q)};
 const hill=(x,y,cx,cy,rx,ry,a,h)=>{const dx=x-cx,dy=y-cy,u=(dx*Math.cos(a)+dy*Math.sin(a))/rx,v=(-dx*Math.sin(a)+dy*Math.cos(a))/ry;return h*Math.exp(-u*u-v*v)};
 const distance=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],f=clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(1,dx*dx+dy*dy));return Math.hypot(x-a[0]-f*dx,y-a[1]-f*dy)};
 const signed=(x,y,p)=>{let inside=false,d=Infinity;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i];d=Math.min(d,distance(x,y,a,b));if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside?d:-d};
 // Dominant eastern ridge; gentler western bench; southern spur masks the back lane.
 const woods=[
 [[50,710],[170,665],[238,685],[290,735],[382,730],[410,800],[358,865],[160,900],[40,875]],
 [[430,710],[508,680],[592,696],[650,670],[731,706],[766,770],[718,855],[585,875],[490,830]],
 [[870,75],[956,38],[1060,65],[1120,140],[1080,221],[1000,240],[940,200],[886,185]],
 [[180,55],[290,25],[390,68],[436,135],[384,205],[285,187],[210,220],[140,153]],
 [[1000,650],[1085,612],[1180,658],[1200,820],[1118,862],[1030,820],[978,745]]
 ];
 // An open, worn approach rises towards the saddle south of the crest.
 const stations=[[0,448],[140,442],[270,454],[405,448],[520,461],[630,470],[710,478],[810,492],[925,475],[1060,456],[1200,460]];
 const road=[];for(let i=1;i<stations.length;i++){let a=stations[i-1],b=stations[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6);for(let j=0;j<n;j++)road.push({x:a[0]+(b[0]-a[0])*j/n,y:a[1]+(b[1]-a[1])*j/n})}road.push({x:1200,y:460});
 const t={lab:true,geography:'the-ridge-v1',kind:'the-ridge',cell,cols,rows,hasRiver:false,rain:0,hills:[],woods:[],fields:[],road,settlements:[],stakes:[]};
 for(const k of ['height','moisture','canopy','roadMask','waterMask','crossingMask','villageMask','obstacleMask'])t[k]=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=i*cell,y=j*cell;
  const crown=hill(x,y,785,370,156,252,-.19,67);
  const west=hill(x,y,322,325,171,112,.15,21);
  const spur=hill(x,y,556,596,220,92,.12,34);
  const north=hill(x,y,645,110,215,100,-.2,19);
  const east=hill(x,y,994,520,210,143,.1,13);
  const height=12+.004*x+.003*y+crown+west+spur+north+east;
  const rd=Math.min(...stations.slice(1).map((b,i)=>distance(x,y,stations[i],b)));
  const roadMask=1-smooth(9,22,rd);
  const wd=Math.max(...woods.map(p=>signed(x,y,p)));
  const canopy=smooth(-18,23,wd)*smooth(19,32,rd);
  const moisture=clamp(.17+.13*canopy+.04*Math.exp(-(((y-795)/100)**2))-.0007*(height-12),.08,.46);
  for(const [k,v] of Object.entries({height,moisture,canopy,roadMask,waterMask:0,crossingMask:0,villageMask:0,obstacleMask:0}))t[k].push(Math.round(v*1000)/1000);
 }
 return t;
}
