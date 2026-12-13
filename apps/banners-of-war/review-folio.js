const ns='http://www.w3.org/2000/svg';
function glyph(id){
 const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('review-icon');
 use.setAttribute('href','#'+id);svg.append(use);return svg;
}
const menus={
 'Хроника':'journal','Сражение':'report','Донесение':'report','Линии боя':'branches',
 'Развилка':'compare','Армия':'roster','Командование':'command','Разведка':'intel'
};
function el(tag,cls,text){const a=document.createElement(tag);if(cls)a.className=cls;if(text)a.textContent=text;return a}
function section(parent,anchor,title,nodes,cls='',note=''){
 const list=nodes.filter(Boolean);if(!list.length)return null;
 const box=el('section','review-section '+cls);box.append(el('h3','review-section-title',title));
 if(note)box.append(el('p','review-note',note));if(anchor)parent.insertBefore(box,anchor);else parent.append(box);
 box.append(...list);return box;
}
function rail(parent,nodes,cls=''){
 const list=nodes.filter(Boolean);if(!list.length)return null;const d=el('div','review-actions '+cls);parent.append(d);d.append(...list);return d;
}
function adorn(button,icon,label){
 if(!button||button.dataset.reviewIcon)return;
 if(label)button.textContent=label;
 if(icon){button.prepend(glyph(icon));button.dataset.reviewIcon=icon}
}
export function prepareReview(sheet,kind){
 const mode=menus[kind];const close=sheet.querySelector('#close');delete sheet.dataset.review;
 close.textContent='Закрыть';close.removeAttribute('aria-label');
 if(!mode)return;
 sheet.dataset.review=mode;
 close.replaceChildren(glyph('i-atlas-close'));close.setAttribute('aria-label','Закрыть: '+kind);
}
export function organizeReview(body,mode,result=false){
 body.scrollTop=0;
 const q=s=>body.querySelector(s),row=id=>q('#'+id)?.closest('label'),by=id=>q('#'+id);
 if(mode==='journal'){
  const coach=q('#review-attention'),report=q('#stats'),summary=q('details > summary');
  const brief=q('#round-detail'),metrics=brief?.querySelector('.result-brief');
  if(brief&&metrics){const details=el('details','review-fold'),title=el('summary',null,'Полки и причины изменений');details.append(title);metrics.after(details);
   const next=[]; for(let n=details.nextElementSibling;n;n=n.nextElementSibling){if(n===coach||n.tagName==='H3'&&n.textContent==='События раунда')break;next.push(n)}
   details.append(...next);
  }
  if(summary){summary.textContent='Все события боя';summary.parentElement.classList.add('review-fold');}
  const footer=q('.folio-report-actions');
  if(footer){adorn(coach,'i-form','К полкам, требующим внимания');adorn(report,'i-stages','Отчёт и повторы');rail(footer,[coach,report],'review-dock');}
 }else if(mode==='report'){
  const pick=by('roundpick'),watch=by('watchRound'),exp=by('export');
  if(!pick||!watch)return;
  const replayHeading=[...body.querySelectorAll('h3')].find(h=>h.textContent==='Повтор раунда');replayHeading?.remove();
  const replayLabel=el('label',null,'Раунд');replayLabel.append(pick);
  const block=el('section','review-section review-replay');block.append(el('h3','review-section-title','Повторы'));
  adorn(watch,'i-rotate','Смотреть раунд');adorn(exp,'i-all');
  rail(block,[replayLabel,watch]);const detail=q('details.battle-detail');
  if(detail){detail.classList.add('review-fold');detail.querySelector('summary').textContent='Полки, причины потерь и диагностика';detail.before(block);}
  else{
   const first=q('.round-table');
   if(first){
    const advanced=el('details','review-fold');advanced.append(el('summary',null,'Полки, причины потерь и диагностика'));
    first.before(block,advanced);const raw=[];
    for(let n=advanced.nextElementSibling;n;n=n.nextElementSibling){if(n.matches('section:has(#compare-study)'))break;raw.push(n)}
    advanced.append(...raw);
   }else body.append(block);
  }
  const advanced=el('details','review-fold review-export');advanced.append(el('summary',null,'Экспорт данных'),exp);block.append(advanced);
  if(result){const title=q('h2');if(title)title.classList.add('review-verdict');}
  const diag=by('diagunit');if(diag&&!diag.closest('label')){const label=el('label',null,'Выберите полк');diag.before(label);label.append(diag);}
  q('h2')?.focus({preventScroll:true});body.scrollTop=0;
 }else if(mode==='branches'){
  const exportActive=by('branch-active-export'),list=q('ul'),table=q('table');
  if(list)list.classList.add('review-lineage');
  if(table){const scroller=el('div','review-table');table.before(scroller);scroller.append(table);}
  const create=by('yesBranch'),windowName=row('branch-label'),note=row('branch-note'),round=row('branch-round');
  if(windowName){windowName.firstChild.textContent='Название новой линии ';if(note)note.firstChild.textContent='Заметка (необязательно) ';if(round)round.firstChild.textContent='Вернуться к началу раунда ';}
  if(create){adorn(create,'i-confirm','Создать и открыть линию');const box=section(body,windowName,'Новая линия',[windowName,note,round],'review-fields','Текущая линия сохранится. В новой можно изменить приказы с выбранного раунда.');rail(box,[create]);}
  const saved=row('branch-saved'),comp=by('branch-compare'),change=by('branch-switch'),exp=by('branch-export'),del=by('branch-delete');
  if(saved){adorn(comp,'i-front');adorn(change,'i-confirm','Открыть выбранную');const box=section(body,saved,'Сохранённые линии',[saved],'review-fields');rail(box,[comp,change]);}
  const operations=el('details','review-fold');operations.append(el('summary',null,'Экспорт и удаление'));rail(operations,[exportActive,exp,del]);body.append(operations);
 }else if(mode==='compare'){
  const r=by('branch-time');if(r)r.setAttribute('aria-describedby','branch-difference');
  adorn(by('branch-back'),'i-retreat');
 }else if(mode==='roster'){
  const shortcuts=q('.role-shortcuts'), list=by('command-roster'), disjoint=q('.march-choice');
  if(shortcuts){const fast=section(body,shortcuts,'Выбрать сразу',[shortcuts]);shortcuts.classList.add('review-actions');fast.append(el('p','review-note','Заменяет текущее выделение. Можно добавить полки вручную в списке ниже.'));}
  if(list){const records=section(body,list,'Полки на поле',[list]);records.classList.add('review-roster');}
  if(disjoint){const box=el('details','review-fold');box.append(el('summary',null,'Порядок марша группы'));disjoint.before(box);box.append(disjoint);}
  const apply=by('command-roster-apply'),counter=by('command-roster-count');adorn(apply,'i-confirm','Применить выбор');
  rail(body,[counter,apply],'review-roster-dock');
 }else if(mode==='intel'){
  const selector=by('mindRound');if(selector){
    const normal=el('label','review-intel-select','Раунд оценки');selector.before(normal);normal.append(selector);
    const record=by('mindDetail');if(record)record.classList.add('review-intel-record');
  }
 }else if(mode==='command'){
  const sq=row('command-group');
  if(sq){
    const team=section(body,sq,'Соединение',[sq,by('command-tree'),by('command-detail')],'review-fields');
    adorn(by('command-select'),'i-front','Показать полки на карте');rail(team,[by('command-select')]);
    const task=row('command-task');
    const action=section(body,task,'Черновик приказа',[task,row('command-autonomy'),row('command-form')],'review-fields','Район выбирается на карте. Приказ отправится при подтверждении раунда.');
    adorn(by('command-target'),'i-confirm','Выбрать район на карте');rail(action,[by('command-target'),by('command-cancel')]);
    const service=el('details','review-fold');service.append(el('summary',null,'Сроки и дополнительные действия'));
    service.append(q('.command-timing'));rail(service,[by('command-recall'),by('command-organize')]);action.append(service);
  }else adorn(by('org-back'),'i-retreat');
 }
}
