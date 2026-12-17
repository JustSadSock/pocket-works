export const names={A:'А',B:'Б',V:'В',G:'Г',D:'Д',E:'Е'};
const orders = [
 ['ABV','VBA','Вводная строка',[['at','B',1],['left','V','A']]],
 ['ABVG','BGVA','Строка из кассы',[['at','V',2],['step','B','G',1],['left','B','A']]],
 ['ABVGD','GBDVA','Перестановка',[['step','D','V',1],['next','B','D'],['at','D',2],['left','G','A']]],
 ['ABVGD','VADBG','Вырезка',[['step','D','G',2],['left','V','A'],['next','A','D'],['at','B',3]]],
 ['ABVGDE','EGVABD','Ночной тираж',[['step','G','A',2],['at','V',2],['step','B','D',1],['left','E','G'],['notnext','E','A']]],
 ['ABVGDE','DVBEGA','Последний лист',[['step','D','E',3],['at','B',2],['step','V','G',3],['next','G','A'],['left','D','B']]]
];
export const jobs=orders.map(([letters,answer,title,clues])=>({letters:[...letters],answer:[...answer],title,clues,initial:[...letters]}));
export function matches(row,[kind,a,b,d]){
 const i=row.indexOf(a), j=typeof b==='string'?row.indexOf(b):-1;
 if(i<0||(typeof b==='string'&&j<0))return false;
 switch(kind){
 case 'at':return i===b;
 case 'left':return i<j;
 case 'next':return Math.abs(i-j)===1;
 case 'notnext':return Math.abs(i-j)>1;
 case 'step':return j-i===d;
 default:return false;
 }
}
export function swap(row,a,b){
 if(!Number.isInteger(a)||!Number.isInteger(b)||a===b||a<0||b<0||a>=row.length||b>=row.length)return [...row];
 const next=[...row];[next[a],next[b]]=[next[b],next[a]];return next;
}
export function validRow(job,row){
 return Array.isArray(row)&&row.length===job.letters.length&&new Set(row).size===row.length&&row.every(l=>job.letters.includes(l));
}
export function solutions(job){
 function* rows(remaining,placed=[]){if(!remaining.length)yield placed;for(const l of remaining)yield*rows(remaining.filter(v=>v!==l),[...placed,l]);}
 return [...rows(job.letters)].filter(row=>job.clues.every(c=>matches(row,c)));
}
export function clueText([kind,a,b,n]){
 const x=names[a],y=names[b];
 return {
 at:`«${x}» на месте №${b+1}`,
 left:`«${x}» левее «${y}»`,
 next:`«${x}» и «${y}» рядом`,
 notnext:`«${x}» и «${y}» не рядом`,
 step:n===1?`«${y}» сразу справа от «${x}»`:`От «${x}» до «${y}» вправо: ${n} шага`
 }[kind];
}
