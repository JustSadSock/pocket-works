const accepted=()=>document.documentElement.dataset.approvedMobile==='1'&&matchMedia('(orientation:landscape) and (min-width:700px) and (max-height:500px)').matches||
                      document.documentElement.dataset.approvedDesktop==='1'&&matchMedia('(min-width:1000px) and (min-height:550px)').matches;
export function approvedPopoversActive(){return accepted()&&document.querySelector('.app-shell')?.classList.contains('genesis-folio-v4')&&!document.querySelector('.app-shell')?.classList.contains('battlehud');}
export function installApprovedPopovers(){
 if(!['approvedMobile','approvedDesktop'].some(k=>document.documentElement.dataset[k]==='1'))return;
 const keys=['realm','system'],menus=new Map(keys.map(k=>[k,document.querySelector('#approved-popup-'+k)]));
 let open=null,anchor=null;
 const expandedLayers=()=>document.querySelector('#layers button[data-act=layersmore][aria-expanded=true]');
 function close(refocus=false){
  if(!open)return;
  menus.get(open).hidden=true;
  anchor?.setAttribute('aria-expanded','false');
  const target=anchor;open=null;anchor=null;if(refocus)target?.focus({preventScroll:true});
 }
 document.addEventListener('click',e=>{
  const target=e.target.closest?.('button[data-approved-popup]');
  if(approvedPopoversActive()&&expandedLayers()&&!e.target.closest?.('#layers'))expandedLayers()?.click();
  if(target&&approvedPopoversActive()){
   const chosen=target.dataset.approvedPopup,same=chosen===open;close();
   if(!same){open=chosen;anchor=target;target.setAttribute('aria-expanded','true');const menu=menus.get(chosen);menu.hidden=false;menu.querySelector('button')?.focus({preventScroll:true});}
   return;
  }
  if(open&&(!menus.get(open).contains(e.target)||e.target.closest?.('button')))close();
 });
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(open){e.preventDefault();e.stopPropagation();close(true);return;}if(expandedLayers()){e.preventDefault();e.stopPropagation();expandedLayers()?.click();document.querySelector('#layers button[data-act=layersmore]')?.focus({preventScroll:true});}},true);
 window.addEventListener('resize',()=>close());
}
