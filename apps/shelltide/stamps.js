// One silhouette on each touch button, key cue and world marker.
const marks={
  jump:'M4 21H20M12 16V3M5 10L12 3L19 10',
  boost:'M5 17L12 11L19 17M5 10L12 4L19 10M12 12V21',
  dash:'M9 5L15 12L9 19M15 5L21 12L15 19M2 12H9M4 8H6M4 16H6',
  claw:'M7 20L4 16Q-1 7 10 3L9 11L16 5Q22 14 13 17L11 21ZM8 16L13 17M15 17L18 21M16 14L21 17',
  sail:'M2 7L22 3L17 20L11 14L7 18L6 11ZM6 11L22 3L11 14M7 18L11 14',
  envelope:'M2 5H22V19H2ZM2 6L12 14L22 6M3 18L9 12M21 18L15 12',
  box:'M3 7L12 3L21 7V17L12 21L3 17ZM3 7L12 11L21 7M12 11V21M8 5L16 9V13',
  send:'M2 8H18L14 4M18 8L14 12M22 16H6L10 12M6 16L10 20',
  socket:'M12 2V15M7 10L12 15L17 10M3 14V20H21V14',
  lever:'M5 20H19M7 19Q12 11 17 19M11 15L15 8M16 8A3 3 0 1 1 16.1 8M4 12Q4 6 9 4M4 12L2 9M4 12L7 9',
  foot:'M8 14Q4 15 4 10Q4 5 8 5T11 12L10 14ZM6 18L9 18M17 11Q13 11 13 6Q14 2 17 2T20 9L20 11ZM16 15L19 15',
  sun:'M12 7A5 5 0 1 1 11.99 7M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
  note:'M9 17V6L20 3V15M9 16C5 13 1 17 4 20C6 22 10 20 9 16M20 14C16 11 12 15 15 18C17 20 21 18 20 14M9 10L20 7',
  buoy:'M12 2A10 10 0 1 1 11.99 2M12 8A4 4 0 1 1 11.99 8M5 5L9 9M19 5L15 9M5 19L9 15M19 19L15 15',
  pull:'M4 18L18 4M10 4H18V12M3 13V20H10',
  star:'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',
  pearl:'M5 12A7 7 0 1 1 5.01 12M9 10Q10 8 13 8M3 3V7M1 5H5M20 17V22M17.5 19.5H22.5',
  flag:'M5 21V3Q8 1 13 4T21 4V14Q17 16 13 13T5 13',
  aim:'M5 12A7 7 0 1 1 5.01 12M2 12H8M16 12H22M12 2V8M12 16V22',
  eye:'M2 12Q12-2 22 12Q12 26 2 12ZM9 12A3 3 0 1 1 9.01 12',
  ok:'M4 13L10 19L21 5',
  pause:'M8 6V18M16 6V18',
  next:'M5 12H19M13 6L19 12L13 18',
  skip:'M5 6L14 12L5 18ZM18 6V18',
  up:'M12 21V3M5 10L12 3L19 10',
  down:'M12 3V21M7 16L12 21L17 16',
  across:'M3 12H21M8 7L3 12L8 17M16 7L21 12L16 17',
  height:'M12 3V21M7 8L12 3L17 8M7 16L12 21L17 16',
  pair:'M2 10L8 14L12 11L16 14L22 10M6 21L12 16L18 21M6 3A3 3 0 1 1 5.99 3M18 3A3 3 0 1 1 17.99 3',
  net:'M3 21L10 14M8 12L12 16L20 12Q24 8 19 4Q15 1 12 4ZM12 4L19 12M9 9L15 15M10 14L20 5',
  brake:'M6 18V9Q6 7 8 7T10 9V4Q12 1 13 4V9L14 5Q16 3 17 6V10Q20 6 20 11L19 18L16 22H10L3 14Q2 12 4 12',
  ring:'M12 2A10 10 0 1 1 11.99 2M12 6V12L16 15',
  boat:'M2 14H22L19 19H5ZM11 14V3L20 11H11M8 6L4 11H8',
  spiral:'M20 17Q23 10 18 6C12 0 2 5 3 13Q4 22 13 20C21 18 19 9 13 9Q7 9 9 14Q10 16 13 14',
  move:'M2 12H22M12 2V22M5 9L2 12L5 15M19 9L22 12L19 15M9 5L12 2L15 5M9 19L12 22L15 19',
  wave:'M2 9Q5 6 9 9T16 9T22 9M2 15Q5 12 9 15T16 15T22 15'
}
export const stamp=(name,cls='')=>'<svg aria-hidden="true" class="stamp '+cls+'" viewBox="0 0 24 24"><path d="'+(marks[name]||marks.claw)+'"/></svg>'


// The noun on a control is kept in its accessible name and in help.
const actions={
  'Повернуть':'spiral','Ударить':'claw','Клешня':'claw','Подсадить':'boost','Выше!':'boost','Прыжок':'jump','Поворот':'spiral','Рывок':'dash','Спасти':'buoy','Выручить':'buoy',
  'Подтянуть':'pull','Взять':'box','Передать':'send','Вставить':'socket','Пас':'send','Рычаг':'lever','Свет':'sun',
  'Всплыть':'up','Нырнуть':'down','Поднять':'up','Опустить':'down','Парус':'sail','Стопор':'brake','Якорь':'brake','Бросить':'buoy',
  'Точнее':'aim','Сачок':'net','Тормоз':'brake','Укрыться':'spiral','Стук':'note','Эхо':'wave','Открыть':'eye',
  'Замок':'aim','Держать':'brake','Подхват':'pull','Удар':'claw'
}
export const actionMark=name=>actions[name]||'claw'
// Font fallbacks draw a tiny hairline for ○ on some controllers' prompts.
// Keep the same mark in the accessible button label and inside each key.
const shapes={'×':'M2 2L12 12M12 2L2 12','□':'M2 2H12V12H2Z','○':'M7 1.5A5.5 5.5 0 1 0 7.01 1.5Z'}
export function keyCap(key){
  const shape=shapes[key]
  const face=shape?'<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" style="vertical-align:-.2em" fill="none" stroke="currentColor" stroke-width="2"><title>'+key+'</title><path d="'+shape+'"/></svg>':key
  return '<kbd>'+face+'</kbd>'
}
const microsoft=['A','X','B'],sony=['×','□','○']
export function keysFor(i,pad,roam,dash=false){
  if(!pad)return roam?i?['Enter','R Shift','/']:['Пробел','E','Q']:i?['Enter','Shift']:['E','Q']
  const keys=pad==='ps'?sony:microsoft
  return roam?keys:[keys[dash?2:0],keys[1]]
}


// Compact two-sided score. The game supplies a gesture per seat, apart
// from its complete, localised objective used by the guide.
export function duetMarks(task,run,input,settings){
  const cue=settings.guided?null:run?.cue
  task.classList.toggle('pictorial',!!cue)
  const strip=task.querySelector('output')
  if(!cue){strip.hidden=true;return}
  const [left,count,right]=cue
  function token(name,i){
    const icon=['←','↖','↑','↗','→','↘','↓','↙'].indexOf(name)
    const key=name==='act'?0:name==='alt'?1:-1
    const verb=key===0?run.act:key===1?run.alt:null
    const text=verb&&!settings.touch?keyCap(keysFor(i,input.pad(i),false,run.dash)[key]):''
    const sign=icon>=0?stamp('next','d'+icon):stamp(verb?actionMark(verb):name==='✓'?'ok':name==='…'?'ring':name)
    return '<i class="'+(i?'blue':'red')+(name?'':' idle')+'">'+(name?sign:'')+text+'</i>'
  }
  strip.hidden=false
  const html=token(left,0)+'<span>'+count+'</span>'+token(right,1)
  if(strip.dataset.last!==html){strip.innerHTML=html;strip.dataset.last=html}
}
