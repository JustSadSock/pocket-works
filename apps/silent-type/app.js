import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {jobs,names,matches,swap,validRow,clueText} from './model.mjs';
installMobileRuntime();
const storageNamespace='pocket-works:silent-type';
createWorkshopMode({appId:'silent-type',appName:'Немой набор',storageNamespace: 'pocket-works:silent-type',cachePrefix: 'silent-type-',getState:()=>window.__AI_TEST_STATE__});
const $=s=>document.querySelector(s);
const rowEl=$('#row'),pages=$('#pages'),proof=$('#proof');
let saved={index:0,rows:{},prints:{}};
try{
 const old=JSON.parse(localStorage.getItem(storageNamespace));
 if(old&&Number.isInteger(old.index)&&jobs[old.index])saved={index:old.index,rows:old.rows??{},prints:old.prints??{}};
}catch{}
let row,selected=null,history=[],printed=false;
function load(index,moveFocus=false){
 saved.index=index;const job=jobs[index];
 row=validRow(job,saved.rows[index])?[...saved.rows[index]]:[...job.initial];
 printed=saved.prints[index]===true&&job.clues.every(c=>matches(row,c));selected=null;history=[];
 rowEl.replaceChildren(...row.map((_,i)=>{
  const b=document.createElement('button');b.id='type-'+i;b.type='button';b.className='type';b.dataset.nativePress='';
  const glyph=document.createElement('span');glyph.className='glyph';glyph.setAttribute('aria-hidden','true');b.append(glyph);
  const stamp=document.createElement('span');stamp.className='stamp';stamp.setAttribute('aria-hidden','true');b.append(stamp);
  const pos=document.createElement('small');pos.textContent=i+1;pos.setAttribute('aria-hidden','true');b.append(pos);
  b.addEventListener('click',()=>select(i));return b;
 }));
 render();if(moveFocus)rowEl.firstElementChild.focus();
}
function select(i){
 if(selected===null){selected=i;}
 else if(selected===i){selected=null;}
 else{history.push([...row]);row=swap(row,selected,i);selected=null;printed=false;}
 render();
}
function render(){
 const job=jobs[saved.index];const checks=job.clues.map(c=>matches(row,c));const count=checks.filter(Boolean).length;
 const ready=count===checks.length;
 rowEl.style.setProperty('--cells',String(row.length));
 [...rowEl.children].forEach((b,i)=>{
   b.firstElementChild.textContent=names[row[i]];
   b.children[1].textContent=names[row[i]];
   b.setAttribute('aria-label',`Место ${i+1}, литера ${names[row[i]]}`);
   b.setAttribute('aria-pressed',String(i===selected));
 });
 $('#hint').textContent=selected===null?'Нажми две литеры, чтобы поменять их местами.':`Литера «${names[row[selected]]}» выбрана. Нажми вторую.`;
 $('#folio').textContent=`СТРОКА ${saved.index+1} / ${jobs.length}`;
 $('#job').textContent=job.title;$('#score').textContent=`${count} / ${checks.length}`;
 $('#clues').replaceChildren(...job.clues.map((c,i)=>{
   const li=document.createElement('li');li.className='clue';li.dataset.pass=String(checks[i]);
   const mark=document.createElement('b');mark.textContent=checks[i]?'✓':'·';mark.setAttribute('aria-label',checks[i]?'Совпало':'Не совпало');li.append(mark,document.createTextNode(clueText(c)));return li;
 }));
 proof.dataset.printed=String(printed);
 $('#print').disabled=!ready;$('#print').hidden=printed;
 $('#next').hidden=!printed||saved.index===jobs.length-1;
 $('#result').textContent=printed?row.map(x=>names[x]).join('')+(saved.index===jobs.length-1?' ✓':''):ready?'Все отметки совпали.':'Собери строку по отметкам.';
 $('#undo').disabled=!history.length;
 [...pages.children].forEach((b,i)=>b.setAttribute('aria-current',i===saved.index?'step':'false'));
 saved.rows[saved.index]=[...row];saved.prints[saved.index]=printed;
 try{localStorage.setItem(storageNamespace,JSON.stringify(saved));}catch{}
 window.__AI_TEST_STATE__={ready:true,index:saved.index,row:[...row],count,checks:checks.length,printed,won:printed};
}
jobs.forEach((job,i)=>{
 const b=document.createElement('button');b.textContent=String(i+1).padStart(2,'0');
 b.setAttribute('aria-label',`Строка ${i+1}: ${job.title}`);b.dataset.nativePress='';
 b.addEventListener('click',()=>load(i,true));pages.append(b);
});
$('#undo').addEventListener('click',()=>{const prev=history.pop();if(prev)row=prev;selected=null;printed=false;render();if(!history.length)rowEl.firstElementChild.focus();});
$('#reset').addEventListener('click',()=>{const start=jobs[saved.index].initial;if(row.some((v,i)=>v!==start[i]))history.push([...row]);row=[...start];selected=null;printed=false;render();});
$('#print').addEventListener('click',()=>{if($('#print').disabled)return;printed=true;render();if(!$('#next').hidden)$('#next').focus();else{proof.tabIndex=-1;proof.focus();}});
$('#next').addEventListener('click',()=>{if(printed&&jobs[saved.index+1])load(saved.index+1,true);});
load(saved.index);
