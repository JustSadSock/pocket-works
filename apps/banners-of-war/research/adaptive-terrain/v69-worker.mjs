import {planMicro,composeGround} from './v69-micro.mjs';
let scene=null,revision=null;
function valid(s){return s&&Number.isSafeInteger(s.seed)&&s.seed>=0&&s.seed<=0xffffffff-22545&&Number.isFinite(s.cell)&&s.cell>0&&Array.isArray(s.channel)&&s.channel.length>=2&&s.channel.length<=512&&s.channel.every(Number.isFinite)&&Array.isArray(s.road)&&s.road.length>0&&s.road.length<=4096&&s.road.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=2000));}
self.onmessage=({data})=>{
 const {id,type}=data??{};
 try{
  if(!Number.isSafeInteger(id)||typeof data.revision!=='string'||!data.revision)throw Error('Invalid microdetail job');
  if(type==='init'){if(!valid(data.scene))throw Error('Invalid microdetail scene');scene=data.scene;revision=data.revision;self.postMessage({id,ok:true,revision});return}
  if(type==='reset'){scene=null;revision=null;self.postMessage({id,ok:true,revision:data.revision});return}
  if(!scene||revision!==data.revision)throw Error('Missing or stale microdetail revision');
  const g=data.grid;
  if(!g||![g.x0,g.y0,g.ww,g.hh,g.w,g.h].every(Number.isFinite)||g.x0<0||g.y0<0||g.x0+g.ww>1200||g.y0+g.hh>900||g.ww>256||g.hh>256||g.w/g.ww>128||g.w/g.ww<1||g.h/g.hh!==g.w/g.ww)throw Error('Invalid authored window');
  const start=performance.now(),commands=planMicro(scene,g),planMs=performance.now()-start;
  if(type==='plan'){self.postMessage({id,ok:true,revision,commands,planMs});return}
  if(type!=='render')throw Error('Unknown job type');
  if(commands.some(c=>c.kind!=='line'))throw Error('Unqualified primitive in window');
  const rgb=composeGround(data.rgb,data.shadow,g,commands);
  self.postMessage({id,ok:true,revision,planMs,ms:performance.now()-start,result:{rgb,commands:commands.length}},[rgb.buffer]);
 }catch(e){self.postMessage({id,ok:false,revision:data?.revision,error:String(e)})}
};
