export const CASES = 8;
export const FEATURES = ['Зелёная прожилка','Магнитный отклик','Слоистая структура','Медный отблеск','Тяжёлое зерно','Матовый скол'];
export const PRIORS = [20,30,40,50,60,70,80];
export const RATES = [[15,75],[20,65],[30,80],[75,25],[65,15],[45,70],[80,40],[35,60],[60,30],[25,85]];
export function rng(seed){let x=seed>>>0;return()=>{x=(x+0x6D2B79F5)>>>0;let t=x;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
export function makeCase(seed,index){const r=rng((seed^Math.imul(index+1,0x9e3779b1))>>>0);const prior=PRIORS[Math.floor(r()*PRIORS.length)];const truth=r()<prior/100?1:0;let features=[...FEATURES];const clues=Array.from({length:3},()=>{const name=features.splice(Math.floor(r()*features.length),1)[0];const [a,b]=RATES[Math.floor(r()*RATES.length)];return {name,a,b,positive:r()<(truth?b:a)/100}});return {prior,truth,clues}}
export function posterior(prior,clues){let a=100-prior,b=prior;for(const c of clues){a*=c.positive?c.a:100-c.a;b*=c.positive?c.b:100-c.b}return b/(a+b)*100}
export const loss=(p,truth)=>(p/100-truth)**2;
export function summarize(seed,forecasts){let sum=0,optimal=0,n=0;for(let i=0;i<forecasts.length;i++){const c=makeCase(seed,i);if(forecasts[i].length!==3)continue;forecasts[i].forEach((p,j)=>{sum+=loss(p,c.truth);optimal+=loss(posterior(c.prior,c.clues.slice(0,j+1)),c.truth);n++})}return {count:n,score:n?100*(1-sum/n):null,benchmark:n?100*(1-optimal/n):null}}
export function valid(s){return !!s&&Number.isInteger(s.seed)&&s.seed>=0&&s.seed<=0xffffffff&&Array.isArray(s.forecasts)&&s.forecasts.length>=1&&s.forecasts.length<=CASES&&s.forecasts.every((f,i)=>Array.isArray(f)&&f.length<=3&&(i===s.forecasts.length-1||f.length===3)&&f.every(p=>Number.isInteger(p)&&p>=0&&p<=100))&&Number.isInteger(s.draft)&&s.draft>=0&&s.draft<=100&&typeof s.finished==='boolean'&&(!s.finished||(s.forecasts.length===CASES&&s.forecasts.at(-1).length===3))}
export function newSession(seed){return {seed:seed>>>0,forecasts:[[]],draft:makeCase(seed,0).prior,finished:false}}
export function seal(s){if(s.finished||s.forecasts.at(-1).length===3)return s;const f=s.forecasts.map(x=>[...x]);f.at(-1).push(s.draft);return {...s,forecasts:f}}
export function advance(s){if(s.finished||s.forecasts.at(-1).length!==3)return s;if(s.forecasts.length===CASES)return {...s,finished:true};return {...s,forecasts:[...s.forecasts,[]],draft:makeCase(s.seed,s.forecasts.length).prior}}
