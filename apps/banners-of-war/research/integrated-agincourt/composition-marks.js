import {E} from '../../engine.js';
// Existing authoritative formation outlines and legible role pennants.
// No hidden information, new unit geometry, fake soldiers or tactical rules.
export function commandMarks({ctx:g,s,visible,projected:P,selected,k,dpr,colors}){
 const F=E.forState(s),used=[],w=g.canvas.width/dpr,h=g.canvas.height/dpr;
 const box=(u,b=F.dims(u))=>{const c=Math.cos(u.a),d=Math.sin(u.a);return [[-b.d/2,-b.w/2],[b.d/2,-b.w/2],[b.d/2,b.w/2],[-b.d/2,b.w/2]].map(([x,y])=>P({x:u.x+x*c-y*d,y:u.y+x*d+y*c}))};
 const path=points=>{g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y))};
 g.save();g.setTransform(dpr,0,0,dpr,0,0);g.lineJoin='round';
 for(const u of visible){const p=P(u),points=box(u),col=colors[u.side],chosen=selected.has(u.id);if(p.x<-60||p.x>w+60||p.y<-60||p.y>h+60)continue;
  if(k<1.5||chosen){
   path(points);g.closePath();g.fillStyle=col+(chosen?'28':'12');g.fill();g.strokeStyle=chosen?'#f7e7a5':col;g.lineWidth=chosen?2:1;g.stroke();
   // Leading edge is based on the actual orientation, not screen north.
   path([points[1],points[2]]);g.strokeStyle='#242d29';g.lineWidth=chosen?4:2.5;g.stroke();g.strokeStyle=chosen?'#fff0b7':col;g.lineWidth=chosen?2:1.4;g.stroke();
  }
 }
 for(const u of [...visible].sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id))||a.id-b.id)){
  const p=P(u),chosen=selected.has(u.id),spec=F.spec(u),col=colors[u.side];if(p.x<8||p.x>w-8||p.y<8||p.y>h-8)continue;
  const role=u.type==='guard'?'Ш':spec.horse?'К':spec.range?'С':'П',id=String(u.id%100+1);
  const label=role+' '+id+(chosen?' · '+Math.round(u.n):''),width=chosen?Math.max(56,15+label.length*7):32,height=chosen?20:16;
  const offset=Math.max(12,Math.min(32,F.dims(u).w*k*.30+8));let x=p.x-width/2,y=p.y-offset-height;
  for(let i=0;i<4&&used.some(b=>x<b.x+b.w+2&&x+width+2>b.x&&y<b.y+b.h+2&&y+height+2>b.y);i++)y-=height+3;
  if(y<4)y=p.y+offset;if(!chosen&&used.some(b=>x<b.x+b.w+2&&x+width+2>b.x&&y<b.y+b.h+2&&y+height+2>b.y))continue;
  used.push({x,y,w:width,h:height});
  g.strokeStyle='#30352e';g.lineWidth=1;path([p,{x:x+width/2,y:y+height}]);g.stroke();
  g.fillStyle=chosen?'#fff0be':'#242f2b';g.fillRect(x,y,width,height);g.fillStyle=col;g.fillRect(x,y,4,height);
  g.strokeStyle=chosen?'#765d2d':'#d7cfaa';g.strokeRect(x+.5,y+.5,width-1,height-1);
  g.fillStyle=chosen?'#26332b':'#f7edce';g.font=(chosen?'700 12':'600 10')+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(label,x+width/2+2,y+height/2+.5);
 }
 g.restore();
}
