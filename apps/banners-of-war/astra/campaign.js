import {nextCampaign} from '../custom-battle.js';

// The campaign builder owns terrain, rosters and campaign rules. Carry only
// the chosen engine into a new roster; never inherit an actor checkpoint.
export function nextBattleCampaign(previous,...choice){
 const next=nextCampaign(previous,...choice);
 if(previous.astra)next.astra=true;
 return next;
}
