// Horology: analytic compound train, indexed escapement, energy and assembly.
export const TAU=Math.PI*2, clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const TYPES={
 pocket:{name:'Le Locle · 1894',kind:'Карманный калибр',beats:5,escape:15,teeth:[80,80,75,80],pinions:[10,10,10,8],capacity:6,pendulum:false,automatic:false},
 wrist:{name:'Neuchâtel · 1936',kind:'Наручный автомат',beats:6,escape:18,teeth:[80,80,75,80],pinions:[10,10,10,8],capacity:7,pendulum:false,automatic:true},
 clock:{name:'Vienne · 1810',kind:'Маятниковые часы',beats:1,escape:30,teeth:[96,60,60,30],pinions:[8,10,6,30],capacity:8,pendulum:true,automatic:false}
};
const POS=[[157,155],[247,155],[319,209],[319,299],[247,353]];
export const PARTS={
 case:{name:'Задняя крышка',x:0,y:0,layer:7,kind:'case'},
 screwA:{name:'Винт моста I',x:107,y:230,layer:6,kind:'screw'},
 screwB:{name:'Винт моста II',x:351,y:132,layer:6,kind:'screw'},
 bridge:{name:'Мост колёсной передачи',x:230,y:215,layer:5,kind:'bridge',blocked:['screwA','screwB']},
 balance:{name:'Регулятор',x:146,y:333,layer:4,kind:'balance',blocked:['bridge']},
 fork:{name:'Анкерная вилка',x:217,y:353,layer:3,kind:'fork',blocked:['bridge','balance']},
 barrel:{name:'Заводной барабан',x:157,y:155,layer:1,kind:'gear',index:0,blocked:['bridge']},
 center:{name:'Центральное колесо',x:247,y:155,layer:2,kind:'gear',index:1,blocked:['bridge']},
 third:{name:'Промежуточное колесо',x:319,y:209,layer:2,kind:'gear',index:2,blocked:['bridge']},
 fourth:{name:'Секундное колесо',x:319,y:299,layer:2,kind:'gear',index:3,blocked:['bridge']},
 escape:{name:'Анкерное колесо',x:247,y:353,layer:2,kind:'gear',index:4,blocked:['bridge','fork']},
 spring:{name:'Заводная пружина',x:157,y:155,layer:0,kind:'spring',blocked:['barrel']},
 jewel:{name:'Рубиновая опора',x:319,y:299,layer:1,kind:'jewel',blocked:['bridge','fourth']},
 rotor:{name:'Ротор автоподзавода',x:230,y:230,layer:6,kind:'rotor'},
};
export const TRAIN=['barrel','center','third','fourth','escape'];
export const COST={spring:36,barrel:48,center:32,third:26,fourth:26,escape:38,jewel:22,balance:58,fork:32,bridge:40,screwA:5,screwB:5,rotor:50,case:45};
export const ORDERS=[
 {id:'heritage',type:'pocket',client:'Элиза Вальтер',title:'Часы дедушки',story:'Стрелки остановились прошлой зимой. Сохраните семейный механизм.',pay:155,limit:30,original:.85,reserve:25,clean:.90,faults:{spring:{wear:.94},third:{dirt:.70}}},
 {id:'station',type:'pocket',client:'Жюль Моро',title:'Последний поезд',story:'Часы спешат и иногда замирают. Мне нужна точность.',pay:190,limit:12,original:.65,reserve:30,clean:.6,faults:{balance:{adjust:92},escape:{wear:.75}}},
 {id:'vienna',type:'clock',client:'Клара Бек',title:'Венская гостиная',story:'Маятник качается, но ход постепенно прекращается.',pay:245,limit:20,original:.75,reserve:56,clean:.75,faults:{jewel:{dirt:.96},fourth:{dirt:.85},balance:{adjust:-82}}},
 {id:'automatic',type:'wrist',client:'Анри Леруа',title:'Движение города',story:'Автоподзавод не держит запас. Корпус тоже потускнел.',pay:280,limit:20,original:.65,reserve:35,clean:.8,faults:{rotor:{wear:.95},case:{dirt:.9},spring:{wear:.48}},auto:true},
 {id:'museum',type:'pocket',client:'Музей Женева',title:'Инвентарный № 47',story:'Не уничтожайте патину без необходимости. Сохраните оригиналы.',pay:360,limit:10,original:.92,reserve:35,clean:.7,faults:{center:{dirt:.95},jewel:{dirt:.85},balance:{adjust:44}}},
 {id:'collector',type:'wrist',client:'София Рот',title:'Хронометр коллекционера',story:'Точная регулировка, уверенный запас и аккуратная отделка.',pay:440,limit:5,original:.75,reserve:40,clean:.9,faults:{spring:{wear:.87},fork:{wear:.72},balance:{adjust:-55},case:{dirt:.75}},auto:true}
];
const clone=x=>JSON.parse(JSON.stringify(x));
export function createMovement(type='pocket',faults={},design={}){
 const spec={...clone(TYPES[type]),...clone(design)},parts={};
 for(const [id,p] of Object.entries(PARTS)){
  if(id==='rotor'&&!spec.automatic)continue;
  parts[id]={installed:true,inspected:false,dirt:.08,wear:.03,oil:.75,adjust:0,original:true,fit:1,loose:false,...faults[id]};
 }
 return {type,spec,parts,turns:0,angles:{barrel:0,center:0,third:0,fourth:0,escape:0},phase:0,beats:0,elapsed:0,offset:36600,rotor:0,spent:0,polish:0};
}
export const installed=(m,id)=>!!m.parts[id]?.installed;
export function geometry(m){
 const s=m.spec;
 let phase=0;
 return TRAIN.map((id,i)=>{
  const [x,y]=POS[i], z=i===4?s.escape:s.teeth[i], pin=i===0?0:s.pinions[i-1];
  const dist=i<4?Math.hypot(POS[i+1][0]-x,POS[i+1][1]-y):0;
  const mod=i<4?2*dist/(z+s.pinions[i]):2.05;
  const pmod=i?2*Math.hypot(x-POS[i-1][0],y-POS[i-1][1])/(s.teeth[i-1]+pin):0;
  if(i){const [px,py]=POS[i-1],a=Math.atan2(y-py,x-px);phase=a+Math.PI-(Math.PI-s.teeth[i-1]*(a-phase))/pin;phase=((phase%(TAU/pin))+(TAU/pin))%(TAU/pin)}
  return {id,x,y,z,pin,r:mod*z/2,module:mod,pr:pmod*pin/2,pmod,phase};
 });
}
// Each directed mesh couples the previous wheel to the next arbor pinion.
export function graph(m){
 return TRAIN.slice(0,-1).map((a,i)=>({a,b:TRAIN[i+1],ratio:-m.spec.teeth[i]/m.spec.pinions[i],active:installed(m,a)&&installed(m,TRAIN[i+1])&&m.parts[a].fit===1&&m.parts[TRAIN[i+1]].fit===1}));
}
export function ratios(m){
 const out={barrel:1};for(const edge of graph(m))out[edge.b]=edge.active&&out[edge.a]!==0?out[edge.a]*edge.ratio:0;return out;
}
function loss(p){return .018+.075*p.dirt+.09*p.wear+.045*(1-p.oil)+(p.loose?.25:0)}
export function health(m){
 const p=m.parts,s=m.spec,r=ratios(m);
 const complete=TRAIN.every(id=>installed(m,id))&&['spring','fork','balance','jewel','bridge','screwA','screwB'].every(id=>installed(m,id))&&['screwA','screwB'].every(id=>!p[id].loose);
 const compatible=Object.values(p).every(x=>!x.installed||x.fit===1);
 const ids=[...TRAIN,'spring','fork','balance','jewel'];
 const drag=ids.reduce((sum,id)=>sum+loss(p[id]),0);
 const efficiency=Math.exp(-drag);
 const strength=clamp(1-p.spring.wear*.98), capacity=s.capacity*strength;
 const torque=(.34+.66*clamp(m.turns/Math.max(.001,capacity)))*strength*efficiency;
 const threshold=.13+p.jewel.wear*.10+p.escape.wear*.17+p.fork.wear*.10;
 const amplitude=(s.pendulum?5:300)*clamp((torque-threshold)/.38);
 const frequency=s.beats*(1+(p.balance.adjust+p.balance.wear*45+(1-efficiency)*12)/86400);
 const centerPerBeat=r.escape?Math.abs(r.center/r.escape)/(2*s.escape):0;
 const rate=(frequency*centerPerBeat*3600-1)*86400;
 const auto=!s.automatic||installed(m,'rotor')&&p.rotor.wear<.65;
 const running=complete&&compatible&&r.escape!==0&&m.turns>1e-8&&torque>threshold;
 const unstable=clamp((p.escape.wear-.28)*1.5+Math.max(0,p.fork.wear-.18)*.35+Math.max(0,p.jewel.dirt-.18)*.32);
 const stopCharge=clamp((threshold/(Math.max(.0001,strength*efficiency))-.34)/.66)*capacity;
 const barrelPerBeat=r.escape?1/(Math.abs(r.escape)*2*s.escape):0;
 const reserve=barrelPerBeat?Math.max(0,capacity-stopCharge)/(barrelPerBeat*frequency*3600):0;
 return {complete,compatible,drag,efficiency,strength,capacity,torque,threshold,amplitude,frequency,rate,running,unstable,auto,reserve,stopCharge,barrelPerBeat,ratios:r};
}
export function wind(m,turns=.35){
 if(!installed(m,'spring')||!installed(m,'barrel'))return false;
 const cap=health(m).capacity;m.turns=clamp(m.turns+turns,0,cap);return true;
}
export function shake(m){
 if(!m.spec.automatic||!health(m).auto)return false;
 m.rotor=(m.rotor+2.6)%TAU;return wind(m,.20*(1-m.parts.rotor.wear));
}
export function advance(m,dt){
 dt=clamp(dt,0,3600);const h=health(m);m.elapsed+=dt;
 if(!h.running){m.phase=0;return 0}
 // Asymmetric beat phases; damaged pivots and escapement increase missed impulses.
 const effective=h.frequency*(1-h.unstable*.10);
 const skew=h.unstable*.009,first=1+skew,second=1-skew,parity=m.beats%2;
 const start=parity?first+m.phase*second:m.phase*first;
 const t=start+dt*effective,cycles=Math.floor((t+1e-9)/2),rem=Math.max(0,t-cycles*2),nextParity=rem>=first?1:0;
 const due=cycles*2+nextParity-parity;
 const phase=nextParity?(rem-first)/second:rem/first;
 const available=Math.max(0,Math.floor((m.turns-h.stopCharge)/h.barrelPerBeat+1e-7));
 const count=Math.min(due,available);
 m.phase=due>available?0:clamp(phase);
 if(!count){if(due&&available===0)m.turns=Math.min(m.turns,h.stopCharge);return 0;}
 const delta=count*h.barrelPerBeat;
 m.turns=Math.max(0,m.turns-delta);m.beats+=count;
 for(const id of TRAIN)m.angles[id]-=delta*TAU*h.ratios[id];
 return count;
}
export function readings(m){
 const h=health(m),original=Object.values(m.parts).filter(p=>p.original).length/Object.keys(m.parts).length;
 const clean=Object.values(m.parts).reduce((s,p)=>s+1-p.dirt,0)/Object.keys(m.parts).length;
 return {...h,rate:(1+h.rate/86400)*(1-h.unstable*.10)*86400-86400,original,clean,
  seconds:m.offset+m.angles.center/TAU*3600,beatError:2*h.unstable*.009/(h.frequency*(1-h.unstable*.10))*1000,allInstalled:Object.values(m.parts).every(p=>p.installed&&!p.loose)};
}
export function blockers(m,id){
 const p=PARTS[id];if(!m.parts[id]||!p)return ['Деталь отсутствует'];
 if(id!=='case'&&installed(m,'case'))return ['Откройте крышку'];
 if(id!=='rotor'&&id!=='case'&&installed(m,'rotor'))return ['Снимите ротор'];
 const b=(p.blocked||[]).filter(k=>installed(m,k)).map(k=>PARTS[k].name);
 return b;
}
export function action(m,id,tool,arg=0){
 const p=m.parts[id];if(!p)return {ok:false,msg:'Нет детали'};
 const fail=msg=>({ok:false,msg}),ok=msg=>({ok:true,msg});
 if(tool==='inspect'){if(id!=='case'&&installed(m,'case'))return fail('Сначала откройте крышку');p.inspected=true;return ok('Осмотр под лупой завершён')}
 if(tool==='open'&&id==='case'){p.installed=!p.installed;return ok(p.installed?'Корпус закрыт':'Корпус открыт')}
 if(tool==='unwind'){m.turns=0;return ok('Пружина спущена')}
 if(tool==='screw'){
  if(PARTS[id].kind!=='screw')return fail('Отвёртка подходит к винтам моста');
  if(installed(m,'case')||installed(m,'rotor'))return fail('Освободите доступ');
  if(m.turns>1e-6)return fail('Сначала спустите пружину');
  if(!p.installed){if(!installed(m,'bridge'))return fail('Сначала установите мост');p.installed=true;p.loose=false;return ok('Винт затянут')}
  p.loose=!p.loose;return ok(p.loose?'Винт ослаблен, можно извлечь':'Винт затянут');
 }
 if(tool==='lift'){
  if(id==='case')return fail('Используйте нож для крышки');
  if(m.turns>1e-6)return fail('Сначала спустите пружину');
  const b=blockers(m,id);if(b.length)return fail('Мешает: '+b.join(', '));
  if(!p.installed)return fail('Деталь уже на лотке');
  if(PARTS[id].kind==='screw'&&!p.loose)return fail('Ослабьте винт отвёрткой');
  p.installed=false;p.loose=false;return ok('Деталь на лотке');
 }
 if(tool==='place'){
  if(p.installed)return fail('Деталь уже установлена');
  const b=blockers(m,id);if(b.length)return fail('Мешает: '+b.join(', '));
  // Reassembly dependencies: underlying components before their retainers.
  const beneath=Object.keys(PARTS).filter(k=>m.parts[k]&&(PARTS[k].blocked||[]).includes(id)&&!installed(m,k));
  if(beneath.length)return fail('Сначала установите: '+beneath.map(k=>PARTS[k].name).join(', '));
  p.installed=true;p.loose=PARTS[id].kind==='screw';return ok(p.loose?'Установлен. Затяните отвёрткой':'Деталь в посадочном месте');
 }
 if(tool==='clean'||tool==='oil'||tool==='restore'||tool==='replace'||tool==='mismatch'){
  if(p.installed&&id!=='case')return fail('Снимите деталь для обслуживания');
  if(tool==='clean'){p.dirt=clamp(p.dirt-.24);p.inspected=true;return ok('Загрязнение уменьшилось')}
  if(tool==='oil'){p.oil=.97;return ok('Опора смазана')}
  if(tool==='restore'){if(id==='spring'&&p.wear>.8)return fail('Пружина сломана: нужна замена');p.wear=Math.max(.05,p.wear-.12);p.dirt=clamp(p.dirt-.12);return ok('Поверхность восстановлена')}
  Object.assign(p,{dirt:.015,wear:.015,oil:.9,adjust:0,fit:tool==='mismatch'?0:1,original:false,inspected:true});
  return ok(tool==='mismatch'?'Установлен несовместимый размер':'Новая деталь подготовлена');
 }
 if(tool==='regulate'){
  if(id!=='balance'||!p.installed||installed(m,'case')||installed(m,'rotor'))return fail('Нужен доступ к установленному регулятору');
  p.adjust=clamp(p.adjust+arg,-1800,1800);return ok('Регулятор сдвинут');
 }
 return fail('Инструмент не подходит');
}
export function evaluate(m,o){
 const h=readings(m),checks=[
 {label:'Ход и сборка',ok:h.running&&h.allInstalled&&installed(m,'case'),value:h.running?'работает':'остановлен'},
 {label:'Точность',ok:Math.abs(h.rate)<=o.limit,value:Math.round(h.rate)+' с/сут'},
 {label:'Запас хода',ok:h.reserve>=o.reserve,value:h.reserve.toFixed(1)+' ч'},
 {label:'Оригинальные детали',ok:h.original>=o.original,value:Math.round(h.original*100)+'%'},
 {label:'Чистота',ok:h.clean>=o.clean,value:Math.round(h.clean*100)+'%'}
 ];if(o.auto)checks.push({label:'Автоподзавод',ok:h.auto,value:h.auto?'работает':'не работает'});
 return {checks,pass:checks.every(c=>c.ok),score:Math.round(100*checks.filter(c=>c.ok).length/checks.length)};
}
export function initial(){return {v:1,money:180,rep:0,done:[],collection:[],equipment:0,active:ORDERS[0].id,movement:createMovement(ORDERS[0].type,ORDERS[0].faults),lab:false,vol:{music:.24,fx:.65,ambient:.18}}}
export function validSave(s){return s&&s.v===1&&Number.isFinite(s.money)&&Array.isArray(s.done)&&Array.isArray(s.collection)&&s.movement&&TYPES[s.movement.type]&&TRAIN.every(k=>Number.isFinite(s.movement.angles?.[k])&&s.movement.parts?.[k])&&Number.isFinite(s.movement.turns)&&s.vol}
