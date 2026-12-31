const months = 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
const stamp = d => d.slice(8,10) + '.' + d.slice(5,7);
const number = n => n.toLocaleString('ru-RU');
const soundTime = s => Math.floor(s / 3600) + ' ч ' + Math.floor(s % 3600 / 60) + ' мин';
const entries = map => Object.entries(map).sort((a,b) => b[1] - a[1]);
const tally = (map,key) => map[key] = (map[key] || 0) + 1;
const isMessage = m => m?.type === 'message' && /^20\d\d-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d/.test(m.date);
const clean = (v,n=100) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n) : '';
const seconds = m => Number.isFinite(m.duration_seconds) ? Math.max(0, Math.min(m.duration_seconds,604800)) : 0;
const plain = value => clean(Array.isArray(value) ? value.map(p => typeof p === 'string' ? p : p?.text).join('') : value, 1000);
export function availableYears(data) {
  if (!data || data.type !== 'personal_chat' || !Array.isArray(data.messages))
    throw Error('Нужен JSON одного личного чата из Telegram Desktop.');
  const years = new Set();
  for (const m of data.messages) if (isMessage(m)) years.add(m.date.slice(0,4));
  if (!years.size) throw Error('В этом чате нет сообщений с датами. Проверьте период экспорта.');
  return [...years].sort().reverse();
}
export function telegram(data, year) {
  if (!availableYears(data).includes(year)) throw Error('Нет сообщений за этот год.');
  const authors = new Map(), days = {}, hours = {}, dates = new Set();
  const rows = months.map(() => ({count:0,photos:0,voice:0,days:new Set(),authors:[0,0],laugh:0,heart:0}));
  let calls = 0, voice = 0, photos = 0, count = 0, voiceCount = 0, laughs = 0, hearts = 0;
  for (const msg of data.messages) {
    if (typeof msg?.date !== 'string' || !msg.date.startsWith(year + '-')) continue;
    if (msg.type === 'service' && msg.action === 'phone_call') calls += seconds(msg);
    if (!isMessage(msg)) continue;
    const date = msg.date.slice(0,10), hour = msg.date.slice(11,13), month = +date.slice(5,7) - 1;
    const key = msg.from_id || msg.from || '?';
    if (!authors.has(key)) authors.set(key,clean(msg.from,28) || 'Без имени');
    if (authors.size > 2) throw Error('Билет рассчитан на двоих. Выберите личный чат.');
    const row = rows[month], who = [...authors.keys()].indexOf(key);
    count++; row.count++; row.authors[who]++;
    row.days.add(date); dates.add(date);
    tally(days,date); tally(hours,hour);
    if (msg.photo) { photos++; row.photos++; }
    if (msg.media_type === 'voice_message') { voice += seconds(msg); voiceCount++; row.voice++; }
    const t = plain(msg.text);
    if (msg.forwarded_from || msg.forwarded_from_id) continue;
    if (/(?:[ах]{5,}|[ha]{5,}|😂|🤣)/iu.test(t)) { row.laugh++; laughs++; }
    if (/❤|💕|💞|💖|💗|💘|💓|🩷|💝|♥/u.test(t)) { row.heart++; hearts++; }
  }
  const names = [...authors.values()];
  const [peak,record] = entries(days)[0], [hour,atHour] = entries(hours)[0];
  const chart = rows.map(r => r.count);
  const pages = [{ label:'Отправление', title:'Два места у окна', value:year, note:names.join('  &  '),
    body:'Январь — Декабрь', mon:1, facts:[] },
    {label:'Весь год',title:number(count),value:dates.size + ' дн.',note:'сообщений за ' + year + ' год',mon:1,
      body:'Самая оживлённая дата — ' + stamp(peak) + '. За этот день в чате ' + number(record) + ' сообщений.',
      facts:[['Час пик',hour + ':00 — ' + hour + ':59'],['За этот час по всем дням',number(atHour)],['Фотографии',number(photos)],['Голосовые',number(voiceCount)]]}];
  rows.forEach((r,i) => {
    if (!r.count) return;
    const facts = names.map((name,k) => [name,number(r.authors[k])]);
    facts.push(['Дней с перепиской',String(r.days.size)],['Фото  /  голосовые',r.photos+'  /  '+r.voice],['Смех  /  сердца в тексте',r.laugh+'  /  '+r.heart]);
    pages.push({label:months[i],title:months[i],mon:i+1,value:number(r.count),note:'сообщений в чате',
      body:'Самый активный день месяца — ' + stamp(entries(days).find(([d]) => +d.slice(5,7)===i+1)[0]) + '.',facts});
    if (i===5 && (calls || voice)) pages.push({label:'За год · голос',title:'Время на линии',mon:6,value:soundTime(calls),
      note:'в звонках один на один',body:'Ещё ' + soundTime(voice) + ' — в голосовых сообщениях.',facts:[['Голосовые',number(voiceCount)],['По длительности из экспорта','часы и минуты']]});
  });
  pages.push({label:'Прибытие',title:'Год на двоих',value:year,note:names.join('  &  '),mon:12,body:'Ваш час пик — с ' + hour + ':00 до ' + hour + ':59. За год в этот час пришло ' + number(atHour) + ' сообщений.',
    facts:[['Всего сообщений',number(count)],['Со смехом',number(laughs)],['С сердцем',number(hearts)],['Голосовые',soundTime(voice)],['Звонки',soundTime(calls)]]});
  return {format:'rail-diary-1', year, pages, chart, key: year + '-' + count + '-' + record};
}
export function ticket(input) {
  const bad = () => { throw Error('Билет повреждён. Выберите исходный файл .json.'); };
  if (input?.format !== 'rail-diary-1' || !/^20\d\d$/.test(input.year) || !Array.isArray(input.pages) ||
      input.pages.length < 2 || input.pages.length > 60 || !Array.isArray(input.chart) || input.chart.length !== 12 ||
      input.chart.some(n => !Number.isSafeInteger(n) || n < 0)) bad();
  const pages = input.pages.map(p => {
    if (!p || !clean(p.title) || !clean(p.label) || !Number.isInteger(p.mon) || p.mon < 1 || p.mon > 12) bad();
    function pairs(value,n) {
      if (!Array.isArray(value)) return [];
      return value.filter(t => Array.isArray(t) && t.length === 2).slice(0,n).map(([a,b]) => [clean(a,38),clean(b,180)]);
    }
    let photo = '';
    if (p.photo) {
      if (typeof p.photo !== 'string' || p.photo.length>2500000 || !/^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(p.photo)) bad();
      photo = p.photo;
    }
    return {label:clean(p.label,45),title:clean(p.title,80),mon:p.mon,value:clean(p.value,30),note:clean(p.note,110),
      rose:p.rose===true, reveal: Array.isArray(p.reveal) && Number.isInteger(p.reveal[1]) && p.reveal[1]>0 ? [clean(p.reveal[0],35),p.reveal[1]] : null,
      body:clean(p.body,340),facts:pairs(p.facts,8),quotes:pairs(p.quotes,5),photo,caption:clean(p.caption,85)};
  });
  return {format:'rail-diary-1',key:clean(input.key,60),year:String(input.year),chart:input.chart,pages};
}
