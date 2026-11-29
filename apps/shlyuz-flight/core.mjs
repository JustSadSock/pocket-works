export const LEVELS=[
{id:'first',name:'Первый подъём',n:1,levels:[0],left:1,right:0,budget:1,brief:'Проведи первую баржу к верхней пристани.'},
{id:'return',name:'Обратный груз',n:1,levels:[1],left:1,right:1,budget:1,brief:'Начни с подходящей баржи, чтобы сэкономить воду.'},
{id:'rush',name:'Две очереди',n:1,levels:[0],left:2,right:2,budget:2,brief:'Чередуй направления: четыре судна, два наполнения.'},
{id:'stairs',name:'Лестница',n:2,levels:[0,0],left:1,right:1,budget:2,brief:'Два шлюза и одна промежуточная стоянка.'},
{id:'crossing',name:'Узкий бьеф',n:2,levels:[1,0],left:2,right:2,budget:4,brief:'Не заблокируй встречные суда на промежуточной стоянке.'},
{id:'drought',name:'Маловодье',n:2,levels:[1,1],left:3,right:2,budget:6,brief:'Пять судов, ограниченный запас воды. Планируй вперёд.'}];
export function initial(l){return {levels:[...l.levels],slots:Array(2*l.n-1).fill(0),left:l.left,right:l.right,up:0,down:0,spent:0,turn:0};}
export function height(s,p){return p%2===0?p/2:Math.floor(p/2)+s.levels[(p-1)/2];}
export function complete(l,s){return s.up===l.left&&s.down===l.right;}
export function direction(l,s,p){return p===0?(s.left?1:0):p===2*l.n?(s.right?-1:0):s.slots[p-1];}
export function moveReason(l,s,p){const d=direction(l,s,p),q=p+d;if(!d)return 'Здесь нет судна';if(q<0||q>2*l.n)return 'Судно уже прибыло';if(q>0&&q<2*l.n&&s.slots[q-1])return 'Впереди занято';if(height(s,p)!==height(s,q))return 'Уровни воды различаются';return '';}
export function legal(l,s){if(complete(l,s))return [];const a=[];for(let i=0;i<l.n;i++){if(s.levels[i]||s.spent<l.budget)a.push('lock-'+i);}for(let p=0;p<=2*l.n;p++)if(!moveReason(l,s,p))a.push('move-'+p);return a;}
export function apply(l,s,a){if(!legal(l,s).includes(a))return null;const t={...s,levels:s.levels.slice(),slots:s.slots.slice(),turn:s.turn+1};const [kind,raw]=a.split('-'),i=Number(raw);if(kind==='lock'){if(!t.levels[i])t.spent++;t.levels[i]^=1;return t;}
const d=direction(l,s,i),q=i+d;if(i===0)t.left--;else if(i===2*l.n)t.right--;else t.slots[i-1]=0;if(q===0)t.down++;else if(q===2*l.n)t.up++;else t.slots[q-1]=d;return t;}
export function replay(l,log){if(!Array.isArray(log)||log.length>400)return null;let s=initial(l);for(const a of log){s=apply(l,s,a);if(!s)return null;}return s;}
const key=s=>[s.levels.join(''),s.slots.join(','),s.left,s.right,s.up,s.down,s.spent].join('|');
export function solve(l,s=initial(l)){if(complete(l,s))return [];const seen=new Set([key(s)]),q=[{s,prev:-1,a:null}];for(let i=0;i<q.length;i++){for(const a of legal(l,q[i].s)){const t=apply(l,q[i].s,a),k=key(t);if(seen.has(k))continue;seen.add(k);const entry={s:t,prev:i,a};if(complete(l,t)){const path=[a];for(let j=i;j>=0&&q[j].a!==null;j=q[j].prev)path.push(q[j].a);return path.reverse();}q.push(entry);}}return null;}
export function decode(raw){try{const p=JSON.parse(raw),l=LEVELS[p.level];if(!l||!replay(l,p.log))return {level:0,log:[],best:{}};const best={};for(const l of LEVELS){const v=p.best?.[l.id];if(Number.isInteger(v)&&v>0&&v<=400)best[l.id]=v;}return {level:p.level,log:p.log,best};}catch{return {level:0,log:[],best:{}};}}
