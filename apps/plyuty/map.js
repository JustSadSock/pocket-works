import {route as road,fenceX,houses,river,trees,crossingZ} from './terrain.js'
import {engine,van,yards} from './layout.js'
import {extraWalls} from './architecture.js'
import {west,entrances,wicket} from './street.js'
import {clamp} from './physics.js'
export function chart(s,structures=[]){
 const {p}=s,x=clamp(p.x,-71,76),z=clamp(p.z,-62,49)
 const line=(a,w,c)=>'<polyline points="'+a.map(pt=>pt.join(',')).join(' ')+'" stroke-width="'+w+'" stroke="'+c+'" fill="none"/>'
 const label=(a,name,dx=5)=>'<g transform="translate('+a.x+','+a.z+')"><circle r="2.5" fill="#96351e"/><text y="1.5" x="'+dx+'" text-anchor="'+(dx<0?'end':'start')+'">'+name+'</text></g>'
 return '<svg id="chart" role="img" aria-label="План улицы с отметкой вашего положения" viewBox="'+(x-88)+' '+(z-97)+' 176 194" xmlns="http://www.w3.org/2000/svg">'+
 '<g opacity=".27" fill="#586249">'+trees.filter(([u,v])=>Math.abs(u-x)<92&&Math.abs(v-z)<100).map(([u,v,h])=>'<circle cx="'+u+'" cy="'+v+'" r="'+h*.34+'"/>').join('')+'</g>'+
 '<polygon points="'+river.join(' ')+'" fill="#86a7a7"/>'+houses.map(poly=>'<polygon points="'+poly.join(' ')+'" fill="#8c7d67" stroke="#534839" stroke-width=".4"/>').join('')+
 extraWalls.map(([x,z,w,d,yaw])=>'<rect x="'+(x-w*.5)+'" y="'+(z-d*.5)+'" width="'+w+'" height="'+d+'" transform="rotate('+(-yaw*57.296)+' '+x+' '+z+')" fill="#8c7d67" stroke="#534839" stroke-width=".4"/>').join('')+
 line(road,6.1,'#554632')+line(road,4.95,'#f5dfb7')+line(road.map(([,z])=>[fenceX(z),z]),.6,'#8e674f')+
 line(Array.from({length:90},(_,i)=>[west(i*3-135),i*3-135]),.55,'#735d47')+
 entrances.filter(a=>a[3]).map(([,a,b,d])=>line([[west(a),a],[west(a)-d,a],[west(b)-d,b],[west(b),b]],1,'#664529')).join('')+
 line([[75.4,crossingZ(75.4)],[112.7,crossingZ(112.7)]],2.2,'#554632')+
 structures.filter(b=>!b.broken).map(b=>'<rect x="'+(b.x-b.w/2)+'" y="'+(b.z-b.d/2)+'" width="'+b.w+'" height="'+Math.max(.64,b.d)+'" fill="#985520" transform="rotate('+(-b.yaw*57.296)+' '+b.x+' '+b.z+')"/>').join('')+
 line([[12,0],[6.6,0],[6.6,wicket],[1,wicket]],1.4,'#a34624')+
 '<g font-size="7" font-weight="bold" stroke-width="2" paint-order="stroke" stroke="#e1cfab" fill="#552f23">'+label({x:12,z:0},'ДОМ',12)+(s.walk?label({x:0,z:88},'ШТАКЕТНИК',-6)+label({x:4,z:-80},'СОСНА',-5):label(van,'ФУРГОН',-6)+label(engine,'РУПОР',-5))+
 Object.entries({mill:'МАСТЕРСКАЯ',well:'КОЛОДЕЦ',pine:'СОСНЫ',garden:'САД',shed:'САРАЙ'}).map(([key,t])=>{
  const y=yards[key],u=y.side>0?13:-15,v=y.z+(key==='garden'?6:0)
  const marked=p.keys.includes(key)
  return '<path d="M'+y.x+' '+y.z+'L'+u+' '+v+'" stroke="#705534" stroke-width=".75"/><text font-size="5.2" x="'+(u+2*y.side)+'" y="'+(v+1)+'" text-anchor="'+(y.side===1?'start':'end')+'" fill="'+(marked?'#155945':'#6f4a28')+'">'+t+(marked?' ✓':'')+'</text>'
 }).join('')+
 '<text transform="translate(-6,-8) rotate(-89)" font-size="5">вул. Малишка</text><text x="'+(x+68)+'" y="'+(z-84)+'">↑ С</text></g>'+
 '<g transform="translate('+p.x+','+p.z+') rotate('+(-p.yaw*180/Math.PI)+')"><path d="M0-8L4 4 0 2-4 4Z" fill="#194d64" stroke="#fff2da" stroke-width=".8"/></g></svg>'
}
