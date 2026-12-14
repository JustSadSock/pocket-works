// Raster window is the original worker's crop incl. existing real gutters.
// Canvas remains the original size so vector antialiasing does not change.
export function tilePaintWindow(tile,width,height,halo,gutter=4){
 const {x:tx,y:ty,w:tw,h:th,level:l}=tile,x=Math.max(0,tx-halo),y=Math.max(0,ty-halo),ex=Math.min(width,tx+tw+halo),ey=Math.min(height,ty+th+halo);
 const w=Math.round(tw*l),h=Math.round(th*l),sx=Math.round((tx-x)*l),sy=Math.round((ty-y)*l),cw=Math.round((ex-x)*l),ch=Math.round((ey-y)*l);
 const left=Math.min(gutter,sx),top=Math.min(gutter,sy),right=Math.min(gutter,cw-sx-w),bottom=Math.min(gutter,ch-sy-h);
 return {box:[x,y,ex-x,ey-y],pixelWindow:[sx-left,sy-top,w+left+right,h+top+bottom],w,h,sx,sy,left,top,right,bottom,cw,ch};
}
