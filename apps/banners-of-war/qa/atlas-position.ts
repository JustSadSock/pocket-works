import type {Page} from '@playwright/test';
// Read the actual drawn atlas in CSS pixels, rather than reconstructing old
// panel geometry. The browser still receives a normal native canvas click.
export async function atlasPosition(page:Page,wx:number,wy:number){
 await page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 return page.evaluate(({wx,wy})=>{
  const canvas=document.querySelector<HTMLCanvasElement>('#map')!,wrap=document.querySelector<HTMLElement>('#mapwrap')!,style=getComputedStyle(wrap),r=canvas.getBoundingClientRect();
  const top=parseFloat(style.getPropertyValue('--field-top')),right=parseFloat(style.getPropertyValue('--field-right')),bottom=parseFloat(style.getPropertyValue('--field-bottom'));
  if(![top,right,bottom].every(Number.isFinite))throw Error('No painted atlas layout');
  const portrait=innerHeight>innerWidth,state=JSON.parse(localStorage.getItem('pocket-works:banners-of-war:battle:1')!).state,W=state.bounds?.width??1400,H=state.bounds?.height??900;
  const w=canvas.clientWidth-right-8,h=canvas.clientHeight-top-bottom,mw=portrait?H:W,mh=portrait?W:H,k=Math.min(w/mw,h/mh);
  const p={x:8+(w-mw*k)/2+(portrait?H-wy:wx)*k,y:top+(h-mh*k)/2+(portrait?wx:wy)*k};
  const hit=document.elementFromPoint(r.left+p.x,r.top+p.y);
  if(hit!==canvas)throw Error('World target occluded by '+(hit?.id||hit?.tagName||'outside')+': '+JSON.stringify({wx,wy,p,top,right,bottom}));
  return p;
 },{wx,wy});
}
