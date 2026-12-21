// node balance-matrix.mjs [workers] [objective|non-zones] > games.jsonl
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {createCustom} from './custom-battle.js';
import {resolveAstra} from './astra/resolve.js';
import {ATLAS_PROFILE} from './battlefield-physical.mjs';
const maps={plain:'f6qyrmtaju23i',ridge:'eb5qxs5srirq3',forest:'b3xq8af66gaah',marsh:'wtzjuxv88gbyu',valley:'at3tpgk7eiqsz','dry-plain':'k3zuf8dmg8qhr'};
const pairs=[['captain','recruit'],['commander','captain'],['grandmaster','commander']];
const jobs=[];
for(const [landscape,key] of Object.entries(maps)){
 for(const objective of ['battle','territory',...(['forest','dry-plain'].includes(landscape)?['time']:['crossing'])]){
  const filter=process.argv[3];
  if(filter==='non-zones'?objective==='crossing':filter&&objective!==filter)continue;
  for(const pair of pairs)for(const side of [0,1])jobs.push({landscape,seed:'atlas1-'+key,objective,pair,side});
 }
}
function run({landscape,seed,objective,pair,side}){
 const roster=['spear','sword','pike','archer','knight'];
 const armies=[0,1].map(()=>({roster,size:.75,quality:'regular'}));
 let s=createCustom({landscape,seed,objective,armies,style:'adaptive',difficulty:pair[0],rules:'coordinated',
  front:'close',fog:objective==='territory',seconds:360,observer:true,campaign:false});
 Object.assign(s,{astra:true,astraEngineProfile:ATLAS_PROFILE,aiTactics:'field-v1',difficultyBySide:{[side]:pair[0],[1-side]:pair[1]}});
 const alive=z=>s.units.filter(u=>u.side===z).reduce((a,u)=>a+u.n,0);
 const initial=[alive(0),alive(1)];
 let firstLoss=null,commits=0,flanks=0,turns=0;
 while(!s.result&&turns<13){
  s=resolveAstra(s,{},true,{},false,true).state;
  turns++;
  const intent=s.aiIntent[side];
  if(intent.committed)commits++;
  if(Object.values(intent.roles).includes('flank'))flanks++;
  if(!firstLoss&&alive(0)+alive(1)<initial[0]+initial[1])firstLoss=turns;
 }
 if(!s.result)throw Error('Unfinished battle');
 const result=s.result==='draw'?'draw':(s.result==='win')===(side===0)?'win':'loss';
 return {result,reason:s.resultReason,turns,firstLoss,commits,flanks,lost:initial[side]-alive(side),enemyLost:initial[1-side]-alive(1-side)};
}
if(isMainThread){
 if(!jobs.length)throw Error('Unknown objective');
 const count=Math.min(jobs.length,Math.max(1,Math.min(12,Math.floor(Number(process.argv[2])||4))));
 for(let i=0;i<count;i++){
  const worker=new Worker(new URL(import.meta.url),{workerData:jobs.filter((_,j)=>j%count===i)});
  worker.on('message',r=>console.log(JSON.stringify(r)));
 }
}else for(const job of workerData)parentPort.postMessage({...job,...run(job)});
