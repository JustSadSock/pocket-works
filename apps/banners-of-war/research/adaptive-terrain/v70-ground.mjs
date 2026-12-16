import {prepareMaterial} from './v68-material.mjs';
import {prepareShadow} from './v70-shadow.mjs';
import {planMicro,composeGround} from './v70-micro.mjs';
export function prepareGround(scene,objects){
 const material=prepareMaterial(scene),shadow=prepareShadow(objects);
 return {render(grid){const {x0,y0,ww,hh,w,h,roi}=grid,k=w/ww;if(![x0,y0,ww,hh,w,h,k].every(Number.isFinite)||!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||k<2||k>128||x0<0||y0<0||x0+ww>1200||y0+hh>900||ww*hh>300000||Math.abs(h/hh-k)>1e-12)throw Error('Invalid authored ground window');
 const t=performance.now(),m=material.render(grid),a=performance.now(),s=shadow.render(grid),b=performance.now(),commands=planMicro(scene,grid),c=performance.now(),rgb=composeGround(m.rgb,s.rgba,grid,commands);return {width:m.width,height:m.height,rgb,metrics:{materialMs:a-t,shadowMs:b-a,microMs:c-b,composeMs:performance.now()-c,commands:commands.length,shadowShapes:s.shapes}};}};
}
