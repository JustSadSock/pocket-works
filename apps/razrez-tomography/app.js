import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {specimen,projection,matches,valid,lineStates,grade} from './model.mjs';
installMobileRuntime();
const key='pocket-works:razrez-tomography:session', recordKey='pocket-works:razrez-tomography:record';
const $=id=>document.getElementById(id);
let s,record={};try{s=JSON.parse(localStorage.getItem(key));record=JSON.parse(localStorage.getItem(recordKey))||{}}catch{}
if(!record||typeof record!=='object'||Array.isArray(record))record={};
let history=[];let pending=4;
function fresh(n){s={n,seed:Math.floor(Math.random()*4294967296),cells:Array(n*n).fill(-1),axes:[0,1],message:'',solved:false};history=[];$('confirm').hidden=true;render()}
function save(){try{localStorage.setItem(key,JSON.stringify(s));localStorage.setItem(recordKey,JSON.stringify(record))}catch{}}
function render(){
 const n=s.n,target=specimen(n,s.seed),board=$('board');
 $('size').value=n;$('serial').textContent='№ '+s.seed.toString(16).toUpperCase();
 board.style.setProperty('--n',n);board.replaceChildren();
 const lines=[0,1,2,3].map(axis=>lineStates(s.cells,target,n,axis));
 const count=(axis,i)=>{const el=document.createElement('span'),l=lines[axis][i];el.className='count';el.textContent=l.have+'/'+l.want;el.dataset.ok=String(l.ok);el.dataset.conflict=String(l.conflict);el.title='Найдено '+l.have+', требуется '+l.want;return el};
 board.append(document.createElement('span'));for(let c=0;c<n;c++)board.append(count(1,c));
 for(let r=0;r<n;r++){board.append(count(0,r));for(let c=0;c<n;c++){
  const i=r*n+c,b=document.createElement('button');b.className='cell';b.dataset.value=s.cells[i];b.setAttribute('data-native-press','');b.setAttribute('aria-label','Строка '+(r+1)+', столбец '+(c+1)+': '+['неизвестно','пустота','плотность'][s.cells[i]+1]);b.textContent=s.cells[i]===1?'■':s.cells[i]===0?'×':'·';
  b.onclick=()=>{history.push([i,s.cells[i]]);s.cells[i]=s.cells[i]===-1?1:s.cells[i]===1?0:-1;s.message='';s.solved=false;render();board.querySelectorAll('button')[i].focus({preventScroll:true})};board.append(b)
 }}
 $('diagonals').replaceChildren();for(const a of s.axes.slice(2)){const row=document.createElement('div');row.className='diag';const title=document.createElement('strong');title.textContent=a===2?'r+c ↗':'r−c ↘';row.append(title);lines[a].forEach((l,i)=>{const e=document.createElement('span');e.textContent=(a===2?i:i-n+1)+': '+l.have+'/'+l.want;e.dataset.ok=String(l.ok);e.dataset.conflict=String(l.conflict);row.append(e)});$('diagonals').append(row)}
 $('scan').disabled=s.axes.length===4||s.solved===true;$('undo').disabled=!history.length;$('status').dataset.success=String(s.solved===true);
 $('status').textContent=s.message||('Заполнено '+s.cells.filter(v=>v!==-1).length+' / '+n*n+' · ранг '+grade(s.axes)+'/3');
 $('record').textContent='Лучший ранг '+n+'×'+n+': '+(Number.isInteger(record[n])?record[n]+'/3':'—');save()
}
$('scan').onclick=()=>{if(s.axes.length<4&&!s.solved){s.axes.push(s.axes.length);s.message='Получена диагональная проекция. Ранг '+grade(s.axes)+'/3.';render()}};
$('undo').onclick=()=>{const h=history.pop();if(h){s.cells[h[0]]=h[1];s.message='';s.solved=false;render()}};
$('check').onclick=()=>{s.solved=!s.cells.includes(-1)&&matches(s.cells,specimen(s.n,s.seed),s.n,s.axes);s.message=s.cells.includes(-1)?'Сначала обозначь все неизвестные ячейки.':s.solved?'Реконструкция принята. Ранг '+grade(s.axes)+'/3.':'Измерения не совпадают. Проверь суммы по лучам.';if(s.solved)record[s.n]=Math.max(Number(record[s.n])||0,grade(s.axes));render()};
function requestNew(){pending=Number($('size').value);if(s.cells.some(v=>v!==-1)&&!s.solved){$('confirm').hidden=false}else fresh(pending)}
$('new').onclick=requestNew;$('size').onchange=requestNew;$('replace').onclick=()=>fresh(pending);$('cancel').onclick=()=>{$('confirm').hidden=true;$('size').value=s.n};
createWorkshopMode({appName:'РАЗРЕЗ',version:'0.1.0',cachePrefix:'razrez-tomography-',storageNamespace:'pocket-works:razrez-tomography',onReset(){record={};fresh(4)}});
if(valid(s)){s.message=typeof s.message==='string'?s.message:'';s.solved=s.solved===true&& !s.cells.includes(-1)&&matches(s.cells,specimen(s.n,s.seed),s.n,s.axes);render()}else fresh(4);
