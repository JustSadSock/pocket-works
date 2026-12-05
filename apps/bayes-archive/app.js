import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {CASES,makeCase,posterior,summarize,valid,newSession,seal,advance} from './model.mjs';
installMobileRuntime();
const key='pocket-works:bayes-archive:session',bestKey='pocket-works:bayes-archive:best', $=id=>document.getElementById(id);
let s,best=null;try{s=JSON.parse(localStorage.getItem(key));const b=JSON.parse(localStorage.getItem(bestKey));if(typeof b==='number'&&b>=0&&b<=100)best=b}catch{}
const fresh=()=>newSession(Math.floor(Math.random()*4294967296));
if(!valid(s))s=fresh();
function save(){try{localStorage.setItem(key,JSON.stringify(s));localStorage.setItem(bestKey,JSON.stringify(best))}catch{}}
function el(tag,cls,text){const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n}
function render(){
 const i=s.forecasts.length-1,c=makeCase(s.seed,i),f=s.forecasts[i],done=f.length===3,stats=summarize(s.seed,s.forecasts);
 $('case-no').textContent='Образец '+String(i+1).padStart(2,'0')+' / '+String(CASES).padStart(2,'0');
 $('series-score').textContent=stats.count?'Оценка '+stats.score.toFixed(1):'Новая серия';
 $('file').classList.toggle('complete',s.finished);
 document.querySelector('.case-head').hidden=s.finished;
 $('evidence').hidden=s.finished;$('forecast').hidden=done||s.finished;$('reveal').hidden=!done||s.finished;$('finished').hidden=!s.finished;
 $('prior').textContent='До наблюдений: А '+(100-c.prior)+'% · Б '+c.prior+'%';
 const e=$('evidence');e.replaceChildren();
 for(let k=0;k<3;k++){
  if(k>f.length){e.append(el('div','ticket pending','Признак '+(k+1)+' · закрыт'));continue}
  const clue=c.clues[k],row=el('div','ticket'+(k===f.length?' new':'')),body=el('div','');
  body.append(el('div','clue',clue.name),el('small','','Частота: А '+clue.a+'% · Б '+clue.b+'%'+(k<f.length?' · прогноз '+f[k]+'%':'')));
  row.append(body,el('span','flag'+(!clue.positive?' no':''),clue.positive?'ЕСТЬ':'НЕТ'));e.append(row)
 }
 $('probability').value=s.draft;updatePercent();
 if(done){$('truth').textContent='Ответ: месторождение '+(c.truth?'Б':'А');const comp=$('comparison');comp.replaceChildren();
  const head=el('div','compare heading');head.append(el('span','','Признак'),el('span','','Ты'),el('span','','Байес'));comp.append(head);
  f.forEach((p,j)=>{const q=posterior(c.prior,c.clues.slice(0,j+1)),line=el('div','compare');line.append(el('span','','№ '+(j+1)),el('b','',p+'%'),el('span','',q.toFixed(1)+'%'));const bars=el('div','comparison-bars'),a=el('i',''),b=el('em','');a.style.width=p+'%';b.style.width=q+'%';bars.append(a,b);comp.append(line,bars)});
  $('next').textContent=i===CASES-1?'Итог серии':'Следующий образец';
 }
 if(s.finished){best=Math.max(best??0,stats.score);$('final-score').textContent=stats.score.toFixed(1);$('benchmark').textContent='Байес: '+stats.benchmark.toFixed(1)+' · личный рекорд: '+best.toFixed(1)}
 save()
}
function updatePercent(){$('percent').textContent=s.draft+'%';$('probability').style.setProperty('--app-range-progress',s.draft+'%')}
$('probability').addEventListener('input',()=>{s.draft=Number($('probability').value);updatePercent();save()});
$('seal').onclick=()=>{s=seal(s);render()};
$('next').onclick=()=>{s=advance(s);render();if(s.finished)$('restart').focus({preventScroll:true});else $('probability').focus({preventScroll:true})};
$('restart').onclick=()=>{s=fresh();render();$('probability').focus({preventScroll:true})};
createWorkshopMode({appName:'ДОВОД',version:'1.0.0',cachePrefix: 'bayes-archive-',storageNamespace: 'pocket-works:bayes-archive',onReset(){best=null;s=fresh();render()}});
render();
