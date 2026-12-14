import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {stages,input,trace,verdict,job} from './model.mjs';
const $=id=>document.getElementById(id);
const storageNamespace='pocket-works:pneumatic-post';
let data={n:0,mask:0,won:false};
try{const q=JSON.parse(localStorage.getItem(storageNamespace));if(Number.isSafeInteger(q?.n)&&q.n>=0&&q.n<1000000&&Number.isInteger(q.mask)&&q.mask>=0&&q.mask<=255)data={n:q.n,mask:q.mask,won:q.won===true&&verdict(q.n,q.mask).ok}}catch{}
let busy=false,attempt=data.won, timer=0;
const x=[53,151,249,347], y=[37,108,180,251,322,393], colors=['#efb372','#9ed8bc','#b4b1f0','#e5a6ad'], names=['круг','ромб','треугольник','крест'];
const symbols=['<circle r="5"/>','<path d="M0 -6 6 0 0 6 -6 0Z"/>','<path d="M0 -6 6 5 -6 5Z"/>','<path d="M-5 -5 5 5M-5 5 5 -5" fill="none" stroke="currentColor" stroke-width="2"/>'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const save=()=>{try{localStorage.setItem(storageNamespace,JSON.stringify(data));}catch{}};
const line=(a,b,i)=>`M${x[a]} ${y[i]} C${x[a]} ${y[i]+31} ${x[b]} ${y[i+1]-31} ${x[b]} ${y[i+1]}`;
const shape=(l,c,at)=>`<g transform="translate(${x[l]} ${at})" fill="${colors[c]}" color="${colors[c]}">${symbols[c]}</g>`;
function redraw(){
 const dst=job(data.n), result=verdict(data.n,data.mask), parts=[], frames=trace(data.mask);
 let g=0;
 for(let i=0;i<stages.length;i++){
  const ends=[0,1,2,3];
  for(const [a,b] of stages[i]){parts.push(`<path class="coupler" d="M${x[a]} ${(y[i]+y[i+1])/2} H${x[b]}"/>`);if(data.mask&(1<<g))[ends[a],ends[b]]=[b,a];g++;}
  for(let a=0;a<4;a++)parts.push(`<path class="pipe" d="${line(a,ends[a],i)}"/><path class="pipe-inner" d="${line(a,ends[a],i)}"/>`);
 }
 for(let l=0;l<4;l++){
  parts.push(`<rect class="port" x="${x[l]-21}" y="16" width="42" height="30" rx="7"/>`,shape(l,l,31));
  const cl=attempt?(result.out[l]===dst.dest[l]?' good':' wrong'):'';
  parts.push(`<rect class="port${cl}" x="${x[l]-22}" y="385" width="44" height="33" rx="5"/>`,shape(l,dst.dest[l],402));
  if(attempt)parts.push(shape(l,result.out[l],374));
 }
 if(busy){
  for(const c of input){
   let d='';for(let i=0;i<5;i++){const a=frames[i].indexOf(c),b=frames[i+1].indexOf(c),p=line(a,b,i);d+=i?p.slice(p.indexOf('C')):p;}
   parts.push(`<g fill="${colors[c]}" color="${colors[c]}"><rect x="-8" y="-12" width="16" height="24" rx="7" fill="#152a2e" stroke="currentColor" stroke-width="2"/>${symbols[c]}<animateMotion path="${d}" dur="0.92s" fill="freeze"/></g>`);
  }
 }
 $('pipes').innerHTML=parts.join('');
 $('shift').textContent='Партия '+String(data.n+1).padStart(2,'0');
 $('send').hidden=data.won;$('next').hidden=!data.won;$('send').disabled=busy;$('reset').disabled=busy||!data.mask&&!attempt;
 const msg=busy?'Капсулы в пути…':data.won?(result.crossings===dst.minimum?'Доставлено. Кратчайшая настройка.':`Доставлено. Активных перекрёстков: ${result.crossings}; минимум: ${dst.minimum}.`):attempt?'Не все капсулы попали в свои окна. Поправь стрелки.':data.n===0&&!data.mask?'Начни с верхней левой стрелки.':'Сверь нижние значки и пусти капсулы.';
 $('result').textContent=msg;
 for(const b of $('switches').children){const k=Number(b.dataset.k), crossed=!!(data.mask&(1<<k));b.setAttribute('aria-pressed',crossed);b.textContent=crossed?'×':'Ⅱ';b.disabled=busy||data.won;}
 window.__AI_TEST_STATE__={shipment:data.n+1,mask:data.mask,won:data.won,busy,minimum:dst.minimum};
}
let k=0;
stages.forEach((s,i)=>s.forEach(([a,b])=>{
 const j=k++,button=document.createElement('button');button.className='gate';button.type='button';button.id='gate-'+j;button.dataset.k=j;
 button.style.left=(x[a]+x[b])/8+'%';button.style.top=(y[i]+y[i+1])/8.6+'%';
 button.setAttribute('aria-label',`Стрелка ${i+1}: дорожки ${a+1} и ${b+1}`);
 button.onclick=()=>{if(busy||data.won)return;data.mask^=1<<j;attempt=false;save();redraw()};$('switches').append(button);
}));
function finish(){if(!busy)return;busy=false;attempt=true;data.won=verdict(data.n,data.mask).ok;save();redraw();if(data.won)$('next').focus();}
$('send').onclick=()=>{if(busy||data.won)return;busy=true;attempt=false;if(reduced.matches){finish();return;}redraw();timer=setTimeout(finish,940)};
$('next').onclick=()=>{clearTimeout(timer);data={n:(data.n+1)%1000000,mask:0,won:false};attempt=false;save();redraw();$('gate-0').focus()};
$('reset').onclick=()=>{clearTimeout(timer);data.mask=0;data.won=false;attempt=false;save();redraw();$('gate-0').focus()};
window.addEventListener('pagehide',()=>{clearTimeout(timer);busy=false;});
window.addEventListener('pageshow',e=>{if(e.persisted)redraw()});
redraw();

installMobileRuntime();
createWorkshopMode({appId:'pneumatic-post',appName:'Пневмопочта',cachePrefix: 'pneumatic-post-',storageNamespace: 'pocket-works:pneumatic-post',getState:()=>window.__AI_TEST_STATE__});
