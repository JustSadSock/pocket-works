import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {watchConnectivity} from '../../shared/pwa-utils.js';
import {CHARS,DEFAULT_TEXT,fresh,validFont,cleanText,toggle,transform,glyphPath,textSvg,bdf,parseProject} from './core.mjs';
installMobileRuntime();
const $=id=>document.getElementById(id),key='pocket-works:litera-matrix:project';
let font=fresh(),active='A',text=DEFAULT_TEXT,history=[],storageError=false;
try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&validFont(saved.font)){font=saved.font;active=CHARS.includes(saved.active)&&saved.active.length===1?saved.active:'A';text=cleanText(saved.text??DEFAULT_TEXT)}}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify({font,active,text}));storageError=false}catch{storageError=true}}
function report(s){$('status').textContent=s+(storageError?' · Сохранение недоступно.':'')}
function push(c){history.push({c,rows:font[c].slice()});if(history.length>100)history.shift()}
function edit(rows){if(rows.every((n,i)=>n===font[active][i]))return;push(active);font[active]=rows;save();render();report('Изменения сохранены в проекте.')}
const picker=$('glyph-select');for(const c of CHARS){const option=document.createElement('option');option.value=c;option.textContent=c;picker.append(option)}function pick(c){if(!CHARS.includes(c)||c.length!==1)return;active=c;save();render();report('Редактируется '+c+'.')}picker.onchange=()=>pick(picker.value);
const cells=[];for(let y=0;y<7;y++)for(let x=0;x<5;x++){const b=document.createElement('button');b.type='button';b.id='pixel-'+x+'-'+y;b.className='pixel';b.setAttribute('aria-label','Пиксель '+(x+1)+', '+(y+1));b.onclick=()=>edit(toggle(font[active],x,y));$('matrix').append(b);cells.push({b,x,y})}
const glyphs=new Map();for(const c of CHARS){const b=document.createElement('button');b.type='button';b.className='glyph';b.dataset.char=c;b.setAttribute('aria-label','Символ '+c);b.innerHTML='<svg viewBox="0 0 5 7" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor"/></svg><span>'+c+'</span>';b.onclick=()=>pick(c);$('tray').append(b);glyphs.set(c,b)}
function preview(){const svg=textSvg(font,text);$('preview').innerHTML=svg;$('preview').setAttribute('aria-label',text?'Пиксельная строка: '+text:'Пустая строка');const el=$('preview').firstElementChild;el.style.width=(Math.max(1,text.length*6-1)*parseFloat(getComputedStyle(el).height)/7)+'px';}
function render(){ picker.value=active;$('current').textContent=active+' / '+active.charCodeAt(0);cells.forEach(({b,x,y})=>b.setAttribute('aria-pressed',String(!!(font[active][y]&(1<<(4-x))))));for(const [c,b] of glyphs){b.setAttribute('aria-pressed',String(c===active));b.querySelector('path').setAttribute('d',glyphPath(font[c]));}$('undo').disabled=!history.length;preview();window.__AI_TEST_STATE__={app:'litera-matrix',active,text,rows:font[active].slice(),undo:history.length};}
$('sample').value=text;$('sample').addEventListener('input',e=>{const s=cleanText(e.target.value);e.target.value=s;text=s;save();render()});
for(const op of ['mirror','left','right','up','down','clear'])$(op).onclick=()=>edit(transform(font[active],op));
$('restore').onclick=()=>edit(fresh()[active]);$('undo').onclick=()=>{const h=history.pop();if(!h)return;active=h.c;font[active]=h.rows;save();render();report('Действие отменено.')};
function download(name,data,type){const blob=new Blob([data],{type});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);report('Подготовлен файл '+name);}
$('bdf').onclick=()=>download('litera.bdf',bdf(font),'application/octet-stream');$('svg').onclick=()=>download('litera.svg',textSvg(font,text),'image/svg+xml');$('json').onclick=()=>download('litera.json',JSON.stringify({schema:1,font,text},null,2),'application/json');$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{const file=$('file').files[0];$('file').value='';if(!file)return;try{if(file.size>100000)throw Error('size');const p=parseProject(await file.text());font=p.font;text=p.text;history=[];$('sample').value=text;save();render();report('Проект импортирован.')}catch{report('Ошибка импорта: нужен корректный проект Литера JSON.')}};
createWorkshopMode({appName:'ЛИТЕРА',version:'1.0.0',cachePrefix: 'litera-matrix-',storageNamespace: 'pocket-works:litera-matrix',onReset(){font=fresh();active='A';text=DEFAULT_TEXT;history=[];$('sample').value=text;save();render();report('Проект восстановлен.')}});
window.addEventListener('resize',preview);watchConnectivity(online=>document.documentElement.dataset.network=online?'online':'offline');render();report('Готово к редактированию.');
