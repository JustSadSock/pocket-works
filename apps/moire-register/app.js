import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {plates,designs,clamp,aligned,distance,loadState,fresh} from './model.mjs';
installMobileRuntime();
const storageNamespace='pocket-works:moire-register';
const $=(s)=>document.querySelector(s);
const key=storageNamespace+':press';
let state;try{state=loadState(localStorage.getItem(key))}catch{}
state ||= fresh();
let selected=0,history=[],message='';
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};

const art=[
 'M24,160 Q74,50 152,140 T320,114 V222 H24Z',
 'M34,160 Q128,28 164,105 T332,52 Q261,214 191,166 T34,215Z',
 'M49,185 Q95,63 180,73 Q267,63 311,185 Q259,224 180,218 Q90,225 49,185Z',
 'M46,208 Q61,117 124,111 Q124,64 180,59 Q235,66 236,111 Q296,115 315,208Z',
 'M25,156 Q94,81 166,154 Q248,180 335,122 V217 H25Z',
 'M54,215 Q90,166 123,186 Q158,70 220,111 Q263,125 308,215Z'
];
const marks=[[37,35],[323,35],[37,260],[323,260]];
const mark=([x,y])=>`M${x-7},${y}h14M${x},${y-7}v14`;
function draw(){
 const hue=['#16477c','#bd442c'], n=state.n;
 const path=art[n], circles=[104,211,178,253,101,220];
 const defs=`<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#16477c" stroke-width="2"/></pattern><pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.5" fill="#bd442c"/></pattern><clipPath id="trim"><rect x="20" y="48" width="320" height="195"/></clipPath></defs>`;
 const layers=[`<path d="${path}" fill="url(#hatch)" stroke="${hue[0]}" stroke-width="2.4"/><path d="${path}" fill="${hue[0]}" opacity=".17"/>`,`<circle cx="${circles[n]}" cy="124" r="53" fill="url(#dots)" stroke="${hue[1]}" stroke-width="2"/><path d="M25 196H335M52 204H308M82 212H278" stroke="${hue[1]}" stroke-width="1.5"/>`];
 const paths=layers.map((content,i)=>{const [x,y,a]=state.values[i]??[0,0,0];return `<g class="ink-layer" transform="translate(${x*6} ${y*6}) rotate(${a*3} 180 150)"><g clip-path="url(#trim)">${content}</g>${!state.proof&&state.values[i]?'<path d="'+marks.map(mark).join(' ')+'" fill="none" stroke="'+hue[i]+'" stroke-width="2.4" stroke-linecap="round"/>':''}</g>`;}).join('');
 $('#print').innerHTML=defs+`<rect width="360" height="300" fill="#f8f1dc"/><path id="trim-guide" d="M19 46H341V245H19Z" stroke="#2b2318" stroke-width=".7" stroke-dasharray="2 4" opacity=".42" fill="none"/>`+paths+(state.proof?'':`<path d="${marks.map(mark).join(' ')}" stroke="#29241f" stroke-width="1" fill="none"/><g fill="none" stroke="#29241f" stroke-width=".9">${marks.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</g>`);
 const paper=$('.paper');paper.classList.toggle('proof',state.proof);
 $('#design').textContent=designs[n];$('#edition').textContent=`${String(n+1).padStart(2,'0')} / 06`;
 $('#moves').textContent=`${state.moves} ход.`;
 $('#inks').innerHTML=state.values.map((_,i)=>`<button type="button" class="ink-button ink-${i}" aria-pressed="${selected===i}" data-ink="${i}" data-native-press>${plates[i]}</button>`).join('');
 const [x,y,a]=state.values[selected];
 $('#dials').innerHTML=[
 ['Сдвиг','←','→','Влево','Вправо',x],['Высота','↑','↓','Вверх','Вниз',y],['Угол','↶','↷','Против часовой','По часовой',a]
 ].map(([label,minus,plus,l,r,v],i)=>`<section class="dial" ${state.n===0&&i>0?'hidden':''}><div>${label}</div><div class="keys"><button type="button" id="move-${i}-minus" data-axis="${i}" data-step="-1" aria-label="${l}" data-native-press ${v===-3||state.proof?'disabled':''}>${minus}</button><button type="button" id="move-${i}-plus" data-axis="${i}" data-step="1" aria-label="${r}" data-native-press ${v===3||state.proof?'disabled':''}>${plus}</button></div></section>`).join('');
 $('#status').textContent=message || (state.finished?'Тираж из шести листов готов.':state.proof?'Оттиск принят.':aligned(state.values)?'Метки совпали.':'Совмести метки.');
 $('#proof').hidden=state.proof;
 $('#next').hidden=!state.proof;$('#next').textContent=state.finished?'Начать новый тираж':state.n===designs.length-1?'Закончить тираж':'Следующий лист';
 $('#undo').disabled=!history.length;
 window.__AI_TEST_STATE__={app:'moire-register',sheet:n+1,moves:state.moves,proof:state.proof,finished:state.finished};
}
function apply(i,step,focusId){
 if(state.proof||(state.n===0&&i>0))return;
 const v=state.values[selected]; const next=clamp(v[i]+step);if(next===v[i])return;
 history.push(JSON.stringify(state));if(history.length>30)history.shift();v[i]=next;state.moves++;message='';save();draw();
 if(focusId){const target=document.getElementById(focusId);if(!target?.disabled)target?.focus({preventScroll:true});else document.getElementById('move-'+i+(step>0?'-minus':'-plus'))?.focus({preventScroll:true});}
}
$('#inks').addEventListener('click',e=>{const node=e.target.closest('[data-ink]');if(node){selected=Number(node.dataset.ink);draw();document.querySelector(`[data-ink="${selected}"]`)?.focus({preventScroll:true});}});
$('#dials').addEventListener('click',e=>{const node=e.target.closest('[data-axis]');if(node)apply(Number(node.dataset.axis),Number(node.dataset.step),node.id)});
$('#undo').addEventListener('click',()=>{if(!history.length)return;state=loadState(history.pop())||state;message='';save();draw()});
$('#proof').addEventListener('click',()=>{if(distance(state.values)){message='Метки ещё расходятся. Подправь пластину.';draw();return}history.push(JSON.stringify(state));state.proof=true;save();draw();$('#next').focus({preventScroll:true});});
$('#next').addEventListener('click',()=>{if(!state.proof)return;if(state.finished)state=fresh();else if(state.n===designs.length-1)state.finished=true;else state=fresh(state.n+1);selected=0;history=[];message='';save();draw();(state.proof?$('#next'):$('#move-0-minus')).focus({preventScroll:true});});
draw();
createWorkshopMode({appId:'moire-register',appName:'Муар',cachePrefix: 'moire-register-',storageNamespace: 'pocket-works:moire-register',getState:()=>window.__AI_TEST_STATE__});
