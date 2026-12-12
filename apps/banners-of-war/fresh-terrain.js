import {ALDER_SEED} from './approved-alder.js';
import {applyAlderForest} from './landscape-forest.js';
import {buildRoadCrossing} from './road-crossing.js';
import {addCrofts} from './croft-layout.js';
import {chooseVectorRoad} from './alder-road.js';

// Only new generated custom fields. Never run on hydrate, replay, authored
// scenarios, lab/network, or campaigns. Failed geometry keeps existing physics.
export function eligibleFreshTerrain(terrain,config){
 return !!(terrain?.height&&config&&!config.campaign&&config.landscape!=='alder-reach'&&String(config.seed??'').trim()!==ALDER_SEED&&!terrain.lab&&!terrain.historical&&!terrain.approvedAlder&&!terrain.alderFreshV1);
}
export function prepareFreshTerrain(state,F,config,check){
 const old=state.terrain;
 if(!eligibleFreshTerrain(old,config))return false;
 const opt={alderForestV1:true,alderCrofts:true,alderRoadV1:true};
 if(!applyAlderForest(state,F,opt)||!check(F,state.terrain).valid){state.terrain=old;return false;}
 const forest=state.terrain;
 // A disconnected or non-joining bridge must not erase a stock crossing.
 if(forest.hasRiver!==false){
  for(const alderCrossing of ['bridge-v1','ford-v1']){
   if(buildRoadCrossing(state,F,{...opt,alderCrossing})&&check(F,state.terrain).valid)break;
   state.terrain=forest;
  }
 }
 const terrain=state.terrain;
 if(addCrofts(state,F,opt)&&!check(F,state.terrain).valid)state.terrain=terrain;
 // Do not visually advertise a wide cart road into water without a genuine
 // qualified deck/ford. Keep the old crossing and art in that fallback map.
 if(state.terrain.hasRiver===false||state.terrain.roadCrossing)chooseVectorRoad(state,opt);
 state.terrain={...state.terrain,alderFreshV1:1};
 return true;
}
