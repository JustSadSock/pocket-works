import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {rebuild,fold,equal,holes} from './model.mjs';
installMobileRuntime();
const storageNamespace='pocket-works:echo-fold';
const cachePrefix='echo-fold-';
const $=id=>document.getElementById(id);
let order=0,history=[],choice=null,animation=null,volatile=false;
try {
 const state=JSON.parse(localStorage.getItem(storageNamespace)||'null');
 if(state){rebuild(state.order,state.history);({order,history}=state);}
}catch{order=0;history=[];}
function save(){try{localStorage.setItem(storageNamespace,JSON.stringify({order,history}));}catch{volatile=true;}}
const dim=b=>b[0].length+' × '+b.length;
const h=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node;};
function paper(board){
 const n=h('div','paper');n.style.setProperty('--cols',board[0].length);n.style.setProperty('--rows',board.length);
 for(const row of board)for(const hole of row){const c=h('span',hole?'cell hole':'cell');c.setAttribute('aria-hidden','true');n.append(c);}
 return n;
}
function crease(axis,at,n){
 const b=h('button','crease '+axis);
 b.type='button';b.id='line-'+axis+at;
 b.setAttribute('aria-label',(axis==='x'?'Вертикальный сгиб ':'Горизонтальный сгиб ')+at);
 b.setAttribute('aria-pressed',String(choice?.axis===axis&&choice.at===at));
 b.setAttribute('data-native-press','');b.style.setProperty('--position',(at/n*100)+'%');b.textContent=axis==='x'?'↓':'→';
 b.onclick=()=>{choice=choice?.axis===axis&&choice.at===at?null:{axis,at};render(b.id);};
 return b;
}
function stopMotion(){animation?.cancel();$('overlay').replaceChildren();}
function playFold(old,line){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
 stopMotion();
 const host=$('overlay'),n=paper(old),horizontal=line.axis==='x',cells=horizontal?old[0].length:old.length;
 const leading=line.at<=cells-line.at,pct=line.at/cells*100,a=leading?0:pct,z=leading?100-pct:0;
 n.style.clipPath=horizontal?'inset(0 '+z+'% 0 '+a+'%)':'inset('+a+'% 0 '+z+'% 0)';
 n.style.transformOrigin=horizontal?pct+'% 50%':'50% '+pct+'%';
 host.replaceChildren(n);
 const rot='perspective(540px) rotate'+(horizontal?'Y':'X');
 animation=n.animate([{transform:rot+'(0deg)',opacity:.92},{transform:rot+'('+(leading?'-88':'88')+'deg)',opacity:.13}],{duration:240,easing:'cubic-bezier(.35,.1,.45,1)'});
 animation.onfinish=()=>{if(n.parentNode===host)host.replaceChildren();};
}
function render(focus){
 const {item,board}=rebuild(order,history),won=equal(board,item.target),left=item.limit-history.length;
 $('serial').textContent='Лист '+String(order+1).padStart(2,'0');
 $('budget').textContent=won?'Рисунок совпал':'Сгибов: '+left;
 $('lightbox').classList.toggle('won',won);
 $('target').setAttribute('aria-label',dim(item.target)+', световых точек: '+holes(item.target));
 $('target').replaceChildren(paper(item.target));
 const n=paper(board);
 n.setAttribute('aria-label','Твой лист '+dim(board)+', световых точек '+holes(board));
 if(choice){const size=choice.axis==='x'?board[0].length:board.length;
  const layer=h('span','ghost '+choice.axis+(choice.at<=size-choice.at?' leading':' trailing'));
  layer.style.setProperty('--p',(choice.at/size*100)+'%');n.append(layer);}
 if(left&&!won){
  for(let i=1;i<board[0].length;i++)n.append(crease('x',i,board[0].length));
  for(let i=1;i<board.length;i++)n.append(crease('y',i,board.length));
 }
 $('board').replaceChildren(n);
 const preview=choice&&fold(board,choice);
 $('state').textContent=(won?'Готово. Световой рисунок совпал.':!left?'Не совпало. Отмени сгиб и попробуй другой.':preview?'После сгиба: '+dim(preview)+', световых точек: '+holes(preview)+'.':'Выбери стрелку на краю листа.')+(volatile?' Прогресс не сохранился.':'');
 $('apply').disabled=!choice||won||!left;$('apply').hidden=won;
 $('undo').disabled=!history.length;$('restart').disabled=!history.length;$('next').hidden=!won;
 window.__AI_TEST_STATE__={phase:won?'complete':'play',order,folds:history.length,remaining:left,won,board:board.map(r=>r.join('')),target:item.target.map(r=>r.join(''))};
 if(focus)$(focus)?.focus({preventScroll:true});
}
$('apply').onclick=()=>{
 if(!choice)return;const {board}=rebuild(order,history),line=choice;
 history.push(line);choice=null;save();render();playFold(board,line);
 if(window.__AI_TEST_STATE__.won)$('next').focus({preventScroll:true});else $('board').querySelector('button')?.focus({preventScroll:true});
};
$('undo').onclick=()=>{stopMotion();history.pop();choice=null;save();render();};
$('restart').onclick=()=>{stopMotion();history=[];choice=null;save();render();};
$('next').onclick=()=>{stopMotion();order=(order+1)%999999;history=[];choice=null;save();render();$('board').querySelector('button')?.focus({preventScroll:true});};
$('guide').onclick=()=>$('help').showModal();
createWorkshopMode({appId:'echo-fold',appName:'На просвет',cachePrefix: 'echo-fold-', storageNamespace: 'pocket-works:echo-fold',getState:()=>window.__AI_TEST_STATE__});
render();
