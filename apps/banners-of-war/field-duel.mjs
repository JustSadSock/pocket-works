// Run with node field-duel.mjs [--fog-territory] [--fresh] [terrain ...]. Each seeded battlefield
// gets two games with the same deployment and opposite AI assignments.
import {createCustom} from './custom-battle.js';
import {drawRandomMap,kindsForObjective} from './map-library.js';
import {E} from './engine.js';
import {resolveAstra} from './astra/resolve.js';
import {ATLAS_PROFILE} from './battlefield-physical.mjs';

const fog=process.argv.includes('--fog-territory');
const objective=fog?'territory':'time';
const maps=fog?{
 plain:'atlas1-fdexdqzt3s4zw',ridge:'atlas1-hx3qbiwshcm5d',forest:'atlas1-7ete7535853nu',
 marsh:'atlas1-ewa7ytc86495p',valley:'atlas1-p7kw9thfhxwif',
 'dry-plain':'atlas1-4ys46uchush6h','dry-ridge':'atlas1-k4aa2tsww247m'
}:{
 plain:'atlas1-f6qyrmtaju23i',ridge:'atlas1-eb5qxs5srirq3',forest:'atlas1-b3xq8af66gaah',
 marsh:'atlas1-wtzjuxv88gbyu',valley:'atlas1-at3tpgk7eiqsz',
 'dry-plain':'atlas1-k3zuf8dmg8qhr','dry-ridge':'atlas1-yivanh5x2zwxq'
};
const army=()=>({roster:['spear','spear','sword','pike','archer','crossbow','knight','lightHorse'],size:1,quality:'regular'});
const selected=process.argv.slice(2).filter(k=>!k.startsWith('--'));
const fresh=process.argv.includes('--fresh');
const replay=process.argv.find(k=>k.startsWith('--seed='))?.slice(7);
if(replay&&(fresh||selected.length!==1))throw Error('Use --seed=<map seed> with one terrain and no --fresh');
function randomSeed(kind){
 const i=kindsForObjective(objective).indexOf(kind);
 const map=drawRandomMap({objective,entropy:n=>{
  const bytes=crypto.getRandomValues(new Uint8Array(n));
  bytes[0]=i;
  return bytes;
 }});
 if(map?.kind!==kind)throw Error('Could not draw '+kind);
 return map.seed;
}
for(const landscape of selected.length?selected:Object.keys(maps)){
 if(!Object.hasOwn(maps,landscape))throw Error('Unknown field '+landscape);
 const seed=replay??(fresh?randomSeed(landscape):maps[landscape]);
 const original=createCustom({seed,landscape,armies:[army(),army()],style:'adaptive',difficulty:'commander',
  rules:'coordinated',front:'field',fog,objective,seconds:360,observer:true,campaign:false});
 const F=E.forState(original);
 for(const side of [0,1]){
  let state=structuredClone(original),firstLoss=null,releases=0;
  state.astra=true;state.astraEngineProfile=ATLAS_PROFILE;
  state.aiTacticsBySide={[side]:'field-v1',[1-side]:'baseline'};
  const alive=z=>state.units.filter(u=>u.side===z).reduce((a,u)=>a+u.n,0);
  const initial=[alive(0),alive(1)];
  for(let turn=1;!state.result&&turn<=13;turn++){
   state=resolveAstra(state,{},true,{},false,true).state;
   const intent=state.aiIntent[side];
   if(!intent.field||state.aiIntent[1-side].field)throw Error('Unexpected command profile');
   if(intent.committed)releases++;
   if(!firstLoss&&alive(0)+alive(1)<initial[0]+initial[1])firstLoss=turn;
  }
  if(!state.result)throw Error('Battle did not finish');
  const result=state.result==='draw'?'draw':(state.result==='win')===(side===0)?'win':'loss';
  console.log(JSON.stringify({fog,objective,landscape,seed,side,result,reason:state.resultReason,turns:state.round-1,
   firstLoss,releases,lost:initial[side]-alive(side),enemyLost:initial[1-side]-alive(1-side),
   held:F.control(state).tiles[side],opposing:F.control(state).tiles[1-side],
   power:F.power(state,side)/F.total(state,side),enemyPower:F.power(state,1-side)/F.total(state,1-side)}));
 }
}
