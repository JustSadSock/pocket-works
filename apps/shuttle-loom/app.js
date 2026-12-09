import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {masks, distance, puzzle, fresh, recover, hint, step, solved, undo, next} from './model.mjs';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
installMobileRuntime();
const storageNamespace = 'pocket-works:shuttle-loom';
const qs=s=>document.querySelector(s);
let state=fresh(),hinted=null,last=null,volatile=false;
try{state=recover(JSON.parse(localStorage.getItem(storageNamespace)||'null'));}catch{}
const buttons=[];
for(const [group,offset] of [['#rows',0],['#columns',5]]){
 for(let n=0;n<5;n++){const b=document.createElement('button');b.type='button';b.setAttribute('data-native-press','');b.dataset.i=String(n+offset);b.id=offset?'warp-'+(n+1):'weft-'+(n+1);b.textContent=offset?'ABCDE'[n]:String(n+1);b.setAttribute('aria-label',offset?'Столбец '+b.textContent:'Строка '+b.textContent);qs(group).append(b);buttons.push(b);}
}
buttons.push(qs('#diag-a'),qs('#diag-b'));
const cells=[],sample=[];
for(let i=0;i<25;i++){const a=document.createElement('i'),b=document.createElement('i');a.setAttribute('aria-hidden','true');b.setAttribute('aria-hidden','true');cells.push(a);sample.push(b);qs('#cloth').append(a);qs('#sample').append(b);}
function save(){try{localStorage.setItem(storageNamespace,JSON.stringify(state));}catch{volatile=true;}}
function line(i){return i<5?'строку '+(i+1):i<10?'столбец '+'ABCDE'[i-5]:i===10?'диагональ ╲':'диагональ ╱';}
function render(message,delta=0){
 const target=puzzle(state.id),won=solved(state),diff=state.grid^target,d=distance(diff);
 for(let n=0;n<25;n++){
  sample[n].dataset.dark=String(Boolean(target&(1<<n)));cells[n].dataset.dark=String(Boolean(state.grid&(1<<n)));cells[n].dataset.off=String(Boolean(diff&(1<<n)));
  cells[n].classList.remove('flip');
  if(delta&(1<<n)){void cells[n].offsetWidth;cells[n].classList.add('flip');}
 }
 for(const b of buttons){const i=Number(b.dataset.i);b.dataset.hint=String(i===hinted);b.dataset.last=String(i===last);b.disabled=won;}
 qs('#progress').textContent=(25-d)+' / 25';
 qs('#folio').textContent='Узор '+(state.id+1);
 qs('#undo').disabled=!state.history.length;qs('#hint').hidden=won;qs('#next').hidden=!won;
 const best=hint(0,target)?.left??0;
 qs('#instruction').textContent=(won?'Готово за '+state.history.length+' '+(state.history.length===1?'ход':'ходов')+'. Минимум: '+best+'.':message??(state.history.length?'Ходы: '+state.history.length+' · минимум '+best:'Нажми ручку строки или столбца.'))+(volatile?' Сохранение недоступно.':'');
 window.__AI_TEST_STATE__={id:state.id,grid:state.grid,target,moves:state.history.length,mode:won?'complete':'playing',par:best,assisted:state.assisted};
}
for(const b of buttons)b.addEventListener('click',()=>{const i=Number(b.dataset.i),n=step(state,i);if(n===state){render('Достигнут предел. Отмени ход или начни этот узор заново.');return;}state=n;last=i;hinted=null;save();render(undefined,masks[i]);if(solved(state))qs('#next').focus();});
qs('#undo').addEventListener('click',()=>{const old=state.grid;state=undo(state);last=hinted=null;save();render(undefined,state.grid^old);});
qs('#hint').addEventListener('click',()=>{const h=hint(state.grid,puzzle(state.id));if(!h)return;hinted=h.index;state={...state,assisted:true};save();render('Переключи '+line(h.index)+'. Осталось ходов по короткому пути: '+h.left+'.');});
qs('#next').addEventListener('click',()=>{state=next(state);last=hinted=null;save();render();buttons[0].focus();});
const dialog=qs('#help');
qs("[data-workshop-trigger]").addEventListener("click",()=>dialog.close());
qs('#open-help').addEventListener('click',()=>dialog.showModal());
qs('#close-help').addEventListener('click',()=>dialog.close());
qs('#restart').addEventListener('click',()=>{state={...fresh(state.id),earned:state.earned};last=hinted=null;save();render();dialog.close();});
render();
createWorkshopMode({appName:"Челнок",version:"0.1.0",storageNamespace: "pocket-works:shuttle-loom",cachePrefix: 'shuttle-loom-',onReset:()=>{state=fresh();last=hinted=null;render();}});
