import {AdaptiveTiles,planTiles,ancestorTile} from './adaptive-tiles.mjs';
const profiles=[{2:25,4:45,8:90,16:180,32:420},{2:40,4:40,8:45,16:60,32:95},{2:80,4:100,8:125,16:160,32:220}];
// Deterministic service-time simulation, not measured worker latency or FPS.
export function simulatePolicy(policy,kind,profile,budget){
 let now=0,job=null,work=0,closed=0,peak=0,covered=0,ready=0,areaDensity=0,first90=null,fullyReady=null,frames=0,discarded=0,retained=0;
 const a=new AdaptiveTiles({budget:budget*1048576,limit:32,batchParents:true,coarseFirst:policy==='coarse',coverageFirst:policy==='coverage',retainStale:policy==='retain'||policy==='coverage'});a.state={};a.width=1200;a.height=900;a.ready=true;
 a.worker={postMessage(m){if(job)throw Error('overlap');job={tile:m.tile,end:now+profile[m.tile.level]};work++}};
 const ctx={globalAlpha:1,save(){},restore(){},getTransform(){return {a:1,b:0,c:0,d:1,e:0,f:0}},setTransform(){},beginPath(){},rect(){},clip(){},drawImage(){}};
 for(now=0;now<=6000;now+=16.667){
  if(job&&job.end<=now){const t=job.tile;job=null;a.active=null;const bitmap={width:Math.round(t.w*t.level)+8,height:Math.round(t.h*t.level)+8,close(){closed++}};if(a.queue.some(v=>v.id===t.id)){const protectedIds=a.pinned.has(t.id)?a.pinned:new Set([...a.pinned,...a.queue.filter(t=>a.cache.items.has(t.id)).map(t=>t.id)]);if(!a.cache.insert(t,bitmap,protectedIds,now))discarded++}else if(a.retainStale&&t.level<=a.limit&&!a.cache.items.has(t.id)&&a.cache.bytes+bitmap.width*bitmap.height*4<=a.cache.budget*.9&&a.cache.insert(t,bitmap,a.pinned,now))retained++;else discarded++}
  const cx=kind==='pan'?300+Math.min(now/3000,1)*600:kind==='reverse'?300+600*(1-Math.abs(1-Math.min(now/1800,2))):620,cy=kind==='pan'?420+30*Math.sin(now/600):220;
  const density=kind==='zoom'?Math.min(32,4+28*now/1200):32,w=844/density,h=420/density,rect={sx:cx-w/2,sy:cy-h/2,ex:cx+w/2,ey:cy+h/2};
  const m=a.draw(ctx,rect,density,now);if(m.total){covered+=m.covered/m.total;ready+=m.ready/m.total;frames++;if(first90===null&&m.covered/m.total>=.9)first90=now;if(fullyReady===null&&m.ready===m.total)fullyReady=now;}
  const plan=planTiles(rect,1200,900,a.level,a.cache.budget);if(plan.visible.length){let sum=0;for(const t of plan.visible){for(let l=t.level;l>=2;l/=2){if(a.cache.items.has(ancestorTile(t,l,1200,900).id)){sum+=l;break}}}areaDensity+=sum/plan.visible.length;}
  peak=Math.max(peak,a.cache.bytes);if(peak>a.cache.budget)throw Error("budget");
 }
 return {kind,policy,budget,frames,meanCoverage:covered/frames,meanTarget:ready/frames,meanDensity:areaDensity/frames,first90,fullyReady,work,discarded,retained,peakMiB:peak/1048576};
}
export function simulateMatrix(){const results=[];for(let i=0;i<profiles.length;i++)for(const budget of [16,48,96])for(const kind of ['cold','pan','zoom','reverse'])for(const policy of ['old','coarse','retain','coverage'])results.push({...simulatePolicy(policy,kind,profiles[i],budget),profile:i});return results}
console.log(JSON.stringify(simulateMatrix(),null,2));
