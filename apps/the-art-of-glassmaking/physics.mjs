// Independent sector-volume glass model, original implementation.
const E=(function engine(){
const N=36,A=24,TAU=Math.PI*2,D=TAU/A,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const radius=(r,j)=>Math.sqrt(r.i[j]**2+2*r.m[j]/(D*r.l));
const thickness=(r,j)=>radius(r,j)-r.i[j];
function gather(amount=1){const rings=Array.from({length:N},(_,k)=>{const u=k/(N-1),l=.048*Math.cbrt(amount),r=(.10+.48*Math.pow(Math.sin(Math.PI*u),.67))*Math.cbrt(amount);return {l,m:Array.from({length:A},()=>D*l*r*r/2),i:Array(A).fill(0),t:Array(A).fill(.94),c:Array(A).fill(0),rough:Array(A).fill(.22),sx:0,sy:0}});return {rings,angle:0,omega:0,tilt:0,pressure:0,stress:0,defect:0,mouth:false,anneal:0,finished:false,seconds:0,stem:0}}
function step(g,dt,opts={}){
if(g.finished)return;dt=clamp(dt,0,.05);const {tool="",pos=.5,force=.65,spin=.65,tilt=0,color=1,upgrade=0}=opts;
g.seconds+=dt;g.omega+=(spin*5-g.omega)*Math.min(1,dt*5);g.angle=(g.angle+g.omega*dt)%TAU;g.tilt+=(tilt-g.tilt)*Math.min(1,dt*3);
g.pressure+=((tool==="blow"?force:0)-g.pressure)*Math.min(1,dt*4);
const R=g.rings;let grad=0,thin=0;
for(let k=0;k<N;k++){
const r=R[k],u=k/(N-1),w=Math.exp(-0.5*((u-pos)/(.095+upgrade*.015))**2);
const old=r.t.slice(),oldI=r.i.slice();
const hot=avg(old),soft=clamp((hot-.28)/.62,0,1)**2.3;
let axial=0;
if(tool==="pull")axial=.65*w*force;
if(tool==="paddle")axial=.33*w*force;
axial+=.09*Math.sin(g.tilt)*Math.sin(Math.PI*u)*soft;
r.l=clamp(r.l*Math.exp(axial*soft*dt),.026,.13);
const drift=.13*soft*Math.sin(Math.PI*u)/(1+Math.abs(g.omega)*.4);
r.sx+=Math.cos(g.angle)*drift*dt;r.sy+=Math.sin(g.angle)*drift*dt;
const smooth=Math.min(.6,dt*soft*(.18+Math.abs(g.omega)*.35));
r.sx*=1-smooth;r.sy*=1-smooth;
if(tool==="bend")r.sy=clamp(r.sy+.55*w*soft*force*dt,-.45,.45);
if(tool==="marver"){r.sx*=1-dt*soft*2*w;r.sy*=1-dt*soft*2*w}
for(let j=0;j<A;j++){
const j0=(j+A-1)%A,j1=(j+1)%A,a=j*D+g.angle,contact=.12+.88*Math.max(0,Math.cos(a-Math.PI/2))**3,th=thickness(r,j);
const thermal=.8*(old[j0]+old[j1]-2*old[j])+.35*((R[Math.max(0,k-1)].t[j]+R[Math.min(N-1,k+1)].t[j])-2*old[j]);
let heat=-.036*(.4+1/(1+th*5))*old[j];
if(tool==="heat")heat+=.95*(.28+.72*w)*(1.06-old[j])*(1+upgrade*.22);
if(["marver","paddle","jacks","color"].includes(tool))heat-=.045*w*contact;
if(tool==="anneal")heat=-.085*(old[j]-.08);
r.t[j]=clamp(old[j]+dt*(heat+thermal),.05,1.05);
grad+=Math.abs(old[j]-old[j0])+Math.abs(old[j]-(R[Math.max(0,k-1)].t[j]));
let v=oldI[j],mob=clamp((old[j]-.27)/.66,0,1)**2.2;
if(g.pressure>.005&&!g.mouth){const spread=.14+.86*Math.sin(Math.PI*u)**.7;v+=dt*mob*g.pressure*spread*(.30+.18*v)/(1+th*.65)}
if(tool==="jacks"||tool==="marver"||tool==="paddle"){const strength=tool==="jacks"?.70:tool==="paddle"?.42:.25;v-=dt*mob*w*force*strength*contact*Math.max(.07,v)}
if(tool==="rim"&&g.mouth&&k<8)v+=dt*mob*force*.43*(1-k/8);
if(tool==="pull")v*=Math.exp(-.22*w*mob*force*dt);
v+=dt*mob*(oldI[j0]+oldI[j1]-2*oldI[j])*(.35+Math.abs(g.omega)*.13);
v+=dt*mob*.012*Math.cos(a)*Math.sin(Math.PI*u);
r.i[j]=clamp(v,0,1.65);
if(tool==="color"&&mob>.02)r.c[j]+=(color-r.c[j])*Math.min(1,dt*mob*w*contact*3);
if(tool==="marver")r.rough[j]*=1-dt*mob*w*contact*.75;
if(tool==="polish"&&hot<.24)r.rough[j]*=1-dt*w*.9;
if(thickness(r,j)<.017)thin+=1;
}
}
if(tool==="anneal"){g.anneal+=dt;g.stress=Math.max(0,g.stress-dt*.055)}else{g.stress=clamp(g.stress+grad/(N*A)*dt*.6,0,1)}
g.defect=clamp(g.defect+thin/(N*A)*dt*.20,0,1);
}
function open(g){if(g.mouth||g.finished||metrics(g).cavity<.06||metrics(g).heat<.35)return false;g.mouth=true;for(let k=0;k<4;k++)for(let j=0;j<A;j++)g.rings[k].i[j]=Math.max(.08,g.rings[4].i[j]*(.72+k*.06));return true}
function metrics(g){const r=g.rings,outer=r.flatMap(x=>x.i.map((_,j)=>radius(x,j))),th=r.flatMap(x=>x.i.map((_,j)=>thickness(x,j))),h=r.flatMap(x=>x.t),mass=r.reduce((s,x)=>s+x.m.reduce((a,b)=>a+b,0),0),cavity=r.reduce((s,x)=>s+x.i.reduce((a,b)=>a+b*b,0)*D*x.l/2,0);return {mass,cavity,length:r.reduce((s,x)=>s+x.l,0),diameter:2*Math.max(...outer),wall:avg(th),minWall:Math.min(...th),heat:avg(h),symmetry:clamp(1-avg(r.map(x=>{const a=x.i.map((_,j)=>radius(x,j));return (Math.max(...a)-Math.min(...a))+Math.hypot(x.sx,x.sy)}))*1.8,0,1),rough:avg(r.flatMap(x=>x.rough)),color:avg(r.flatMap(x=>x.c)),stress:g.stress,defect:g.defect,mouth:g.mouth,stem:g.stem}}
function score(g,o){const m=metrics(g),fit=(v,t,tol)=>clamp(1-Math.abs(v-t)/tol,0,1),profile=g.rings.map(r=>avg(r.i.map((_,j)=>radius(r,j)))),neck=avg(profile.slice(0,6)),body=Math.max(...profile),ratio=neck/body;const rows=[["Длина",fit(m.length,o.length,o.length*.72)],["Диаметр",fit(m.diameter,o.diameter,o.diameter*.85)],["Стенки",fit(m.wall,o.wall,o.wall*.95)],["Силуэт",fit(ratio,o.neck,.65)],["Полость",o.hollow?clamp(m.cavity/.20,0,1)*(m.mouth?1:.25):clamp(1-m.cavity/.65,0,1)],["Симметрия",m.symmetry],["Поверхность",1-m.rough],["Отжиг",clamp(1-m.stress-m.defect-Math.max(0,m.heat-.24)*2,0,1)],["Цвет",o.color===0?1-Math.min(1,m.color):clamp(1-Math.abs(m.color-o.color)/1.1,0,1)]];return {rows,quality:avg(rows.map(x=>x[1])),m}}
return {N,A,D,TAU,clamp,gather,step,open,metrics,score,radius,thickness}})();
export default E;
