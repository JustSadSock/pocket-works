import {E} from './engine.js';
import {createCustom,customObjective} from './custom-battle.js';
import {theRidge} from './the-ridge.mjs';

// Decision #067: one fixed authored scenario. No registry or new Custom Battle mode.
export function createRidgeAssault(){
 const config={
  scenario:"the-ridge-assault",seed:"The Ridge — Ridge Assault",landscape:"the-ridge",
  front:"field",style:"defensive",difficulty:"commander",
  objective:"assault",seconds:900,fog:true,
  campaign:false,observer:false,rules:"coordinated",
  armies:[
   {"roster":["spear","sword","sword","archer","crossbow","lightHorse"],"size":1,"quality":"regular","overrides":[{"form":"spears"},{"form":"line"},{"form":"line"},{"form":"loose"},{"form":"loose"},{"form":"wedge"}]},
   {"roster":["pike","pike","sword","archer","crossbow"],"size":1,"quality":"regular","overrides":[{"form":"spears"},{"form":"spears"},{"form":"line"},{"form":"loose"},{"form":"loose"}]}
  ]
 };
 // Bootstrap through the stock factory on a supported dry field. Its deployment
 // will be replaced for every unit, so it need not inspect the authored terrain.
 // Disable fog during bootstrap: refreshVisibility is then a no-op, and no
 // sightings from the temporary map can leak into the real starting state.
 const s=createCustom({...config,landscape:'dry-ridge',fog:false});
 const F=E.forState(s);
 s.terrain=theRidge();
 s.custom.config.landscape=config.landscape;
 s.custom.config.fog=config.fog;
 s.fog=config.fog;
 s.objective=customObjective(config.objective,F,config.seconds,s.terrain);
 const positions=[
  [[350,445],[315,520],[330,590],[320,360],[280,435],[260,650],[220,530]],
  [[785,400],[770,490],[840,460],[735,440],[740,560],[910,420]]
 ];
 for(const u of s.units){
  const [x,y]=positions[u.side][u.id%100];
  Object.assign(u,{x,y,a:u.side?Math.PI:0});
 }
 F.refreshVisibility(s);
 return s;
}
