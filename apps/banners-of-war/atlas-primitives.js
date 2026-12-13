/* Shared Field Atlas leaf. The existing select is the source of truth. */
const SCOPES='#setup select,#dialog select,#lab-workspace select,#atlas-maptools #layer,#study-interpretation,#playback #speed';
const nodes=new Map();
let serial=0,open=null,frame=0;
function nameOf(select){
 const label=select.labels?.[0];
 if(!label)return select.getAttribute('aria-label')||select.title||'Выбор';
 const clone=label.cloneNode(true);clone.querySelectorAll('select,.fa-control').forEach(el=>el.remove());
 return select.getAttribute('aria-label')||clone.textContent.trim()||'Выбор';
}
function place(){
 if(!open)return;
 const {button,menu,wrap}=open;
 if(!wrap.getClientRects().length||button.disabled){end();return;}
 const r=button.getBoundingClientRect(),outer=button.closest('dialog[open]');
 const view=outer?.getBoundingClientRect();
 const mapParent=button.closest('#atlas-maptools');
 const mapOverlay=mapParent&&document.getElementById('battle').dataset.atlasOverlay==='map';
 const dock=mapParent&&!mapOverlay?document.querySelector('#dock'):null;
 const prepDock=button.closest('#setup-preparation[open]')?.querySelector('.prep-scroll ~ .setup-preparation-actions');
 const dockTop=(dock||prepDock)?.getBoundingClientRect().top;
 const lo=Math.max(4,view?.top??(mapParent?.getBoundingClientRect().top||4));
 const hi=Math.min(innerHeight-5,view?.bottom??(mapOverlay?mapParent.getBoundingClientRect().bottom-10:innerHeight),Number.isFinite(dockTop)?dockTop-6:innerHeight);
 const next=hi-r.bottom,prev=r.top-lo;
 const up=wrap.dataset.field==='speed'?prev>=48:mapParent?next<49&&prev>next:next<Math.min(menu.scrollHeight,178)&&prev>next;
 const h=Math.min(252,Math.max(48,up?prev:next));
 menu.dataset.direction=up?'up':'down';
 menu.style.setProperty('--fa-pop-left',r.left+'px');
 menu.style.setProperty('--fa-pop-top',(up?r.top:r.bottom)+'px');
 menu.style.setProperty('--fa-pop-width',r.width+'px');
 menu.style.setProperty('--fa-pop-height',h+'px');
 wrap.dataset.direction=menu.dataset.direction;
}
function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(place)}
function end(focus=false){
 if(!open)return;
 const {button,menu,wrap}=open;
 open=null;if(menu.matches(':popover-open'))menu.hidePopover();menu.remove();button.setAttribute('aria-expanded','false');delete wrap.dataset.direction;
 if(focus&&button.getClientRects().length&&!button.disabled)button.focus({preventScroll:true});
}
function sync(n){
 const {select,button,value}=n,x=select.options[select.selectedIndex];
 button.disabled=select.disabled;
 const label=x?.label||'—';
 // Keep the same text node during focus on touch: replacing it can consume a
 // WebKit tap before the enclosing button receives its synthesized click.
 if(value.textContent!==label)value.textContent=label;
 const accessible=nameOf(select)+': '+label;
 if(button.getAttribute('aria-label')!==accessible)button.setAttribute('aria-label',accessible);
 if(select.hasAttribute('aria-describedby'))button.setAttribute('aria-describedby',select.getAttribute('aria-describedby'));
 if(open===n&&(!button.isConnected||button.disabled||!button.getClientRects().length))end();
}
function begin(n){
 if(open===n){end(true);return;}
 end();sync(n);if(n.button.disabled)return;
 const {select,button,menu}=n,opts=[...select.options];
 for(const [i,opt] of opts.entries()){
  const row=document.createElement('button');row.type='button';row.tabIndex=-1;
  row.setAttribute('role','option');row.setAttribute('aria-selected',String(i===select.selectedIndex));
  row.textContent=opt.label;row.disabled=opt.disabled||opt.closest('optgroup')?.disabled===true;row.hidden=opt.hidden;
  row.addEventListener('click',ev=>{
   ev.preventDefault();ev.stopPropagation();
   if(!row.disabled&&!select.disabled&&select.selectedIndex!==i){
    select.selectedIndex=i;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));
   }
   end(true);sync(n);
  });
  menu.append(row);
 }
 (button.closest('dialog[open]')||document.body).append(menu);
 menu.showPopover();button.setAttribute('aria-expanded','true');open=n;place();
 const target=menu.querySelector('[aria-selected=true]:not(:disabled):not([hidden])')||menu.querySelector('button:not(:disabled):not([hidden])');
 target?.focus({preventScroll:true});if(target)menu.scrollTop=Math.max(0,target.offsetTop-menu.clientHeight+44);
}
function install(select){
 if(nodes.has(select)||select.multiple||select.size>1)return;
 const wrap=document.createElement('span'),button=document.createElement('button'),value=document.createElement('span'),menu=document.createElement('div');
 const id='fa-select-'+(++serial),n={select,wrap,button,value,menu};nodes.set(select,n);
 wrap.className='fa-control';if(select.id==='speed'){wrap.dataset.field='speed';menu.dataset.field='speed';}button.type='button';button.className='fa-trigger';value.className='fa-value';
 button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',id);
 menu.id=id;menu.className=select.id==='layer'?'fa-leaf fa-map-leaf':'fa-leaf';menu.setAttribute('role','listbox');menu.setAttribute('popover','manual');
 if(select.closest('.prep-page,.prep-window'))menu.classList.add('fa-prep-leaf');
 if(select.closest('.prep-top-options'))menu.classList.add('fa-prep-slot-leaf');
 button.append(value);
 select.after(wrap);wrap.append(button);select.classList.add('fa-source');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
 button.addEventListener('focus',()=>sync(n));
 button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();menu.replaceChildren();begin(n)});
 button.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();menu.replaceChildren();begin(n);}
 });
 select.addEventListener('input',()=>sync(n));select.addEventListener('change',()=>sync(n));sync(n);
}
function scan(){
 for(const [el,n] of nodes){if(!el.isConnected){if(open===n)end();nodes.delete(el);}else sync(n);}
 for(const el of document.querySelectorAll(SCOPES))install(el);
}
document.addEventListener('keydown',e=>{
 if(!open)return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();end(true);return;}
 if(e.key==='Tab'){end(true);return;}
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key)||!open.menu.contains(e.target))return;
 const rows=[...open.menu.querySelectorAll('button:not(:disabled):not([hidden])')],i=rows.indexOf(document.activeElement);
 if(!rows.length)return;
 e.preventDefault();e.stopPropagation();
 rows[e.key==='Home'?0:e.key==='End'?rows.length-1:(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length].focus();
},true);
document.addEventListener('pointerdown',e=>{if(open&&!open.wrap.contains(e.target)&&!open.menu.contains(e.target))end()},true);
window.addEventListener('resize',schedule,{passive:true});document.addEventListener('scroll',schedule,{capture:true,passive:true});
document.addEventListener('close',e=>{if(open&&e.target.contains(open.button))end();},true);
let queued=false;
const observer=new MutationObserver(events=>{
 if(queued)return;
 if(!events.some(e=>{
  if(e.type==='attributes')return e.target.matches('select,option,details,dialog,#setup,#battle,#lab-workspace,#atlas-tools,#atlas-battle-menu');
  const sel=e.target.nodeType===1&&e.target.closest(SCOPES);if(sel)return true;
  return [...e.addedNodes,...e.removedNodes].some(n=>n.nodeType===1&&(n.matches('select')||n.querySelector('select')));
 }))return;
 queued=true;requestAnimationFrame(()=>{queued=false;scan()});
});
if('showPopover' in HTMLElement.prototype){scan();observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','open','label','aria-expanded']});}
