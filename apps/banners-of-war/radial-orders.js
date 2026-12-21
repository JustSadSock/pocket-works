// Approved 3A3 presentation only. No battle state or simulation in this module.
// Source SHA-256: 092adb3ca34bdb1a96ca221b718a05cc50a6d597e067391313259a70aca3a286
const sectorCount=3,finishStyle='rim';
const ns='http://www.w3.org/2000/svg';
const clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
const DEFS=`<linearGradient id="warIron" x2=".30" y2="1"><stop stop-color="#565550"/><stop offset=".26" stop-color="#45443f"/><stop offset=".76" stop-color="#30312e"/><stop offset="1" stop-color="#262724"/></linearGradient>
<linearGradient id="draftBrass" x2=".22" y2="1"><stop stop-color="#aba394"/><stop offset=".32" stop-color="#848075"/><stop offset=".67" stop-color="#514f48"/><stop offset="1" stop-color="#6b665b"/></linearGradient>
<pattern id="hammerMarks" width="87" height="73" patternUnits="userSpaceOnUse">
 <path d="M12 14q6-3 12-1m11 22q4 1 9-1m14-18q5-2 11 0m4 32q4 1 9-1m-58 9q7-2 13-.4m26 10 5-1" fill="none" stroke="#e0d7c7" stroke-width=".6" opacity=".15"/>
 <path d="M7 36q7-3 14-.8m9-24q4-1 8 .4m15 24q4-2 7-1m10 14q7-1 12 1m-65 11 5 1m28 9 8-1" fill="none" stroke="#100e0c" stroke-width=".9" opacity=".28"/>
</pattern>
<linearGradient id="atlas-pressed" x2="0" y2="1"><stop stop-color="#5f492d"/><stop offset="1" stop-color="#3d3728"/></linearGradient>
<linearGradient id="atlas-brass" x2=".12" y2="1"><stop stop-color="#dfba77"/><stop offset=".55" stop-color="#82613c"/><stop offset="1" stop-color="#b99660"/></linearGradient>
<filter id="ochreCut" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
 <feFlood flood-color="#92704b"/><feComposite in2="SourceAlpha" operator="in" result="cutFloor"/>
 <feTurbulence type="fractalNoise" baseFrequency=".78 .21" numOctaves="2" seed="271" result="grain"/>
 <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0.73 0 0 0 0 0.66 0 0 0 0 0.53 .18 0 0 0 0"/>
 <feComposite in2="SourceAlpha" operator="in" result="floorGrain"/>
 <feOffset in="SourceAlpha" dx="0.288" dy="0.72" result="deeper"/>
 <feComposite in="SourceAlpha" in2="deeper" operator="out" result="shadowMask"/>
 <feFlood flood-color="#161711"/><feComposite in2="shadowMask" operator="in" result="cutShadow"/>
 <feOffset in="SourceAlpha" dx="-0.43600000000000005" dy="-1.09" result="inner"/>
 <feComposite in="SourceAlpha" in2="inner" operator="out" result="facetMask"/>
 <feFlood flood-color="#bb9562"/><feComposite in2="facetMask" operator="in" result="cutFacet"/>
 <feOffset in="SourceAlpha" dx="-0.22799999999999998" dy="-0.57" result="outer"/>
 <feComposite in="SourceAlpha" in2="outer" operator="out" result="shineMask"/>
 <feFlood flood-color="#e2c394"/><feComposite in2="shineMask" operator="in" result="cutLip"/>
 <feMerge><feMergeNode in="cutFloor"/><feMergeNode in="floorGrain"/><feMergeNode in="cutShadow"/><feMergeNode in="cutFacet"/><feMergeNode in="cutLip"/></feMerge>
 </filter>
<symbol id="attack-blade" viewBox="0 0 24 24"><path d="M18 3l4-1-1 4L11 16l3 2.5-2.1 2-3-2.7L5 22l-2.7-2.7 4.1-4-2.8-2.9 2-2 3 2.9z" fill="currentColor" fill-rule="evenodd"/></symbol>
<symbol id="review-move-banner" viewBox="0 0 24 24"><path d="M14.8 3h1.9v1.1c1.7.4 3.4-.7 5.3.1l-1.2 3 1.2 2.1c-1.8-.7-3.5.4-5.3 0v5.3h-1.9zM10 14.7l2.8-1.8 1 1.7-2.8 1.8zM5.7 17.9l2.8-2 1.1 1.6-2.8 2zM2.4 20.4l1.8-1.4 1.2 1.5-1.8 1.4z" fill="currentColor" fill-rule="evenodd"/></symbol>
<symbol id="review-shoot-recurve" viewBox="0 0 24 24"><path d="M12.8 2.7c-1.15 1.4.9 3.3 2.3 4.5 1.3 1.2 2.1 2.5 2.1 4.8s-.8 3.6-2.1 4.8c-1.4 1.2-3.45 3.1-2.3 4.5" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round"/>
 <path d="M12.8 2.7 6.2 12l6.6 9.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
 <path d="M23.3 12l-4.35 3v-2.2H6l-2.7 2.25V13H1.6v-2h1.7V8.95L6 11.2h12.95V9z" fill="currentColor"/></symbol>
<symbol id="ochre-form" viewBox="0 0 24 24"><path d="M4 7h3v10H4zm6.5-2h3v14h-3zM17 7h3v10h-3z" fill="currentColor" fill-rule="evenodd"/></symbol>
<symbol id="ochre-run" viewBox="0 0 24 24"><path d="M3 7l7 5-7 5v-4l2-1-2-1zm8-2 10 7-10 7v-4l4-3-4-3z" fill="currentColor" fill-rule="evenodd"/></symbol>
<symbol id="ochre-advance" viewBox="0 0 24 24"><path d="M12 3 20 7v7l-8 7-8-7V7zm-4 7v3l4 4 4-4v-3l-4 2z" fill="currentColor" fill-rule="evenodd"/></symbol>
<symbol id="ochre-charge" viewBox="0 0 24 24"><path d="M4 20v-9l5-3V4l6 3 3-1 4 7-3 4-4-2-3 2v3zm11-11h2v2h-2z" fill="currentColor" fill-rule="evenodd"/></symbol>
<symbol id="ochre-aim" viewBox="0 0 24 24"><path d="M12 3 21 12 12 21 3 12zm0 4-5 5 5 5 5-5zm-1 4h2v2h-2z" fill="currentColor" fill-rule="evenodd"/></symbol>
<symbol id="ochre-volley" viewBox="0 0 24 24"><path d="M4 6h12V4l5 4-5 4v-2H4zm0 8h12v-2l5 4-5 4v-2H4z" fill="currentColor" fill-rule="evenodd"/></symbol>`;
const CSS=`#bow-radial{position:fixed;inset:0;z-index:1000;pointer-events:none;touch-action:none;user-select:none}
#bow-radial[hidden]{display:none!important}
#bow-radial svg.bow-wheel{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
#bow-radial .form-body{fill:url(#warIron);stroke:#242119;stroke-width:1.6;filter:drop-shadow(0 2px 2px #11130dd0)}
#bow-radial .form-rim{fill:none;stroke:url(#draftBrass);stroke-width:1.15}
#bow-radial .rim-under{fill:none;stroke:#161811;stroke-width:2.5}
#bow-radial .rim-fine{fill:none;stroke:#bc945c;stroke-width:1.15;opacity:.88}
#bow-radial .form-rivet{fill:#b18d53;stroke:#281f13;stroke-width:.65}
#bow-radial .form-cross{fill:none;stroke:#e1ceaa;stroke-width:1.3;filter:drop-shadow(0 1px 1px #15171088)}
#bow-radial .craft-grain{fill:url(#hammerMarks);opacity:.35}
#bow-radial .inner-shadow,#bow-radial .inner-catch{fill:none;stroke-linejoin:round}
#bow-radial .inner-shadow{stroke:#141611;stroke-width:3.2;opacity:.48;transform:translateY(-.85px)}
#bow-radial .inner-catch{stroke:#d1b27c;stroke-width:1.25;opacity:.36;transform:translateY(1px)}
#bow-radial .form-touch,#bow-radial .qualification-hit{fill:transparent;stroke:none}
#bow-radial .form-face{fill:transparent;stroke:none}
#bow-radial .orbit-node.sel .form-face{fill:url(#atlas-pressed);stroke:#dfbc82;stroke-width:1}
#bow-radial .atelier-brass{fill:url(#atlas-brass);stroke:#21190f;stroke-width:.7}
#bow-radial .atelier-rabbet{fill:none;stroke:#11120e;stroke-width:2.25;stroke-linejoin:round}
#bow-radial .forged-sign{color:#dec396!important;opacity:1;filter:none;pointer-events:none}
#bow-radial .orbit-node.sel .forged-sign{filter:brightness(1.13)}
#bow-radial .orbit-node.unavailable .form-face{fill:#171812ad;stroke:#887f6c;stroke-dasharray:2 2;stroke-width:1}
#bow-radial .orbit-node.unavailable .forged-sign{filter:grayscale(1) brightness(.76)!important;opacity:.76!important}
#bow-radial .bow-caption{position:absolute;max-width:240px;transform:translateX(-50%);padding:4px 8px;border:1px solid #9e7c49;background:#28281f;color:#edcf97;font:11px system-ui;text-align:center;white-space:normal;box-shadow:0 2px 5px #12161070;pointer-events:none}
#bow-radial .bow-caption[hidden]{display:none!important}`;
function path(x,y,r,a){const t=a*Math.PI/180;return [x+r*Math.cos(t), y+r*Math.sin(t)]}
function dseg(x,y,ri,ro,a,b){const arr=[path(x,y,ro,a),path(x,y,ro,b),path(x,y,ri,b),path(x,y,ri,a)];return `M${arr[0]} A${ro} ${ro} 0 ${b-a>180?1:0} 1 ${arr[1]} L${arr[2]} A${ri} ${ri} 0 ${b-a>180?1:0} 0 ${arr[3]} Z`}
function dial(state){
 const {x,y}=state.at,w=innerWidth,h=innerHeight, compact=!((x>=91&&x<=w-91)&&(y>=91&&y<=h-91));
 const margins=[x,w-x,y,h-y];
 const near=margins.map(d=>d<94);
 let heading = near[0] ? (near[2]?45:near[3]?-45:0) : near[1] ? (near[2]?135:near[3]?225:180) : near[2] ? 90 : near[3] ? -90 : 90;
 const corner=compact&&(near[0]||near[1])&&(near[2]||near[3]);
 const style=finishStyle;
 const split=['shields','crests','leaves','rim'].includes(style);
 const [ri,ro]=compact?(corner?(sectorCount===4?[100,154]:[64,112]):(sectorCount===4?[64,112]:[48,98])):style==='crown'?[46,91]:style==='facets'?[35,91]:style==='shields'?[39,92]:style==='forge'?[44,91]:[41,92];
 let sectors=[];
 if(!compact){
   const positions={2:[-90,90],3:[-90,30,150],4:[-90,0,90,180]}[sectorCount];
   const half=sectorCount===4?27:32;
   sectors=positions.map(a=>[a-half,a+half]);
 }else{
   const width=corner?(sectorCount===4?20:29):(sectorCount===4?37:51);
   const gap=corner?(sectorCount===4?2.5:2):(sectorCount===4?5:7);
   sectors=Array.from({length:sectorCount},(_,i)=>{
     const a=heading+(i-(sectorCount-1)/2)*(width+gap);
     return [a-width/2,a+width/2];
   });
 }
 const r=(ri+ro)/2;
 return {x,y,r,ri,ro,style,compact,sectors,at:sectors.map(([a,b])=>path(x,y,r,(a+b)/2))};
}
function ann(x,y,ri,ro,a,b){
 if(b-a>=359.9)return [dseg(x,y,ri,ro,a,a+180),dseg(x,y,ri,ro,a+180,a+360)].join(' ');
 return dseg(x,y,ri,ro,a,b);
}

// Reuse the accepted 44 CSS-pixel square search; failure cancels, never commits.
function hitboxes(v){
 const squares=[],w=innerWidth,h=innerHeight;
 const cand=v.at.map(([x,y])=>{let a=[];for(let dy=-12;dy<=12;dy+=2)for(let dx=-12;dx<=12;dx+=2){
  let cx=clamp(x+dx,22,w-22),cy=clamp(y+dy,22,h-22);
  if(Math.hypot(cx-v.x,cy-v.y)<35)continue;
  a.push({x:cx-22,y:cy-22,score:(cx-x)**2+(cy-y)**2});
 }return a.sort((a,b)=>a.score-b.score)});
 const clash=(a,b)=>Math.abs(a.x-b.x)<44&&Math.abs(a.y-b.y)<44;
 function search(i){if(i===v.at.length)return true;for(const c of cand[i]){if(squares.some(q=>clash(c,q)))continue;squares.push(c);if(search(i+1))return true;squares.pop()}return false}
 return search(0)?squares:null;
}
export function createRadialOrders(){
 const box=document.createElement('div');box.id='bow-radial';box.hidden=true;box.setAttribute('aria-hidden','true');
 const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
 const svg=document.createElementNS(ns,'svg');svg.classList.add('bow-wheel');svg.innerHTML='<defs>'+DEFS+'</defs><g class="radial-shields"/>';
 const ring=svg.lastElementChild,caption=document.createElement('div');caption.className='bow-caption';caption.hidden=true;box.append(svg,caption);document.body.append(box);
 let active=null;
 function elem(k,attrs={},parent=ring){const n=document.createElementNS(ns,k);for(const [a,v] of Object.entries(attrs))n.setAttribute(a,v);parent.append(n);return n}
 const hide=()=>{active=null;box.hidden=true;caption.hidden=true;ring.replaceChildren()};
 function show(at,choices){
  hide();if(choices.length!==3||innerWidth<240||innerHeight<240)return false;
  const v=dial({at}),squares=hitboxes(v);if(!squares)return false;
  const {x,y,ri,ro,sectors,compact}=v;svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);box.hidden=false;
  const P=(R,a)=>path(x,y,R,a).map(x=>+x.toFixed(2)).join(' ');
  const fig=(d,k,node=ring)=>elem('path',{d,class:k},node);
  function frame(a,b){const mid=(a+b)/2,ang=(b-a)*.5;if(compact)return ann(x,y,ri,ro,a,b);
   return `M${P(ro-7,a+2)}Q${P(ro-1,mid)} ${P(ro-7,b-2)}L${P(ri+13,b-4)}Q${P(ri+6,mid+ang*.41)} ${P(ri-3,mid)}Q${P(ri+6,mid-ang*.41)} ${P(ri+13,a+4)}Z`;
  }
  if(!compact){elem('circle',{cx:x,cy:y,r:ro+2,class:'rim-under'});elem('circle',{cx:x,cy:y,r:ro+2,class:'rim-fine'});
   for(const [a,b] of sectors){const mid=(a+b)/2;for(const off of [-15,15]){fig(`M${P(ro+2,mid+off)}L${P(ro-5,mid+off)}`,'form-rim');const [cx,cy]=path(x,y,ro+2,mid+off);elem('circle',{cx,cy,r:1.45,class:'form-rivet'})}}}
  for(const [a,b] of sectors){const d=frame(a,b);fig(d,'form-body');fig(d,'form-rim')}
  elem('circle',{cx:x,cy:y,r:7,class:'form-cross','data-center':'true'});
  const groups=[];
  for(let i=0;i<3;i++){
   const [a,b]=sectors[i],[px,py]=v.at[i],choice=choices[i];const group=elem('g',{class:'orbit-node'+(choice.enabled?'':' unavailable'),'data-choice':i,'data-command':choice.kind||'','aria-disabled':String(!choice.enabled),'aria-label':choice.label});groups.push(group);
   const d=frame(a,b),mid=(a+b)/2,clip=elem('clipPath',{id:'bow-3a3-plate-'+i},group);elem('path',{d},clip);
   const surface=elem('g',{'clip-path':`url(#bow-3a3-plate-${i})`,class:'surface'},group);fig(d,'craft-grain',surface);fig(d,'inner-shadow',surface);fig(d,'inner-catch',surface);
   const shape=fig(d,'form-touch',group);fig(d,'form-face',group);
   const seam=elem('g',{'clip-path':`url(#bow-3a3-plate-${i})`,class:'atelier-seam'},group);
   if(!compact){const sw=(b-a)*.5,rh=ro-14;for(const side of [-1,1]){const A=mid+side*Math.min(sw*.61,22),B=A+side*4;fig(`M${P(rh-3,A)}L${P(rh+3,A)}L${P(rh+3,B)}L${P(rh-3,B)}Z`,'atelier-brass',seam);fig(`M${P(rh-4,A-side*.9)}L${P(rh+4,A-side*.9)}`,'atelier-rabbet',seam)}}
   const glyph=elem('svg',{width:20,height:20,class:'disc-icon stamped-symbol forged-sign',viewBox:'0 0 24 24','aria-hidden':'true'},group);
   elem('use',{href:'#'+choice.sign,filter:'url(#ochreCut)'},glyph);
   const fits=(l,t,w,h)=>{for(let yi=0;yi<=6;yi++)for(let xi=0;xi<=10;xi++){const point=svg.createSVGPoint();point.x=l+w*xi/10;point.y=t+h*yi/6;if(!shape.isPointInFill(point))return false}return true};
   const offsets=Array.from({length:17},(_,k)=>k===0?0:k%2?(k+1):-k);let slot=null;
   search:for(const q of [25,23,21,19,17,15])for(const dy of offsets)for(const dx of offsets){const X=px+dx,Y=py-q/2+dy;if(fits(X-q/2-3,Y-3,q+6,q+6)){slot={X,Y,q};break search}}
   if(!slot){hide();return false}glyph.setAttribute('x',slot.X-slot.q/2);glyph.setAttribute('y',slot.Y);glyph.setAttribute('width',slot.q);glyph.setAttribute('height',slot.q);
   elem('title',{},group).textContent=choice.label;const q=squares[i];elem('rect',{x:q.x,y:q.y,width:44,height:44,class:'qualification-hit','data-hit':i},group);
  }
  active={v,choices,groups,squares};return true;
 }
 function pick(p){if(!active)return null;const {groups,squares}=active;let hit=squares.findIndex(q=>p.x>=q.x&&p.x<q.x+44&&p.y>=q.y&&p.y<q.y+44);if(hit<0){const point=svg.createSVGPoint();point.x=p.x;point.y=p.y;hit=groups.findIndex(g=>g.querySelector('.form-touch').isPointInFill(point))}return hit<0?null:hit}
 function highlight(p){if(!active)return;const i=pick(p),{choices,groups,v}=active;groups.forEach((g,j)=>g.classList.toggle('sel',j===i&&choices[j].enabled));caption.hidden=i===null;if(i!==null){caption.textContent=choices[i].label+(choices[i].enabled?'':' · недоступно');caption.style.left=clamp(v.x,120,innerWidth-120)+'px';const bottom=Math.max(...v.at.map(e=>e[1]))+40,top=Math.min(...v.at.map(e=>e[1]))-50;caption.style.top=(bottom<innerHeight-55?bottom:top>45?top:innerHeight*.5)+'px'}}
 return {show,hide,pick,highlight};
}
// All enabled choices are existing commands. The two speculative bow intensity
// variants are deliberately unavailable: the released engine has no such orders.
export function radialChoices(enemy,ranged,hasAmmo){
 if(!enemy)return [ {kind:'advance',sign:'ochre-form',label:'Наступать',enabled:true},{kind:'move',sign:'review-move-banner',label:'Марш',enabled:true},{kind:'run',sign:'ochre-run',label:'Бег',enabled:true} ];
 if(ranged)return [{kind:null,sign:'ochre-aim',label:'Отдельный режим прицеливания отсутствует',enabled:false},{kind:'shoot',sign:'review-shoot-recurve',label:hasAmmo?'Стрельба':'Нет боеприпасов',enabled:hasAmmo},{kind:null,sign:'ochre-volley',label:'Отдельный режим залпа отсутствует',enabled:false}];
 return [{kind:'advance',sign:'ochre-advance',label:'Наступать',enabled:true},{kind:'attack',sign:'attack-blade',label:'Атака',enabled:true},{kind:'charge',sign:'ochre-charge',label:'Натиск',enabled:true}];
}

// Keep deliberate bends, discard hand jitter and leave the last leg to target tracking.
export function approachBends(unit,points,target){
 const route=[unit,...points,target],bends=[];
 function simplify(first,last){
  const a=route[first],b=route[last],dx=b.x-a.x,dy=b.y-a.y;
  let split=-1,max=10;
  for(let i=first+1;i<last;i++){
   const x=route[i].x-a.x,y=route[i].y-a.y;
   const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
   const distance=Math.hypot(x-t*dx,y-t*dy);
   if(distance>max){max=distance;split=i}
  }
  if(split<0)return;
  simplify(first,split);
  const {x,y}=route[split];
  bends.push({x,y});
  simplify(split,last);
 }
 simplify(0,route.length-1);
 return bends;
}

export function approachOrder(unit,path,attack,angle){
 const final={...attack,when:"complete",path:[]};
 delete final.stages;
 return {kind:"move",path,nav:false,a:angle(path.at(-2)||unit,path.at(-1)),
  form:attack.form,cols:attack.cols,fireAllowed:attack.fireAllowed,
  firePolicyVersion:attack.firePolicyVersion,stages:[final]};
}
