import {geometry,graph,health,readings,PARTS} from './mechanics.js';
function makeRenderer(){
 const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)], pt=(r,a)=>polar(r,a).map(v=>v.toFixed(3)).join(' ');
 const circle=(r,x=0,y=0,attrs='')=>`<circle cx="${x}" cy="${y}" r="${r}" ${attrs}/>`;
 const path=(d,a='')=>`<path d="${d}" ${a}/>`;
 function tooth(z,r,escape=false){
  const mod=2*r/z,root=Math.max(r*.54,r-mod*1.1),tip=r+mod*.88,step=2*Math.PI/z,rb=r*Math.cos(Math.PI/9);
  const inv=a=>Math.tan(a)-a,half=rr=>Math.max(step*.065,step*.25+inv(Math.PI/9)-inv(Math.acos(Math.min(1,rb/rr))));
  // Near-involute flanks using pitch thickness and sampled root/tip transitions.
  let d='';for(let i=0;i<z;i++){const a=i*step;const profile=escape?[[-.5,root],[-.32,root],[-.12,r],[.27,tip],[.40,tip],[.43,root]]:(() => {const flank=[Math.max(root,rb),r,(r+tip)/2,tip].map(rr=>[half(rr)/step,rr]);return [[-.5,root],[-half(Math.max(root,rb))/step,root],...flank.map(([a,rr])=>[-a,rr]),...flank.slice().reverse(),[half(Math.max(root,rb))/step,root]]})();
   for(const [f,rr] of profile)d+=(d?'L':'M')+pt(rr,a+step*f);
  }return d+'Z';
 }
 function spiral(r,n=6,inner=3){let d='';for(let i=0;i<=n*50;i++){const t=i/(n*50),a=t*n*Math.PI*2;d+=(i?'L':'M')+pt(inner+(r-inner)*t,a)}return d}
 const defs=`<defs>
 <linearGradient id="brass" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#fcdf9a"/><stop offset=".24" stop-color="#c29750"/><stop offset=".48" stop-color="#f7d78d"/><stop offset=".75" stop-color="#9a692c"/><stop offset="1" stop-color="#e5bd6a"/></linearGradient>
 <linearGradient id="steel" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#f6f2e5"/><stop offset=".32" stop-color="#879999"/><stop offset=".45" stop-color="#dbe0d9"/><stop offset=".75" stop-color="#536261"/><stop offset="1" stop-color="#a6b2a7"/></linearGradient>
 <linearGradient id="blue" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7490a4"/><stop offset=".4" stop-color="#223b50"/><stop offset=".7" stop-color="#628ba5"/><stop offset="1" stop-color="#172c3b"/></linearGradient>
 <radialGradient id="plate" cx=".35" cy=".28"><stop stop-color="#e8d3a1"/><stop offset=".7" stop-color="#b69a69"/><stop offset="1" stop-color="#6b5435"/></radialGradient>
 <radialGradient id="ruby" cx=".3" cy=".25"><stop stop-color="#ffb1ba"/><stop offset=".28" stop-color="#b03552"/><stop offset=".7" stop-color="#65152d"/><stop offset="1" stop-color="#310a1a"/></radialGradient>
 <radialGradient id="ivoryDial" cx=".32" cy=".22"><stop stop-color="#fff9e8"/><stop offset=".85" stop-color="#e7dfc9"/><stop offset="1" stop-color="#b7aa8e"/></radialGradient>
 <pattern id="grain" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(36)"><path d="M0 0H11 M0 3H11 M0 8H11" stroke="#f9f0d7" stroke-width=".45" opacity=".45"/><path d="M0 2H11 M0 7H11" stroke="#594c38" stroke-width=".25" opacity=".38"/></pattern>
 <pattern id="damask" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="8" fill="none" stroke="#725e3b" opacity=".28" stroke-width=".5"/><circle cx="0" cy="0" r="8" fill="none" stroke="#fff4cc" opacity=".4" stroke-width=".6"/></pattern>
 <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="1.6" dy="3" stdDeviation="2.3" flood-color="#1e180e" flood-opacity=".48"/></filter>
 </defs>`;
 function ruby(r=7){return circle(r+2,0,0,'fill="url(#brass)" stroke="#74572d" stroke-width=".8"')+circle(r,0,0,'fill="url(#ruby)" stroke="#3c1822" stroke-width=".7"')+circle(r*.47,0,0,'fill="none" stroke="#f2a3a6" stroke-width=".55"')+circle(r*.22,0,0,'fill="#241922"')}
 function screw(r=7){return circle(r,0,1.6,'fill="#4e4234"')+circle(r,0,0,'fill="url(#blue)" stroke="#21313b" stroke-width=".65"')+circle(r-1.4,0,0,'fill="none" stroke="#9db4c0" stroke-width=".65"')+path(`M${-r*.7} -1 L${r*.7} -1 L${r*.7} 1 L${-r*.7} 1Z`,'fill="#101e25" stroke="#718b9e" stroke-width=".35"')}
 function gear(z,r,kind='wheel',wear=0,dirt=0){
  const d=tooth(z,r,kind==='escape'), fill=kind==='pinion'?'steel':'brass';
  let a=path(d,`transform="translate(0 1.8)" fill="#70512a" stroke="#3b2d1b" stroke-width=".5"`)+path(d,`fill="url(#${fill})" stroke="#806032" stroke-width=".65" stroke-linejoin="round"`);
  if(kind==='pinion')return a+circle(r*.43,0,0,'fill="url(#steel)" stroke="#46545a" stroke-width=".6"')+circle(2,0,0,'fill="#36464a"');
  const hub=Math.max(4,r*.15),rim=r*.73;
  if(kind==='barrel'){
   a+=circle(r*.89,0,0,'fill="#ad8b50" stroke="#76592e" stroke-width="1"')+circle(r*.82,0,0,'fill="url(#plate)" stroke="#f5d48d" stroke-width=".8"')+circle(r*.77,0,0,'fill="url(#damask)"');
   for(let i=0;i<18;i++){const v=polar(r*.65,i*Math.PI/9);a+=circle(1.1,...v,'fill="#725632" opacity=".6"')}
   a+=circle(r*.25,0,0,'fill="url(#steel)" stroke="#6e6b58" stroke-width="1"')+screw(r*.115);
  }else{
   a+=circle(rim,0,0,'fill="#514e3e" stroke="#f2d28c" stroke-width="1.2"')+circle(rim-1.5,0,0,'fill="#766f55" stroke="#332e24" stroke-width=".7"');
   for(let i=0;i<(kind==='escape'?3:5);i++){let n=kind==='escape'?3:5;a+=path(`M${-r*.075} ${-hub*.6} L${-r*.125} ${-rim-1} L${r*.12} ${-rim-1} L${r*.07} ${-hub*.6}Z`,`transform="rotate(${i*360/n})" fill="url(#brass)" stroke="#77592d" stroke-width=".55"`)}
   a+=circle(hub,0,0,'fill="url(#brass)" stroke="#76592f" stroke-width=".75"')+circle(hub*.51,0,0,'fill="url(#steel)" stroke="#71654b" stroke-width=".6"')+circle(hub*.22,0,0,'fill="#343737"');
  }
  if(dirt>.12)a+=path(d,`fill="#53492c" opacity="${dirt*.35}" pointer-events="none"`);
  if(wear>.45){const x=polar(r,.9);a+=path(`M${x[0]-3} ${x[1]+5}l5 -8 3 4 -5 5Z`,'fill="#5c4129" stroke="#f6cc83" stroke-width=".5"')}
  return a;
 }
 function ring(r,width=6){return circle(r,0,0,`fill="none" stroke="url(#brass)" stroke-width="${width}"`)+circle(r-width/2+.8,0,0,'fill="none" stroke="#6b4d29" stroke-width=".65"')+circle(r+width/2-.7,0,0,'fill="none" stroke="#f4d99e" stroke-width=".8"')}
 function oscillator(p,clock){
  if(clock)return `<g data-spin="balance">${path('M0 0L0 61','stroke="url(#steel)" stroke-width="3"')}${circle(19,0,72,'fill="url(#brass)" stroke="#7e5d32" stroke-width="1.2"')}${circle(15,0,72,'fill="url(#damask)" stroke="#e9c780" stroke-width=".8"')}${ruby(4)}</g>`;
  let a=ring(48,6)+ring(44,.9);for(let i=0;i<12;i++){const v=polar(48,i*Math.PI/6);a+=circle(2.2,...v,'fill="url(#steel)" stroke="#604b37" stroke-width=".6"')}
  for(let i=0;i<3;i++)a+=path('M-3 0L-5 -45L5 -45L3 0Z',`fill="url(#brass)" transform="rotate(${i*120})" stroke="#7d603b" stroke-width=".65"`);
  a+=path(spiral(29,7,4),'stroke="#516f80" stroke-width="1.5" fill="none" stroke-linecap="round"')+ruby(5);
  return `<g data-spin="balance">${a}</g>`;
 }
 function group(id,x,y,layer,html,selected,dirty=0){
  return `<g data-part="${id}" data-x="${x}" data-y="${y}" data-layer="${layer}" transform="translate(${x} ${y})" class="part ${selected===id?'chosen':''}" style="--dirt:${dirty}">${html}</g>`;
 }
 function render(m,selected,dial=false,tech=false){
  const p=m.parts, g=geometry(m), plate= `<g filter="url(#shadow)">${circle(214,230,230,'fill="#4c3926" stroke="#251b13" stroke-width="2"')}${circle(207,230,230,'fill="url(#brass)" stroke="#f6dd9b" stroke-width="1.2"')}${circle(199,230,230,'fill="#594e39" stroke="#594021" stroke-width="2"')}${circle(193,230,230,'fill="url(#plate)" stroke="#e9cf92" stroke-width="1"')}${circle(191,230,230,'fill="url(#damask)" opacity=".76"')}${circle(183,230,230,'fill="none" stroke="#f0d4a1" stroke-width=".8"')}${circle(177,230,230,'fill="none" stroke="#735f3e" stroke-width=".5" stroke-dasharray="1 2"')}</g>`;
  let s=defs+plate;
  if(!dial&&!p.case.installed){
  // Fixed pivots and machined recesses.
  for(const {x,y,r} of g)s+=`<g transform="translate(${x} ${y})">${circle(r*.78,0,0,'fill="#8f7954" stroke="#d5b980" stroke-width="1.4"')}${circle(12,0,0,'fill="url(#steel)" stroke="#625b47" stroke-width=".9"')}${ruby(5)}</g>`;
  for(let i=0;i<12;i++){const v=polar(173,i*Math.PI/6);s+=`<g transform="translate(${230+v[0]} ${230+v[1]})">${screw(3.5)}</g>`}
  if(p.spring.installed)s+=group('spring',157,155,0,circle(54,0,0,'fill="#5e594b" stroke="#ddbd79" stroke-width="2"')+path(spiral(49,9,7),'fill="none" stroke="url(#steel)" stroke-width="2.4" stroke-linecap="round"')+screw(6),selected);
  // Main wheels and compound pinions are distinct coaxial layers.
  for(const a of g){if(!p[a.id].installed)continue;
   const f=p[a.id];let main=gear(a.z,a.r,a.id==='barrel'?'barrel':a.id==='escape'?'escape':'wheel',f.wear,f.dirt);
   if(a.pin)main+=gear(a.pin,a.pr,'pinion');
   s+=group(a.id,a.x,a.y,PARTS[a.id].layer,`<g data-spin="${a.id}" data-offset="${a.phase*180/Math.PI}">${main}</g>`,selected,f.dirt);
  }
  if(p.jewel.installed)s+=group('jewel',319,299,1,ruby(6),selected);
  if(p.fork.installed)s+=group('fork',217,353,3,`<g data-spin="fork">${path('M-18 -7L-4 -4L16 -17L19 -13L6 0L19 13L16 17L-4 4L-18 7L-21 2L-21 -2Z','fill="url(#steel)" stroke="#46493e" stroke-width="1"')}${path('M15 -17L21 -16L23 -12L18 -10Z M15 17L21 16L23 12L18 10Z','fill="url(#ruby)" stroke="#7c2941" stroke-width=".6"')}${ruby(3)}</g>`,selected);
  if(p.balance.installed)s+=group('balance',146,333,4,oscillator(p.balance,m.spec.pendulum),selected);
  if(p.bridge.installed){const d='M96 220 Q100 199 120 196 L143 196 Q174 227 207 210 Q232 192 247 155 Q265 114 298 112 L344 114 Q370 123 364 148 L348 172 Q329 174 319 209 Q302 239 318 264 L335 288 Q345 306 328 320 Q305 335 291 310 L277 276 Q255 247 230 252 L167 252 Q142 259 129 244 L107 246 Q90 240 96 220Z';
   s+=group('bridge',0,0,5,`<g filter="url(#shadow)">${path(d,'fill="url(#steel)" stroke="#5b6259" stroke-width="2"')}${path(d,'fill="url(#grain)" opacity=".68" stroke="#e4e3cc" stroke-width=".8"')}${[ [247,155],[319,209],[319,299] ].map(([x,y])=>`<g transform="translate(${x} ${y})">${ruby(7)}</g>`).join('')}<text x="224" y="235" fill="#555b51" font-size="9" font-family="Georgia" text-anchor="middle" letter-spacing="1.5">ATELIER · 15 RUBIS</text></g>`,selected,p.bridge.dirt);
  }
  for(const k of ['screwA','screwB'])if(p[k].installed)s+=group(k,PARTS[k].x,PARTS[k].y,6,`<g transform="rotate(${p[k].loose?70:0})">${screw(8)}</g>`,selected);
  if(p.rotor?.installed)s+=group('rotor',230,230,6,`<g data-spin="rotor">${path('M-169 0 A169 169 0 0 0 169 0 L133 0 A133 133 0 0 1 -133 0Z','fill="url(#brass)" stroke="#775729" stroke-width="1.7"')}${path('M-150 0 A150 150 0 0 0 150 0','fill="none" stroke="#fce2aa" stroke-width="1"')}${path('M-20 0 L-11 144 L11 144 L20 0Z','fill="url(#steel)" stroke="#666b60" stroke-width="1"')}${ruby(9)}<text y="155" fill="#755321" font-size="8" text-anchor="middle" letter-spacing="3">AUTOMATIQUE</text></g>`,selected);
  if(tech){s+=`<g stroke="#f2e3b9" stroke-width="1.8" stroke-dasharray="4 4" fill="none" pointer-events="none">${graph(m).filter(e=>e.active).map(e=>{const a=PARTS[e.a],b=PARTS[e.b];return path(`M${a.x} ${a.y}L${b.x} ${b.y}`)}).join('')}</g>`}
  }
  if(p.case.installed&&!dial){
   let lid=circle(192,230,230,'fill="url(#plate)" stroke="#6d4e2c" stroke-width="1.8"')+circle(182,230,230,'fill="url(#damask)" stroke="#f2d69c" stroke-width="1"');
   for(let i=0;i<48;i++){let a=i*Math.PI/24;let v=polar(173,a),w=polar(128,a+.24),u=polar(146,a+.08);lid+=path(`M${230+v[0]} ${230+v[1]} Q${230+u[0]} ${230+u[1]} ${230+w[0]} ${230+w[1]}`,'fill="none" stroke="#785e39" opacity=".52" stroke-width=".65"')}
   lid+=circle(111,230,230,'fill="url(#brass)" stroke="#806038" stroke-width="1"')+circle(104,230,230,'fill="none" stroke="#795c33" stroke-width=".6"')+`<text x="230" y="213" text-anchor="middle" font-size="13" font-family="Georgia" letter-spacing="5" fill="#72532b">HOROLOGIE</text><text x="230" y="243" text-anchor="middle" font-size="36" font-family="Georgia" font-style="italic" fill="#6b4c2b">H</text><text x="230" y="265" text-anchor="middle" font-size="9" letter-spacing="2" fill="#77572d">MANUFACTURE</text>`;
   if(p.case.dirt>.2)lid+=circle(191,230,230,`fill="#453521" opacity="${p.case.dirt*.28}"`);
   s+=group('case',0,0,7,lid,selected);
  }
  if(dial){
   let d=circle(192,230,230,'fill="url(#ivoryDial)" stroke="#af9d77" stroke-width="3"');
   for(let i=0;i<60;i++){const a=i*Math.PI/30-Math.PI/2,v=polar(179,a),w=polar(i%5===0?164:174,a);d+=path(`M${230+v[0]} ${230+v[1]}L${230+w[0]} ${230+w[1]}`,`stroke="#403b30" stroke-width="${i%5===0?1.8:.6}"`)}
   const roman=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];for(let i=0;i<12;i++){let v=polar(146,i*Math.PI/6-Math.PI/2);d+=`<text x="${230+v[0]}" y="${236+v[1]}" text-anchor="middle" fill="#41392d" font-family="Georgia" font-size="21">${roman[i]}</text>`}
   d+=`<text x="230" y="150" text-anchor="middle" font-family="Georgia" font-size="13" letter-spacing="3" fill="#51442f">HOROLOGIE</text><text x="230" y="169" text-anchor="middle" font-size="8" letter-spacing="2" fill="#7d6b50">MANUFACTURE</text>`;
   d+=`<g transform="translate(230 230)"><g data-spin="hour">${path('M-5 16L-6 -75L0 -102L6 -75L5 16Z','fill="url(#blue)" stroke="#1b2c37" stroke-width=".8"')}</g><g data-spin="minute">${path('M-3 18L-4 -124L0 -145L4 -124L3 18Z','fill="url(#blue)" stroke="#1b2c37" stroke-width=".7"')}</g><g data-spin="second">${path('M0 28V-153','stroke="#8b4c38" stroke-width="1.4"')}${circle(3,0,20,'fill="#8b4c38"')}</g>${ruby(4)}</g>`;
   s+=d;
  }
  return s;
 }
 // Cache the live SVG structure and only write attributes that actually change.
 const cache=new WeakMap();
 function animate(svg,m,exploded,rotation,zoom,pan,light){
  const viewport=svg.querySelector('#world');if(!viewport)return;
  let c=cache.get(svg);
  if(!c||c.root!==viewport.firstElementChild){
   c={root:viewport.firstElementChild,parts:Array.from(viewport.querySelectorAll('[data-part]')),spins:Array.from(viewport.querySelectorAll('[data-spin]')),grads:[viewport.querySelector('#brass'),viewport.querySelector('#steel')],view:null,depth:null,light:null,angles:new WeakMap()};
   cache.set(svg,c);
  }
  const view=[pan.x,pan.y,zoom,rotation].join('/');
  if(c.view!==view){viewport.setAttribute('transform',`translate(${230+pan.x} ${230+pan.y}) scale(${zoom}) rotate(${rotation}) translate(-230 -230)`);c.view=view}
  if(c.depth!==exploded){for(const el of c.parts){
   const x=+el.dataset.x,y=+el.dataset.y,l=+el.dataset.layer;
   el.setAttribute('transform',`translate(${x+(l-3)*exploded*8} ${y-(l-3)*exploded*23})`);
  }c.depth=exploded}
  const phase=(m.beats%2+m.phase)*Math.PI;
  let h,sec;
  for(const el of c.spins){
   const k=el.dataset.spin;let a=0;
   if(k in m.angles)a=m.angles[k]*180/Math.PI+Number(el.dataset.offset||0);
   else if(k==='balance'){h??=health(m);a=h.running?(m.spec.pendulum?5:Math.min(290,h.amplitude))*Math.sin(phase):0}
   else if(k==='fork')a=9*Math.tanh(5*Math.cos(phase));
   else if(k==='rotor')a=m.rotor*180/Math.PI;
   else if(k==='second')a=m.offset*6+m.angles.fourth*180/Math.PI;
   else{sec??=m.offset+m.angles.center/(Math.PI*2)*3600;a=sec*360/(k==='hour'?43200:3600)}
   a=((a%360)+360)%360;
   if(c.angles.get(el)!==a){el.setAttribute('transform',`rotate(${a})`);c.angles.set(el,a)}
  }
  if(c.light!==light){for(const grad of c.grads)if(grad){grad.setAttribute('x1',String(.5+.5*Math.cos(light)));grad.setAttribute('y1',String(.5+.5*Math.sin(light)));grad.setAttribute('x2',String(.5-.5*Math.cos(light)));grad.setAttribute('y2',String(.5-.5*Math.sin(light)))}c.light=light}
 }
 return {render,animate,tooth};
}
export const {render,animate,tooth}=makeRenderer();
