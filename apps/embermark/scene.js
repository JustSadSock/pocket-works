// The same bench turns a quarter turn when the phone is upright.
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d');
const plate=document.createElement('canvas');
let scale,vertical,W,H,dpr;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const gradient=(ctx,x,y,u,v,...colors)=>{
 const g=ctx.createLinearGradient(x,y,u,v);
 colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
};
function poly(b,points,fill,edge){
 b.beginPath();points.forEach(([x,y])=>b.lineTo(x,y));b.closePath();
 if(fill){b.fillStyle=fill;b.fill()}
 if(edge){b.strokeStyle=edge;b.stroke()}
}
function bench(){
 W=canvas.clientWidth;H=canvas.clientHeight;vertical=innerWidth<innerHeight;
 scale=Math.min((vertical?H:W)/960,(vertical?W:H)/462);
 dpr=Math.min(2,devicePixelRatio);
 plate.width=canvas.width=W*dpr;plate.height=canvas.height=H*dpr;
 const b=plate.getContext('2d');b.scale(dpr,dpr);b.translate(W/2,H/2);
 if(vertical)b.rotate(-Math.PI/2);
 b.scale(scale,scale);
 let seed=774;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const metal=(y,h,...colors)=>gradient(b,0,y,0,y+h,...colors);
 b.fillStyle='#181012';b.fillRect(-1600,-1600,3200,3200);
 for(let i=-10;i<11;i++){
 b.save();b.translate(i*132,0);
 b.fillStyle=gradient(b,0,0,130,0,'#623b29','#331f1b','#412923','#251717');b.fillRect(0,-900,127,1800);
 for(let k=0;k<170;k++){b.fillStyle=rand()<.5?'#160c0840':'#edaa6712';b.fillRect(127*rand(),1800*rand()-900,rand()*4,rand()*270)}
 b.restore()
 }
 // A recessed coal trough, its lip and cast light.
 b.fillStyle='#120e10';b.fillRect(-850,-800,1700,550);
 for(let i=0;i<1450;i++){
 const x=rand()*1500-750,y=-275-rand()*300,r=rand()*20+6;
 const lit=rand()<.19;
 b.fillStyle=lit?(rand()<.5?'#ff541c':'#ffb02c'):'#261b1b';
 b.shadowBlur=lit?16:0;b.shadowColor='#ff3900';
 b.beginPath();b.arc(x,y,r,0,7);b.fill()
 }
 b.shadowBlur=0;b.fillStyle=metal(-262,49,'#f99656','#724131','#21191c','#100d10');b.fillRect(-900,-262,1800,49);
 for(const x of [-340,340]){
 b.fillStyle=gradient(b,x-54,0,x+54,0,'#100f12','#473534','#21191a','#100d11');b.fillRect(x-54,-210,108,1060);
 for(let y=225;y<800;y+=160)poly(b,Array.from({length:6},(_,i)=>[x+18*Math.cos(i*1.047),y+18*Math.sin(i*1.047)]),metal(y-18,36,'#bc9672','#483e3b','#221d20'),'#100e10')
 }
 const outline=[[-450,-129],[-413,-166],[350,-166],[432,-108],[496,0],[432,108],[350,166],[-413,166],[-450,129]];
 b.shadowBlur=30;b.shadowColor='#000';b.shadowOffsetY=21;
 poly(b,outline.map(([x,y])=>[x-12,y+33]),metal(125,85,'#111116','#504340','#151519'));
 b.shadowBlur=b.shadowOffsetY=0;
 poly(b,outline,metal(-166,332,'#ffbc7c','#665852','#424044','#252730','#414147','#928980'),'#151315');
 b.save();b.scale(.987,.958);
 poly(b,outline,gradient(b,-250,-190,80,230,'#594039','#897468','#47454a','#626169','#34353c'),'#ffdcaa88');b.clip();
 for(let i=0;i<15000;i++){
 const x=rand()*940-450,y=rand()*340-170;
 b.fillStyle=rand()<.5?'#fff4de14':'#14111727';
 b.fillRect(x,y,rand()**7*24+1,rand()*3)
 }
 b.restore();
 for(const x of [-410,405])for(const y of [-79,79]){
 b.beginPath();b.arc(x,y,11,0,7);b.fillStyle=metal(y-11,22,'#1c191b','#342d2d','#bda696');b.fill()
 }
 const shade=b.createRadialGradient(0,0,180,0,0,Math.max(W,H)/scale*.66);
 shade.addColorStop(0,'#110d0e00');shade.addColorStop(1,'#0c0a0bd9');b.fillStyle=shade;b.fillRect(-1500,-1500,3000,3000)
}
new ResizeObserver(bench).observe(canvas);bench();
export function indexAt(e){
 const box=canvas.getBoundingClientRect();
 const x=(vertical?H/2-e.clientY+box.top:e.clientX-box.left-W/2)/scale;
 return Math.max(0,Math.min(8,Math.round((x+320)/74)))
}
const row=w=>[[-354,w[0]],...w.map((v,i)=>[i*74-320,v]),[367,0]];
const shape=w=>[...row(w),...row(w).reverse().map(([x,y])=>[x,-y])];
let impact=-2000,contact=0,power=0,flash=-2000;
export function strike(t,i,p){impact=t;contact=i*74-320;power=p}
export function ignite(t){flash=t}
function hammer(x,y,tilt){
 c.save();c.translate(x,y);c.rotate(tilt);
 c.shadowColor='#140907aa';c.shadowBlur=9;c.shadowOffsetY=8;
 c.fillStyle=gradient(c,0,-12,0,14,'#341e18','#ba7242','#63321f','#281715');c.fillRect(0,-12,255,26);
 const head=[[-40,40],[-40,16],[-31,9],[-31,-50],[-22,-68],[24,-68],[34,-50],[34,9],[43,16],[43,40]];
 poly(c,head,gradient(c,-40,0,43,0,'#29272a','#90887d','#504949','#25252b','#9d9487'),'#181419');
 c.shadowBlur=c.shadowOffsetY=0;
 c.fillStyle='#e7b772';c.fillRect(-31,-26,65,6);c.fillRect(-40,32,83,5);
 poly(c,[[0,-13],[12,0],[0,13],[-12,0]],'#332626','#faca86');c.restore()
}
export function paint(t,s,goal,hold,force,focus){
 if(!scale)return;
 const dt=Math.max(0,t-impact),calm=reduced.matches;
 const bounce=calm?0:Math.exp(-dt/72)*Math.cos(dt*.09)*power;
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
 c.drawImage(plate,0,Math.round(4*bounce));
 c.scale(dpr,dpr);c.translate(W/2,H/2);if(vertical)c.rotate(-Math.PI/2);c.scale(scale,scale);c.translate(0,7*bounce);
 if(!calm)for(let i=0;i<34;i++){
 const f=(t/2500+i*.317)%1;
 c.fillStyle='rgba(255,166,72,'+(1-f)+')';c.fillRect(i*29-480+Math.sin(f*7+i)*16,-257-f*130,3,6)
 }
 // Clamp jaws, extruded blank and faceted surfaces.
 for(const sign of [-1,1]){
 c.save();c.scale(1,sign);
 poly(c,[[-610,85],[-418,5],[-366,14],[-328,12],[-328,33],[-410,32],[-610,111]],'#272428','#bd9370');c.restore()
 }
 const heat=s.done?0:s.heat/100;
 const widths=s.w.map((v,i)=>v-(s.done?0:8*bounce*Math.exp(-Math.abs(i*74-320-contact)/50)));
 const hue=(cold,hot)=>cold.map((v,i)=>Math.round(v+(hot[i]-v)*heat)).join(',');
 const shade='rgb('+hue([58,70,86],[206,42,6])+')',light='rgb('+hue([206,227,231],[255,247,161])+')',mid='rgb('+hue([125,149,171],[255,128,19])+')';
 c.save();c.translate(0,10);c.shadowBlur=20;c.shadowColor='#000';poly(c,shape(widths),'#23191b');c.restore();
 c.shadowBlur=heat*35;c.shadowColor='#ff5300';poly(c,shape(widths),shade);c.shadowBlur=0;
 for(const sign of [-1,1]){
 c.save();c.scale(1,sign);
 const side=row(widths);
 for(let i=1;i<side.length;i++){
 const [x,a]=side[i-1],[u,b]=side[i];
 for(const f of [1,.83,.73,.42]){
 const colors=sign===1?[light,shade,shade,mid]:[light,shade,mid,light];
 const k=[1,.83,.73,.42].indexOf(f);
 poly(c,[[x-.2,0],[x-.2,a*f],[u+.2,b*f],[u+.2,0]],gradient(c,0,0,0,Math.max(1,(a+b)*.5*f),sign===1?mid:light,colors[k]));
 }
 poly(c,[[x,0],[x,a*.72],[u,0]],sign===1?'#31102018':'#fff7cc22');
 }
 c.restore()
 }
 poly(c,[[-352,-2],[287,0],[-352,3]],light);
 if(!s.done){
 c.lineWidth=3;c.setLineDash([11,7]);c.shadowBlur=4;c.shadowColor='#000';poly(c,shape(goal),null,'#ffffed');c.shadowBlur=0;c.setLineDash([]);
 for(let i=0;i<9;i++){
 const x=i*74-320,ok=Math.abs(s.w[i]-goal[i])<=5;
 const y=124;
 poly(c,[[x-7,y],[x,y-7],[x+7,y],[x,y+7]],ok?'#abffe4':'#2b2528',ok?'#21493c':'#dfc9ae');
 if(!ok){c.fillStyle='#fff2d6';c.font='bold 23px sans-serif';c.textAlign='center';c.fillText(s.w[i]>goal[i]?'−':'+',x,100)}
 }
 if(hold||focus>=0){
 const x=(hold?.i??focus)*74-320;
 c.lineWidth=3;c.strokeStyle='#fff3c1';c.beginPath();c.arc(x,0,27,0,7);c.stroke()
 }
 }else{
 poly(c,[[-320,0],[-302,-18],[-284,0],[-302,18]],'#5e4935','#fff6ba');poly(c,[[-310,0],[-302,-11],[-295,0],[-302,11]],'#ffd377')
 }
 if(hold){
 const x=hold.i*74-320;
 hammer(x,-76-force*85,-.15-force*.35);
 const left=x-80;
 c.fillStyle='#1d1617';c.fillRect(left-4,-219,168,21);
 c.fillStyle='#f1aa53';c.fillRect(left,-215,160*force,13);
 c.fillStyle='#9bfad7';c.fillRect(left+88,-215,40,13);
 c.fillStyle='#fff';c.fillRect(left+force*160-3,-221,6,25)
 }else if(dt<245&&!calm){
 c.globalAlpha=Math.min(1,(245-dt)/115);hammer(contact,-40-Math.pow(dt/245,1.7)*142,-dt*.001);c.globalAlpha=1
 }
 if(dt<560){
 const f=dt/560;
 c.globalAlpha=(1-f)**2;
 for(let i=0;i<(calm?4:43);i++){
 const a=i*2.413,r=(calm?35:Math.sqrt(f)*(80+i*5)*(.45+power));
 c.fillStyle=i%3?'#ffb33d':'#fff9c8';c.save();c.translate(contact+Math.cos(a)*r,Math.sin(a)*r+70*f*f);c.rotate(a);c.fillRect(0,0,14,3);c.restore()
 }
 c.globalAlpha=1
 }
 if(t-flash<550){c.globalAlpha=.46*(1-(t-flash)/550);poly(c,shape(widths),'#fffac9');c.globalAlpha=1}
}
