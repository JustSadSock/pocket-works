// Authoritative, JSON-safe local simulation. One command resolves a whole
// chain of impulses. A rejected input never advances enemies or the tide.
import { locations } from './levels.js';

const direction = { left:[-1,0], right:[1,0], up:[0,-1], down:[0,1] };
const currents = { '<':[-1,0], '>':[1,0], '^':[0,-1], v:[0,1] };
const species = {u:'urchin',e:'eel',g:'gull',S:'seal',D:'bell',K:'collector'};
const boss = e => ['seal','bell','collector'].includes(e.kind);
const here = (p,x,y) => p.x === x && p.y === y;
const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const on = (s,x,y) => s.map[y]?.[x] ?? ' ';
const beneath = (s,p) => on(s,p.x,p.y);
const occupant = (list,x,y) => list.find(p => here(p,x,y));
const houseAt = (s,p) => occupant(s.houses,p.x,p.y);
const mirror = c => c === '/' || c === '\\';
const housesReady = s => s.pads.every(p => houseAt(s,p)?.id === p.id);
const lit = s => s.lit.length === s.targets.length;
const enemiesLeft = s => s.enemies.some(boss);
const book = ['Луша','Тюк'];
const place = (s,x,y,c) => {
  const row = s.map[y];
  s.map[y] = row.slice(0,x)+c+row.slice(x+1);
};

// One-cell open sea gaps between a launch lip and its landing. The rear
// crab braces on dry ground while the leading crab rides the current or ice.
const launches = {
  13:[4,4,0,-1,0], 15:[2,4,0,-1,0], 17:[4,2,1,0,0], 21:[4,4,-1,0,0],
  37:[5,3,0,-1,1], 39:[4,3,-1,0,1], 40:[4,2,1,0,0], 41:[3,2,1,0,0], 42:[4,4,0,-1,1],
};

export function create(index) {
  const {title,hint,rows} = locations[index];
  const s = {
    index,title,hint,map:[],players:[],houses:[],enemies:[],
    danger:[],beams:[],lit:[],buttons:[],pads:[],targets:[],lights:[],
    won:false, secret:false, open:false, pearls:0, turn:0, event:'', goal:'',
    lip:launches[index+1]||null, sluice:[16,20,23].includes(index+1),
    stitches:({73:1,74:1,75:1,78:1,80:2,82:1,83:1})[index+1]||0,
    next:index>=48 && index<60 ? index%2 : -1,
  };
  const width = Math.max(...rows.map(r=>r.length));
  s.map = rows.map((row,y)=>[...row.padEnd(width,' ')].map((c,x) => {
    if (c==='1' || c==='2') {
      const i = Number(c)-1;
      s.players[i] = {x,y,house:i,stuck:false};
      return '.';
    }
    if (species[c]) {
      s.enemies.push({x,y,kind:species[c],id:s.enemies.length,dx:1});
      return '.';
    }
    if (c==='L') s.lights.push({x,y});
    if (c==='O') s.targets.push({x,y});
    if (c==='o') s.buttons.push({x,y});
    if (c==='a' || c==='b') s.pads.push({x,y,id:Number(c==='b')});
    if (c==='*') s.pearls++;
    return c===';' ? '\\' : c;
  }).join(''));
  refresh(s);
  return s;
}

function trace(s) {
  // Light is transmitted by one crab on the mirror and caught by the other.
  // Like an exposed photograph, each receiver keeps its image after they leave.
  s.beams = []; s.rays = []; s.lit = s.lit.slice();
  for (let {x,y} of s.lights) {
    let dx=1, dy=0;
    const seen = new Set();
    const path=[];
    for (;;) {
      x+=dx; y+=dy;
      const c = on(s,x,y);
      const key = ((y*16+x)*9)+3*dy+dx;
      if (c===' ' || c==='#' || c==='L' || seen.has(key)) break;
      seen.add(key);
      s.beams.push({x,y,dx,dy});
      if (mirror(c)) path.push({x,y});
      if (c==='O' && !occupant(s.lit,x,y)) {
        const source=path.length ? path : [{x:x-dx,y:y-dy}];
        const catcher=occupant(s.players,x,y);
        if (catcher && !catcher.stuck && source.some(m=>{
          const p=occupant(s.players,m.x,m.y);
          return p && !p.stuck;
        })) {
          s.lit.push({x,y});
          s.event='mirror';
        } else s.rays.push({x,y,source:source.slice()});
      }
      if (c==='/') [dx,dy]=[-dy,-dx];
      if (c==='\\') [dx,dy]=[dy,dx];
    }
  }
}

function forecast(s) {
  s.danger=[];
  function mark(x,y) {
    const c = on(s,x,y);
    if (c===' ' || c==='#' || (c==='|' && !s.open) || occupant(s.houses,x,y)) return false;
    if (!occupant(s.danger,x,y)) s.danger.push({x,y});
    return true;
  }
  for (const {kind,x,y} of s.enemies) {
    if (kind==='eel' || kind==='collector') {
      for (const [dx,dy] of Object.values(direction)) {
        if (dy && kind==='eel') continue;
        for (let d=1; mark(x+dx*d,y+dy*d); d++) {
          if (occupant(s.enemies,x+dx*d,y+dy*d)) break;
        }
      }
    }
    if (kind==='gull' || kind==='urchin') {
      for (const [dx,dy] of Object.values(direction))
        if (!dx || kind==='urchin') mark(x+dx,y+dy);
    }
    if (kind==='bell') {
      const r = 1+s.turn%3;
      for (let ax=-r;ax<=r;ax++) {
        const ay=r-Math.abs(ax);
        mark(x+ax,y-ay); mark(x+ax,y+ay);
      }
    }
    if (kind==='seal') {
      const [dx,dy] = [[1,0],[0,1],[-1,0],[0,-1]][s.turn%4];
      for (let n=1;mark(x+n*dx,y+n*dy);n++) { /* swept customs beam */ }
    }
  }
  for (let y=0;y<s.map.length;y++) {
    for (let x=s.map[y].indexOf('X');x>=0;x=s.map[y].indexOf('X',x+1)) mark(x,y);
  }
}

// Short contextual instructions cover only the first encounter with a rule.
// Subsequent boards keep the current objective and leave details in help().
function teach(s) {
  switch (s.index) {
    case 2: if (s.players.some(p=>p.house!==-1)) return 'Снимите дома перед узкими лазами'; break;
    case 3: if (s.players[0].house===0 && s.players[1].house===1) return 'Подойдите вплотную и обменяйтесь домами'; break;
    case 4: if (!s.open) return 'Оставьте дом на круглой плите'; break;
    case 5: if (!s.houses.length) return 'Шагните в домике на мель. Получится мост'; break;
    case 6: if (!s.secret && s.turn<5) return 'Звезду можно забрать по пути'; break;
    case 7: if (s.houses.some(h=>beneath(s,h)==='~')) return 'Заберите мост с берега без дома'; break;
    case 12: if (s.turn<5) return 'Белый дом тормозит, жёлтый плывёт'; break;
    case 24: if (s.enemies.length===2) return 'Тараньте ежей белой раковиной'; break;
    case 25: if (s.map.some(r=>r.includes('X')) && s.turn<7) return 'Тюк, пролезь к сети через лаз'; break;
    case 26: if (s.turn<7) return 'Снятый дом перекроет ток угря'; break;
    case 28: if (s.turn<4) return 'Чайка ловит сверху и снизу'; break;
    case 36: if (s.turn<5) return 'На льду белая раковина не скользит'; break;
    case 60: if (!lit(s) && !s.rays.length) return 'Встаньте на зеркало и поверните луч'; break;

    case 95: if (s.houses.filter(h=>beneath(s,h)==='~').length<2) return 'Постройте улицу из двух крыш'; break;
  }
}

function refresh(s) {
  // Sew a seam between two loaded ends. The pair chooses which cracks to
  // reinforce and which ones to surrender to the sea in order to progress.
  if (s.stitches && s.players.every(p=>!p.stuck && beneath(s,p)==='!')) {
    for (const p of s.players) place(s,p.x,p.y,'.');
    s.stitches--;
    s.event='gate';
  }
  // A pair of manual sluice handles drains the shallows for the whole
  // crossing. The crabs keep their homes and the route stays open.
  if (s.sluice && s.players.every(p=>!p.stuck && beneath(s,p)==='o')) {
    s.map=s.map.map(row=>row.replace(/[o~]/g,'.'));
    s.buttons=[];
    s.sluice=false;
    s.drained=true;
    s.event='gate';
  }
  trace(s);
  const pressed = s.buttons.every(p=>houseAt(s,p) || occupant(s.players,p.x,p.y));
  s.open = !s.sluice && pressed && !s.stitches && lit(s) && (s.drained || s.buttons.length>0 || housesReady(s));
  forecast(s);
  s.won = s.players.every((p,i)=>!p.stuck && beneath(s,p)==='AB'[i]) &&
    !s.sluice && !s.stitches && !s.pearls && !enemiesLeft(s) && lit(s) && housesReady(s) &&
    (s.index!==95 || s.houses.filter(h=>beneath(s,h)==='~').length===2);
  const stuck = s.players.findIndex(p=>p.stuck);
  const instruction=teach(s);
  if (stuck>=0) {
    s.goal = s.players.every(p=>p.stuck) ? 'Оба в сетях. Отмените последний ход' :
      book[1-stuck]+', подойди вплотную и освободи друга';
  } else if (s.missed) {
    s.goal='Не тот берег. Отмените разгон';
  } else if (instruction) {
    s.goal=instruction;
  } else if (s.sluice) {
    s.goal='Спустите воду. По раку на каждую плиту';
  } else if (s.lip) {
    const [x,y,dx,dy,flyer]=s.lip;
    const toward=dx ? (dx>0?'→':'←') : (dy>0?'↓':'↑');
    s.goal=!here(s.players[flyer],x,y) ? book[flyer]+(s.index<36?', на стрелку у разрыва ':', на край льда у разрыва ')+toward :
      !occupant(s.players,x-dx,y-dy)? book[1-flyer]+', встань позади друга '+toward : book[1-flyer]+', разгони друга через пролив';
  } else if (s.stitches) {
    const available=s.map.join('').split('!').length-1;
    s.goal=available<s.stitches*2 ? 'Не хватает трещин. Отмените обвал' :
      'Встаньте на две трещины вместе · швов '+s.stitches;
  } else if (s.rays.length) {
    s.goal='Один на зеркале в луче, второй на приёмнике';
  } else if (s.pearls) {
    s.goal=(s.next===-1?'Соберите жемчуг':book[s.next]+', твоя жемчужина')+' · осталось '+s.pearls;
  } else if (!lit(s)) {
    s.goal='Направьте свет на приёмник';
  } else if (s.buttons.length && !s.open && s.map.some(r=>r.includes('|'))) {
    s.goal='Прижмите плиты, чтобы открыть ворота';
  } else if (!housesReady(s)) {
    s.goal='Оставьте дома на причалах их цвета';
  } else if (enemiesLeft(s)) {
    const kind = s.enemies.find(boss).kind;
    s.goal=kind==='bell' ? 'Окружите Динь без домов · дуэт' :
      kind==='seal' ? 'Зайдите с двух сторон в чужих домах' : 'Окружите Сборщика с двух сторон';
  } else {
    s.goal='Луша на красный, Тюк на синий причал';
  }
}

function flank(s) {
  const [a,b] = s.players;
  return s.enemies.find(e=>{
    if (distance(e,a)!==1 || distance(e,b)!==1) return false;
    if (!boss(e)) return true;
    if (e.kind==='bell') return a.house===-1 && b.house===-1;
    if (!(a.x===b.x || a.y===b.y)) return false;
    if (e.kind==='seal') return a.house===1 && b.house===0;
    return housesReady(s) && lit(s);
  });
}

function grab(s,p) {
  if (['~',':'].includes(beneath(s,p))) return;
  return houseAt(s,p) || (p.house===-1 && s.houses.find(h=>
    beneath(s,h)==='~' && distance(h,p)===1 && !occupant(s.players,h.x,h.y)));
}
function label(s,i) {
  const p=s.players[i], other=s.players[1-i];
  if (s.won || p.stuck) return {act:'',alt:''};
  const adj = distance(p,other)===1;
  const h=grab(s,p);
  const act = h ? (p.house!==-1?'Сменить':beneath(s,h)==='~'?'Забрать мост':'Надеть') :
    p.house!==-1 && !houseAt(s,p) && beneath(s,p)!=='~' ? 'Снять' : '';
  const alt = adj && other.stuck ? 'Выручить' :
    !other.stuck && flank(s) ? 'Дуэт' :
    s.lip && here(other,s.lip[0],s.lip[1]) && here(p,s.lip[0]-s.lip[2],s.lip[1]-s.lip[3]) ? 'Разгон' :
    mirror(beneath(s,p)) ? 'Повернуть' :
    adj && p.house!==other.house && beneath(s,p)!==':' && beneath(s,other)!==':' ? 'Обмен' : '';
  return {act,alt};
}
export function actions(s,i) { return label(s,i); }

function act(s,i,key) {
  const p=s.players[i], q=s.players[1-i];
  const action=label(s,i)[key];
  if (!action) return false;
  if (key==='act') {
    const h=grab(s,p);
    if (h) s.houses.splice(s.houses.indexOf(h),1);
    if (p.house!==-1) s.houses.push({x:p.x,y:p.y,id:p.house});
    p.house=h?h.id:-1;
    s.event=h?'take':'drop';
  } else if (action==='Выручить') {
    q.stuck=false;
    if (beneath(s,q)==='X') place(s,q.x,q.y,'.');
    s.event='rescue';
  } else if (action==='Дуэт') {
    const e=flank(s);
    s.enemies.splice(s.enemies.indexOf(e),1);
    s.event='fight';
  } else if (action==='Разгон') {
    const [x,y,dx,dy]=s.lip;
    q.x=x+2*dx; q.y=y+2*dy;
    s.missed=1-i!==s.lip[4];
    s.lip=null;
    s.event='slide';
  } else if (action==='Повернуть') {
    place(s,p.x,p.y,beneath(s,p)==='/'?'\\':'/');
    s.event='mirror';
  } else {
    [p.house,q.house]=[q.house,p.house];
    s.event='swap';
  }
  return true;
}

function walk(s,i,move) {
  const p=s.players[i], q=s.players[1-i];
  let [dx,dy]=direction[move];
  const visited=new Set();
  let n = 0;
  for (;;) {
    const x=p.x+dx, y=p.y+dy;
    const c=on(s,x,y), h=occupant(s.houses,x,y);
    if (c===' ' || c==='#' || c==='L' || (c==='|' && !s.open) ||
        (c===':' && p.house!==-1) || (c==='~' && !h && p.house===-1) ||
        here(q,x,y) || visited.has(y*16+x)) break;
    const enemy=occupant(s.enemies,x,y);
    if (enemy) {
      if (enemy.kind!=='urchin' || p.house!==0) break;
      s.enemies.splice(s.enemies.indexOf(enemy),1);
      s.event='fight';
    }
    visited.add(y*16+x);
    if (beneath(s,p)==='!') place(s,p.x,p.y,'~');
    p.x=x; p.y=y;
    n++;
    if (c==='~' && !h) {
      s.houses.push({x,y,id:p.house});
      p.house=-1;
      s.event='drop';
    }
    if (c==='*' && (s.next===-1 || s.next===i)) {
      s.pearls--; place(s,x,y,'.'); s.event='pearl';
      if (s.next!==-1) s.next=1-i;
    }
    if (c==='+') { s.secret=true; place(s,x,y,'.'); s.event='secret'; }
    if (p.house===-1 && !h && occupant(s.danger,x,y)) {
      p.stuck=true;
      s.event='hit';
      break;
    }
    if (p.house===0) break;
    if (currents[c]) [dx,dy]=currents[c];
    else if (c!=='=') break;
  }
  if (n>1 && !s.event) s.event='slide';
  return n!==0;
}

function patrol(s) {
  for (const e of s.enemies) if (e.kind==='gull') {
    const safe = x=>on(s,x,e.y)==='.' && !occupant(s.players,x,e.y)
      && !occupant(s.enemies,x,e.y) && !occupant(s.houses,x,e.y);
    if (!safe(e.x+e.dx)) e.dx=-e.dx;
    if (safe(e.x+e.dx)) e.x+=e.dx;
  }
}

export function step(state,i,move) {
  if (state.won || (i!==0 && i!==1) || state.players[i].stuck) return state;
  const s={...state, map:state.map.slice(), event:'',
    players:state.players.map(p=>({...p})), houses:state.houses.slice(),
    enemies:state.enemies.map(e=>({...e}))};
  if (move==='act' || move==='alt') {
    if (!act(s,i,move)) return state;
  } else if (!Object.hasOwn(direction,move) || !walk(s,i,move)) return state;
  s.turn++;
  patrol(s);
  refresh(s);
  s.event=s.won?'win':s.event || (!state.open && s.open?'gate':'move');
  return s;
}

export function help(s) {
  const terrain=locations[s.index].rows.join('');
  const rules=[
    'Каждый ведёт своего рака. Луше нужен красный причал, Тюку синий. Шагать можно в любом порядке.',
    'Снимите дом, чтобы оставить его под собой. Встаньте на дом и наденьте. Соседи могут сразу обменяться домами.'
  ];
  if (terrain.includes(':')) rules.push('В узкий лаз пролезает только рак без дома.');
  if (terrain.includes('*')) rules.push(s.next===-1 ? 'Подберите весь жемчуг по пути.' :
    'Эхо почты принимает жемчуг строго по очереди. Кто идёт первым, видно в цели. На чужую жемчужину можно наступить, но забрать её сможет только напарник.');
  if (terrain.includes('+')) rules.push('Звезда — необязательная находка. Её может забрать любой из вас.');
  if (s.lip) rules.push('Трамплин у разрыва. Первый встаёт на край, второй прямо за ним. Второй выбирает «Разгон», и первый перелетает пролив с домом или без него. Улететь обратно нельзя. Подсказка объяснит, кому лететь.');
  if (s.sluice) rules.push('На пристани две ручки водоспуска. Встаньте одновременно на две круглые плиты. Вода уйдёт, открыв дорогу. Домами ручки не повернуть.');
  else if (s.buttons.length) rules.push('Для прохода через ворота одновременно прижмите все круглые плиты собой или домом. Когда последний уйдёт с плиты, ворота закроются.');
  if (s.pads.length) rules.push('Оставьте белый дом на белой площадке, жёлтый на жёлтой. Дом нужно снять.');
  if (/[~!]/.test(terrain)) rules.push('Шаг на мель превращает дом в мост для двоих. С берега без дома можно вернуть пустой соседний мост. Глубокое море непроходимо.');
  if (/[<>^v]/.test(terrain)) rules.push('Течение несёт по стрелкам. Белая раковина работает как якорь.');
  if (terrain.includes('=')) rules.push('На льду скользите до препятствия. В белом доме вы идёте по шагу. Напарник тоже может служить упором.');
  if (s.stitches) rules.push('Скрепите шов. Когда оба стоят на разных трещинах, обе плиты укрепляются навсегда. Выбирайте опоры так, чтобы освободить путь товарищу.');
  if (terrain.includes('!')) rules.push('Стоит сойти с треснувшей плиты, и она станет мелью. Подготовьте обратный путь.');
  if (s.lights.length) rules.push('Маяк светит вправо. Поверните зеркало, чтобы луч дошёл до круглого приёмника. Один остаётся на зеркале в луче, другой ловит свет на приёмнике. Зажжённые кристаллы не гаснут.');
  if (/[uegSDKX]/.test(terrain)) rules.push('Без дома на опасной клетке вы попадёте в сеть. Напарник может освободить вас с любой соседней по стороне клетки. Входите в опасную зону в доме или по мосту.');
  if (/[ueg]/.test(terrain)) rules.push('Встаньте вдвоём вплотную к противнику и сыграйте дуэт. Можно просто обойти.');
  if (terrain.includes('u')) rules.push('Ёж колет с четырёх сторон. Его можно сдвинуть тяжёлой белой раковиной.');
  if (terrain.includes('e')) rules.push('Угорь бьёт по горизонтали. Снятый дом заслоняет от разряда.');
  if (terrain.includes('g')) rules.push('Чайка после каждого хода летит вдоль ряда и ловит сверху и снизу.');
  if (terrain.includes('S')) rules.push('У Нерпы луч поворачивается на каждом ходу. Поменяйтесь домами, встаньте с противоположных сторон вплотную и сыграйте дуэт.');
  if (terrain.includes('D')) rules.push('Динь пускает кольца сетей. Подойдите вплотную к ней с любых двух сторон, снимите оба дома и сыграйте дуэт.');
  if (terrain.includes('K')) rules.push('Зажгите приёмники и оставьте дома на своих площадках, если они есть. Встаньте по разные стороны Сборщика вплотную и сыграйте дуэт.');
  if (s.index===95) rules.push('На финальном причале оба дома должны остаться в воде. Передайте второй дом товарищу с берега, когда он уже стоит на мосту.');
  return rules.join('\n\n');
}
