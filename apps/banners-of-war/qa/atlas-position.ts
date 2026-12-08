import type {Page} from '@playwright/test';
type Camera={o:{x:number;y:number};k:number;portrait:boolean;tactical:boolean;H:number;W:number;serial:number;area:{x:number;y:number;w:number;h:number}};
type MapCanvas=HTMLCanvasElement&{readonly paintedCamera:Camera|null};
export async function atlasPoint(page:Page,wx:number,wy:number){
 await page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 return page.evaluate(({wx,wy})=>{
  const canvas=document.querySelector<MapCanvas>('#map')!,c=canvas.paintedCamera,r=canvas.getBoundingClientRect();
  if(!c||c.tactical||!(c.k>0))throw Error('No painted orthographic atlas');
  const x=c.o.x+(c.portrait?c.H-wy:wx)*c.k,y=c.o.y+(c.portrait?wx:wy)*c.k;
  // Browser mouse input can quantize to whole CSS pixels (WebKit). Choose the
  // closest representable screen point once, not retries or a looser world gate.
  const client={x:Math.round(r.left+x),y:Math.round(r.top+y)},local={x:client.x-r.left,y:client.y-r.top};
  const world=c.portrait?{x:(local.y-c.o.y)/c.k,y:c.H-(local.x-c.o.x)/c.k}:{x:(local.x-c.o.x)/c.k,y:(local.y-c.o.y)/c.k};
  // Diagnostic only: reconstruct the superseded CSS-helper coordinates and
  // preserve their difference from the authoritative painted camera.
  const wrap=document.querySelector<HTMLElement>('#mapwrap')!,style=getComputedStyle(wrap),top=parseFloat(style.getPropertyValue('--field-top')),right=parseFloat(style.getPropertyValue('--field-right')),bottom=parseFloat(style.getPropertyValue('--field-bottom')),w=canvas.clientWidth-right-8,h=canvas.clientHeight-top-bottom,mw=c.portrait?c.H:c.W,mh=c.portrait?c.W:c.H,kOld=Math.min(w/mw,h/mh);
  const legacyCss={k:kOld,x:r.left+8+(w-mw*kOld)/2+(c.portrait?c.H-wy:wx)*kOld,y:r.top+top+(h-mh*kOld)/2+(c.portrait?wx:wy)*kOld};
  const hit=document.elementFromPoint(client.x,client.y);
  if(hit!==canvas)throw Error('World target occluded by '+(hit?.id||hit?.tagName||'outside')+': '+JSON.stringify({wx,wy,c,client}));
  return {local,client,camera:c,rect:{left:r.left,top:r.top,width:r.width,height:r.height},ideal:{x:r.left+x,y:r.top+y},legacyCss,legacyProjectionDeltaPx:Math.hypot(legacyCss.x-r.left-x,legacyCss.y-r.top-y),quantizedWorld:world,predictedError:Math.hypot(world.x-wx,world.y-wy)};
 },{wx,wy});
}
export async function atlasPosition(page:Page,wx:number,wy:number){return (await atlasPoint(page,wx,wy)).local}

export async function setAtlasDisclosure(page:Page, id:'tools'|'orders', expanded=true){
 const button=page.locator('#atlas-'+id);
 if(await button.getAttribute('aria-expanded')===String(expanded))return;
 if(id==='orders'&&await button.evaluate(b=>b.classList.contains('keyboard-orders'))){
  if(expanded){
   await page.locator('#regimentToggle').focus();
   for(let i=0;i<8&&await page.evaluate(()=>document.activeElement?.id)!=='atlas-orders';i++)await page.keyboard.press('Tab');
   if(await page.evaluate(()=>document.activeElement?.id)!=='atlas-orders')throw Error('Orders fallback was not reached by Tab');
   await page.keyboard.press('Enter');
  }else{
   if(!await page.locator('#desk').evaluate(d=>d.contains(document.activeElement)))await page.locator('#atlas-parameters').focus();
   await page.keyboard.press('Escape');
  }
  if(await button.getAttribute('aria-expanded')!==String(expanded))throw Error('Native keyboard drawer did not change state');
 }else await button.click();
}

export async function showWholeAtlas(page:Page){
 await setAtlasDisclosure(page,'tools');
 await page.locator('#fit').click();
 await setAtlasDisclosure(page,'tools',false);
}
