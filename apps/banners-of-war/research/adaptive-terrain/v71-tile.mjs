import {prepareGround} from './v70-ground.mjs';
// Original V16 lattice: one metatile per HD key, 8 world units of drawing context.
// At map edges, replicate the last actual sample into the four-pixel gutter.
export function tileGrid(key){
 if(typeof key!=='string'||!/^\d+\/\d+\/\d+$/.test(key))throw Error('Invalid detail key');
 const [k,i,j]=key.split('/').map(Number);if(![2,4,8,16,32,64,128].includes(k)||key!==`${k}/${i}/${j}`||i*512>=1200*k||j*512>=900*k||i<0||j<0)throw Error('Invalid detail key');
 const span=512/k,x=i*span,y=j*span,ex=Math.min(1200,x+span),ey=Math.min(900,y+span),meta=k<=8?2:1,bx=Math.floor(i/meta)*meta*span,by=Math.floor(j/meta)*meta*span,ox=Math.max(0,bx-8),oy=Math.max(0,by-8),rx=Math.min(1200,bx+meta*span+8),ry=Math.min(900,by+meta*span+8),w=(rx-ox)*k,h=(ry-oy)*k;
 const l=(x-ox)*k-4,t=(y-oy)*k-4,r=(ex-ox)*k+4,b=(ey-oy)*k+4,roi=[Math.max(0,l),Math.max(0,t),Math.min(w,r),Math.min(h,b)];
 return {key,width:r-l,height:b-t,offsetX:roi[0]-l,offsetY:roi[1]-t,grid:{x0:ox,y0:oy,ww:rx-ox,hh:ry-oy,w,h,roi}};
}
export function prepareGroundTiles(scene,objects){const ground=prepareGround(scene,objects);return {render(key){const t=tileGrid(key),m=ground.render(t.grid),out=new Uint8Array(t.width*t.height*4);let p=0;for(let y=0;y<t.height;y++){const sy=Math.max(0,Math.min(m.height-1,y-t.offsetY));for(let x=0;x<t.width;x++){const sx=Math.max(0,Math.min(m.width-1,x-t.offsetX)),i=(sy*m.width+sx)*3;out[p++]=m.rgb[i];out[p++]=m.rgb[i+1];out[p++]=m.rgb[i+2];out[p++]=255;}}return {key,width:t.width,height:t.height,rgba:out,metrics:m.metrics};}};}
