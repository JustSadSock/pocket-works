// Read only a completed turn's recorded decisions. No live map queries.
const planNames={assault:'Наступление',hold:'Оборона',maneuver:'Манёвр',reinforce:'Усиление',withdraw:'Отход',screen:'Прикрытие'};
const roles={line:'Пехота',wing:'Крыло',flank:'Обход',reserve:'Резерв',command:'Свита',objective:'Цель',sector:'Участок',screen:'Заслон',
 missiles:'Стрелки',scout:'Разведка',recover:'Сбор',withdraw:'Отход',relief:'Смена'};
const assumptions={attack:'атака',hold:'оборона',flank:'обход',withdraw:'отход'};
const reasons={
 'Обход края обороны при численном перевесе':'Обойти край неподвижной линии при численном перевесе',
 'Атака крайнего полка обороны':'Атаковать крайний полк обороны',
 'Восстановление строя перед неподвижной линией':'Восстановить строй перед неподвижной линией',
 'avoid blocked flank':'Остановиться перед непроходимым флангом',
 'advance assigned lane':'Продвинуться на своём участке',
 'approach chosen lane before engagement':'Выйти на выбранное направление',
 'available charge corridor':'Атаковать с разгона',
 'avoid melee':'Выйти из ближнего боя',
 'avoid prepared spear frontage':'Обойти строй копейщиков',
 'clear friendly firing lane':'Выйти на свободную линию огня',
 'covered local relief under acute strain':'Отойти под прикрытием смены',
 'engage assigned frontage':'Вступить в бой на своём участке',
 'fire on observed target':'Стрелять по видимой цели',
 'follow moving front at reserve distance':'Следовать за линией наступления',
 'gain firing distance':'Выйти на дистанцию стрельбы',
 'hold behind stationary screen':'Оставаться за прикрытием пехоты',
 'hold ordered line; avoid abandoning frontage':'Удерживать линию обороны',
 'local loss of combat readiness':'Отойти и восстановить строй',
 'maintain command support':'Поддерживать командование',
 'maintain front':'Сохранять фронт',
 'no safe cavalry approach':'Выждать безопасный момент для атаки',
 'occupy nearby higher ground':'Занять высоту',
 'preserve uncommitted force':'Остаться в резерве',
 'protect flank':'Прикрыть фланг',
 'reconnoiter uncertain front':'Разведать позиции противника',
 'recover physical readiness outside contact':'Восстановить силы вне боя',
 'reserve relief via separate frontage':'Подойти на смену с фланга',
 'reserve waits for unblocked frontage':'Дождаться свободного прохода',
 'seek flank with room':'Обойти противника с фланга',
 'support threatened section':'Усилить участок под угрозой',
 'wait for infantry support on wing':'Дождаться поддержки пехоты',
 'screen missiles from cavalry':'Прикрыть стрелков от конницы',
 'reinforce contested objective':'Поддержать пехоту у цели',
 'screen threatened objective':'Прикрыть подступы к цели до прибытия пехоты',
 'hold objective core':'Удерживать центр цели',
 'secure objective core':'Занять центр цели',
 'meet cavalry in formation':'Встретить конницу сомкнутым строем',
 'engage across assigned frontage':'Атаковать на своём участке',
 'advance on traversable frontage':'Наступать по проходимой местности',
 'exploit isolated weak unit':'Атаковать ослабленный полк без поддержки',
 'keep reserve behind centre':'Оставаться позади центра',
 'support behind reserve':'Поддержать строй из тыла',
 'regain infantry support':'Вернуться под прикрытие пехоты',
 'avoid unsupported charge':'Отказаться от атаки без поддержки',
 'charge along clear approach':'Атаковать по свободному проходу',
 'avoid defended charge lane':'Избежать опасной лобовой атаки',
 'screen outside infantry frontage':'Прикрыть внешний фланг пехоты',
 'support visible engagement':'Поддержать бой огнём',
 'restore cohesion before contact':'Восстановить строй перед боем',
 'extend territorial control':'Занять свободный участок',
 'hold controlled sector':'Удерживать занятый участок',
 'recover exhausted formation before contact':'Дать полку отдых перед боем',
 'cover threatened regiment':'Усилить полк',
 'cover threatened missiles':'Прикрыть стрелков',
 'reinforce crisis':'Поддержать полк',
 'exploit weakened enemy':'Атаковать ослабленный полк противника'
};
const lookup=(t,k,other)=>Object.hasOwn(t,k)?t[k]:other;
const number=id=>'№'+(Number(id)%100+1);
function explain(reason){
 const [,key,id]=/^(.*?) #(\d+)$/.exec(reason)??[null,reason];
 return lookup(reasons,key,'Действовать по обстановке')+(id?' '+number(id):'');
}

export function reviewCommand(side,v){
 const rows=Object.entries(v.roles??{});
 const field=v.field;
 const sectors=rows.filter(([,r])=>r==='sector').map(([id])=>number(id));
 const keeper=rows.find(([,r])=>r==='objective');
 const notes=[];
 if(field?.stationary)notes.push('Полков противника на прежних позициях по двум наблюдениям — '+Number(field.stationary));
 if(field?.flankWing)notes.push('При численном перевесе выбран обход с края');
 if(keeper)notes.push('Цель закреплена за полком '+number(keeper[0]));
 if(sectors.length)notes.push('Контроль территории поручен полкам '+sectors.join(', '));
 if(field?.stalled>=2)notes.push('После остановки наступления штаб пересмотрел направление');
 const reserve=v.reserve==null?'Резерва нет':'Резерв '+number(v.reserve)+(v.committed?
  v.reservePurpose==='screen'?' прикрывает стрелков':v.reservePurpose==='objective'?' направлен к цели':v.reservePurpose==='relief'?' направлен на помощь':' введён для атаки':' остаётся в тылу');
 const posture=lookup(planNames,v.posture,'План');
 const assumptionsText=(v.assumptions??[]).map(a=>lookup(assumptions,a.kind,'манёвр')+' '+Number(a.weight).toFixed(2)).join(' · ');
 return `<h3>${side==='0'?'Синий':'Красный'} · ${posture} · ${v.changed?'новый замысел':'сохранён'}</h3>
 <p>В поле зрения — ${Number(v.observed)} · По прежним донесениям — ${Number(v.stale)}<br>${reserve}.</p>
 ${notes.length?'<p>'+notes.join('. ')+'.</p>':''}
 <details class="review-fold" data-regiment-orders><summary>Задачи полков (${rows.length})</summary>
 <table><thead><tr><th>Полк</th><th>Роль</th><th>Задача</th></tr></thead><tbody>${rows.map(([id,role])=>
  `<tr><td>${number(id)}</td><td>${lookup(roles,role,'Полк')}</td><td>${explain(v.reasons?.[id])}</td></tr>`).join('')}</tbody></table></details>
 <details class="review-fold"><summary>Варианты штаба (${v.alternatives.length})</summary>
 <p>Ожидаемые действия противника и их вес</p><p>${assumptionsText}</p>
 <table><thead><tr><th>Вариант</th><th>Крыло</th><th>Оценка</th></tr></thead><tbody>${v.alternatives.map(a=>
  `<tr><td>${lookup(planNames,a.posture,'План')}</td><td>${a.wing<0?'Левое':a.wing>0?'Правое':'Центр'}</td><td>${Number(a.score).toFixed(2)}</td></tr>`).join('')}</tbody></table></details>`;
}
