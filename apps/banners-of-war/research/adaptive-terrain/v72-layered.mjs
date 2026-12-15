import {prepareLayeredTiles} from './v71-layered.mjs';
import {tileGrid} from './v71-tile.mjs';
import {prepareGround} from './v70-ground.mjs';
import {prepareFoliage} from './v71-foliage.mjs';
import {prepareBuildings} from './v71-buildings.mjs';
const planes=['ground','foliage','buildings'];
// For coarse metatiles use the owning core's original lattice for each gutter.
// This preserves V55's authoritative core rule without needing adjacent files.
export function prepareRuntimeTiles(scene,objects,visual){
 const engine=prepareLayeredTiles(scene,objects,visual),ground=prepareGround(scene,objects),foliage=prepareFoliage(visual.trees),buildings=prepareBuildings(visual.houses,scene.seed);
 return {render(key){const [k,i,j]=key.split('/').map(Number),tile=tileGrid(key),out=engine.render(key);if(k>8)return out;
  const {width:w,height:h}=out,groups=new Map(),W=1200*k,H=900*k,group=(i,j)=>`${i>>1}/${j>>1}`;
  const core=group(i,j);let repaired=0;const clamp=(n,m)=>Math.max(0,Math.min(m-1,n));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(x>=4&&x<w-4&&y>=4&&y<h-4)continue;
   const wx=clamp(i*512+x-4,W),wy=clamp(j*512+y-4,H),ii=Math.floor(wx/512),jj=Math.floor(wy/512),g=group(ii,jj);if(g===core)continue;
   let a=groups.get(g);if(!a){a={key:`${k}/${ii}/${jj}`,minX:wx,minY:wy,maxX:wx,maxY:wy,pixels:[]};groups.set(g,a)}a.minX=Math.min(a.minX,wx);a.minY=Math.min(a.minY,wy);a.maxX=Math.max(a.maxX,wx);a.maxY=Math.max(a.maxY,wy);a.pixels.push([x,y,wx,wy]);
  }
  for(const a of groups.values()){
   const t=tileGrid(a.key),g=t.grid,ox=g.x0*k,oy=g.y0*k,roi=[a.minX-ox,a.minY-oy,a.maxX+1-ox,a.maxY+1-oy],window={...g,roi};
   const m=ground.render(window),f=foliage.render(window),b=buildings.render(window),sw=roi[2]-roi[0];
   for(const [x,y,wx,wy] of a.pixels){const src=(wy-a.minY)*sw+wx-a.minX,dst=(y*w+x)*4;out.ground.set(m.rgb.subarray(src*3,src*3+3),dst);out.ground[dst+3]=255;out.foliage.set(f.rgba.subarray(src*4,src*4+4),dst);out.buildings.set(b.rgba.subarray(src*4,src*4+4),dst);repaired++;}
  }
  return {...out,metrics:{...out.metrics,canonicalGutterSamples:repaired}};
 }};
}
