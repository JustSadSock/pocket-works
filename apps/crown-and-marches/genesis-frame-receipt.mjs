// Browser-side predicate returns the exact matched committed frame, not a boolean.
export function matchingSurfaceFrame(m){
 const canvas=document.querySelector('#atlas');
 if(!canvas)return {error:{message:'Atlas canvas missing'}};
 const d=canvas.dataset,parse=value=>{try{return JSON.parse(value||'null')}catch{return null;}};
 const q=parse(d.atlasRequest),r=parse(d.atlasReceipt),p=parse(d.atlasPair),viewport=parse(d.atlasViewport);
 const diagnostics={requestId:d.atlasRequestId??null,readyId:d.atlasReadyId??null,intent:d.atlasIntent??null,frame:d.atlasFrame??null,receipt:r,viewport,expectedScale:m?.expectedScale??null};
 if(d.atlasSurface==='error')return {error:{...diagnostics,surface:d.atlasSurface,message:d.atlasError??'Surface error'}};
 if(d.atlasSurface!=='ready'||!d.atlasReceipt||d.atlasReadyId!==d.atlasRequestId||!q||!p||!r?.pair||!viewport)return false;
 const requestId=Number(d.atlasRequestId),readyId=Number(d.atlasReadyId),intent=Number(d.atlasIntent),frame=Number(d.atlasFrame);
 const same=(actual,expected)=>!!actual&&!!expected&&Object.keys(expected).every(key=>actual[key]===expected[key]);
 if(!Number.isInteger(requestId)||requestId!==q.id||readyId!==q.id||intent!==q.intent||String(q.id)!==d.atlasReadyId||String(q.intent)!==d.atlasIntent||r.id!==q.id||r.key!==q.key||r.intent!==q.intent||r.view?.x!==q.view?.x||r.view?.y!==q.view?.y||r.view?.s!==q.view?.s||p.requestId!==q.id||r.pair.requestId!==q.id||p.terrainFrame!==p.overlayFrame||r.pair.terrainFrame!==p.terrainFrame||r.pair.overlayFrame!==p.terrainFrame||frame!==p.terrainFrame||!same(q.view?.viewport,viewport)||!same(r.viewport,viewport)||!same(r.view?.viewport,viewport))return false;
 if(m){
  if(q.view.x!==m.pose.x||q.view.y!==m.pose.y||!Number.isFinite(m.expectedScale)||Math.abs(q.view.s-m.expectedScale)>1e-9||m.intent!=null&&q.intent!==m.intent)return false;
  if(m.viewport&&!same(q.view.viewport,m.viewport))return false;
  if(m.previous){
   const previous=m.previous;
   if(Number.isFinite(previous.requestId)&&q.id<=previous.requestId)return false;
   if(Number.isFinite(previous.intent)&&q.intent<=previous.intent)return false;
   if(Number.isFinite(previous.frame)&&frame<=previous.frame)return false;
  }
 }
 return {receipt:r,request:q,pair:p,raster:parse(d.atlasRasterExtent),frame,requestId,readyId,intent,viewport,expectedScale:m?.expectedScale??q.view.s,previous:m?.previous??null};
}
export async function waitSurfaceFrame(page,m=null){
 try{
  const handle=await page.waitForFunction(matchingSurfaceFrame,m,{timeout:90000});
  try{
   const result=await handle.jsonValue();
   if(result.error)throw new Error('Surface error: '+JSON.stringify(result.error));
   return result;
  }finally{await handle.dispose();}
 }catch(error){
  const actual=await page.evaluate(()=>{
   const d=document.querySelector('#atlas')?.dataset??{},parse=value=>{try{return JSON.parse(value||'null')}catch{return null;}};
   return {surface:d.atlasSurface??null,requestId:d.atlasRequestId??null,readyId:d.atlasReadyId??null,intent:d.atlasIntent??null,frame:d.atlasFrame??null,request:parse(d.atlasRequest),receipt:parse(d.atlasReceipt),pair:parse(d.atlasPair),viewport:parse(d.atlasViewport),raster:parse(d.atlasRasterExtent),error:d.atlasError??null};
  });
  throw new Error('Surface frame qualification failed: '+JSON.stringify({expected:{requestId:m?.previous?.requestId??null,readyId:m?.previous?.readyId??null,intent:m?.intent??null,frame:m?.previous?.frame??null,viewport:m?.viewport??null,expectedScale:m?.expectedScale??null,pose:m?.pose??null},actual,error:String(error)}),{cause:error});
 }
}
