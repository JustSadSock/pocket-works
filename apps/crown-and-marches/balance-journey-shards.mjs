// Keep the six independently admitted browser journeys in one dispatch contract.
export function balanceJourneyMode(shard='all'){
 const dispatch={'2':'connected-chromium','3':'connected-webkit','4':'maritime-chromium','5':'maritime-webkit'};
 const mode=dispatch[shard]??shard;
 if(!['all','0','1','connected-chromium','connected-webkit','maritime-chromium','maritime-webkit'].includes(mode))throw Error('Invalid balance journey shard');
 return mode;
}
