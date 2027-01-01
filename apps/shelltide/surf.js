// Capture the outgoing scene while its default framebuffer is valid.
// A passing wave covers async imports. Only the short-lived frame below
// is retained; the renderer never needs preserveDrawingBuffer.
export function pageTurn(canvas,settings,audio){
  let active
  function cancel(){
    if(!active)return
    const {layer,still,cover}=active
    active=null
    cover.cancel()
    layer.remove()
    still.width=still.height=1
  }
  function start(render){
    cancel()
    if(document.hidden||!Element.prototype.animate)return
    const layer=document.createElement('div')
    layer.className='breakwater'
    layer.setAttribute('aria-hidden','true')
    const still=document.createElement('canvas')
    const width=still.width=Math.min(canvas.width,1536)
    still.height=Math.max(1,Math.round(canvas.height*width/canvas.width))
    render()
    still.getContext('2d',{alpha:false}).drawImage(canvas,0,0,width,still.height)
    const wave=document.createElement('div')
    layer.append(still,wave)
    canvas.parentElement.append(layer)
    const calm=settings.reduced
    if(!calm)audio.fx('sail',0)
    const cover=wave.animate(calm?[{opacity:0},{opacity:0}]:
      [{transform:'translateY(58%)'},{transform:'translateY(-21%)'}],
      {duration:calm?0:348,easing:'cubic-bezier(.55,.03,.22,.94)',fill:'both'})
    active={layer,still,wave,cover,calm}
  }
  async function reveal(){
    const current=active
    if(!current||current.revealing)return
    current.revealing=true
    const {still,wave,cover,calm}=current
    try{
      await cover.finished
      if(current!==active)return
      if(!calm)still.hidden=true
      const effect=calm?still.animate([{opacity:1},{opacity:0}],{duration:135,fill:'forwards'}):
        wave.animate([{transform:'translateY(-21%)'},{transform:'translateY(-104%)'}],
          {duration:411,easing:'cubic-bezier(.39,.02,.32,.99)',fill:'forwards'})
      await effect.finished
    }catch(e){if(e.name!=='AbortError')throw e}
    finally{if(active===current)cancel()}
  }
  return {start,cancel,reveal,get pending(){return active&&!active.revealing}}
}
